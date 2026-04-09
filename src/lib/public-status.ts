import { createHmac } from "node:crypto";

import { prisma } from "@/lib/db";
import { buildBackgroundVerificationLinkFromToken } from "@/lib/background-verification";
import { buildNdaLinkFromToken } from "@/lib/nda";

const DEFAULT_APP_URL = "https://localhost:3001";
const PUBLIC_STATUS_TOKEN_PREFIX = "pst";
const PUBLIC_STATUS_TOKEN_PURPOSE = "candidate-public-status";
export const PUBLIC_STATUS_TOKEN_COOKIE = "candidate_public_status_token";
export const PUBLIC_STATUS_TOKEN_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24;

type SecretInput = string | string[] | undefined;

export type PublicStatusTokenRecord = {
  id: string;
  publicStatusTokenVersion: number;
  publicStatusTokenHash: string | null;
  publicStatusTokenRevokedAt: Date | null;
};

export type PublicStatusTokenState = {
  state: "active" | "revoked" | "invalid";
  tokenHash: string | null;
};

export type PublicStatusNextStep = {
  label: string;
  href: string | null;
  note: string;
  kind: string;
};

export type PublicStatusTimelineItem = {
  stage: string;
  label: string;
  occurredAt: Date;
};

type PublicStatusEmail = {
  subject: string;
  sentAt: Date;
};

type PublicStatusLoiDetails = {
  designation: string | null;
  initialCtcInr: string | null;
  dateOfJoining: string | null;
  workLocationModeLabel: string | null;
};

type PublicStatusInput = {
  candidate: {
    id: string;
    firstName: string;
    lastName: string;
    stage: string;
    stageUpdatedAt: Date;
    currentLocation: string;
    currentCompany?: string | null;
    role?: {
      title?: string | null;
    } | null;
    interviewLink?: string | null;
    ziaCallLink?: string | null;
    founderCallLink?: string | null;
    founderCall2Link?: string | null;
    technicalReviewLink?: string | null;
    auditSentAt?: Date | null;
    auditSubmittedAt?: Date | null;
    auditSubmissionLink?: string | null;
    ndaSentAt?: Date | null;
    ndaSignedAt?: Date | null;
    ndaRecord?: {
      token?: string | null;
      tokenUsedAt?: Date | null;
      acceptedAt?: Date | null;
      tokenExpiresAt?: Date | null;
    } | null;
    backgroundVerificationRequestedAt?: Date | null;
    backgroundVerificationSubmittedAt?: Date | null;
    backgroundVerificationCompletedAt?: Date | null;
    backgroundVerification?: {
      token?: string | null;
      tokenUsedAt?: Date | null;
      submittedAt?: Date | null;
      completedAt?: Date | null;
      tokenExpiresAt?: Date | null;
    } | null;
    auditSubmission?: {
      tokenHash?: string | null;
      submittedAt?: Date | null;
      tokenExpiresAt?: Date | null;
      files?: Array<{
        id: string;
        originalName: string;
        uploadedAt: Date;
      }>;
    } | null;
    offerSentAt?: Date | null;
    offerAcceptedAt?: Date | null;
    offerDetails?: unknown;
    stageHistory?: Array<{
      fromStage?: string | null;
      toStage: string;
      changedBy?: string;
      reason?: string | null;
      createdAt: Date;
    }>;
    emailLogs?: Array<{
      subject: string;
      sentAt: Date;
    }>;
    monicaScore?: number | null;
    monicaEvaluation?: unknown;
    monicaReviewJobs?: Array<{
      status: string;
      createdAt: Date;
    }>;
    interviewNotes?: string | null;
    ziaFeedback?: string | null;
    humanNotes?: string | null;
    assessmentAttempts?: Array<{
      id: string;
      reviewStatus: string;
    }>;
  };
  latestEmail?: PublicStatusEmail | null;
};

