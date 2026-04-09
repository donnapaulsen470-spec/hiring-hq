import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { prisma } from "@/lib/db";
import { ingestCandidateMessages, normalizeEmail, type CandidateMessageInput } from "@/lib/candidate-messages";
import { getSetting } from "@/lib/settings";

const execFileAsync = promisify(execFile);
const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;

type GogThreadSummary = {
  id?: string | null;
};

type GogThreadSearchResponse = {
  threads?: GogThreadSummary[] | null;
};

type GogHeader = {
  name?: string | null;
  value?: string | null;
};

type GogPayload = {
  mimeType?: string | null;
  filename?: string | null;
  headers?: GogHeader[] | null;
  body?: {
    data?: string | null;
    attachmentId?: string | null;
    size?: number | null;
  } | null;
  parts?: GogPayload[] | null;
};

type GogThreadMessage = {
  id?: string | null;
  threadId?: string | null;
  snippet?: string | null;
  internalDate?: string | null;
  payload?: GogPayload | null;
};

type GogThreadDetail = {
  id?: string | null;
  messages?: GogThreadMessage[] | null;
  thread?: {
    id?: string | null;
    messages?: GogThreadMessage[] | null;
  } | null;
};

type RecoverCandidateMailboxMessagesInput = {
  accountEmail: string;
  knownThreadIds: Set<string>;
  searchStdout: string;
  loadThread: (threadId: string) => Promise<string>;
  ingestMessages: (messages: CandidateMessageInput[]) => Promise<{
    ingested: number;
    skipped: number;
    unresolved: Array<{ messageId: string; reason: string }>;
  }>;
};

export type CandidateMailboxAttachmentInput = {
  attachmentId: string;
  filename: string;
  mimeType: string;
  sizeBytes: number | null;
};

function gogEnv() {
  const keyringPassword = process.env.GOG_KEYRING_PASSWORD?.trim();
  if (!keyringPassword) {
    throw new Error("GOG_KEYRING_PASSWORD is missing");
  }

  return {
    env: {
      ...process.env,
      GOG_KEYRING_PASSWORD: keyringPassword,
    },
  };
}

function parseJson<T>(stdout: string): T | null {
  try {
    return JSON.parse(stdout) as T;
  } catch {
    return null;
  }
}

function decodeBase64Url(value: string | null | undefined) {
  if (!value) {
    return "";
  }

  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padding = normalized.length % 4 === 0 ? "" : "=".repeat(4 - (normalized.length % 4));
  return Buffer.from(normalized + padding, "base64").toString("utf8");
}

function stripHtml(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+\n/g, "\n")
    .replace(/\n\s+/g, "\n")
    .replace(/\s+/g, " ")
    .trim();
}

function extractHeader(payload: GogPayload | null | undefined, headerName: string) {
  const headers = Array.isArray(payload?.headers) ? payload?.headers : [];
  const header = headers.find((item) => item?.name?.toLowerCase() === headerName.toLowerCase());
  return header?.value?.trim() ?? "";
}

function extractEmails(value: string | null | undefined) {
  return Array.from(new Set((value?.match(EMAIL_PATTERN) ?? []).map((email) => email.toLowerCase())));
}

function collectBodies(payload: GogPayload | null | undefined) {
  const result: {
    bodyText: string;
    bodyHtml: string;
  } = {
    bodyText: "",
    bodyHtml: "",
  };

  const visit = (part: GogPayload | null | undefined) => {
    if (!part) {
      return;
    }

    if (Array.isArray(part.parts) && part.parts.length > 0) {
      for (const child of part.parts) {
        visit(child);
      }
    }

    const mimeType = (part.mimeType || "").toLowerCase();
    const data = decodeBase64Url(part.body?.data);

    if (!data) {
      return;
    }

    if (!result.bodyText && mimeType === "text/plain") {
      result.bodyText = data.trim();
    }

    if (!result.bodyHtml && mimeType === "text/html") {
      result.bodyHtml = data.trim();
    }
  };

  visit(payload);

  if (!result.bodyText && result.bodyHtml) {
    result.bodyText = stripHtml(result.bodyHtml);
  }

  return result;
}

