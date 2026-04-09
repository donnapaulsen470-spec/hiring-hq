import { Prisma } from "@prisma/client";

import { STAGE_LABELS } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { logJobEvent } from "@/lib/monica-job-events";
import { getRoleTitle } from "@/lib/monica-review";

const JOB_LOCK_TTL_MS = 4 * 60 * 1000;
const MAX_ATTEMPTS = 3;

type MonicaInboxJobLike = {
  status: "pending" | "running" | "completed" | "failed" | "cancelled";
  createdAt: Date;
};

export type MonicaInboxDraftState = {
  status: "idle" | "drafting" | "failed";
  message: string | null;
};

export function getMonicaInboxDraftState(input: {
  hasDraft: boolean;
  jobs: MonicaInboxJobLike[];
}): MonicaInboxDraftState {
  const latestJob = input.jobs[0] ?? null;

  if (latestJob?.status === "pending" || latestJob?.status === "running") {
    return {
      status: "drafting",
      message: input.hasDraft ? "Assistant is updating this draft." : "Assistant is drafting a reply.",
    };
  }

  if (!input.hasDraft && latestJob?.status === "failed") {
    return {
      status: "failed",
      message: "Assistant could not draft a reply. You can reply manually.",
    };
  }

  return {
    status: "idle",
    message: null,
  };
}

export function buildMonicaInboxPrompt(input: {
  candidateName: string;
  stageLabel: string;
  roleTitle: string;
  memories?: string;
  toneGuidance?: string | null;
}) {
  let prompt = `You are Hiring HQ. Draft a reply for the candidate below.

Candidate:
${input.candidateName}

Current stage:
${input.stageLabel}

Target role:
${input.roleTitle}`;

  if (input.memories) {
    prompt += `\n\nContext Monica remembers:\n${input.memories}`;
  }

  if (input.toneGuidance) {
    prompt += `\n\nTone guidance (learned from past edits):\n${input.toneGuidance}`;
  }

  prompt += `

Rules:
- Draft a reply for the candidate.
- Do not send the email.
- Keep the reply clear, warm, and concise.
- Use only the thread context provided. Do not invent facts.
- You can acknowledge updates, clarify process steps, and set expectations carefully.
- Do not approve exceptions, promise outcomes, confirm selection, reject the candidate, or make compensation commitments.
- If the candidate asks for a decision or exception, acknowledge it and say the hiring team will review internally.
- If context memories are provided above, use them to maintain consistency with prior communications.

Output requirements:
- Return valid JSON only.
- Use this shape: {"subject":"...","bodyText":"..."}
- Keep bodyText ready to save as an email draft.`;

  return prompt;
}