export type PublicCandidateStatus = {
  candidate: {
    id: string;
    fullName: string;
    firstName: string;
    lastName: string;
    roleTitle: string | null;
    stage: string;
    stageLabel: string;
    stageUpdatedAt: Date;
    currentLocation: string;
    currentCompany: string | null;
  };
  latestEmail: PublicStatusEmail | null;
  nda: {
    state: "not_requested" | "pending" | "signed";
    requestedAt: Date | null;
    signedAt: Date | null;
    link: string | null;
  };
  backgroundVerification: {
    state: "not_requested" | "pending" | "submitted" | "completed";
    requestedAt: Date | null;
    submittedAt: Date | null;
    completedAt: Date | null;
    link: string | null;
  };
  audit: {
    state: "not_requested" | "pending" | "submitted";
    submittedAt: Date | null;
    link: string | null;
    files: Array<{
      id: string;
      originalName: string;
      uploadedAt: Date;
    }>;
  };
  loi: {
    state: "not_requested" | "pending" | "sent" | "accepted";
    sentAt: Date | null;
    acceptedAt: Date | null;
    details: PublicStatusLoiDetails;
  };
  history: PublicStatusTimelineItem[];
  blockers: string[];
  nextStep: PublicStatusNextStep | null;
};

function normalizeSecrets(input?: SecretInput) {
  if (Array.isArray(input)) {
    return Array.from(
      new Set(
        input
          .map((item) => item.trim())
          .filter((item) => Boolean(item)),
      ),
    );
  }

  if (typeof input === "string") {
    const trimmed = input.trim();
    return trimmed ? [trimmed] : [];
  }

  const values = [process.env.PUBLIC_STATUS_LINK_SECRET, process.env.NDA_LINK_SECRET, process.env.JWT_SECRET]
    .map((value) => value?.trim() ?? "")
    .filter(Boolean);

  const unique = Array.from(new Set(values));
  if (unique.length === 0) {
    throw new Error("PUBLIC_STATUS_LINK_SECRET is missing");
  }

  return unique;
}

function hashWithSecret(value: string, secret: string) {
  return createHmac("sha256", secret).update(value).digest("hex");
}

function signPublicStatusToken(candidateId: string, tokenVersion: number, secret: string) {
  return createHmac("sha256", secret)
    .update(`${candidateId}:${tokenVersion}:${PUBLIC_STATUS_TOKEN_PURPOSE}`)
    .digest("base64url");
}

function getPublicStatusSecrets(input?: SecretInput) {
  const secrets = normalizeSecrets(input);
  if (secrets.length === 0) {
    throw new Error("PUBLIC_STATUS_LINK_SECRET is missing");
  }
  return secrets;
}

function safeText(value: unknown) {
  return typeof value === "string" ? value.trim() || null : null;
}

function readLoiDetails(value: unknown): PublicStatusLoiDetails {
  if (!value || typeof value !== "object") {
    return {
      designation: null,
      initialCtcInr: null,
      dateOfJoining: null,
      workLocationModeLabel: null,
    };
  }

  const raw = value as Record<string, unknown>;
  const workLocationMode = safeText(raw.workLocationMode);

  return {
    designation: safeText(raw.designation),
    initialCtcInr: safeText(raw.initialCtcInr),
    dateOfJoining: safeText(raw.dateOfJoining),
    workLocationModeLabel:
      workLocationMode === "hybrid" ? "Hybrid" : workLocationMode === "in_office" ? "In-office" : null,
  };
}

function getTimelineLabel(stage: string) {
  return getPublicStageLabel(stage);
}

function buildBlockers(input: PublicStatusInput["candidate"], ndaState: PublicCandidateStatus["nda"], backgroundVerificationState: PublicCandidateStatus["backgroundVerification"], loiState: PublicCandidateStatus["loi"]) {
  const blockers: string[] = [];

  switch (input.stage) {
    case "applied":
      blockers.push("Waiting for the next review step");
      break;
    case "ai_interview":
    case "interview_pending":
      blockers.push("Interview not complete yet");
      break;
    case "interview_review":
      blockers.push("Interview review is in progress");
      break;
    case "zia_call":
      blockers.push("Introduction call not complete yet");
      break;
    case "zia_review":
      blockers.push("Introduction call feedback is being reviewed");
      break;
    case "nda_audit":
      blockers.push(ndaState.state === "signed" ? "NDA already signed" : "NDA not signed yet");
      break;
    case "audit_pending":
      blockers.push("Audit submission is pending");
      break;
    case "audit_review":
      blockers.push("Audit review is in progress");
      break;
    case "founder_call":
      blockers.push("Final call not complete yet");
      break;
    case "founder_review":
      blockers.push("Final review is in progress");
      break;
    case "technical_review":
      blockers.push("Technical review call not complete yet");
      break;
    case "founder_call_2":
      blockers.push("Final interview not complete yet");
      break;
    case "background_verification":
      blockers.push(
        backgroundVerificationState.state === "completed"
          ? "Background verification already completed"
          : backgroundVerificationState.state === "submitted"
            ? "Background verification submitted. We are reviewing your documents and references."
            : "Background verification not submitted yet",
      );
      break;
    case "offer":
      blockers.push(loiState.state === "accepted" ? "Letter of Intent already accepted" : "Review the Letter of Intent");
      break;
    default:
      break;
  }

  return blockers;
}

