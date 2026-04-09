import fs from "node:fs/promises";

import cron from "node-cron";

import { processPendingMonicaReviewJobs, kickOffMonicaReviewProcessing } from "@/lib/monica-review";
import { processMonicaInboxJobs } from "@/lib/monica-inbox-worker";
import { logJobEvent } from "@/lib/monica-job-events";
import { shouldFollowUpCandidateForPendingReferences } from "@/lib/background-verification";
import { runCandidateMailboxRecovery } from "@/lib/candidate-mailbox";
import { getGogVersion } from "@/lib/calendar";
import { AI_INTERVIEW_EXPIRY_REJECTION_REASON } from "@/lib/candidate-restart";
import { DEFAULT_SLA_ESCALATION_HOURS, DEFAULT_SLA_REVIEW_HOURS, REVIEW_STAGES, TEMPLATE_KEYS } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { processQueue, queueEmail } from "@/lib/email-queue";
import { getAllTrustLevels } from "@/lib/monica-calibration";
import { decayMemoryConfidence } from "@/lib/monica-memory";
import { updateCalibrationOutcomes } from "@/lib/monica-outcome-resolver";
import { checkExpiredCommitments } from "@/lib/monica-policy";
import { recalibrateScoring } from "@/lib/monica-recalibration";
import { aggregateToneGuidance } from "@/lib/monica-tone";
import { recomputeTrustForActionType } from "@/lib/monica-trust";
import { getSetting } from "@/lib/settings";
import { sendSlackMessage } from "@/lib/slack";
import { rejectCandidate } from "@/lib/stage";
import { countActiveLegacyAiInterviewCandidates, runVeloxMailboxRecovery, shouldRunVeloxMailboxRecovery } from "@/lib/velox-mailbox";

declare global {
  var monicaCronStarted: boolean | undefined;
}

const MAX_ATTEMPTS = 3;

// Server cron runs in UTC.
// Candidate reply mailbox checks map to hourly checks from 8:00 am to 10:00 pm IST.
// SLA Slack nudges run twice daily at 11:30 am and 5:30 pm IST.
export const CANDIDATE_REPLY_MAILBOX_CRON = "30 2-16 * * *";
export const MONICA_REVIEW_CRON = "*/5 * * * *";
export const MONICA_INBOX_CRON = "*/2 * * * *";
export const REVIEW_SLA_CRON = "0 6,12 * * *";

export function getAiInterviewOperationsOwnership() {
  return {
    assessmentAttemptProcessing: "dedicated_worker" as const,
    veloxMailboxRecovery: "legacy_only" as const,
    recruiterSlas: "cron" as const,
    retentionSweeps: "cron" as const,
  };
}

async function reportCronFailure(job: string, error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`Job failed: ${job}`, error);
  await sendSlackMessage(`Hiring HQ cron failure in ${job}: ${message}`);
}


async function markPoisonJobs() {
  const now = new Date();

  const poisonReviewJobs = await prisma.monicaReviewJob.findMany({
    where: {
      status: "running",
      attemptCount: { gte: MAX_ATTEMPTS },
      lockExpiresAt: { lte: now },
    },
    select: { id: true },
  });

  for (const job of poisonReviewJobs) {
    await prisma.monicaReviewJob.update({
      where: { id: job.id },
      data: {
        status: "failed",
        errorMessage: "Max attempts exceeded",
        lockedAt: null,
        lockedBy: null,
        lockExpiresAt: null,
      },
    });
    await logJobEvent({ jobType: "review", jobId: job.id, event: "poison" });
  }

  const poisonInboxJobs = await prisma.monicaInboxJob.findMany({
    where: {
      status: "running",
      attemptCount: { gte: MAX_ATTEMPTS },
      lockExpiresAt: { lte: now },
    },
    select: { id: true },
  });

  for (const job of poisonInboxJobs) {
    await prisma.monicaInboxJob.update({
      where: { id: job.id },
      data: {
        status: "failed",
        errorMessage: "Max attempts exceeded",
        lockedAt: null,
        lockedBy: null,
        lockExpiresAt: null,
      },
    });
    await logJobEvent({ jobType: "inbox", jobId: job.id, event: "poison" });
  }

  const total = poisonReviewJobs.length + poisonInboxJobs.length;
  if (total > 0) {
    console.log(`[cron] markPoisonJobs marked=${total} (review=${poisonReviewJobs.length} inbox=${poisonInboxJobs.length})`);
  }
}

