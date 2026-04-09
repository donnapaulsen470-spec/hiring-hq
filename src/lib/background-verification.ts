import fs from "node:fs/promises";
import path from "node:path";
import { createHmac, randomBytes, randomUUID } from "node:crypto";

import { prisma } from "@/lib/db";

const BACKGROUND_VERIFICATION_TOKEN_DAYS = 7;
const REFERENCE_RESPONSE_WORKING_DAYS = 3;
const DEFAULT_APP_URL = "https://localhost:3001";
const PAYSLIP_UPLOAD_DIR = path.join(process.cwd(), "data/uploads/background-verification/payslips");
const MAX_PAYSLIP_BYTES = 20 * 1024 * 1024;
const ALLOWED_PAYSLIP_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png"]);

type BackgroundVerificationReferenceState = {
  respondedAt: Date | null;
  responseDueAt?: Date | null;
};

type CompletionInput = {
  payslipsVerifiedAt: Date | null;
  references: BackgroundVerificationReferenceState[];
};

type FollowUpInput = {
  stage: string;
  candidateFollowedUpAt: Date | null;
  references: BackgroundVerificationReferenceState[];
};

type BackgroundVerificationApprovalInput = {
  stage: string;
  completedAt: Date | null;
  designation: string;
  initialCtcInr: string;
  dateOfJoining: string;
  workLocationMode: string;
};

type CandidateReferenceInput = {
  slot: number;
  name: string;
  email: string;
  phone: string;
  relationship: string;
};

type SubmitBackgroundVerificationInput = {
  token: string;
  accepted: boolean;
  references: CandidateReferenceInput[];
  payslips: File[];
};

type BackgroundReferenceRehireDecision = "yes" | "with_reservations" | "no";

type SubmitBackgroundReferenceInput = {
  token: string;
  respondentName: string;
  respondentRoleCompany: string;
  workingRelationship: string;
  workedTogetherDuration: string;
  directlyManagedCandidate: string;
  reliabilityRating: string;
  ownershipRating: string;
  communicationRating: string;
  professionalismRating: string;
  roleFitRating: string;
  strengths: string;
  improvementAreas: string;
  concerns: string;
  rehireDecision: string;
  rehireDetails: string;
};

function getVerificationSecrets() {
  const values = [process.env.BACKGROUND_VERIFICATION_LINK_SECRET, process.env.NDA_LINK_SECRET, process.env.JWT_SECRET].filter(
    (value): value is string => Boolean(value && value.trim()),
  );
  const unique = Array.from(new Set(values));
  if (unique.length === 0) {
    throw new Error("BACKGROUND_VERIFICATION_LINK_SECRET is missing");
  }
  return unique;
}

function hashTokenWithSecret(token: string, secret: string) {
  return createHmac("sha256", secret).update(token).digest("hex");
}

function hashVerificationToken(token: string) {
  return hashTokenWithSecret(token, getVerificationSecrets()[0]);
}

function buildVerificationTokenHashes(token: string) {
  return Array.from(new Set(getVerificationSecrets().map((secret) => hashTokenWithSecret(token, secret))));
}

function cleanFileName(originalName: string) {
  return originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function parseReferenceRating(value: string) {
  const rating = Number.parseInt(value, 10);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return null;
  }
  return rating;
}

function parseDirectManagerValue(value: string) {
  if (value === "yes") {
    return true;
  }
  if (value === "no") {
    return false;
  }
  return null;
}

function parseRehireDecision(value: string): BackgroundReferenceRehireDecision | null {
  if (value === "yes" || value === "with_reservations" || value === "no") {
    return value;
  }
  return null;
}

function formatRehireDecisionLabel(value: BackgroundReferenceRehireDecision) {
  if (value === "yes") {
    return "Yes";
  }
  if (value === "with_reservations") {
    return "Yes, with reservations";
  }
  return "No";
}

