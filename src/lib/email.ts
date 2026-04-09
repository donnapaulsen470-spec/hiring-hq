import { execFile } from "node:child_process";
import { promisify } from "node:util";

import { prisma } from "@/lib/db";
import { cancelActiveMonicaInboxJobs } from "@/lib/monica-inbox";
import { buildNdaLinkFromToken } from "@/lib/nda";
import { getSetting } from "@/lib/settings";
import { PUBLIC_STATUS_LINK_FOOTER_TEMPLATE_KEYS } from "@/lib/constants";
import {
  buildPublicStatusToken,
  getPublicStatusLinkFromToken,
} from "@/lib/public-status";
import { formatDateIST, formatDateTimeIST } from "@/lib/utils";

const execFileAsync = promisify(execFile);

export type RenderedHiringEmail = {
  candidateId: string;
  templateKey: string;
  toEmail: string;
  subject: string;
  bodyHtml: string;
};

type RenderHiringEmailOptions = {
  toEmail?: string;
};

type SendRenderedHiringEmailOptions = {
  trackCandidateThread?: boolean;
};

type UserInviteEmailInput = {
  toEmail: string;
  name: string;
  setPasswordLink: string;
  expiresAt: Date;
};

type SendManualCandidateReplyInput = {
  candidateId: string;
  subject: string;
  bodyText: string;
  bodyHtml?: string;
  sentBy: string;
};

type GogSendResponse = {
  messageId: string;
  threadId: string;
};

function replaceTemplateVariables(template: string, variables: Record<string, string>) {
  return template.replace(/{{\s*([\w]+)\s*}}/g, (_match, key: string) => variables[key] ?? "");
}

function htmlFromText(text: string) {
  const escaped = text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");

  return `<p>${escaped.replace(/\n/g, "<br/>")}</p>`;
}

