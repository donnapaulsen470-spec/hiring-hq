import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { Prisma } from "@prisma/client";

import { getDefaultProvider } from "@/lib/ai-provider";
import { scoreCandidate } from "@/lib/ai-scoring";
import { prisma } from "@/lib/db";
import { queueEmail } from "@/lib/email-queue";
import { logJobEvent } from "@/lib/monica-job-events";
import { resolveResumePath } from "@/lib/resume-path";
import { approveCandidate, getRejectionTemplate, prepareAiInterviewStageData, rejectCandidateAtCurrentStage, transitionCandidate } from "@/lib/stage";

const execFileAsync = promisify(execFile);
const JOB_LOCK_TTL_MS = 4 * 60 * 1000;
const MAX_ATTEMPTS = 3;

type MonicaEvaluationPayload = {
  summary?: string;
  provider?: string;
  jobId?: string;
  completedAt?: string;
};

type MonicaReviewJobLike = {
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  createdAt: Date;
};

type MonicaReviewStageCandidate = {
  stage: string;
  deletedAt: Date | null;
};

type MonicaReviewStageDependencies = {
  prisma: {
    candidate: {
      findUnique: (args: { where: { id: string }; select: { stage: true; deletedAt: true } }) => Promise<MonicaReviewStageCandidate | null>;
    };
  };
  approveCandidate: typeof approveCandidate;
  rejectCandidateAtCurrentStage: typeof rejectCandidateAtCurrentStage;
  transitionCandidate: typeof transitionCandidate;
};

type MonicaReviewEmailAction =
  | {
      templateKey: string;
      candidateId: string;
      extraVars?: Record<string, string>;
    }
  | null;

type MonicaReviewWorkerClaim = {
  id: string;
  candidate: {
    id: string;
  };
};

type MonicaReviewWorkerResult = {
  score: number;
  summary: string;
};

type MonicaReviewWorkerDependencies = {
  claimNextJob: () => Promise<MonicaReviewWorkerClaim | null>;
  scoreCandidate: (candidateId: string) => Promise<MonicaReviewWorkerResult>;
  completeJob: (jobId: string, payload: { score: number; summary: string; completedAt: string; provider?: string }) => Promise<void>;
  failJob: (jobId: string, payload: { errorMessage: string; failedAt: string; provider?: string }) => Promise<void>;
  now?: () => Date;
};

declare global {
  var monicaReviewWorkerRunning: boolean | undefined;
}

export type MonicaReviewDisplayState = {
  status: "pending" | "completed" | "failed";
  rerunInProgress: boolean;
  score: number | null;
  summary: string | null;
  message: string | null;
};

export function getRoleTitle(input: {
  roleTitle?: string | null;
  level: "junior" | "senior";
  platform: string | null;
}) {
  if (input.roleTitle) {
    return input.roleTitle;
  }

  if (input.platform === "meta") {
    return `${input.level === "senior" ? "Senior" : "Junior"} Meta Ads`;
  }

  if (input.platform === "google") {
    return `${input.level === "senior" ? "Senior" : "Junior"} Google Ads`;
  }

  return `${input.level === "senior" ? "Senior" : "Junior"} Media Buyer`;
}

export function buildMonicaReviewPrompt(roleTitle: string) {
  return `You are Monica, a hiring reviewer for Hiring HQ.

Task:
Evaluate the candidate ONLY from resume text. Do not use external assumptions. Do not use form metadata. If resume evidence is missing, score conservatively.

Target role:
${roleTitle}

Scoring rubric (total 100):
1) platformExperience (0-30)
- Depth of hands-on execution in relevant ad platforms
- Campaign types, optimisation ownership, attribution understanding
- Certifications can support but do not replace execution proof

2) spendScale (0-25)
- Monthly budgets handled
- Scale complexity, D2C performance context, accountability level

3) agencyBrandQuality (0-20)
- Quality of agencies or brands worked with
- Strength of business context and commercial exposure

4) communication (0-15)
- Resume clarity, structure, specificity, measurable outcomes
- Penalise vague buzzwords and generic claims

5) redFlags (0-10)
- 10 means no major risk found in resume
- Deduct for likely instability signals such as frequent short stints, large unexplained gaps, copy-paste style profile

Output requirements:
- Return a score from 0 to 100
- Return a 2-4 sentence summary
- Do not recommend stage movement
- Base the response only on resume evidence`;
}