function buildLegacyReferenceComments(input: {
  strengths: string;
  improvementAreas: string;
  concerns: string;
  rehireDecision: BackgroundReferenceRehireDecision;
  rehireDetails: string;
}) {
  const sections = [
    `Strengths: ${input.strengths}`,
    `Improvement Areas: ${input.improvementAreas}`,
    input.concerns ? `Concerns: ${input.concerns}` : null,
    `Would Rehire: ${formatRehireDecisionLabel(input.rehireDecision)}. ${input.rehireDetails}`,
  ].filter(Boolean);

  return sections.join("\n\n");
}

function normalizeReferenceInput(reference: CandidateReferenceInput) {
  return {
    slot: reference.slot,
    name: reference.name.trim(),
    email: reference.email.trim().toLowerCase(),
    phone: reference.phone.trim(),
    relationship: reference.relationship.trim(),
  };
}

function resolveExpiry(days: number) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export function buildBackgroundVerificationLinkFromToken(token: string, origin?: string) {
  const base = (origin || process.env.APP_URL || DEFAULT_APP_URL).replace(/\/$/, "");
  return `${base}/background-verification/${token}`;
}

export function buildReferenceCheckLinkFromToken(token: string, origin?: string) {
  const base = (origin || process.env.APP_URL || DEFAULT_APP_URL).replace(/\/$/, "");
  return `${base}/reference-check/${token}`;
}

export function addWorkingDays(startAt: Date, workingDays: number) {
  const result = new Date(startAt);
  let added = 0;

  while (added < workingDays) {
    result.setUTCDate(result.getUTCDate() + 1);
    const day = result.getUTCDay();
    if (day === 0 || day === 6) {
      continue;
    }
    added += 1;
  }

  return result;
}

export function isBackgroundVerificationTokenExpired(tokenExpiresAt: Date, now: Date = new Date()) {
  return tokenExpiresAt.getTime() < now.getTime();
}

export function isBackgroundVerificationComplete(input: CompletionInput) {
  if (!input.payslipsVerifiedAt) {
    return false;
  }

  return input.references.length >= 2 && input.references.every((reference) => Boolean(reference.respondedAt));
}

export function shouldFollowUpCandidateForPendingReferences(input: FollowUpInput, now: Date) {
  if (input.stage !== "background_verification" || input.candidateFollowedUpAt) {
    return false;
  }

  return input.references.some((reference) => {
    if (reference.respondedAt || !reference.responseDueAt) {
      return false;
    }

    return reference.responseDueAt.getTime() <= now.getTime();
  });
}

export function getBackgroundVerificationApprovalError(input: BackgroundVerificationApprovalInput) {
  if (input.stage !== "background_verification") {
    return null;
  }

  if (!input.completedAt) {
    return "Background verification must be complete before sending Letter of Intent";
  }

  if (!input.designation.trim() || !input.initialCtcInr.trim() || !input.dateOfJoining.trim() || !input.workLocationMode.trim()) {
    return "Letter of Intent fields are required";
  }

  if (input.workLocationMode !== "in_office" && input.workLocationMode !== "hybrid") {
    return "Invalid work location mode";
  }

  return null;
}

export async function syncBackgroundVerificationCandidateState(verificationId: string) {
  const verification = await prisma.candidateBackgroundVerification.findUnique({
    where: { id: verificationId },
    include: {
      references: {
        select: {
          respondedAt: true,
          responseDueAt: true,
        },
      },
      candidate: {
        select: {
          id: true,
          backgroundVerificationSubmittedAt: true,
          backgroundVerificationPayslipsVerifiedAt: true,
          backgroundVerificationCompletedAt: true,
        },
      },
    },
  });

  if (!verification) {
    throw new Error("Background verification not found");
  }

  const completed = isBackgroundVerificationComplete({
    payslipsVerifiedAt: verification.payslipsVerifiedAt,
    references: verification.references,
  });

  const completedAt = completed ? verification.completedAt ?? new Date() : null;

  await prisma.$transaction(async (tx) => {
    await tx.candidateBackgroundVerification.update({
      where: { id: verification.id },
      data: {
        completedAt,
      },
    });

    await tx.candidate.update({
      where: { id: verification.candidate.id },
      data: {
        backgroundVerificationSubmittedAt: verification.submittedAt ?? verification.candidate.backgroundVerificationSubmittedAt,
        backgroundVerificationPayslipsVerifiedAt:
          verification.payslipsVerifiedAt ?? verification.candidate.backgroundVerificationPayslipsVerifiedAt,
        backgroundVerificationCompletedAt: completedAt,
      },
    });
  });

  return completedAt;
}