function buildHistoryItems(input: PublicStatusInput["candidate"]): PublicStatusTimelineItem[] {
  const history = [...(input.stageHistory ?? [])].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const items = history.map((item) => ({
    stage: item.toStage,
    label: getTimelineLabel(item.toStage),
    occurredAt: item.createdAt,
  }));

  const lastStage = items[items.length - 1]?.stage;
  if (!lastStage || lastStage !== input.stage) {
    items.push({
      stage: input.stage,
      label: getTimelineLabel(input.stage),
      occurredAt: input.stageUpdatedAt,
    });
  }

  return items;
}

export function buildPublicStatusToken(candidateId: string, tokenVersion: number, secret?: string) {
  const signingSecret = getPublicStatusSecrets(secret)[0];
  return `${PUBLIC_STATUS_TOKEN_PREFIX}_${signPublicStatusToken(candidateId, tokenVersion, signingSecret)}`;
}

export function getPublicStatusTokenHash(token: string, secret?: string) {
  const hashingSecret = getPublicStatusSecrets(secret)[0];
  return hashWithSecret(token, hashingSecret);
}

export function buildPublicStatusTokenHashes(token: string, secrets?: SecretInput) {
  return Array.from(new Set(getPublicStatusSecrets(secrets).map((secret) => hashWithSecret(token, secret))));
}

export function resolvePublicStatusTokenState(record: PublicStatusTokenRecord, token: string, secrets?: SecretInput): PublicStatusTokenState {
  const signingSecrets = getPublicStatusSecrets(secrets);
  const expectedTokens = new Set(
    signingSecrets.map((secret) => buildPublicStatusToken(record.id, record.publicStatusTokenVersion, secret)),
  );

  const tokenHash = buildPublicStatusTokenHashes(token, signingSecrets);
  const matchesHash = Boolean(record.publicStatusTokenHash && tokenHash.includes(record.publicStatusTokenHash));
  const matchesToken = expectedTokens.has(token);

  if (!record.publicStatusTokenHash || !matchesHash || !matchesToken) {
    return { state: "invalid", tokenHash: tokenHash[0] ?? null };
  }

  if (record.publicStatusTokenRevokedAt) {
    return { state: "revoked", tokenHash: record.publicStatusTokenHash };
  }

  return { state: "active", tokenHash: record.publicStatusTokenHash };
}

export function getPublicStatusLinkFromToken(token: string, origin?: string) {
  const base = (origin || process.env.APP_URL || DEFAULT_APP_URL).replace(/\/$/, "");
  return `${base}/status/${token}`;
}

export function buildPublicStatusTokenCookie(token: string) {
  return {
    name: PUBLIC_STATUS_TOKEN_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: PUBLIC_STATUS_TOKEN_COOKIE_MAX_AGE_SECONDS,
  };
}

export function getPublicStageLabel(stage: string) {
  const labels: Record<string, string> = {
    applied: "Application received",
    ai_interview: "Interview",
    interview_pending: "Interview",
    interview_review: "Interview",
    zia_call: "Introduction call",
    zia_review: "Introduction call",
    nda_audit: "NDA",
    audit_pending: "Audit",
    audit_review: "Audit",
    founder_call: "Final interview",
    founder_review: "Final interview",
    technical_review: "Technical review call",
    founder_call_2: "Final interview",
    background_verification: "Background verification",
    offer: "Letter of Intent",
    hired: "Hired",
    rejected: "Closed",
  };

  return labels[stage] ?? stage.replace(/_/g, " ").replace(/\b\w/g, (char) => char.toUpperCase());
}