async function purgeSoftDeletedCandidates() {
  const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const candidates = await prisma.candidate.findMany({
    where: {
      deletedAt: { lte: cutoff },
    },
    select: {
      id: true,
      resumePath: true,
      emailAttachments: {
        select: {
          storagePath: true,
        },
      },
      ndaRecord: {
        select: {
          signedPdfPath: true,
        },
      },
    },
    take: 200,
    orderBy: { deletedAt: "asc" },
  });

  for (const candidate of candidates) {
    const filePaths: (string | null | undefined)[] = [
      candidate.resumePath,
      candidate.ndaRecord?.signedPdfPath,
      ...candidate.emailAttachments.map((a) => a.storagePath),
    ];

    let allFilesClean = true;
    for (const filePath of filePaths) {
      if (!filePath) continue;
      try {
        await fs.unlink(filePath);
      } catch (err) {
        const code = (err as NodeJS.ErrnoException).code;
        if (code !== "ENOENT") {
          console.error(`[purgeSoftDeletedCandidates] failed to delete file ${filePath}`, err);
          allFilesClean = false;
        }
      }
    }

    if (!allFilesClean) {
      console.warn(`[purgeSoftDeletedCandidates] skipping DB delete for candidate ${candidate.id} due to file cleanup failure`);
      continue;
    }

    await prisma.candidate.delete({ where: { id: candidate.id } });
  }

  return candidates.length;
}

async function checkInterviewExpiry() {
  const now = Date.now();
  const interviews = await prisma.candidate.findMany({
    where: {
      stage: "ai_interview",
      deletedAt: null,
      interviewSentAt: { not: null },
      interviewCompletedAt: null,
    },
  });

  for (const candidate of interviews) {
    if (!candidate.interviewSentAt) {
      continue;
    }

    const ageMs = now - candidate.interviewSentAt.getTime();
    const hours = ageMs / (1000 * 60 * 60);

    if (hours >= 48 && !candidate.interviewRemindedAt) {
      await queueEmail(TEMPLATE_KEYS.aiInterviewReminder, candidate.id);
      await prisma.candidate.update({
        where: { id: candidate.id },
        data: { interviewRemindedAt: new Date() },
      });
    }

    if (hours >= 336) {
      await rejectCandidate(candidate.id, "monica", AI_INTERVIEW_EXPIRY_REJECTION_REASON, TEMPLATE_KEYS.aiInterviewExpired);
    }
  }
}

async function checkReviewSLAs() {
  const reviewHours = Number.parseInt(await getSetting("sla_review_hours", `${DEFAULT_SLA_REVIEW_HOURS}`), 10);
  const escalationHours = Number.parseInt(await getSetting("sla_escalation_hours", `${DEFAULT_SLA_ESCALATION_HOURS}`), 10);

  const candidates = await prisma.candidate.findMany({
    where: {
      stage: { in: REVIEW_STAGES },
      deletedAt: null,
    },
    orderBy: { stageUpdatedAt: "asc" },
  });

  for (const candidate of candidates) {
    const ageHours = (Date.now() - candidate.stageUpdatedAt.getTime()) / (1000 * 60 * 60);

    if (ageHours >= escalationHours) {
      await sendSlackMessage(
        `Escalation: ${candidate.firstName} ${candidate.lastName} (${candidate.email}) is waiting in ${candidate.stage} for ${Math.floor(ageHours)}h.`,
      );
      continue;
    }

    if (ageHours >= reviewHours) {
      await sendSlackMessage(
        `Reminder: ${candidate.firstName} ${candidate.lastName} (${candidate.email}) has crossed SLA in ${candidate.stage}.`,
      );
    }
  }
}