export async function createOrRotateBackgroundVerificationRecord(candidateId: string) {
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

  const token = randomBytes(16).toString("base64url");
  const tokenHash = hashVerificationToken(token);
  const tokenExpiresAt = resolveExpiry(BACKGROUND_VERIFICATION_TOKEN_DAYS);

  const record = await prisma.candidateBackgroundVerification.upsert({
    where: { candidateId },
    update: {
      token: null,
      tokenHash,
      tokenExpiresAt,
      tokenUsedAt: null,
      consentAcceptedAt: null,
      submittedAt: null,
      payslipsVerifiedAt: null,
      completedAt: null,
      candidateFollowedUpAt: null,
      references: {
        deleteMany: {},
      },
      payslips: {
        deleteMany: {},
      },
    },
    create: {
      candidateId,
      token: null,
      tokenHash,
      tokenExpiresAt,
    },
  });

  await prisma.candidate.update({
    where: { id: candidateId },
    data: {
      backgroundVerificationRequestedAt: new Date(),
      backgroundVerificationSubmittedAt: null,
      backgroundVerificationPayslipsVerifiedAt: null,
      backgroundVerificationCompletedAt: null,
      backgroundVerificationCandidateFollowedUpAt: null,
    },
  });

  return {
    ...record,
    link: buildBackgroundVerificationLinkFromToken(token),
  };
}

export async function getBackgroundVerificationByToken(token: string) {
  const tokenHashes = buildVerificationTokenHashes(token);

  const record = await prisma.candidateBackgroundVerification.findFirst({
    where: {
      tokenHash: { in: tokenHashes },
    },
    include: {
      candidate: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          stage: true,
          deletedAt: true,
          role: {
            select: {
              title: true,
            },
          },
        },
      },
      references: {
        orderBy: { slot: "asc" },
      },
      payslips: {
        orderBy: { uploadedAt: "asc" },
      },
    },
  });

  if (!record || record.candidate.deletedAt) {
    return null;
  }

  return record;
}

async function savePayslipFiles(verificationId: string, payslips: File[]) {
  await fs.mkdir(PAYSLIP_UPLOAD_DIR, { recursive: true });

  const created: Array<{ filePath: string; originalName: string }> = [];
  for (const payslip of payslips) {
    const originalName = payslip.name.trim();
    const extension = path.extname(originalName).toLowerCase();

    if (!extension || !ALLOWED_PAYSLIP_EXTENSIONS.has(extension)) {
      throw new Error("invalid_payslip_type");
    }
    if (payslip.size > MAX_PAYSLIP_BYTES) {
      throw new Error("payslip_too_large");
    }

    const fileName = `${Date.now()}-${randomUUID()}-${cleanFileName(originalName)}`;
    const filePath = path.join(PAYSLIP_UPLOAD_DIR, fileName);
    const buffer = Buffer.from(await payslip.arrayBuffer());
    await fs.writeFile(filePath, buffer);
    created.push({ filePath, originalName });
  }

  if (created.length === 0) {
    throw new Error("payslip_required");
  }

  await prisma.candidateBackgroundPayslip.createMany({
    data: created.map((file) => ({
      verificationId,
      filePath: file.filePath,
      originalName: file.originalName,
    })),
  });
}

