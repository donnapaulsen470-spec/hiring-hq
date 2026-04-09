import { prisma } from "@/lib/db";
import { buildCandidateEmailAttachmentStoragePath } from "@/lib/candidate-email-attachments";
import { cancelActiveMonicaInboxJobs, createOrRefreshMonicaInboxJob } from "@/lib/monica-inbox";
import type { CandidateMailboxAttachmentInput } from "@/lib/candidate-mailbox";

export type CandidateMessageInput = {
  candidateId?: string | null;
  messageId: string;
  threadId: string;
  direction: "inbound" | "outbound";
  fromEmail: string;
  toEmail: string;
  candidateEmail?: string | null;
  subject: string;
  snippet?: string | null;
  bodyText?: string | null;
  bodyHtml?: string | null;
  attachments?: CandidateMailboxAttachmentInput[];
  occurredAt: string | Date;
};

type CandidateMessageStore = Pick<typeof prisma, "candidate" | "candidateEmailMessage" | "candidateEmailAttachment">;

export function normalizeEmail(value: string | undefined) {
  return (value || "").trim().toLowerCase();
}

async function resolveCandidateId(input: CandidateMessageInput, store: CandidateMessageStore) {
  if (input.candidateId) {
    const explicit = await store.candidate.findFirst({
      where: {
        id: input.candidateId,
        deletedAt: null,
      },
      select: { id: true },
    });
    return explicit?.id ?? null;
  }

  const threadId = input.threadId.trim();
  if (threadId) {
    const byLoggedThread = await store.candidateEmailMessage.findFirst({
      where: {
        threadId,
        candidate: {
          deletedAt: null,
        },
      },
      orderBy: [{ occurredAt: "desc" }],
      select: {
        candidateId: true,
      },
    });

    if (byLoggedThread) {
      return byLoggedThread.candidateId;
    }

    const byCandidateThread = await store.candidate.findFirst({
      where: {
        emailThreadId: threadId,
        deletedAt: null,
      },
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      select: { id: true },
    });

    if (byCandidateThread) {
      return byCandidateThread.id;
    }
  }

  const counterparty = input.direction === "inbound" ? normalizeEmail(input.fromEmail) : normalizeEmail(input.toEmail);
  const candidateEmail = normalizeEmail(input.candidateEmail ?? undefined) || counterparty;

  if (!candidateEmail) {
    return null;
  }

  const activeByEmail = await store.candidate.findFirst({
    where: {
      email: candidateEmail,
      stage: { notIn: ["hired", "rejected"] },
      deletedAt: null,
    },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    select: { id: true },
  });

  if (activeByEmail) {
    return activeByEmail.id;
  }

  const latestByEmail = await store.candidate.findFirst({
    where: {
      email: candidateEmail,
      deletedAt: null,
    },
    orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
    select: { id: true },
  });

  return latestByEmail?.id ?? null;
}

export async function ingestCandidateMessages(
  messages: CandidateMessageInput[],
  store: CandidateMessageStore = prisma,
) {
  const orderedMessages = [...messages].sort((left, right) => {
    const leftTime = left.occurredAt instanceof Date ? left.occurredAt.getTime() : new Date(left.occurredAt).getTime();
    const rightTime = right.occurredAt instanceof Date ? right.occurredAt.getTime() : new Date(right.occurredAt).getTime();
    return leftTime - rightTime;
  });
  let ingested = 0;
  let skipped = 0;
  const unresolved: Array<{ messageId: string; reason: string }> = [];

  for (const item of orderedMessages) {
    const occurredAt = item.occurredAt instanceof Date ? item.occurredAt : new Date(item.occurredAt);
    if (Number.isNaN(occurredAt.getTime())) {
      skipped += 1;
      unresolved.push({ messageId: item.messageId, reason: "Invalid occurredAt" });
      continue;
    }

    const candidateId = await resolveCandidateId(item, store);
    if (!candidateId) {
      skipped += 1;
      unresolved.push({ messageId: item.messageId, reason: "Candidate not resolved" });
      continue;
    }

    await store.candidateEmailMessage.upsert({
      where: { messageId: item.messageId },
      update: {
        candidateId,
        threadId: item.threadId.trim(),
        direction: item.direction,
        fromEmail: normalizeEmail(item.fromEmail),
        toEmail: normalizeEmail(item.toEmail),
        subject: item.subject.trim(),
        snippet: item.snippet?.trim() || null,
        bodyText: item.bodyText?.trim() || null,
        bodyHtml: item.bodyHtml?.trim() || null,
        occurredAt,
      },
      create: {
        candidateId,
        messageId: item.messageId,
        threadId: item.threadId.trim(),
        direction: item.direction,
        fromEmail: normalizeEmail(item.fromEmail),
        toEmail: normalizeEmail(item.toEmail),
        subject: item.subject.trim(),
        snippet: item.snippet?.trim() || null,
        bodyText: item.bodyText?.trim() || null,
        bodyHtml: item.bodyHtml?.trim() || null,
        occurredAt,
      },
    });

    for (const attachment of item.attachments ?? []) {
      const storagePath = buildCandidateEmailAttachmentStoragePath({
        candidateId,
        messageId: item.messageId.trim(),
        attachmentId: attachment.attachmentId,
        filename: attachment.filename,
      });

      await store.candidateEmailAttachment.upsert({
        where: {
          messageId_attachmentId: {
            messageId: item.messageId.trim(),
            attachmentId: attachment.attachmentId,
          },
        },
        update: {
          candidateId,
          filename: attachment.filename.trim(),
          mimeType: attachment.mimeType.trim(),
          sizeBytes: attachment.sizeBytes,
          storagePath,
        },
        create: {
          candidateId,
          messageId: item.messageId.trim(),
          attachmentId: attachment.attachmentId,
          filename: attachment.filename.trim(),
          mimeType: attachment.mimeType.trim(),
          sizeBytes: attachment.sizeBytes,
          storagePath,
        },
      });
    }

    await store.candidate.updateMany({
      where: { id: candidateId, deletedAt: null },
      data: {
        emailThreadId: item.threadId.trim(),
        ...(item.direction === "inbound"
          ? {
              lastInboundMessageAt: occurredAt,
              lastInboundMessageId: item.messageId,
              needsResponse: true,
            }
          : {
              needsResponse: false,
            }),
      },
    });

    if (item.direction === "inbound") {
      await createOrRefreshMonicaInboxJob({
        candidateId,
        sourceMessageId: item.messageId,
      });
    } else {
      await cancelActiveMonicaInboxJobs({
        candidateId,
        reason: "Candidate thread already has an outbound reply.",
      });
    }

    ingested += 1;
  }

  return {
    ingested,
    skipped,
    unresolved,
  };
}