function plainTextFromHtml(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function parseGogSendOutput(stdout: string): GogSendResponse {
  console.log("[email] gog send raw:", stdout.slice(0, 500));

  try {
    const parsed = JSON.parse(stdout) as Record<string, unknown>;
    const threadId =
      (typeof parsed.threadId === "string" && parsed.threadId) ||
      (typeof parsed.thread_id === "string" && parsed.thread_id) ||
      (typeof parsed["thread"] === "object" &&
      parsed["thread"] &&
      typeof (parsed["thread"] as Record<string, unknown>).id === "string"
        ? ((parsed["thread"] as Record<string, unknown>).id as string)
        : "");

    const messageId =
      (typeof parsed.messageId === "string" && parsed.messageId) ||
      (typeof parsed.id === "string" && parsed.id) ||
      (typeof parsed["message"] === "object" &&
      parsed["message"] &&
      typeof (parsed["message"] as Record<string, unknown>).id === "string"
        ? ((parsed["message"] as Record<string, unknown>).id as string)
        : "");

    return {
      threadId,
      messageId,
    };
  } catch {
    return {
      threadId: "",
      messageId: "",
    };
  }
}

function normalizeReplySubject(subject: string) {
  const trimmed = subject.trim();

  if (!trimmed) {
    return "Re: Hiring HQ hiring update";
  }

  return /^re\s*:/i.test(trimmed) ? trimmed : `Re: ${trimmed}`;
}

export function getThreadedHiringEmailSubject(input: {
  currentSubject: string;
  existingThreadId: string | null;
  firstThreadSubject?: string | null;
}) {
  if (!input.existingThreadId) {
    return input.currentSubject;
  }

  return normalizeReplySubject(input.firstThreadSubject ?? input.currentSubject);
}

export function getManualCandidateReplySubject(input: {
  draftSubject: string;
  existingThreadId: string | null;
  firstThreadSubject?: string | null;
}) {
  return getThreadedHiringEmailSubject({
    currentSubject: input.draftSubject,
    existingThreadId: input.existingThreadId,
    firstThreadSubject: input.firstThreadSubject,
  });
}

async function resolveHiringEmailSubject(input: {
  candidateId: string;
  currentSubject: string;
  existingThreadId: string | null;
}) {
  if (!input.existingThreadId) {
    return input.currentSubject;
  }

  const firstLoggedEmail = await prisma.emailLog.findFirst({
    where: {
      candidateId: input.candidateId,
    },
    orderBy: {
      sentAt: "asc",
    },
    select: {
      subject: true,
    },
  });

  return getThreadedHiringEmailSubject({
    currentSubject: input.currentSubject,
    existingThreadId: input.existingThreadId,
    firstThreadSubject: firstLoggedEmail?.subject,
  });
}

function parseThreadIdFromGogMessage(stdout: string): string {
  try {
    const parsed = JSON.parse(stdout) as Record<string, unknown>;

    return (
      (typeof parsed.threadId === "string" && parsed.threadId) ||
      (typeof parsed.thread_id === "string" && parsed.thread_id) ||
      (typeof parsed["thread"] === "object" &&
      parsed["thread"] &&
      typeof (parsed["thread"] as Record<string, unknown>).id === "string"
        ? ((parsed["thread"] as Record<string, unknown>).id as string)
        : "") ||
      (typeof parsed["message"] === "object" &&
      parsed["message"] &&
      typeof (parsed["message"] as Record<string, unknown>).threadId === "string"
        ? ((parsed["message"] as Record<string, unknown>).threadId as string)
        : "")
    );
  } catch {
    return "";
  }
}

async function recoverThreadId(account: string, messageId: string) {
  const normalizedMessageId = messageId.trim();
  if (!normalizedMessageId) {
    return "";
  }

  try {
    const { stdout } = await execFileAsync("gog", [
      "gmail",
      "get",
      normalizedMessageId,
      "--account",
      account,
      "--json",
    ]);

    const threadId = parseThreadIdFromGogMessage(stdout);
    if (threadId) {
      console.log(`[email] recovered thread id for message ${normalizedMessageId}: ${threadId}`);
    }

    return threadId;
  } catch (error) {
    console.error(`[email] failed to recover thread id for message ${normalizedMessageId}`, error);
    return "";
  }
}

function parseRecipientList(value: string, exclude: string[] = []) {
  const excludeSet = new Set(exclude.map((item) => item.trim().toLowerCase()).filter(Boolean));

  return Array.from(
    new Set(
      value
        .split(",")
        .map((item) => item.trim().toLowerCase())
        .filter((item) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(item) && !excludeSet.has(item)),
    ),
  );
}

export function shouldAppendPublicStatusFooter(templateKey: string) {
  return PUBLIC_STATUS_LINK_FOOTER_TEMPLATE_KEYS.has(templateKey);
}

export function buildPublicStatusFooter(publicStatusLink: string) {
  return `<p>Track your application status here: <a href='${publicStatusLink}'>${publicStatusLink}</a></p>`;
}

async function sendGmail(input: {
  account: string;
  toEmail: string;
  subject: string;
  bodyHtml: string;
  ccEmails?: string[];
  threadId?: string | null;
  replyToMessageId?: string | null;
}) {
  const args = buildGogSendArgs(input);
  const { stdout } = await execFileAsync("gog", args);
  return parseGogSendOutput(stdout);
}

export function buildGogSendArgs(input: {
  account: string;
  toEmail: string;
  subject: string;
  bodyHtml: string;
  ccEmails?: string[];
  threadId?: string | null;
  replyToMessageId?: string | null;
}) {
  const args = [
    "gmail",
    "send",
    "--account",
    input.account,
    "--to",
    input.toEmail,
    "--subject",
    input.subject,
    "--body-html",
    input.bodyHtml,
    "--json",
  ];

  if (input.ccEmails && input.ccEmails.length > 0) {
    args.push("--cc", input.ccEmails.join(","));
  }

  if (input.replyToMessageId) {
    args.push("--reply-to-message-id", input.replyToMessageId);
  }

  if (input.threadId && !input.replyToMessageId) {
    args.push("--thread-id", input.threadId);
  }

  return args;
}

async function buildCandidateVars(candidateId: string, extraVars: Record<string, string>) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    include: {
      role: {
        select: {
          title: true,
        },
      },
      ndaRecord: {
        select: {
          token: true,
          tokenUsedAt: true,
        },
      },
    },
  });
  if (!candidate || candidate.deletedAt) {
    throw new Error("Candidate not found");
  }

  const levelLabel = candidate.level === "senior" ? "Senior" : "Junior";
  const platformLabel =
    candidate.platform === "meta" ? "Meta Ads" : candidate.platform === "google" ? "Google Ads" : "Meta and Google Ads";

  const ziaName = await getSetting("zia_name", "HR Team");
  const defaultRoleTitle = `${levelLabel} Media Buyer - ${platformLabel}`;
  const roleTitle = candidate.role?.title ?? defaultRoleTitle;
  const ndaLink =
    candidate.ndaRecord && !candidate.ndaRecord.tokenUsedAt && candidate.ndaRecord.token
      ? buildNdaLinkFromToken(candidate.ndaRecord.token)
      : "";
  const publicStatusLink =
    candidate.publicStatusTokenHash && !candidate.publicStatusTokenRevokedAt
      ? getPublicStatusLinkFromToken(buildPublicStatusToken(candidate.id, candidate.publicStatusTokenVersion))
      : "";

  const offerDetailsRaw =
    candidate.offerDetails && typeof candidate.offerDetails === "object"
      ? (candidate.offerDetails as Record<string, unknown>)
      : null;

  const designation = typeof offerDetailsRaw?.designation === "string" ? offerDetailsRaw.designation : "";
  const initialCtcInr = typeof offerDetailsRaw?.initialCtcInr === "string" ? offerDetailsRaw.initialCtcInr : "";
  const dateOfJoining = typeof offerDetailsRaw?.dateOfJoining === "string" ? offerDetailsRaw.dateOfJoining : "";
  const workLocationMode = offerDetailsRaw?.workLocationMode === "hybrid" ? "hybrid" : offerDetailsRaw?.workLocationMode === "in_office" ? "in_office" : "";
  const workLocationModeLabel = workLocationMode === "hybrid" ? "Hybrid" : workLocationMode === "in_office" ? "In-office" : "";

  return {
    candidate,
    vars: {
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      fullName: `${candidate.firstName} ${candidate.lastName}`,
      email: candidate.email,
      phone: candidate.phone,
      platform: platformLabel,
      level: candidate.level,
      roleTitle,
      interviewLink: candidate.interviewLink ?? "",
      auditBrand: candidate.auditBrand ?? "",
      auditBrandUrl: ((candidate as Record<string, unknown>).auditBrandUrl as string) ?? "",
      auditDeadline: candidate.auditDeadline ? formatDateIST(candidate.auditDeadline) : "",
      ndaLink,
      ziaName,
      ziaCallLink: candidate.ziaCallLink ?? "",
      callScheduleLink: "",
      interviewerName: "",
      interviewerRole: "",
      meetLink: "",
      callDate: "",
      backgroundVerificationLink: "",
      publicStatusLink,
      referenceCheckLink: "",
      referenceName: "",
      referenceDueDate: "",
      designation,
      initialCtcInr,
      dateOfJoining,
      workLocationMode,
      workLocationModeLabel,
      ...extraVars,
    },
  };
}