export async function submitBackgroundVerificationByToken(input: SubmitBackgroundVerificationInput) {
  const token = input.token.trim();
  if (!token) {
    throw new Error("missing_token");
  }
  if (!input.accepted) {
    throw new Error("consent_required");
  }

  const normalizedReferences = input.references
    .map(normalizeReferenceInput)
    .filter((reference) => reference.name || reference.email || reference.phone || reference.relationship);

  if (normalizedReferences.length !== 2) {
    throw new Error("two_references_required");
  }

  for (const reference of normalizedReferences) {
    if (reference.name.length < 2) {
      throw new Error("reference_name_required");
    }
    if (!isValidEmail(reference.email)) {
      throw new Error("reference_email_invalid");
    }
    if (reference.phone.length < 6) {
      throw new Error("reference_phone_required");
    }
  }

  const record = await getBackgroundVerificationByToken(token);
  if (!record) {
    throw new Error("invalid_token");
  }
  if (record.tokenUsedAt || record.submittedAt) {
    throw new Error("already_used");
  }
  if (record.tokenExpiresAt.getTime() < Date.now()) {
    throw new Error("expired");
  }

  const tokenHashes = buildVerificationTokenHashes(token);
  const submittedAt = new Date();
  const dueAt = addWorkingDays(submittedAt, REFERENCE_RESPONSE_WORKING_DAYS);
  const referenceTokens = normalizedReferences.map((reference) => ({
    ...reference,
    rawToken: randomBytes(16).toString("base64url"),
  }));

  await prisma.$transaction(async (tx) => {
    await tx.candidateBackgroundVerification.update({
      where: { id: record.id },
      data: {
        consentAcceptedAt: submittedAt,
        submittedAt,
        tokenHash: tokenHashes[0],
        token: null,
        tokenUsedAt: submittedAt,
        references: {
          deleteMany: {},
          create: referenceTokens.map((reference) => ({
            slot: reference.slot,
            name: reference.name,
            email: reference.email,
            phone: reference.phone,
            relationship: reference.relationship || null,
            tokenHash: hashVerificationToken(reference.rawToken),
            tokenExpiresAt: dueAt,
            inviteSentAt: submittedAt,
            responseDueAt: dueAt,
          })),
        },
      },
    });

    await tx.candidate.update({
      where: { id: record.candidate.id },
      data: {
        backgroundVerificationSubmittedAt: submittedAt,
      },
    });
  });

  const refreshed = await prisma.candidateBackgroundVerification.findUnique({
    where: { id: record.id },
    include: {
      references: {
        orderBy: { slot: "asc" },
      },
    },
  });

  if (!refreshed) {
    throw new Error("background_verification_missing");
  }

  await savePayslipFiles(record.id, input.payslips);
  await syncBackgroundVerificationCandidateState(record.id);

  return {
    candidateId: record.candidate.id,
    verificationId: record.id,
    dueAt,
    references: refreshed.references.map((reference) => ({
      ...reference,
      link: buildReferenceCheckLinkFromToken(referenceTokens.find((item) => item.slot === reference.slot)?.rawToken ?? ""),
    })),
  };
}

