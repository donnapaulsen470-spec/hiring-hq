import { createHash } from "node:crypto";

import type { Level, Platform, Source } from "@prisma/client";

export type CandidateMergeRoleSnapshot = {
  id: string;
  title: string;
  platform: Platform | null;
  level: Level;
};

export type CandidateMergeSnapshot = {
  id: string;
  email: string;
  roleId: string | null;
  platform: Platform | null;
  level: Level;
  deletedAt: Date | null;
  deletedBy: string | null;
  stage: string;
  firstName: string;
  lastName: string;
  phone: string;
  currentLocation: string;
  willingToRelocate: boolean;
  totalExperience: string;
  relevantExperience: string | null;
  hasAgencyExperience: boolean;
  hasNicheExperience: boolean;
  currentCtc: string | null;
  expectedCtc: string;
  noticePeriod: string | null;
  linkedinUrl: string | null;
  source: Source;
  referredBy: string | null;
  coverNote: string | null;
  resumePath: string;
  resumeOriginalName: string;
  resumeFingerprint: string | null;
  scoredResumeFingerprint: string | null;
  monicaScore: number | null;
  monicaEvaluation: unknown | null;
  scoredAt: Date | null;
  emailThreadId: string | null;
  humanNotes: string | null;
  stageUpdatedAt: Date;
  createdAt: Date;
  updatedAt: Date;
};

export type CandidateMergeTarget = {
  candidate: CandidateMergeSnapshot;
  action: "update" | "restore";
};

type CandidateMergeMatchInput = {
  email: string;
  role: CandidateMergeRoleSnapshot;
  activeCandidates: CandidateMergeSnapshot[];
  softDeletedCandidates: CandidateMergeSnapshot[];
};

export type CandidateMergeAction =
  | "reuse_candidate"
  | "restore_candidate"
  | "block_duplicate"
  | "create_separate_candidate";

const REUSABLE_SELF_SERVE_STAGES = new Set(["applied", "ai_interview"]);

export function normalizeCandidateEmail(email: string) {
  return email.trim().toLowerCase();
}

export function computeResumeFingerprint(resumeBytes: Uint8Array | Buffer) {
  return createHash("sha256").update(resumeBytes).digest("hex");
}

export function buildCandidateMergeSelection() {
  return {
    id: true,
    email: true,
    roleId: true,
    platform: true,
    level: true,
    deletedAt: true,
    deletedBy: true,
    stage: true,
    firstName: true,
    lastName: true,
    phone: true,
    currentLocation: true,
    willingToRelocate: true,
    totalExperience: true,
    relevantExperience: true,
    hasAgencyExperience: true,
    hasNicheExperience: true,
    currentCtc: true,
    expectedCtc: true,
    noticePeriod: true,
    linkedinUrl: true,
    source: true,
    referredBy: true,
    coverNote: true,
    resumePath: true,
    resumeOriginalName: true,
    resumeFingerprint: true,
    scoredResumeFingerprint: true,
    monicaScore: true,
    monicaEvaluation: true,
    scoredAt: true,
    emailThreadId: true,
    humanNotes: true,
    stageUpdatedAt: true,
    createdAt: true,
    updatedAt: true,
  } satisfies Record<string, boolean>;
}

export function matchesRole(candidate: CandidateMergeSnapshot, role: CandidateMergeRoleSnapshot) {
  if (candidate.roleId === role.id) {
    return 2;
  }

  if (candidate.roleId === null && (role.platform === null || candidate.platform === role.platform) && candidate.level === role.level) {
    return 1;
  }

  return 0;
}

function sortMergeCandidates(a: CandidateMergeSnapshot, b: CandidateMergeSnapshot, role: CandidateMergeRoleSnapshot) {
  const rolePriorityDelta = matchesRole(b, role) - matchesRole(a, role);
  if (rolePriorityDelta !== 0) {
    return rolePriorityDelta;
  }

  const createdDelta = a.createdAt.getTime() - b.createdAt.getTime();
  if (createdDelta !== 0) {
    return createdDelta;
  }

  const updatedDelta = b.updatedAt.getTime() - a.updatedAt.getTime();
  if (updatedDelta !== 0) {
    return updatedDelta;
  }

  return b.id.localeCompare(a.id);
}

function sortSoftDeletedMergeCandidates(a: CandidateMergeSnapshot, b: CandidateMergeSnapshot, role: CandidateMergeRoleSnapshot) {
  const aPriority = matchesRole(a, role);
  const bPriority = matchesRole(b, role);

  if (aPriority !== bPriority) {
    return bPriority - aPriority;
  }

  const deletedByMergeDelta = Number(b.deletedBy === "monica-merge") - Number(a.deletedBy === "monica-merge");
  if (deletedByMergeDelta !== 0) {
    return deletedByMergeDelta;
  }

  const deletedAtDelta = (b.deletedAt?.getTime() ?? 0) - (a.deletedAt?.getTime() ?? 0);
  if (deletedAtDelta !== 0) {
    return deletedAtDelta;
  }

  const createdDelta = a.createdAt.getTime() - b.createdAt.getTime();
  if (createdDelta !== 0) {
    return createdDelta;
  }

  return b.id.localeCompare(a.id);
}

export function resolveApplyMergeTarget(input: CandidateMergeMatchInput): CandidateMergeTarget | null {
  const normalizedEmail = normalizeCandidateEmail(input.email);

  const activeMatches = input.activeCandidates
    .filter((candidate) => normalizeCandidateEmail(candidate.email) === normalizedEmail && matchesRole(candidate, input.role) > 0)
    .sort((a, b) => sortMergeCandidates(a, b, input.role));

  if (activeMatches.length > 0) {
    return {
      candidate: activeMatches[0],
      action: "update",
    };
  }

  const softDeletedMatches = input.softDeletedCandidates
    .filter((candidate) => normalizeCandidateEmail(candidate.email) === normalizedEmail && matchesRole(candidate, input.role) > 0)
    .sort((a, b) => sortSoftDeletedMergeCandidates(a, b, input.role));

  if (softDeletedMatches.length > 0) {
    return {
      candidate: softDeletedMatches[0],
      action: "restore",
    };
  }

  return null;
}

export function resolveCandidateMergeAction(input: {
  sameEmail: boolean;
  sameRole: boolean;
  activeStage?: string | null;
  hasSoftDeletedMatch?: boolean;
}): CandidateMergeAction {
  if (!input.sameEmail) {
    return "create_separate_candidate";
  }

  if (!input.sameRole) {
    return "create_separate_candidate";
  }

  if (input.hasSoftDeletedMatch) {
    return "restore_candidate";
  }

  if (!input.activeStage) {
    return "create_separate_candidate";
  }

  if (REUSABLE_SELF_SERVE_STAGES.has(input.activeStage)) {
    return "reuse_candidate";
  }

  return "block_duplicate";
}