export async function extractResumeText(resumePath: string) {
  const absolute = await resolveResumePath(resumePath);
  if (!absolute) {
    throw new Error(`Resume file not found: ${resumePath}`);
  }

  const pdfParseBin = path.join(process.cwd(), "node_modules/.bin/pdf-parse");
  const args = ["text", absolute, "--format", "text"];

  try {
    const { stdout } = await execFileAsync(pdfParseBin, args, {
      maxBuffer: 20 * 1024 * 1024,
    });

    return stdout.slice(0, 20000);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown parse error";
    throw new Error(`Resume parsing failed: ${message}`);
  }
}

function readMonicaEvaluation(value: unknown): MonicaEvaluationPayload | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  return value as MonicaEvaluationPayload;
}

export function getMonicaReviewDisplayState(input: {
  monicaScore: number | null;
  monicaEvaluation: unknown;
  jobs: MonicaReviewJobLike[];
}): MonicaReviewDisplayState {
  const evaluation = readMonicaEvaluation(input.monicaEvaluation);
  const summary = evaluation?.summary?.trim() || null;
  const latestJob = input.jobs[0] ?? null;
  const hasCompletedReview = input.monicaScore !== null && Boolean(summary);
  const rerunInProgress = hasCompletedReview && (latestJob?.status === "pending" || latestJob?.status === "running");

  if (hasCompletedReview) {
    return {
      status: "completed",
      rerunInProgress,
      score: input.monicaScore,
      summary,
      message: null,
    };
  }

  if (latestJob?.status === "failed") {
    return {
      status: "failed",
      rerunInProgress: false,
      score: null,
      summary: null,
      message: "Assistant review failed. Please re-run.",
    };
  }

  return {
    status: "pending",
    rerunInProgress: false,
    score: null,
    summary: null,
    message: "Review pending",
  };
}

export async function createMonicaReviewJob(input: {
  candidateId: string;
  trigger: "application_received" | "manual_rerun";
  tx?: Prisma.TransactionClient;
}) {
  const db = input.tx ?? prisma;

  const candidate = await db.candidate.findFirst({
    where: {
      id: input.candidateId,
      deletedAt: null,
    },
    select: { id: true },
  });

  if (!candidate) {
    throw new Error("Candidate not found");
  }

  const activeJob = await db.monicaReviewJob.findFirst({
    where: {
      candidateId: input.candidateId,
      status: { in: ["pending", "running"] },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true, status: true },
  });

  if (activeJob) {
    return {
      created: false,
      alreadyActive: true,
      jobId: activeJob.id,
      status: activeJob.status,
    } as const;
  }

  try {
    const job = await db.monicaReviewJob.create({
      data: {
        candidateId: input.candidateId,
        trigger: input.trigger,
        status: "pending",
      },
      select: { id: true, status: true },
    });

    return {
      created: true,
      alreadyActive: false,
      jobId: job.id,
      status: job.status,
    } as const;
  } catch (error) {
    const retryActiveJob = await db.monicaReviewJob.findFirst({
      where: {
        candidateId: input.candidateId,
        status: { in: ["pending", "running"] },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true },
    });

    if (retryActiveJob) {
      return {
        created: false,
        alreadyActive: true,
        jobId: retryActiveJob.id,
        status: retryActiveJob.status,
      } as const;
    }

    throw error;
  }
}