async function checkUnscheduledCalls() {
  const thresholdHours = 48;
  const cutoff = new Date(Date.now() - thresholdHours * 60 * 60 * 1000);

  const candidates = await prisma.candidate.findMany({
    where: {
      stage: { in: ["zia_call", "founder_call", "founder_call_2"] },
      deletedAt: null,
      stageUpdatedAt: { lte: cutoff },
      OR: [
        { stage: "zia_call", ziaCallScheduledAt: null },
        { stage: "founder_call", founderCallScheduledAt: null },
        { stage: "founder_call_2", founderCall2ScheduledAt: null },
      ],
    },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      stage: true,
      stageUpdatedAt: true,
    },
    orderBy: { stageUpdatedAt: "asc" },
  });

  for (const candidate of candidates) {
    const bookedSlot = await prisma.bookedSlot.findFirst({
      where: {
        candidateId: candidate.id,
        stage: candidate.stage,
        status: { in: ["reserved", "confirmed"] },
      },
      select: { id: true },
    });

    if (bookedSlot) {
      continue;
    }

    const hoursInStage = Math.floor((Date.now() - candidate.stageUpdatedAt.getTime()) / (1000 * 60 * 60));
    const stageLabel =
      candidate.stage === "zia_call"
        ? "Introduction call"
        : candidate.stage === "founder_call"
          ? "Founder call"
          : "Second founder call";

    await sendSlackMessage(
      `Scheduling alert: ${candidate.firstName} ${candidate.lastName} (${candidate.email}) is in ${stageLabel} for ${hoursInStage}h with no slot booked.`,
    );
  }
}

async function monitorVeloxHireMailbox() {
  try {
    const activeLegacyAiInterviewCandidates = await countActiveLegacyAiInterviewCandidates();
    if (!shouldRunVeloxMailboxRecovery({ activeLegacyAiInterviewCandidates })) {
      console.log("[cron] monitorVeloxHireMailbox skipped because no active legacy AI interview candidates remain");
      return;
    }

    const result = await runVeloxMailboxRecovery("monica");
    console.log(
      `[cron] monitorVeloxHireMailbox scanned=${result.scannedThreadCount} names=${result.candidateNames.length} emails=${result.candidateEmails.length} moved=${result.moved.length} unmatchedNames=${result.unmatchedNames.length} unmatchedEmails=${result.unmatchedEmails.length}`,
    );
  } catch (error) {
    console.error("VeloxHire mailbox monitor failed", error);
  }
}

async function monitorCandidateReplyMailbox() {
  try {
    const result = await runCandidateMailboxRecovery();
    if (result.ingested > 0 || result.skipped > 0 || result.matchedThreadCount > 0) {
      console.log(
        `[cron] monitorCandidateReplyMailbox scanned=${result.scannedThreadCount} matched=${result.matchedThreadCount} loaded=${result.loadedThreadCount} ingested=${result.ingested} skipped=${result.skipped} unresolved=${result.unresolved.length}`,
      );
    }
  } catch (error) {
    console.error("Candidate reply mailbox monitor failed", error);
  }
}

async function checkBackgroundVerificationPendingReferences() {
  const candidates = await prisma.candidate.findMany({
    where: {
      stage: "background_verification",
      deletedAt: null,
      backgroundVerificationCompletedAt: null,
      backgroundVerification: {
        isNot: null,
      },
    },
    include: {
      backgroundVerification: {
        include: {
          references: {
            select: {
              respondedAt: true,
              responseDueAt: true,
            },
          },
        },
      },
    },
  });

  for (const candidate of candidates) {
    if (!candidate.backgroundVerification) {
      continue;
    }

    const shouldFollowUp = shouldFollowUpCandidateForPendingReferences(
      {
        stage: candidate.stage,
        candidateFollowedUpAt: candidate.backgroundVerificationCandidateFollowedUpAt,
        references: candidate.backgroundVerification.references,
      },
      new Date(),
    );

    if (!shouldFollowUp) {
      continue;
    }

    await queueEmail(TEMPLATE_KEYS.backgroundVerificationPendingCandidate, candidate.id, {}, { autoSend: true, delaySeconds: 0 });

    const followedUpAt = new Date();
    await prisma.$transaction(async (tx) => {
      await tx.candidate.update({
        where: { id: candidate.id },
        data: {
          backgroundVerificationCandidateFollowedUpAt: followedUpAt,
        },
      });

      await tx.candidateBackgroundVerification.update({
        where: { candidateId: candidate.id },
        data: {
          candidateFollowedUpAt: followedUpAt,
        },
      });
    });
  }
}

