import type { Source } from "@prisma/client";
import {
  computeResumeFingerprint,
  normalizeCandidateEmail,
  resolveApplyMergeTarget,
  type CandidateMergeRoleSnapshot,
  type CandidateMergeSnapshot,
  type CandidateMergeTarget,
} from "@/lib/candidate-merge";

export type ApplyRoleSnapshot = CandidateMergeRoleSnapshot;

export type ApplyFormInput = {
  roleId: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  currentLocation: string;
  willingToRelocate: boolean;
  totalExperience: string;
  relevantExperience?: string;
  hasAgencyExperience: boolean;
  hasNicheExperience: boolean;
  currentCtc: string;
  expectedCtc: string;
  noticePeriod?: string;
  linkedinUrl?: string;
  source: Source;
  referredBy?: string;
  coverNote?: string;
};

export type ApplyResumeInput = {
  originalName: string;
  path: string;
  fingerprint: string;
};

export type ApplyCandidateSnapshot = CandidateMergeSnapshot;
export type ApplyMergeTarget = CandidateMergeTarget;

export type ApplyUpdateData = {
  data: Record<string, unknown>;
  keepExistingScore: boolean;
};

type ApplySubmissionInput = {
  form: ApplyFormInput;
  role: ApplyRoleSnapshot;
  resume: ApplyResumeInput;
};

type ApplyRecordInput = ApplySubmissionInput & {
  candidate: ApplyCandidateSnapshot;
};

export const normalizeApplyEmail = normalizeCandidateEmail;
export { computeResumeFingerprint, resolveApplyMergeTarget };

function toNullableText(value: string | undefined) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function buildBaseApplyData(input: ApplySubmissionInput) {
  return {
    email: normalizeCandidateEmail(input.form.email),
    firstName: input.form.firstName.trim(),
    lastName: input.form.lastName.trim(),
    phone: input.form.phone.trim(),
    platform: input.role.platform,
    level: input.role.level,
    currentLocation: input.form.currentLocation.trim(),
    willingToRelocate: input.form.willingToRelocate,
    totalExperience: input.form.totalExperience.trim(),
    relevantExperience: toNullableText(input.form.relevantExperience),
    hasAgencyExperience: input.form.hasAgencyExperience,
    hasNicheExperience: input.form.hasNicheExperience,
    currentCtc: input.form.currentCtc.trim(),
    expectedCtc: input.form.expectedCtc.trim(),
    noticePeriod: toNullableText(input.form.noticePeriod),
    linkedinUrl: toNullableText(input.form.linkedinUrl),
    source: input.form.source,
    referredBy: toNullableText(input.form.referredBy),
    coverNote: toNullableText(input.form.coverNote),
    roleId: input.role.id,
    resumePath: input.resume.path,
    resumeOriginalName: input.resume.originalName,
    resumeFingerprint: input.resume.fingerprint,
  };
}

export function buildApplyCreateData(input: ApplySubmissionInput) {
  return {
    ...buildBaseApplyData(input),
    stage: "applied",
    scoredResumeFingerprint: null,
  };
}

export function buildApplyUpdateData(input: ApplyRecordInput): ApplyUpdateData {
  const data: Record<string, unknown> = {
    ...buildBaseApplyData(input),
  };

  const keepExistingScore = input.candidate.resumeFingerprint === input.resume.fingerprint;

  if (!keepExistingScore) {
    data.monicaScore = null;
    data.monicaEvaluation = null;
    data.scoredAt = null;
    data.scoredResumeFingerprint = null;
  }

  if (input.candidate.deletedAt) {
    data.deletedAt = null;
    data.deletedBy = null;
  }

  return {
    data,
    keepExistingScore,
  };
}