export async function claimNextMonicaReviewJob() {
  const now = new Date();
  const lockExpiresAt = new Date(now.getTime() + JOB_LOCK_TTL_MS);
  const workerId = `monica-${process.pid}-${Date.now()}`;

  const claimed = await prisma.$queryRaw<Array<{ id: string }>>`
    WITH claim AS (
      SELECT id
      FROM "monica_review_jobs"
      WHERE "attemptCount" < ${MAX_ATTEMPTS}
      AND (
        "status" = 'pending'
        OR (
          "status" = 'running'
          AND "lockExpiresAt" IS NOT NULL
          AND "lockExpiresAt" <= ${now}
        )
      )
      AND (
        "lockedAt" IS NULL
        OR "lockExpiresAt" IS NULL
        OR "lockExpiresAt" <= ${now}
      )
      ORDER BY "createdAt" ASC
      LIMIT 1
      FOR UPDATE SKIP LOCKED
    )
    UPDATE "monica_review_jobs" AS job
    SET
      "status" = 'running',
      "attemptCount" = job."attemptCount" + 1,
      "startedAt" = COALESCE(job."startedAt", ${now}),
      "lockedAt" = ${now},
      "lockedBy" = ${workerId},
      "lockExpiresAt" = ${lockExpiresAt},
      "updatedAt" = ${now}
    FROM claim
    WHERE job.id = claim.id
    RETURNING job.id
  `;

  const jobId = claimed[0]?.id;
  if (!jobId) {
    return null;
  }

  await logJobEvent({ jobType: "review", jobId: jobId, event: "claimed" });

  return prisma.monicaReviewJob.findUnique({
    where: { id: jobId },
    include: {
      candidate: {
        include: {
          role: {
            select: {
              title: true,
            },
          },
        },
      },
    },
  });
}

export async function buildMonicaReviewClaimPayload(jobId: string, requestUrl: string) {
  const job = await prisma.monicaReviewJob.findUnique({
    where: { id: jobId },
    include: {
      candidate: {
        include: {
          role: {
            select: {
              title: true,
            },
          },
        },
      },
    },
  });

  if (!job || job.candidate.deletedAt) {
    throw new Error("Review job not found");
  }

  const resumeText = await extractResumeText(job.candidate.resumePath);
  if (resumeText.length < 50) {
    throw new Error("Resume text extraction returned insufficient content");
  }
  const roleTitle = getRoleTitle({
    roleTitle: job.candidate.role?.title,
    level: job.candidate.level,
    platform: job.candidate.platform,
  });
  const prompt = buildMonicaReviewPrompt(roleTitle);
  const resumeUrl = new URL(`/api/assistant/reviews/${job.id}/resume`, requestUrl).toString();

  return {
    jobId: job.id,
    candidate: {
      id: job.candidate.id,
      firstName: job.candidate.firstName,
      lastName: job.candidate.lastName,
      email: job.candidate.email,
      platform: job.candidate.platform,
      level: job.candidate.level,
      roleTitle,
      resumeOriginalName: job.candidate.resumeOriginalName,
      resumeUrl,
    },
    prompt,
    resumeText,
  };
}

export async function completeMonicaReviewJob(
  jobId: string,
  input: {
    score: number;
    summary: string;
    provider?: string;
    completedAt?: string;
  },
) {
  const completedAt = input.completedAt ? new Date(input.completedAt) : new Date();
  const safeCompletedAt = Number.isNaN(completedAt.getTime()) ? new Date() : completedAt;

  const result = await prisma.$transaction(async (tx) => {
    const job = await tx.monicaReviewJob.findUnique({
      where: { id: jobId },
      include: {
        candidate: {
          select: { id: true },
        },
      },
    });

    if (!job) {
      throw new Error("Review job not found");
    }

    if (job.status === "completed" || job.status === "failed" || job.status === "cancelled") {
      throw new Error("Review job is not active");
    }

    const evaluation = {
      summary: input.summary.trim(),
      ...(input.provider ? { provider: input.provider.trim() } : {}),
      jobId: job.id,
      completedAt: safeCompletedAt.toISOString(),
    };

    await tx.monicaReviewJob.update({
      where: { id: jobId },
      data: {
        status: "completed",
        provider: input.provider?.trim() || null,
        score: input.score,
        summary: input.summary.trim(),
        errorMessage: null,
        completedAt: safeCompletedAt,
        failedAt: null,
        lockedAt: null,
        lockedBy: null,
        lockExpiresAt: null,
      },
    });

    await tx.candidate.update({
      where: { id: job.candidate.id },
      data: {
        monicaScore: input.score,
        monicaEvaluation: evaluation,
        scoredAt: safeCompletedAt,
      },
    });

    const emailAction = await applyMonicaReviewStageDecision(job.candidate.id, input.score, tx);

    return {
      ok: true,
      candidateId: job.candidate.id,
      emailAction,
    };
  });

  await logJobEvent({ jobType: "review", jobId: jobId, event: "completed", provider: input.provider });

  if (result.emailAction) {
    await queueEmail(result.emailAction.templateKey, result.emailAction.candidateId, result.emailAction.extraVars ?? {});
  }

  return {
    ok: result.ok,
    candidateId: result.candidateId,
  };
}

