import assert from "node:assert/strict";
import test from "node:test";

import {
  buildApplyUpdateData,
  computeResumeFingerprint,
  resolveApplyMergeTarget,
  type ApplyCandidateSnapshot,
  type ApplyRoleSnapshot,
} from "@/app/api/apply/intake";

function makeCandidate(input: Partial<ApplyCandidateSnapshot> & Pick<ApplyCandidateSnapshot, "id" | "email" | "stage" | "deletedAt">): ApplyCandidateSnapshot {
  return {
    id: input.id,
    email: input.email,
    roleId: input.roleId ?? null,
    platform: input.platform ?? "meta",
    level: input.level ?? "junior",
    deletedAt: input.deletedAt,
    deletedBy: input.deletedBy ?? null,
    stage: input.stage,
    firstName: input.firstName ?? "Arif",
    lastName: input.lastName ?? "Basheer",
    phone: input.phone ?? "9999999999",
    currentLocation: input.currentLocation ?? "Hyderabad",
    willingToRelocate: input.willingToRelocate ?? false,
    totalExperience: input.totalExperience ?? "5",
    relevantExperience: input.relevantExperience ?? null,
    hasAgencyExperience: input.hasAgencyExperience ?? true,
    hasNicheExperience: input.hasNicheExperience ?? true,
    currentCtc: input.currentCtc ?? "18",
    expectedCtc: input.expectedCtc ?? "24",
    noticePeriod: input.noticePeriod ?? null,
    linkedinUrl: input.linkedinUrl ?? null,
    source: input.source ?? "linkedin",
    referredBy: input.referredBy ?? null,
    coverNote: input.coverNote ?? null,
    resumePath: input.resumePath ?? "/tmp/resume.pdf",
    resumeOriginalName: input.resumeOriginalName ?? "resume.pdf",
    resumeFingerprint: input.resumeFingerprint ?? null,
    scoredResumeFingerprint: input.scoredResumeFingerprint ?? null,
    monicaScore: input.monicaScore ?? null,
    monicaEvaluation: input.monicaEvaluation ?? null,
    scoredAt: input.scoredAt ?? null,
    emailThreadId: input.emailThreadId ?? null,
    humanNotes: input.humanNotes ?? null,
    stageUpdatedAt: input.stageUpdatedAt ?? new Date("2026-03-18T00:00:00.000Z"),
    createdAt: input.createdAt ?? new Date("2026-03-01T00:00:00.000Z"),
    updatedAt: input.updatedAt ?? new Date("2026-03-18T00:00:00.000Z"),
  };
}

const role: ApplyRoleSnapshot = {
  id: "role-google-sr",
  platform: "google",
  level: "senior",
  title: "Sr Google Ads Specialist",
};

test("resolveApplyMergeTarget prefers active same-role candidate over duplicates", () => {
  const active = makeCandidate({
    id: "candidate-active",
    email: "arif@example.com",
    roleId: "role-google-sr",
    stage: "applied",
    deletedAt: null,
    createdAt: new Date("2026-03-01T00:00:00.000Z"),
    monicaScore: 79,
    resumeFingerprint: "fingerprint-old",
    scoredResumeFingerprint: "fingerprint-old",
  });

  const duplicate = makeCandidate({
    id: "candidate-duplicate",
    email: "arif@example.com",
    roleId: "role-google-sr",
    stage: "applied",
    deletedAt: null,
    createdAt: new Date("2026-03-12T00:00:00.000Z"),
    monicaScore: 85,
    resumeFingerprint: "fingerprint-new",
    scoredResumeFingerprint: "fingerprint-new",
  });

  const target = resolveApplyMergeTarget({
    email: "arif@example.com",
    role,
    activeCandidates: [duplicate, active],
    softDeletedCandidates: [],
  });

  assert.equal(target?.candidate.id, "candidate-active");
  assert.equal(target?.action, "update");
});

test("resolveApplyMergeTarget restores a matching soft-deleted monica-merge row", () => {
  const deleted = makeCandidate({
    id: "candidate-deleted",
    email: "arif@example.com",
    roleId: "role-google-sr",
    stage: "rejected",
    deletedAt: new Date("2026-03-10T00:00:00.000Z"),
    deletedBy: "monica-merge",
  });

  const target = resolveApplyMergeTarget({
    email: "arif@example.com",
    role,
    activeCandidates: [],
    softDeletedCandidates: [deleted],
  });

  assert.equal(target?.candidate.id, "candidate-deleted");
  assert.equal(target?.action, "restore");
});