export async function renderHiringEmail(
  templateKey: string,
  candidateId: string,
  extraVars: Record<string, string> = {},
  options: RenderHiringEmailOptions = {},
): Promise<RenderedHiringEmail> {
  const template = await prisma.emailTemplate.findUnique({ where: { templateKey } });
  if (!template) {
    throw new Error(`Template not found: ${templateKey}`);
  }

  const { candidate, vars } = await buildCandidateVars(candidateId, extraVars);
  const subject = replaceTemplateVariables(template.subject, vars);
  let bodyHtml = replaceTemplateVariables(template.bodyHtml, vars);

  if (templateKey === "nda_audit_invite" && vars.ndaLink && !bodyHtml.includes(vars.ndaLink)) {
    bodyHtml = `${bodyHtml}<p>Please accept NDA here: <a href='${vars.ndaLink}'>${vars.ndaLink}</a></p>`;
  }
  if (
    (templateKey === "zia_call_invite" || templateKey === "founder_call_invite" || templateKey === "founder_call_2_invite") &&
    vars.callScheduleLink &&
    !bodyHtml.includes(vars.callScheduleLink)
  ) {
    bodyHtml = `${bodyHtml}<p>Book your call slot here: <a href='${vars.callScheduleLink}'>${vars.callScheduleLink}</a></p>`;
  }
  if (shouldAppendPublicStatusFooter(templateKey) && vars.publicStatusLink && !bodyHtml.includes(vars.publicStatusLink)) {
    bodyHtml = `${bodyHtml}${buildPublicStatusFooter(vars.publicStatusLink)}`;
  }

  return {
    candidateId,
    templateKey,
    toEmail: options.toEmail ?? candidate.email,
    subject,
    bodyHtml,
  };
}