export async function failMonicaReviewJob(
  jobId: string,
  input: {
    errorMessage: string;
    provider?: string;
    failedAt?: string;
  },
) {
  const failedAt = input.failedAt ? new Date(input.failedAt) : new Date();
  const safeFailedAt = Number.isNaN(failedAt.getTime()) ? new Date() : failedAt;

  const job = await prisma.monicaReviewJob.findUnique({
    where: { id: jobId },
    select: { id: true },
  });

  if (!job) {
    throw new Error("Review job not found");
  }

  const currentJob = await prisma.monicaReviewJob.findUnique({
    where: { id: jobId },
    select: { status: true },
  });

  if (!currentJob) {
    throw new Error("Review job not found");
  }

  if (currentJob.status === "completed" || currentJob.status === "failed" || currentJob.status === "cancelled") {
    throw new Error("Review job is not active");
  }

  await prisma.monicaReviewJob.update({
    where: { id: jobId },
    data: {
      status: "failed",
      provider: input.provider?.trim() || null,
      errorMessage: input.errorMessage.trim(),
      failedAt: safeFailedAt,
      lockedAt: null,
      lockedBy: null,
      lockExpiresAt: null,
    },
  });

  await logJobEvent({ jobType: "review", jobId: jobId, event: "failed", provider: input.provider, metadata: { errorMessage: input.errorMessage } });

  return { ok: true };
}

export async function getMonicaReviewResume(jobId: string) {
  const job = await prisma.monicaReviewJob.findUnique({
    where: { id: jobId },
    include: {
      candidate: {
        select: {
          resumePath: true,
          resumeOriginalName: true,
          deletedAt: true,
        },
      },
    },
  });

  if (!job || job.candidate.deletedAt) {
    throw new Error("Review job not found");
  }

  const safePath = await resolveResumePath(job.candidate.resumePath);
  if (!safePath) {
    throw new Error("Resume file not found");
  }

  return {
    path: safePath,
    resumeOriginalName: job.candidate.resumeOriginalName,
  };
}

export async function applyMonicaReviewStageDecisionWithDependencies(
  candidateId: string,
  score: number,
  deps: MonicaReviewStageDependencies,
) {
  const candidate = await deps.prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      stage: true,
      deletedAt: true,
    },
  });

  if (!candidate || candidate.deletedAt) {
    throw new Error("Candidate not found");
  }

  if (score >= 60) {
    if (candidate.stage === "applied") {
      await deps.approveCandidate(candidateId, "monica", {});
    }
    return;
  }

  if (score >= 40) {
    if (candidate.stage === "applied") {
      await deps.transitionCandidate({
        candidateId,
        toStage: "applied",
        changedBy: "monica",
        reason: "Manual review required",
      });
    }
    return;
  }

  if (candidate.stage !== "rejected") {
    await deps.rejectCandidateAtCurrentStage(candidateId, "monica", "Auto-rejected: score below threshold");
  }
}