export function getPublicNextStep(input: {
  stage: string;
  interviewLink?: string | null;
  ziaCallLink?: string | null;
  founderCallLink?: string | null;
  founderCall2Link?: string | null;
  technicalReviewLink?: string | null;
  ndaLink?: string | null;
  backgroundVerificationLink?: string | null;
  auditLink?: string | null;
  offerLink?: string | null;
}) {
  const interviewLink = input.interviewLink?.trim() || null;
  const ziaCallLink = input.ziaCallLink?.trim() || null;
  const founderCallLink = input.founderCallLink?.trim() || null;
  const founderCall2Link = input.founderCall2Link?.trim() || null;
  const ndaLink = input.ndaLink?.trim() || null;
  const backgroundVerificationLink = input.backgroundVerificationLink?.trim() || null;
  const auditLink = input.auditLink?.trim() || null;
  const offerLink = input.offerLink?.trim() || null;

  switch (input.stage) {
    case "applied":
    case "ai_interview":
    case "interview_pending":
      return {
        kind: "interview",
        label: "Complete interview",
        href: interviewLink,
        note: interviewLink ? "Finish the interview to move forward." : "We will share your interview link by email.",
      } satisfies PublicStatusNextStep;
    case "interview_review":
      return {
        kind: "waiting",
        label: "No action needed right now",
        href: null,
        note: "Your interview is complete. Our team is reviewing it now.",
      } satisfies PublicStatusNextStep;
    case "zia_call":
      return {
        kind: "call",
        label: "Book call",
        href: ziaCallLink,
        note: ziaCallLink ? "Book your introduction call slot." : "We will share the call booking link by email.",
      } satisfies PublicStatusNextStep;
    case "zia_review":
      return {
        kind: "waiting",
        label: "No action needed right now",
        href: null,
        note: "Your introduction call is complete. We are reviewing the feedback now.",
      } satisfies PublicStatusNextStep;
    case "nda_audit":
      return {
        kind: "nda",
        label: "Sign NDA",
        href: ndaLink,
        note: ndaLink ? "Accept the NDA to continue." : "Please check your email for the NDA link.",
      } satisfies PublicStatusNextStep;
    case "audit_pending":
      return {
        kind: "audit",
        label: "Submit audit",
        href: auditLink,
        note: auditLink ? "Upload your audit work using the link." : "Please check your email for the audit submission link.",
      } satisfies PublicStatusNextStep;
    case "audit_review":
      return {
        kind: "waiting",
        label: "No action needed right now",
        href: null,
        note: "Your audit has been submitted. Our team is reviewing it now.",
      } satisfies PublicStatusNextStep;
    case "founder_call":
      return {
        kind: "call",
        label: "Book call",
        href: founderCallLink,
        note: founderCallLink ? "Book your final interview slot." : "We will share the final call link by email.",
      } satisfies PublicStatusNextStep;
    case "founder_review":
      return {
        kind: "waiting",
        label: "No action needed right now",
        href: null,
        note: "Your final interview is complete. We are reviewing the next step now.",
      } satisfies PublicStatusNextStep;
    case "technical_review":
      return {
        kind: "call",
        label: "Book technical review call",
        href: input.technicalReviewLink?.trim() || null,
        note: input.technicalReviewLink
          ? "Schedule a call with our senior media buyer to discuss your audit."
          : "We will share the technical review call link by email.",
      } satisfies PublicStatusNextStep;
    case "founder_call_2":
      return {
        kind: "call",
        label: "Book call",
        href: founderCall2Link,
        note: founderCall2Link ? "Book your final interview slot." : "We will share the final call link by email.",
      } satisfies PublicStatusNextStep;
    case "background_verification":
      return {
        kind: "background_verification",
        label: "Submit background verification",
        href: backgroundVerificationLink,
        note: backgroundVerificationLink
          ? "Upload your references and payslips."
          : "Please check your email for the verification link.",
      } satisfies PublicStatusNextStep;
    case "offer":
      return {
        kind: "loi",
        label: "Review LOI",
        href: offerLink,
        note: offerLink ? "Open your Letter of Intent." : "Please check your email for the Letter of Intent.",
      } satisfies PublicStatusNextStep;
    default:
      return null;
  }
}