export async function sendRenderedHiringEmail(payload: RenderedHiringEmail, options: SendRenderedHiringEmailOptions = {}) {
  const account = await getSetting("monica_email_account", "hiring@example.com");
  const ccSetting = await getSetting("hiring_email_cc", "");
  const ccEmails = parseRecipientList(ccSetting, [payload.toEmail]);
  const candidate = await prisma.candidate.findUnique({ where: { id: payload.candidateId } });
  if (candidate?.deletedAt) {
    return { status: "failed" as const, errorMessage: "Candidate deleted", threadId: "", messageId: "" };
  }
  const existingThreadId =
    candidate?.emailThreadId && !candidate.emailThreadId.startsWith("thread-") && !candidate.emailThreadId.startsWith("local-")
      ? candidate.emailThreadId
      : null;
  const trackCandidateThread =
    options.trackCandidateThread ?? Boolean(candidate && payload.toEmail.trim().toLowerCase() === candidate.email.trim().toLowerCase());
  const subject = await resolveHiringEmailSubject({
    candidateId: payload.candidateId,
    currentSubject: payload.subject,
    existingThreadId: trackCandidateThread ? existingThreadId : null,
  });

  let status: "sent" | "failed" = "sent";
  let errorMessage = "";
  let sendMeta: GogSendResponse = { messageId: "", threadId: "" };

  try {
    sendMeta = await sendGmail({
      account,
      toEmail: payload.toEmail,
      subject,
      bodyHtml: payload.bodyHtml,
      ccEmails,
      threadId: trackCandidateThread ? existingThreadId : null,
      replyToMessageId: trackCandidateThread ? candidate?.lastInboundMessageId : null,
    });

    if (!sendMeta.threadId && sendMeta.messageId) {
      const recoveredThreadId = await recoverThreadId(account, sendMeta.messageId);
      if (recoveredThreadId) {
        sendMeta = {
          ...sendMeta,
          threadId: recoveredThreadId,
        };
      }
    }
  } catch (error) {
    status = "failed";
    errorMessage = error instanceof Error ? error.message : "Email send failed";
  }

  await prisma.emailLog.create({
    data: {
      candidateId: payload.candidateId,
      templateKey: payload.templateKey,
      toEmail: payload.toEmail,
      subject,
      status,
      errorMessage: errorMessage || null,
    },
  });

  if (status === "sent" && candidate && trackCandidateThread) {
    const occurredAt = new Date();
    const resolvedThreadId = sendMeta.threadId || existingThreadId || "";
    const threadDriftDetected = Boolean(existingThreadId && sendMeta.threadId && sendMeta.threadId !== existingThreadId);
    const threadId = resolvedThreadId || `local-${candidate.id}`;
    const messageId = sendMeta.messageId || `${payload.templateKey}-${occurredAt.getTime()}-${Math.random().toString(36).slice(2, 8)}`;

    await prisma.$transaction(async (tx) => {
      await tx.candidate.update({
        where: { id: candidate.id },
        data: {
          ...(resolvedThreadId ? { emailThreadId: resolvedThreadId } : {}),
          needsResponse: false,
        },
      });

      if (threadDriftDetected) {
        await tx.stageHistory.create({
          data: {
            candidateId: candidate.id,
            fromStage: candidate.stage,
            toStage: candidate.stage,
            changedBy: "monica",
            reason: "Email thread drift detected. Expected " + existingThreadId + ", received " + sendMeta.threadId + ".",
          },
        });
      }

      await tx.candidateEmailMessage.upsert({
        where: { messageId },
        update: {
          candidateId: candidate.id,
          threadId,
          direction: "outbound",
          fromEmail: account,
          toEmail: payload.toEmail,
          subject,
          snippet: plainTextFromHtml(payload.bodyHtml).slice(0, 220),
          bodyText: plainTextFromHtml(payload.bodyHtml),
          bodyHtml: payload.bodyHtml,
          occurredAt,
        },
        create: {
          candidateId: candidate.id,
          threadId,
          messageId,
          direction: "outbound",
          fromEmail: account,
          toEmail: payload.toEmail,
          subject,
          snippet: plainTextFromHtml(payload.bodyHtml).slice(0, 220),
          bodyText: plainTextFromHtml(payload.bodyHtml),
          bodyHtml: payload.bodyHtml,
          occurredAt,
        },
      });
    });
  }

  return { status, errorMessage, threadId: sendMeta.threadId, messageId: sendMeta.messageId };
}

