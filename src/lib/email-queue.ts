import { addSeconds } from "date-fns";

import { prisma } from "@/lib/db";
import { renderHiringEmail, sendRenderedHiringEmail } from "@/lib/email";
import { extractAndSavePolicyCommitments } from "@/lib/monica-policy";
import { recordToneFeedback } from "@/lib/monica-tone";

const AUTO_SEND_DELAY_SECONDS = 60;
const LOCK_TTL_MS = 4 * 60 * 1000;

// Deterministic notifications that should go out without human approval.
// Rejections are included because the human decision is the reject action itself;
// the email is a fixed template that adds no value as a separate approval step.
const AUTO_SEND_TEMPLATES = new Set([
  "application_received",
  "ai_interview_invite",
  "ai_interview_reminder",
  "ai_interview_expired",
  "ai_interview_restart_invite",
  "rejected_screening",
  "rejected_interview",
  "rejected_audit",
  "zia_call_invite",
  "founder_call_invite",
  "founder_call_2_invite",
  "technical_review_update",
  "background_verification_request",
  "background_verification_pending_candidate",
  "nda_audit_invite",
  "audit_assignment_invite",
  "audit_assignment_meta",
  "audit_assignment_google",
]);

type QueueOptions = {
  autoSend?: boolean;
  delaySeconds?: number;
};

export async function queueEmail(
  templateKey: string,
  candidateId: string,
  extraVars: Record<string, string> = {},
  options: QueueOptions = {},
) {
  const rendered = await renderHiringEmail(templateKey, candidateId, extraVars);

  const autoSend = options.autoSend ?? AUTO_SEND_TEMPLATES.has(templateKey);
  const scheduledFor = autoSend ? addSeconds(new Date(), options.delaySeconds ?? AUTO_SEND_DELAY_SECONDS) : null;

  return prisma.emailQueue.create({
    data: {
      candidateId,
      templateKey,
      toEmail: rendered.toEmail,
      subject: rendered.subject,
      bodyHtml: rendered.bodyHtml,
      status: "pending",
      autoSend,
      scheduledFor,
    },
  });
}

async function claimQueueItems(limit: number, workerId: string) {
  const now = new Date();
  const lockExpiresAt = new Date(now.getTime() + LOCK_TTL_MS);

  await prisma.emailQueue.updateMany({
    where: {
      lockExpiresAt: { lte: now },
      status: { in: ["pending", "approved"] },
    },
    data: {
      lockedAt: null,
      lockedBy: null,
      lockExpiresAt: null,
    },
  });

  const claimed = await prisma.$queryRaw<Array<{ id: string }>>`
    WITH claim AS (
      SELECT id
      FROM "email_queue"
      WHERE (
        "status" = 'approved'
        OR (
          "status" = 'pending'
          AND "autoSend" = true
          AND "scheduledFor" <= ${now}
        )
      )
      AND (
        "lockedAt" IS NULL
        OR "lockExpiresAt" IS NULL
        OR "lockExpiresAt" <= ${now}
      )
      ORDER BY "createdAt" ASC
      LIMIT ${limit}
      FOR UPDATE SKIP LOCKED
    )
    UPDATE "email_queue" AS q
    SET
      "lockedAt" = ${now},
      "lockedBy" = ${workerId},
      "lockExpiresAt" = ${lockExpiresAt}
    FROM claim
    WHERE q.id = claim.id
    RETURNING q.id
  `;

  if (claimed.length === 0) {
    return [];
  }

  const ids = claimed.map((item) => item.id);
  return prisma.emailQueue.findMany({
    where: {
      id: { in: ids },
      lockedBy: workerId,
    },
    orderBy: { createdAt: "asc" },
  });
}

export async function processQueue(limit = 30) {
  const workerId = `worker-${process.pid}-${Date.now()}`;
  const items = await claimQueueItems(limit, workerId);

  let sent = 0;
  let failed = 0;

  for (const item of items) {
    const result = await sendRenderedHiringEmail({
      candidateId: item.candidateId,
      templateKey: item.templateKey,
      toEmail: item.toEmail,
      subject: item.subject,
      bodyHtml: item.bodyHtml,
    });

    if (result.status === "sent") {
      sent += 1;
      await prisma.emailQueue.updateMany({
        where: { id: item.id, lockedBy: workerId },
        data: {
          status: "sent",
          sentAt: new Date(),
          errorMessage: null,
          lockedAt: null,
          lockedBy: null,
          lockExpiresAt: null,
        },
      });

      // Fire-and-forget: record tone feedback and extract policy commitments
      const sentCandidateId = item.candidateId;
      const sentBodyHtml = item.bodyHtml;
      setImmediate(() => {
        (async () => {
          try {
            const draft = await prisma.emailQueue.findFirst({
              where: {
                candidateId: sentCandidateId,
                status: "pending",
                autoSend: false,
              },
              orderBy: { createdAt: "desc" },
              select: { bodyHtml: true },
            });

            if (draft?.bodyHtml) {
              await recordToneFeedback(sentCandidateId, draft.bodyHtml, sentBodyHtml);
            }

            await extractAndSavePolicyCommitments(sentCandidateId, sentBodyHtml);
          } catch (err) {
            console.error("[email-queue] post-send hook failed", err);
          }
        })();
      });
    } else {
      failed += 1;
      await prisma.emailQueue.updateMany({
        where: { id: item.id, lockedBy: workerId },
        data: {
          status: "failed",
          errorMessage: result.errorMessage || "Email send failed",
          lockedAt: null,
          lockedBy: null,
          lockExpiresAt: null,
        },
      });
    }
  }

  return { processed: items.length, sent, failed };
}

export async function approveEmail(queueId: string, approvedBy: string) {
  const item = await prisma.emailQueue.findUnique({ where: { id: queueId } });
  if (!item) {
    throw new Error("Queue item not found");
  }
  if (item.status !== "pending") {
    throw new Error("Only pending emails can be approved");
  }
  if (item.autoSend) {
    throw new Error("Auto-send emails do not require approval");
  }

  return prisma.emailQueue.update({
    where: { id: queueId },
    data: {
      status: "approved",
      approvedBy,
      approvedAt: new Date(),
    },
  });
}

export async function cancelEmail(queueId: string, cancelledBy: string) {
  const item = await prisma.emailQueue.findUnique({ where: { id: queueId } });
  if (!item) {
    throw new Error("Queue item not found");
  }
  if (item.status !== "pending" && item.status !== "approved") {
    throw new Error("Only pending or approved emails can be cancelled");
  }

  return prisma.emailQueue.update({
    where: { id: queueId },
    data: {
      status: "cancelled",
      cancelledBy,
      cancelledAt: new Date(),
      lockedAt: null,
      lockedBy: null,
      lockExpiresAt: null,
    },
  });
}

export async function cancelPendingEmailsByTemplate(
  candidateId: string,
  templateKey: string,
  cancelledBy: string,
) {
  return prisma.emailQueue.updateMany({
    where: {
      candidateId,
      templateKey,
      status: { in: ["pending", "approved"] },
    },
    data: {
      status: "cancelled",
      cancelledBy,
      cancelledAt: new Date(),
      lockedAt: null,
      lockedBy: null,
      lockExpiresAt: null,
    },
  });
}

export async function getPendingManualCount() {
  return prisma.emailQueue.count({
    where: {
      status: "pending",
      autoSend: false,
    },
  });
}