function collectAttachments(payload: GogPayload | null | undefined) {
  const attachments: CandidateMailboxAttachmentInput[] = [];
  const seen = new Set<string>();

  const visit = (part: GogPayload | null | undefined) => {
    if (!part) {
      return;
    }

    if (Array.isArray(part.parts) && part.parts.length > 0) {
      for (const child of part.parts) {
        visit(child);
      }
    }

    const attachmentId = part.body?.attachmentId?.trim() ?? "";
    if (!attachmentId) {
      return;
    }

    const filename = (part.filename || attachmentId || "attachment").trim();
    const mimeType = (part.mimeType || "application/octet-stream").trim();
    const sizeBytes = Number.isFinite(part.body?.size ?? NaN) ? Number(part.body?.size) : null;
    const dedupeKey = `${attachmentId}:${filename}`;

    if (seen.has(dedupeKey)) {
      return;
    }

    seen.add(dedupeKey);
    attachments.push({
      attachmentId,
      filename,
      mimeType,
      sizeBytes,
    });
  };

  visit(payload);
  return attachments;
}

function parseOccurredAt(message: GogThreadMessage, payload: GogPayload | null | undefined) {
  const fromInternalDate = Number.parseInt(message.internalDate || "", 10);
  if (Number.isFinite(fromInternalDate) && fromInternalDate > 0) {
    return new Date(fromInternalDate);
  }

  const fromHeader = extractHeader(payload, "Date");
  const parsedHeaderDate = new Date(fromHeader);
  if (!Number.isNaN(parsedHeaderDate.getTime())) {
    return parsedHeaderDate;
  }

  return null;
}

export function extractCandidateMailboxThreadIds(stdout: string, knownThreadIds: Set<string>) {
  const parsed = parseJson<GogThreadSearchResponse>(stdout);
  const threads = Array.isArray(parsed?.threads) ? parsed?.threads : [];
  const matchedThreadIds = threads
    .map((thread) => thread.id?.trim() ?? "")
    .filter((threadId, index, array) => Boolean(threadId) && knownThreadIds.has(threadId) && array.indexOf(threadId) === index);

  return {
    scannedThreadCount: threads.length,
    matchedThreadIds,
  };
}

export function extractCandidateMailboxMessages(input: { stdout: string; accountEmail: string }) {
  const parsed = parseJson<GogThreadDetail>(input.stdout);
  const threadRecord = parsed?.thread ?? parsed;
  const threadId = threadRecord?.id?.trim() ?? parsed?.id?.trim() ?? "";
  const accountEmail = normalizeEmail(input.accountEmail);
  const messages = Array.isArray(threadRecord?.messages) ? threadRecord.messages : Array.isArray(parsed?.messages) ? parsed.messages : [];
  const normalizedMessages: CandidateMessageInput[] = [];

  for (const message of messages) {
    const payload = message.payload ?? null;
    const messageId = message.id?.trim() ?? "";
    const resolvedThreadId = message.threadId?.trim() || threadId;
    const subject = extractHeader(payload, "Subject");
    const fromEmail = normalizeEmail(extractEmails(extractHeader(payload, "From"))[0]);
    const recipientEmails = extractEmails(
      [extractHeader(payload, "To"), extractHeader(payload, "Cc"), extractHeader(payload, "Delivered-To")].filter(Boolean).join(", "),
    );
    const occurredAt = parseOccurredAt(message, payload);

    if (!messageId || !resolvedThreadId || !subject || !fromEmail || !occurredAt) {
      continue;
    }

    const isOutbound = fromEmail === accountEmail;
    const candidateEmail = isOutbound ? recipientEmails.find((email) => email !== accountEmail) ?? "" : fromEmail;
    const toEmail = isOutbound ? candidateEmail || recipientEmails[0] || accountEmail : recipientEmails[0] || accountEmail;
    const bodies = collectBodies(payload);
    const attachments = collectAttachments(payload);

    normalizedMessages.push({
      messageId,
      threadId: resolvedThreadId,
      direction: isOutbound ? "outbound" : "inbound",
      fromEmail,
      toEmail,
      candidateEmail,
      subject,
      snippet: message.snippet?.trim() || bodies.bodyText.slice(0, 220) || null,
      bodyText: bodies.bodyText || message.snippet?.trim() || null,
      bodyHtml: bodies.bodyHtml || null,
      attachments,
      occurredAt,
    });
  }

  return normalizedMessages;
}