export async function sendHiringEmail(
  templateKey: string,
  candidateId: string,
  extraVars: Record<string, string> = {},
) {
  const rendered = await renderHiringEmail(templateKey, candidateId, extraVars);
  return sendRenderedHiringEmail(rendered);
}

export async function sendHiringEmailToRecipient(
  templateKey: string,
  candidateId: string,
  toEmail: string,
  extraVars: Record<string, string> = {},
) {
  const rendered = await renderHiringEmail(templateKey, candidateId, extraVars, { toEmail });
  return sendRenderedHiringEmail(rendered, { trackCandidateThread: false });
}

export async function sendManualCandidateReply(input: SendManualCandidateReplyInput) {
  const candidate = await prisma.candidate.findUnique({ where: { id: input.candidateId } });
  if (!candidate || candidate.deletedAt) {
    throw new Error("Candidate not found");
  }

  const account = await getSetting("monica_email_account", "hiring@example.com");
  const ccSetting = await getSetting("hiring_email_cc", "");
  const ccEmails = parseRecipientList(ccSetting, [candidate.email]);
  const bodyText = input.bodyText.trim();
  const bodyHtml = (input.bodyHtml && input.bodyHtml.trim()) || htmlFromText(bodyText);
  const rawSubject = input.subject.trim();
  let loggedSubject = rawSubject;
  const existingThreadId =
    candidate.emailThreadId && !candidate.emailThreadId.startsWith("thread-") && !candidate.emailThreadId.startsWith("local-")
      ? candidate.emailThreadId
      : null;
  const firstLoggedEmail = existingThreadId
    ? await prisma.emailLog.findFirst({
        where: {
          candidateId: candidate.id,
        },
        orderBy: {
          sentAt: "asc",
        },
        select: {
          subject: true,
        },
      })
    : null;
  const normalizedSubject = getManualCandidateReplySubject({
    draftSubject: rawSubject,
    existingThreadId,
    firstThreadSubject: firstLoggedEmail?.subject,
  });
  loggedSubject = normalizedSubject;

  try {
    let result = await sendGmail({
      account,
      toEmail: candidate.email,
      subject: normalizedSubject,
      bodyHtml,
      ccEmails,
      threadId: existingThreadId,
      replyToMessageId: candidate.lastInboundMessageId,
    });

    if (!result.threadId && result.messageId) {
      const recoveredThreadId = await recoverThreadId(account, result.messageId);
      if (recoveredThreadId) {
        result = {
          ...result,
          threadId: recoveredThreadId,
        };
      }
    }

    const occurredAt = new Date();
    const resolvedThreadId = result.threadId || existingThreadId || "";
    const threadDriftDetected = Boolean(existingThreadId && result.threadId && result.threadId !== existingThreadId);
    const threadId = resolvedThreadId || `local-${candidate.id}`;
    const messageId = result.messageId || `manual-${occurredAt.getTime()}-${Math.random().toString(36).slice(2, 8)}`;

    await prisma.$transaction(async (tx) => {
      await tx.emailLog.create({
        data: {
          candidateId: candidate.id,
          templateKey: "manual_reply",
          toEmail: candidate.email,
          subject: normalizedSubject,
          status: "sent",
        },
      });

      await tx.candidate.update({
        where: { id: candidate.id },
        data: {
          ...(resolvedThreadId ? { emailThreadId: resolvedThreadId } : {}),
          needsResponse: false,
        },
      });

      await cancelActiveMonicaInboxJobs({
        candidateId: candidate.id,
        reason: "A manual reply was sent from Hiring HQ.",
        tx,
      });

      if (threadDriftDetected) {
        await tx.stageHistory.create({
          data: {
            candidateId: candidate.id,
            fromStage: candidate.stage,
            toStage: candidate.stage,
            changedBy: input.sentBy,
            reason: "Manual reply thread drift detected. Expected " + existingThreadId + ", received " + result.threadId + ".",
          },
        });
      }

      await tx.candidateEmailMessage.upsert({
        where: { messageId },
        update: {
          candidateId: candidate.id,
          threadId,
          direction: "outbound",
          fromEmail: account,
          toEmail: candidate.email,
          subject: normalizedSubject,
          snippet: bodyText.slice(0, 220),
          bodyText,
          bodyHtml,
          occurredAt,
        },
        create: {
          candidateId: candidate.id,
          threadId,
          messageId,
          direction: "outbound",
          fromEmail: account,
          toEmail: candidate.email,
          subject: normalizedSubject,
          snippet: bodyText.slice(0, 220),
          bodyText,
          bodyHtml,
          occurredAt,
        },
      });

      await tx.candidateReplyDraft.updateMany({
        where: {
          candidateId: candidate.id,
          status: "draft",
          bodyText,
          OR: [{ subject: rawSubject }, { subject: normalizedSubject }],
        },
        data: {
          status: "sent",
          sentAt: occurredAt,
          updatedBy: input.sentBy,
        },
      });
    });

    return {
      ok: true,
      threadId,
      messageId,
    };
  } catch (error) {
    await prisma.emailLog.create({
      data: {
        candidateId: candidate.id,
        templateKey: "manual_reply",
        toEmail: candidate.email,
        subject: loggedSubject,
        status: "failed",
        errorMessage: error instanceof Error ? error.message : "Reply send failed",
      },
    }).catch(() => {});

    throw error;
  }
}

export async function sendUserInviteEmail(input: UserInviteEmailInput) {
  const account = await getSetting("monica_email_account", "hiring@example.com");
  const expiryLabel = formatDateTimeIST(input.expiresAt);

  const subject = "Set your password for Hiring HQ";
  const bodyHtml = `<p>Hi ${input.name},</p>
<p>You have been invited to Hiring HQ.</p>
<p>Click here to set your password: <a href="${input.setPasswordLink}">${input.setPasswordLink}</a></p>
<p>This link expires in 48 hours (${expiryLabel}).</p>
<p>Hiring HQ Hiring Team</p>`;

  const ccSetting = await getSetting("hiring_email_cc", "");
  const ccEmails = parseRecipientList(ccSetting, [input.toEmail]);

  let status: "sent" | "failed" = "sent";
  let errorMessage = "";

  try {
    await sendGmail({
      account,
      toEmail: input.toEmail,
      subject,
      bodyHtml,
      ccEmails,
    });
  } catch (error) {
    status = "failed";
    errorMessage = error instanceof Error ? error.message : "Invite email send failed";
  }

  return { status, errorMessage };
}