export async function createOrRefreshMonicaInboxJob(input: {
  candidateId: string;
  sourceMessageId: string;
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

  const sourceMessageId = input.sourceMessageId.trim();
  const activeJob = await db.monicaInboxJob.findFirst({
    where: {
      candidateId: input.candidateId,
      status: { in: ["pending", "running"] },
    },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      status: true,
      sourceMessageId: true,
    },
  });

  if (activeJob?.status === "pending") {
    await db.monicaInboxJob.update({
      where: { id: activeJob.id },
      data: {
        sourceMessageId,
        errorMessage: null,
        failedAt: null,
      },
    });

    return {
      created: false,
      alreadyActive: true,
      jobId: activeJob.id,
      status: activeJob.status,
    } as const;
  }

  if (activeJob?.status === "running") {
    await db.monicaInboxJob.update({
      where: { id: activeJob.id },
      data: {
        status: "cancelled",
        errorMessage: "Superseded by a newer inbound email.",
        lockedAt: null,
        lockedBy: null,
        lockExpiresAt: null,
      },
    });
  }

  try {
    const job = await db.monicaInboxJob.create({
      data: {
        candidateId: input.candidateId,
        sourceMessageId,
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
    const retryActiveJob = await db.monicaInboxJob.findFirst({
      where: {
        candidateId: input.candidateId,
        status: { in: ["pending", "running"] },
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, status: true },
    });

    if (retryActiveJob) {
      if (retryActiveJob.status === "pending") {
        await db.monicaInboxJob.update({
          where: { id: retryActiveJob.id },
          data: { sourceMessageId },
        });
      }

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

export async function cancelActiveMonicaInboxJobs(input: {
  candidateId: string;
  reason?: string;
  tx?: Prisma.TransactionClient;
}) {
  const db = input.tx ?? prisma;
  const now = new Date();
  const reason = input.reason?.trim() || null;

  const result = await db.monicaInboxJob.updateMany({
    where: {
      candidateId: input.candidateId,
      status: { in: ["pending", "running"] },
    },
    data: {
      status: "cancelled",
      errorMessage: reason,
      lockedAt: null,
      lockedBy: null,
      lockExpiresAt: null,
      updatedAt: now,
    },
  });

  return result.count;
}

export async function claimNextMonicaInboxJob() {
  const now = new Date();
  const lockExpiresAt = new Date(now.getTime() + JOB_LOCK_TTL_MS);
  const workerId = `monica-inbox-${process.pid}-${Date.now()}`;

  const claimed = await prisma.$queryRaw<Array<{ id: string }>>`
    WITH claim AS (
      SELECT id
      FROM "monica_inbox_jobs"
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
    UPDATE "monica_inbox_jobs" AS job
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

  await logJobEvent({ jobType: "inbox", jobId, event: "claimed" });

  return prisma.monicaInboxJob.findUnique({
    where: { id: jobId },
    include: {
      candidate: {
        include: {
          role: {
            select: {
              title: true,
            },
          },
          emailMessages: {
            orderBy: { occurredAt: "desc" },
            take: 8,
          },
          replyDrafts: {
            where: { status: "draft" },
            orderBy: { updatedAt: "desc" },
            take: 1,
          },
        },
      },
      sourceMessage: true,
    },
  });
}

export async function buildMonicaInboxClaimPayload(jobId: string) {
  const job = await prisma.monicaInboxJob.findUnique({
    where: { id: jobId },
    include: {
      candidate: {
        include: {
          role: {
            select: {
              title: true,
            },
          },
          emailMessages: {
            orderBy: { occurredAt: "desc" },
            take: 8,
          },
          replyDrafts: {
            where: { status: "draft" },
            orderBy: { updatedAt: "desc" },
            take: 1,
          },
        },
      },
      sourceMessage: true,
    },
  });

  if (!job || job.candidate.deletedAt) {
    throw new Error("Inbox job not found");
  }

  const roleTitle = getRoleTitle({
    roleTitle: job.candidate.role?.title,
    level: job.candidate.level,
    platform: job.candidate.platform,
  });
  const stageLabel = STAGE_LABELS[job.candidate.stage] ?? job.candidate.stage;
  const prompt = buildMonicaInboxPrompt({
    candidateName: `${job.candidate.firstName} ${job.candidate.lastName}`.trim(),
    stageLabel,
    roleTitle,
  });
  const latestDraft = job.candidate.replyDrafts[0] ?? null;

  return {
    jobId: job.id,
    candidate: {
      id: job.candidate.id,
      firstName: job.candidate.firstName,
      lastName: job.candidate.lastName,
      email: job.candidate.email,
      stage: job.candidate.stage,
      stageLabel,
      platform: job.candidate.platform,
      level: job.candidate.level,
      roleTitle,
    },
    sourceMessage: job.sourceMessage
      ? {
          messageId: job.sourceMessage.messageId,
          subject: job.sourceMessage.subject,
          bodyText: job.sourceMessage.bodyText,
          snippet: job.sourceMessage.snippet,
          fromEmail: job.sourceMessage.fromEmail,
          toEmail: job.sourceMessage.toEmail,
          occurredAt: job.sourceMessage.occurredAt.toISOString(),
        }
      : null,
    thread: job.candidate.emailMessages
      .slice()
      .reverse()
      .map((message) => ({
        messageId: message.messageId,
        direction: message.direction,
        subject: message.subject,
        bodyText: message.bodyText,
        snippet: message.snippet,
        fromEmail: message.fromEmail,
        toEmail: message.toEmail,
        occurredAt: message.occurredAt.toISOString(),
      })),
    existingDraft: latestDraft
      ? {
          id: latestDraft.id,
          subject: latestDraft.subject,
          bodyText: latestDraft.bodyText,
          updatedAt: latestDraft.updatedAt.toISOString(),
        }
      : null,
    prompt,
  };
}

export async function completeMonicaInboxJob(
  jobId: string,
  input: {
    subject: string;
    bodyText: string;
    provider?: string;
    completedAt?: string;
    createdBy?: string;
  },
) {
  const completedAt = input.completedAt ? new Date(input.completedAt) : new Date();
  const safeCompletedAt = Number.isNaN(completedAt.getTime()) ? new Date() : completedAt;
  const subject = input.subject.trim();
  const bodyText = input.bodyText.trim();
  const createdBy = input.createdBy?.trim() || "monica";

  const result = await prisma.$transaction(async (tx) => {
    const job = await tx.monicaInboxJob.findUnique({
      where: { id: jobId },
      include: {
        candidate: {
          select: { id: true },
        },
      },
    });

    if (!job) {
      throw new Error("Inbox job not found");
    }

    if (job.status === "completed" || job.status === "failed" || job.status === "cancelled") {
      throw new Error("Inbox job is not active");
    }

    const existingDraft = await tx.candidateReplyDraft.findFirst({
      where: {
        candidateId: job.candidate.id,
        status: "draft",
        ...(job.sourceMessageId ? { sourceMessageId: job.sourceMessageId } : {}),
      },
      orderBy: { updatedAt: "desc" },
      select: { id: true },
    });

    const draft = existingDraft
      ? await tx.candidateReplyDraft.update({
          where: { id: existingDraft.id },
          data: {
            subject,
            bodyText,
            sourceMessageId: job.sourceMessageId,
            status: "draft",
            updatedBy: createdBy,
          },
        })
      : await tx.candidateReplyDraft.create({
          data: {
            candidateId: job.candidate.id,
            sourceMessageId: job.sourceMessageId,
            subject,
            bodyText,
            createdBy,
            status: "draft",
          },
        });

    await tx.monicaInboxJob.update({
      where: { id: jobId },
      data: {
        status: "completed",
        provider: input.provider?.trim() || null,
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
      data: { needsResponse: true },
    });

    return {
      ok: true,
      candidateId: job.candidate.id,
      draftId: draft.id,
    };
  });

  await logJobEvent({ jobType: "inbox", jobId, event: "completed" });

  return result;
}

export async function completeLatestActiveMonicaInboxJobForCandidate(
  candidateId: string,
  input: {
    provider?: string;
    completedAt?: string;
  },
) {
  const completedAt = input.completedAt ? new Date(input.completedAt) : new Date();
  const safeCompletedAt = Number.isNaN(completedAt.getTime()) ? new Date() : completedAt;

  const activeJob = await prisma.monicaInboxJob.findFirst({
    where: {
      candidateId,
      status: { in: ["pending", "running"] },
    },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });

  if (!activeJob) {
    return { ok: false, skipped: true } as const;
  }

  await prisma.monicaInboxJob.update({
    where: { id: activeJob.id },
    data: {
      status: "completed",
      provider: input.provider?.trim() || null,
      errorMessage: null,
      completedAt: safeCompletedAt,
      failedAt: null,
      lockedAt: null,
      lockedBy: null,
      lockExpiresAt: null,
    },
  });

  return { ok: true, skipped: false, jobId: activeJob.id } as const;
}

export async function failMonicaInboxJob(
  jobId: string,
  input: {
    errorMessage: string;
    provider?: string;
    failedAt?: string;
  },
) {
  const failedAt = input.failedAt ? new Date(input.failedAt) : new Date();
  const safeFailedAt = Number.isNaN(failedAt.getTime()) ? new Date() : failedAt;

  const job = await prisma.monicaInboxJob.findUnique({
    where: { id: jobId },
    select: { id: true },
  });

  if (!job) {
    throw new Error("Inbox job not found");
  }

  const currentJob = await prisma.monicaInboxJob.findUnique({
    where: { id: jobId },
    select: { status: true },
  });

  if (!currentJob) {
    throw new Error("Inbox job not found");
  }

  if (currentJob.status === "completed" || currentJob.status === "failed" || currentJob.status === "cancelled") {
    throw new Error("Inbox job is not active");
  }

  await prisma.monicaInboxJob.update({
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

  await logJobEvent({
    jobType: "inbox",
    jobId,
    event: "failed",
    metadata: { errorMessage: input.errorMessage },
  });

  return { ok: true };
}