async function applyMonicaReviewStageDecision(
  candidateId: string,
  score: number,
  tx?: Prisma.TransactionClient,
): Promise<MonicaReviewEmailAction> {
  if (tx) {
    const candidate = await tx.candidate.findUnique({
      where: { id: candidateId },
      select: {
        stage: true,
        deletedAt: true,
      },
    });

    if (!candidate || candidate.deletedAt) {
      throw new Error("Candidate not found");
    }

    const now = new Date();

    if (score >= 60) {
      if (candidate.stage === "applied") {
        const aiInterviewData = await prepareAiInterviewStageData(candidateId, "monica");

        await tx.candidate.update({
          where: { id: candidateId },
          data: {
            ...aiInterviewData,
            stage: "ai_interview",
            stageUpdatedAt: now,
          },
        });

        await tx.stageHistory.create({
          data: {
            candidateId,
            fromStage: candidate.stage,
            toStage: "ai_interview",
            changedBy: "monica",
            reason: "Approved",
          },
        });

        return {
          templateKey: "ai_interview_invite",
          candidateId,
          extraVars: {
            interviewLink: String(aiInterviewData.interviewLink ?? ""),
          },
        };
      }

      return null;
    }

    if (score >= 40) {
      if (candidate.stage === "applied") {
        await tx.candidate.update({
          where: { id: candidateId },
          data: {
            stageUpdatedAt: now,
          },
        });

        await tx.stageHistory.create({
          data: {
            candidateId,
            fromStage: candidate.stage,
            toStage: candidate.stage,
            changedBy: "monica",
            reason: "Manual review required",
          },
        });
      }

      return null;
    }

    if (candidate.stage !== "rejected") {
      const reason = "Auto-rejected: score below threshold";

      await tx.candidate.update({
        where: { id: candidateId },
        data: {
          stage: "rejected",
          stageUpdatedAt: now,
          rejectedAt: now,
          rejectedStage: candidate.stage,
          rejectionReason: reason,
        },
      });

      await tx.stageHistory.create({
        data: {
          candidateId,
          fromStage: candidate.stage,
          toStage: "rejected",
          changedBy: "monica",
          reason,
        },
      });

      return {
        templateKey: await getRejectionTemplate(candidate.stage),
        candidateId,
      };
    }

    return null;
  }

  await applyMonicaReviewStageDecisionWithDependencies(candidateId, score, {
    prisma: prisma as unknown as MonicaReviewStageDependencies["prisma"],
    approveCandidate,
    rejectCandidateAtCurrentStage,
    transitionCandidate,
  });

  return null;
}

async function completeMonicaReviewJobRecord(jobId: string, input: { score: number; summary: string; completedAt: string; provider?: string }) {
  const completedAt = input.completedAt ? new Date(input.completedAt) : new Date();
  const safeCompletedAt = Number.isNaN(completedAt.getTime()) ? new Date() : completedAt;

  await prisma.monicaReviewJob.update({
    where: { id: jobId },
    data: {
      status: "completed",
      provider: input.provider?.trim() || null,
      score: input.score,
      summary: input.summary.trim(),
      errorMessage: null,
      completedAt: safeCompletedAt,
      failedAt: null,
      lockedAt: null,
      lockedBy: null,
      lockExpiresAt: null,
    },
  });
}

export async function processPendingMonicaReviewJobsWithDependencies(
  input: { limit?: number } = {},
  deps: MonicaReviewWorkerDependencies,
) {
  const now = deps.now ?? (() => new Date());
  const limit = Math.max(1, input.limit ?? 1);
  let claimed = 0;
  let completed = 0;
  let failed = 0;

  while (claimed < limit) {
    const job = await deps.claimNextJob();
    if (!job) {
      break;
    }

    claimed += 1;

    try {
      const result = await deps.scoreCandidate(job.candidate.id);
      await deps.completeJob(job.id, {
        score: result.score,
        summary: result.summary,
        completedAt: now().toISOString(),
        provider: getDefaultProvider(),
      });
      completed += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown Monica review failure";
      await deps.failJob(job.id, {
        errorMessage: message,
        failedAt: now().toISOString(),
        provider: getDefaultProvider(),
      });
      failed += 1;
    }
  }

  return { claimed, completed, failed };
}

export async function processPendingMonicaReviewJobs(input: { limit?: number } = {}) {
  return processPendingMonicaReviewJobsWithDependencies(input, {
    claimNextJob: async () => {
      const job = await claimNextMonicaReviewJob();
      if (!job) {
        return null;
      }

      return {
        id: job.id,
        candidate: {
          id: job.candidate.id,
        },
      };
    },
    scoreCandidate,
    completeJob: completeMonicaReviewJobRecord,
    failJob: async (jobId, payload) => {
      await failMonicaReviewJob(jobId, payload);
    },
  });
}

export function kickOffMonicaReviewProcessing(input: { limit?: number; reason?: string } = {}) {
  if (global.monicaReviewWorkerRunning) {
    return false;
  }

  global.monicaReviewWorkerRunning = true;

  setImmediate(async () => {
    try {
      const result = await processPendingMonicaReviewJobs({ limit: input.limit ?? 1 });

      if (result.claimed > 0 || result.failed > 0) {
        console.log(
          `[monica-review] ${input.reason ?? "background"} claimed=${result.claimed} completed=${result.completed} failed=${result.failed}`,
        );
      }
    } catch (error) {
      console.error("[monica-review] internal worker failed", error);
    } finally {
      global.monicaReviewWorkerRunning = false;
    }
  });

  return true;
}