export async function recomputeTrustLevels(): Promise<void> {
  const trustLevels = await getAllTrustLevels();

  for (const trust of trustLevels) {
    const result = await recomputeTrustForActionType(trust.actionType, 90);

    if (result.changed) {
      console.log(
        `[cron] recomputeTrustLevels actionType=${result.actionType} ${result.oldMode} -> ${result.newMode}`,
      );
      await sendSlackMessage(
        `Monica trust mode changed: \`${result.actionType}\` ${result.oldMode} → ${result.newMode}`,
      );
    }
  }
}

export async function expireStalePendingActions(): Promise<void> {
  const now = new Date();

  const stale = await prisma.monicaPendingAction.findMany({
    where: {
      status: "pending",
      expiresAt: { lte: now },
    },
    select: { id: true, actionType: true, candidateId: true },
  });

  if (stale.length === 0) return;

  await prisma.monicaPendingAction.updateMany({
    where: { id: { in: stale.map((a) => a.id) } },
    data: { status: "expired" },
  });

  const notifiableTypes = new Set(["send_email", "follow_up"]);
  for (const action of stale) {
    if (notifiableTypes.has(action.actionType)) {
      await sendSlackMessage(
        `Monica pending action expired: \`${action.actionType}\` for candidate ${action.candidateId} (id: ${action.id})`,
      );
    }
  }

  console.log(`[cron] expireStalePendingActions expired=${stale.length}`);
}