export async function recoverCandidateMailboxMessages(input: RecoverCandidateMailboxMessagesInput) {
  const { scannedThreadCount, matchedThreadIds } = extractCandidateMailboxThreadIds(input.searchStdout, input.knownThreadIds);
  const collectedMessages: CandidateMessageInput[] = [];
  let loadedThreadCount = 0;

  for (const threadId of matchedThreadIds) {
    const threadStdout = await input.loadThread(threadId);
    const parsedMessages = extractCandidateMailboxMessages({
      stdout: threadStdout,
      accountEmail: input.accountEmail,
    });

    if (parsedMessages.length > 0) {
      collectedMessages.push(...parsedMessages);
    }

    loadedThreadCount += 1;
  }

  const ingestion = await input.ingestMessages(collectedMessages);

  return {
    scannedThreadCount,
    matchedThreadCount: matchedThreadIds.length,
    loadedThreadCount,
    ...ingestion,
  };
}

function isTrackedThreadId(value: string | null | undefined) {
  const threadId = value?.trim() ?? "";
  return Boolean(threadId) && !threadId.startsWith("local-") && !threadId.startsWith("thread-");
}

async function loadKnownCandidateThreadIds() {
  const [candidateThreads, messageThreads] = await Promise.all([
    prisma.candidate.findMany({
      where: {
        deletedAt: null,
        emailThreadId: { not: null },
      },
      select: {
        emailThreadId: true,
      },
    }),
    prisma.candidateEmailMessage.findMany({
      select: {
        threadId: true,
      },
      distinct: ["threadId"],
    }),
  ]);

  const knownThreadIds = new Set<string>();

  for (const row of candidateThreads) {
    if (isTrackedThreadId(row.emailThreadId)) {
      knownThreadIds.add(row.emailThreadId!.trim());
    }
  }

  for (const row of messageThreads) {
    if (isTrackedThreadId(row.threadId)) {
      knownThreadIds.add(row.threadId.trim());
    }
  }

  return knownThreadIds;
}

export async function runCandidateMailboxRecovery() {
  const account = normalizeEmail(await getSetting("monica_email_account", "hiring@example.com"));
  const knownThreadIds = await loadKnownCandidateThreadIds();

  if (knownThreadIds.size === 0) {
    return {
      account,
      scannedThreadCount: 0,
      matchedThreadCount: 0,
      loadedThreadCount: 0,
      ingested: 0,
      skipped: 0,
      unresolved: [] as Array<{ messageId: string; reason: string }>,
    };
  }

  const { stdout: searchStdout } = await execFileAsync(
    "gog",
    [
      "gmail",
      "search",
      "--account",
      account,
      "--json",
      "--max=100",
      "newer_than:30d",
    ],
    gogEnv(),
  );

  const result = await recoverCandidateMailboxMessages({
    accountEmail: account,
    knownThreadIds,
    searchStdout,
    loadThread: async (threadId) => {
      const { stdout } = await execFileAsync(
        "gog",
        [
          "gmail",
          "thread",
          "get",
          threadId,
          "--account",
          account,
          "--json",
        ],
        gogEnv(),
      );
      return stdout;
    },
    ingestMessages: async (messages) => ingestCandidateMessages(messages),
  });

  return {
    account,
    ...result,
  };
}