export function buildCandidatePublicStatus(input: PublicStatusInput): PublicCandidateStatus {
  const candidate = input.candidate;
  const ndaAcceptedAt = candidate.ndaSignedAt ?? candidate.ndaRecord?.acceptedAt ?? null;
  const ndaRequestedAt = candidate.ndaSentAt ?? null;
  const ndaLink = candidate.ndaRecord?.token ? buildNdaLinkFromToken(candidate.ndaRecord.token) : null;
  const ndaState: PublicCandidateStatus["nda"] = {
    state: ndaAcceptedAt ? "signed" : ndaRequestedAt ? "pending" : "not_requested",
    requestedAt: ndaRequestedAt,
    signedAt: ndaAcceptedAt,
    link: ndaLink,
  };

  const backgroundVerificationRequestedAt = candidate.backgroundVerificationRequestedAt ?? null;
  const backgroundVerificationSubmittedAt =
    candidate.backgroundVerificationSubmittedAt ?? candidate.backgroundVerification?.submittedAt ?? null;
  const backgroundVerificationCompletedAt =
    candidate.backgroundVerificationCompletedAt ?? candidate.backgroundVerification?.completedAt ?? null;
  const backgroundVerificationLink = candidate.backgroundVerification?.token
    ? buildBackgroundVerificationLinkFromToken(candidate.backgroundVerification.token)
    : null;
  const backgroundVerificationState: PublicCandidateStatus["backgroundVerification"] = {
    state: backgroundVerificationCompletedAt
      ? "completed"
      : backgroundVerificationSubmittedAt
        ? "submitted"
        : backgroundVerificationRequestedAt
          ? "pending"
          : "not_requested",
    requestedAt: backgroundVerificationRequestedAt,
    submittedAt: backgroundVerificationSubmittedAt,
    completedAt: backgroundVerificationCompletedAt,
    link: backgroundVerificationLink,
  };

  const loiDetails = readLoiDetails(candidate.offerDetails);
  const loiAcceptedAt = candidate.offerAcceptedAt ?? null;
  const loiSentAt = candidate.offerSentAt ?? null;
  const loiState: PublicCandidateStatus["loi"] = {
    state: loiAcceptedAt
      ? "accepted"
      : loiSentAt
        ? "sent"
        : candidate.stage === "offer"
          ? "pending"
          : "not_requested",
    sentAt: loiSentAt,
    acceptedAt: loiAcceptedAt,
    details: loiDetails,
  };

  const auditSubmissionLink = candidate.auditSubmissionLink ?? null;
  const auditSubmittedAt = candidate.auditSubmittedAt ?? candidate.auditSubmission?.submittedAt ?? null;
  const auditFiles = candidate.auditSubmission?.files ?? [];
  const auditState: PublicCandidateStatus["audit"] = {
    state: auditSubmittedAt
      ? "submitted"
      : candidate.auditSentAt
        ? "pending"
        : "not_requested",
    submittedAt: auditSubmittedAt,
    link: auditSubmissionLink,
    files: auditFiles,
  };

  const stageLabel = getPublicStageLabel(candidate.stage);
  const timeline = buildHistoryItems(candidate);

  const nextStep = getPublicNextStep({
    stage: candidate.stage,
    interviewLink: candidate.interviewLink,
    ziaCallLink: candidate.ziaCallLink,
    founderCallLink: candidate.founderCallLink,
    founderCall2Link: candidate.founderCall2Link,
    technicalReviewLink: candidate.technicalReviewLink,
    ndaLink,
    backgroundVerificationLink,
    auditLink: auditSubmissionLink,
    offerLink: null,
  });

  const blockers = buildBlockers(candidate, ndaState, backgroundVerificationState, loiState);

  return {
    candidate: {
      id: candidate.id,
      fullName: `${candidate.firstName} ${candidate.lastName}`.trim(),
      firstName: candidate.firstName,
      lastName: candidate.lastName,
      roleTitle: candidate.role?.title ?? null,
      stage: candidate.stage,
      stageLabel,
      stageUpdatedAt: candidate.stageUpdatedAt,
      currentLocation: candidate.currentLocation,
      currentCompany: candidate.currentCompany ?? null,
    },
    latestEmail:
      input.latestEmail ??
      (candidate.emailLogs && candidate.emailLogs.length > 0
        ? {
            subject: candidate.emailLogs[0].subject,
            sentAt: candidate.emailLogs[0].sentAt,
          }
        : null),
    nda: ndaState,
    audit: auditState,
    backgroundVerification: backgroundVerificationState,
    loi: loiState,
    history: timeline,
    blockers,
    nextStep,
  };
}