export function startCronJobs() {
  const enabled = process.env.ENABLE_CRON === "true";
  if (!enabled || global.monicaCronStarted) {
    return;
  }

  global.monicaCronStarted = true;

  getGogVersion()
    .then((version) => console.log(`[cron] gog version ${version}`))
    .catch(async (error) => {
      console.error("[cron] gog unavailable", error);
      await sendSlackMessage(`Hiring HQ runtime alert: gog is unavailable (${error instanceof Error ? error.message : String(error)}).`);
    });

  kickOffMonicaReviewProcessing({ limit: 3, reason: "startup" });

  cron.schedule("*/10 * * * *", async () => {
    try {
      await markPoisonJobs();
    } catch (error) {
      await reportCronFailure("markPoisonJobs", error);
    }
  });

  cron.schedule(MONICA_REVIEW_CRON, async () => {
    try {
      const result = await processPendingMonicaReviewJobs({ limit: 3 });
      if (result.claimed > 0 || result.failed > 0) {
        console.log(`[cron] processPendingMonicaReviewJobs claimed=${result.claimed} completed=${result.completed} failed=${result.failed}`);
      }
    } catch (error) {
      await reportCronFailure("processPendingMonicaReviewJobs", error);
    }
  });

  cron.schedule(MONICA_INBOX_CRON, async () => {
    try {
      const result = await processMonicaInboxJobs({ limit: 3 });
      if (result.claimed > 0 || result.failed > 0) {
        console.log(`[cron] processMonicaInboxJobs claimed=${result.claimed} completed=${result.completed} failed=${result.failed}`);
      }
    } catch (error) {
      await reportCronFailure("processMonicaInboxJobs", error);
    }
  });

  cron.schedule("0 * * * *", async () => {
    try {
      await checkInterviewExpiry();
      console.log("[cron] checkInterviewExpiry completed");
    } catch (error) {
      await reportCronFailure("checkInterviewExpiry", error);
    }
  });

  cron.schedule(REVIEW_SLA_CRON, async () => {
    try {
      await checkReviewSLAs();
      console.log("[cron] checkReviewSLAs completed");
    } catch (error) {
      await reportCronFailure("checkReviewSLAs", error);
    }
  });

  // Run unscheduled call checks on the same twice-daily SLA cadence.
  cron.schedule(REVIEW_SLA_CRON, async () => {
    try {
      await checkUnscheduledCalls();
      console.log("[cron] checkUnscheduledCalls completed");
    } catch (error) {
      await reportCronFailure("checkUnscheduledCalls", error);
    }
  });

  cron.schedule("0 */4 * * *", async () => {
    try {
      await monitorVeloxHireMailbox();
    } catch (error) {
      await reportCronFailure("monitorVeloxHireMailbox", error);
    }
  });

  cron.schedule(CANDIDATE_REPLY_MAILBOX_CRON, async () => {
    try {
      await monitorCandidateReplyMailbox();
    } catch (error) {
      await reportCronFailure("monitorCandidateReplyMailbox", error);
    }
  });

  cron.schedule("15 9 * * *", async () => {
    try {
      await checkBackgroundVerificationPendingReferences();
      console.log("[cron] checkBackgroundVerificationPendingReferences completed");
    } catch (error) {
      await reportCronFailure("checkBackgroundVerificationPendingReferences", error);
    }
  });

  cron.schedule("* * * * *", async () => {
    try {
      const result = await processQueue();
      if (result.processed > 0) {
        console.log(`[cron] processQueue processed=${result.processed} sent=${result.sent} failed=${result.failed}`);
      }
    } catch (error) {
      await reportCronFailure("processQueue", error);
    }
  });

  cron.schedule("15 2 * * *", async () => {
    try {
      const purged = await purgeSoftDeletedCandidates();
      if (purged > 0) {
        console.log(`[cron] purgeSoftDeletedCandidates purged=${purged}`);
      }
    } catch (error) {
      await reportCronFailure("purgeSoftDeletedCandidates", error);
    }
  });

  cron.schedule("30 3 * * *", async () => {
    try {
      await recomputeTrustLevels();
      console.log("[cron] recomputeTrustLevels completed");
    } catch (error) {
      await reportCronFailure("recomputeTrustLevels", error);
    }
  });

  cron.schedule("0 4 * * *", async () => {
    try {
      await expireStalePendingActions();
      console.log("[cron] expireStalePendingActions completed");
    } catch (error) {
      await reportCronFailure("expireStalePendingActions", error);
    }
  });

  cron.schedule("0 3 * * *", async () => {
    try {
      await updateCalibrationOutcomes();
      console.log("[cron] updateCalibrationOutcomes completed");
    } catch (error) {
      await reportCronFailure("updateCalibrationOutcomes", error);
    }
  });

  cron.schedule("0 8 * * *", async () => {
    try {
      await checkExpiredCommitments();
      console.log("[cron] checkExpiredCommitments completed");
    } catch (error) {
      await reportCronFailure("checkExpiredCommitments", error);
    }
  });

  cron.schedule("0 5 * * 1", async () => {
    try {
      await aggregateToneGuidance();
      console.log("[cron] aggregateToneGuidance completed");
    } catch (error) {
      await reportCronFailure("aggregateToneGuidance", error);
    }
  });

  cron.schedule("0 5 * * 0", async () => {
    try {
      await decayMemoryConfidence();
      console.log("[cron] decayMemoryConfidence completed");
    } catch (error) {
      await reportCronFailure("decayMemoryConfidence", error);
    }
  });

  cron.schedule("0 5 1 * *", async () => {
    try {
      await recalibrateScoring();
      console.log("[cron] recalibrateScoring completed");
    } catch (error) {
      await reportCronFailure("recalibrateScoring", error);
    }
  });

  console.log("Monica cron jobs started");
}