export async function getBackgroundReferenceByToken(token: string) {
  const tokenHashes = buildVerificationTokenHashes(token);

  const record = await prisma.candidateBackgroundReference.findFirst({
    where: {
      tokenHash: { in: tokenHashes },
    },
    include: {
      verification: {
        include: {
          candidate: {
            select: {
              id: true,
              firstName: true,
              lastName: true,
              email: true,
              deletedAt: true,
              role: {
                select: {
                  title: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!record || record.verification.candidate.deletedAt) {
    return null;
  }

  return record;
}

export async function submitBackgroundReferenceByToken(input: SubmitBackgroundReferenceInput) {
  const token = input.token.trim();
  const respondentName = input.respondentName.trim();
  const respondentRoleCompany = input.respondentRoleCompany.trim();
  const workingRelationship = input.workingRelationship.trim();
  const workedTogetherDuration = input.workedTogetherDuration.trim();
  const directlyManagedCandidate = parseDirectManagerValue(
    input.directlyManagedCandidate.trim(),
  );
  const reliabilityRating = parseReferenceRating(input.reliabilityRating.trim());
  const ownershipRating = parseReferenceRating(input.ownershipRating.trim());
  const communicationRating = parseReferenceRating(
    input.communicationRating.trim(),
  );
  const professionalismRating = parseReferenceRating(
    input.professionalismRating.trim(),
  );
  const roleFitRating = parseReferenceRating(input.roleFitRating.trim());
  const strengths = input.strengths.trim();
  const improvementAreas = input.improvementAreas.trim();
  const concerns = input.concerns.trim();
  const rehireDecision = parseRehireDecision(input.rehireDecision.trim());
  const rehireDetails = input.rehireDetails.trim();

  if (!token) {
    throw new Error("missing_token");
  }
  if (respondentName.length < 2) {
    throw new Error("respondent_name_required");
  }
  if (respondentRoleCompany.length < 2) {
    throw new Error("role_company_required");
  }
  if (workingRelationship.length < 2) {
    throw new Error("working_relationship_required");
  }
  if (workedTogetherDuration.length < 2) {
    throw new Error("worked_together_duration_required");
  }
  if (directlyManagedCandidate === null) {
    throw new Error("direct_manager_required");
  }
  if (
    !reliabilityRating ||
    !ownershipRating ||
    !communicationRating ||
    !professionalismRating ||
    !roleFitRating
  ) {
    throw new Error("rating_required");
  }
  if (strengths.length < 20) {
    throw new Error("strengths_required");
  }
  if (improvementAreas.length < 20) {
    throw new Error("improvement_areas_required");
  }
  if (!rehireDecision) {
    throw new Error("rehire_decision_required");
  }
  if (rehireDetails.length < 10) {
    throw new Error("rehire_details_required");
  }

  const record = await getBackgroundReferenceByToken(token);
  if (!record) {
    throw new Error("invalid_token");
  }
  if (record.tokenUsedAt || record.respondedAt) {
    throw new Error("already_used");
  }
  if (record.tokenExpiresAt.getTime() < Date.now()) {
    throw new Error("expired");
  }

  const respondedAt = new Date();
  const tokenHashes = buildVerificationTokenHashes(token);

  await prisma.candidateBackgroundReference.update({
    where: { id: record.id },
    data: {
      respondentName,
      respondentRoleCompany,
      workingRelationship,
      workedTogetherDuration,
      directlyManagedCandidate,
      reliabilityRating,
      ownershipRating,
      communicationRating,
      professionalismRating,
      roleFitRating,
      strengths,
      improvementAreas,
      concerns: concerns || null,
      rehireDecision,
      rehireDetails,
      comments: buildLegacyReferenceComments({
        strengths,
        improvementAreas,
        concerns,
        rehireDecision,
        rehireDetails,
      }),
      respondedAt,
      tokenHash: tokenHashes[0],
      token: null,
      tokenUsedAt: respondedAt,
    },
  });

  await syncBackgroundVerificationCandidateState(record.verification.id);

  return {
    candidateId: record.verification.candidate.id,
    verificationId: record.verification.id,
  };
}

export async function markBackgroundVerificationPayslipsVerified(candidateId: string) {
  const verification = await prisma.candidateBackgroundVerification.findUnique({
    where: { candidateId },
    select: {
      id: true,
      candidateId: true,
    },
  });

  if (!verification) {
    throw new Error("Background verification not found");
  }

  const verifiedAt = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.candidateBackgroundVerification.update({
      where: { id: verification.id },
      data: {
        payslipsVerifiedAt: verifiedAt,
      },
    });

    await tx.candidate.update({
      where: { id: candidateId },
      data: {
        backgroundVerificationPayslipsVerifiedAt: verifiedAt,
      },
    });
  });

  await syncBackgroundVerificationCandidateState(verification.id);

  return verifiedAt;
}