export async function ensurePublicStatusToken(candidateId: string, origin?: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      id: true,
      deletedAt: true,
      publicStatusTokenHash: true,
      publicStatusTokenIssuedAt: true,
      publicStatusTokenRevokedAt: true,
      publicStatusTokenVersion: true,
    },
  });

  if (!candidate || candidate.deletedAt) {
    throw new Error("Candidate not found");
  }

  const hasActiveToken = Boolean(candidate.publicStatusTokenHash && !candidate.publicStatusTokenRevokedAt);
  const tokenVersion = hasActiveToken ? candidate.publicStatusTokenVersion : candidate.publicStatusTokenVersion + 1;
  const token = buildPublicStatusToken(candidate.id, tokenVersion);
  const tokenHash = getPublicStatusTokenHash(token);
  const issuedAt = hasActiveToken ? candidate.publicStatusTokenIssuedAt ?? new Date() : new Date();

  if (!hasActiveToken) {
    await prisma.candidate.update({
      where: { id: candidate.id },
      data: {
        publicStatusTokenVersion: tokenVersion,
        publicStatusTokenHash: tokenHash,
        publicStatusTokenIssuedAt: issuedAt,
        publicStatusTokenRevokedAt: null,
      },
    });
  }

  return {
    candidateId: candidate.id,
    token,
    tokenHash,
    version: tokenVersion,
    issuedAt,
    revokedAt: null as Date | null,
    link: getPublicStatusLinkFromToken(token, origin),
  };
}

export async function revokePublicStatusToken(candidateId: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      id: true,
      deletedAt: true,
    },
  });

  if (!candidate || candidate.deletedAt) {
    throw new Error("Candidate not found");
  }

  await prisma.candidate.update({
    where: { id: candidate.id },
    data: {
      publicStatusTokenRevokedAt: new Date(),
    },
  });
}

export async function getPublicStatusRecordByToken(token: string) {
  const tokenHashes = buildPublicStatusTokenHashes(token);

  const candidate = await prisma.candidate.findFirst({
    where: {
      publicStatusTokenHash: {
        in: tokenHashes,
      },
    },
    include: {
      role: {
        select: {
          title: true,
        },
      },
      emailLogs: {
        orderBy: {
          sentAt: "desc",
        },
        take: 1,
        select: {
          subject: true,
          sentAt: true,
        },
      },
      stageHistory: {
        orderBy: {
          createdAt: "asc",
        },
        select: {
          fromStage: true,
          toStage: true,
          changedBy: true,
          reason: true,
          createdAt: true,
        },
      },
      ndaRecord: {
        select: {
          token: true,
          tokenUsedAt: true,
          acceptedAt: true,
          tokenExpiresAt: true,
        },
      },
      backgroundVerification: {
        select: {
          token: true,
          tokenUsedAt: true,
          submittedAt: true,
          completedAt: true,
          tokenExpiresAt: true,
        },
      },
      auditSubmission: {
        select: {
          tokenHash: true,
          submittedAt: true,
          tokenExpiresAt: true,
          files: {
            select: {
              id: true,
              originalName: true,
              uploadedAt: true,
            },
            orderBy: { uploadedAt: "asc" as const },
          },
        },
      },
    },
  });

  if (!candidate || candidate.deletedAt) {
    return null;
  }

  const state = resolvePublicStatusTokenState(
    {
      id: candidate.id,
      publicStatusTokenVersion: candidate.publicStatusTokenVersion,
      publicStatusTokenHash: candidate.publicStatusTokenHash,
      publicStatusTokenRevokedAt: candidate.publicStatusTokenRevokedAt,
    },
    token,
  );

  if (state.state === "invalid") {
    return null;
  }

  return {
    candidate,
    state,
  };
}