test("resolveApplyMergeTarget does not merge same-email candidates on a different role", () => {
  const metaRoleCandidate = makeCandidate({
    id: "candidate-meta",
    email: "arif@example.com",
    roleId: "role-meta-sr",
    platform: "meta",
    level: "senior",
    stage: "applied",
    deletedAt: null,
  });

  const target = resolveApplyMergeTarget({
    email: "arif@example.com",
    role,
    activeCandidates: [metaRoleCandidate],
    softDeletedCandidates: [],
  });

  assert.equal(target, null);
});

test("buildApplyUpdateData keeps score fields when fingerprint is unchanged", () => {
  const candidate = makeCandidate({
    id: "candidate-active",
    email: "arif@example.com",
    roleId: "role-google-sr",
    stage: "interview_review",
    deletedAt: null,
    monicaScore: 79,
    monicaEvaluation: { score: 79 },
    scoredAt: new Date("2026-03-16T00:00:00.000Z"),
    resumeFingerprint: "fingerprint-a",
    scoredResumeFingerprint: "fingerprint-a",
    humanNotes: "Keep existing note",
    emailThreadId: "thread-123",
  });

  const update = buildApplyUpdateData({
    candidate,
    form: {
      roleId: "role-google-sr",
      email: "arif@example.com",
      firstName: "Arif",
      lastName: "Basheer",
      phone: "9999999999",
      currentLocation: "Hyderabad",
      willingToRelocate: false,
      totalExperience: "6",
      relevantExperience: "4",
      hasAgencyExperience: true,
      hasNicheExperience: true,
      currentCtc: "20",
      expectedCtc: "26",
      noticePeriod: "30 days",
      linkedinUrl: "https://linkedin.com/in/arif",
      source: "linkedin",
      referredBy: undefined,
      coverNote: undefined,
    },
    role,
    resume: {
      originalName: "resume.pdf",
      path: "/tmp/new-resume.pdf",
      fingerprint: "fingerprint-a",
    },
  });

  assert.equal(update.data.monicaScore, undefined);
  assert.equal(update.data.monicaEvaluation, undefined);
  assert.equal(update.data.scoredAt, undefined);
  assert.equal(update.data.resumeFingerprint, "fingerprint-a");
  assert.equal(update.data.scoredResumeFingerprint, undefined);
  assert.equal(update.keepExistingScore, true);
});

test("buildApplyUpdateData clears score fields when fingerprint changes", () => {
  const candidate = makeCandidate({
    id: "candidate-active",
    email: "arif@example.com",
    roleId: "role-google-sr",
    stage: "interview_review",
    deletedAt: null,
    monicaScore: 79,
    monicaEvaluation: { score: 79 },
    scoredAt: new Date("2026-03-16T00:00:00.000Z"),
    resumeFingerprint: "fingerprint-a",
    scoredResumeFingerprint: "fingerprint-a",
    humanNotes: "Keep existing note",
    emailThreadId: "thread-123",
  });

  const update = buildApplyUpdateData({
    candidate,
    form: {
      roleId: "role-google-sr",
      email: "arif@example.com",
      firstName: "Arif",
      lastName: "Basheer",
      phone: "9999999999",
      currentLocation: "Hyderabad",
      willingToRelocate: false,
      totalExperience: "6",
      relevantExperience: "4",
      hasAgencyExperience: true,
      hasNicheExperience: true,
      currentCtc: "20",
      expectedCtc: "26",
      noticePeriod: "30 days",
      linkedinUrl: "https://linkedin.com/in/arif",
      source: "linkedin",
      referredBy: undefined,
      coverNote: undefined,
    },
    role,
    resume: {
      originalName: "resume.pdf",
      path: "/tmp/new-resume.pdf",
      fingerprint: "fingerprint-b",
    },
  });

  assert.equal(update.data.monicaScore, null);
  assert.equal(update.data.monicaEvaluation, null);
  assert.equal(update.data.scoredAt, null);
  assert.equal(update.data.resumeFingerprint, "fingerprint-b");
  assert.equal(update.data.scoredResumeFingerprint, null);
  assert.equal(update.keepExistingScore, false);
});

test("computeResumeFingerprint is stable for the same bytes", () => {
  const first = computeResumeFingerprint(Buffer.from("resume-bytes"));
  const second = computeResumeFingerprint(Buffer.from("resume-bytes"));

  assert.equal(first, second);
});
