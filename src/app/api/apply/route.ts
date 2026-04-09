import fs from "node:fs/promises";
import path from "node:path";

import { Prisma, Source } from "@prisma/client";
import { randomUUID } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { queueEmail } from "@/lib/email-queue";
import { createMonicaReviewJob, kickOffMonicaReviewProcessing } from "@/lib/monica-review";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, rateLimitResponse } from "@/lib/request-security";
import { buildPublicStatusTokenCookie, ensurePublicStatusToken } from "@/lib/public-status";
import {
  buildApplyCreateData,
  buildApplyUpdateData,
  computeResumeFingerprint,
  resolveApplyMergeTarget,
  type ApplyCandidateSnapshot,
  type ApplyFormInput,
  type ApplyRoleSnapshot,
} from "@/app/api/apply/intake";

const MAX_RESUME_BYTES = 20 * 1024 * 1024;

const applySchema = z.object({
  roleId: z.string().uuid(),
  email: z.string().email(),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().min(6),
  currentLocation: z.string().min(2),
  willingToRelocate: z.boolean().default(false),
  totalExperience: z.string().min(1),
  relevantExperience: z.string().optional(),
  hasAgencyExperience: z.boolean().default(false),
  hasNicheExperience: z.boolean().default(false),
  currentCtc: z.string().min(1),
  expectedCtc: z.string().min(1),
  noticePeriod: z.string().optional(),
  linkedinUrl: z.string().optional(),
  source: z.enum(["linkedin", "referral", "cold_outreach", "job_board", "other"]),
  referredBy: z.string().optional(),
  coverNote: z.string().optional(),
});

function boolFromForm(value: FormDataEntryValue | null) {
  if (!value) {
    return false;
  }
  return value === "on" || value === "true" || value === "1";
}

function cleanFileName(originalName: string) {
  return originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
}

function redirectAfterPost(request: Request, pathname: string) {
  return NextResponse.redirect(new URL(pathname, process.env.APP_URL || request.url), 303);
}

function getRoleIdFromReferer(request: Request) {
  const referer = request.headers.get("referer");
  if (!referer) {
    return "";
  }

  try {
    const refererUrl = new URL(referer);
    const match = refererUrl.pathname.match(/^\/apply\/([0-9a-f-]+)\/?$/i);
    return match?.[1] ?? "";
  } catch {
    return "";
  }
}

function redirectAfterApplyError(request: Request, roleId: string, error: string) {
  if (!roleId) {
    return redirectAfterPost(request, `/?error=${encodeURIComponent(error)}`);
  }
  return redirectAfterPost(request, `/apply/${roleId}?error=${encodeURIComponent(error)}`);
}

function redirectAfterApplySuccess(request: Request, token: string) {
  const response = redirectAfterPost(request, "/thank-you");
  response.cookies.set(buildPublicStatusTokenCookie(token));
  return response;
}

function isUniqueConstraintError(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

function toApplyForm(data: z.infer<typeof applySchema>): ApplyFormInput {
  return {
    ...data,
    roleId: data.roleId,
    source: data.source as Source,
    relevantExperience: data.relevantExperience?.trim() || undefined,
    noticePeriod: data.noticePeriod?.trim() || undefined,
    linkedinUrl: data.linkedinUrl?.trim() || undefined,
    referredBy: data.referredBy?.trim() || undefined,
    coverNote: data.coverNote?.trim() || undefined,
  };
}

function toRoleSnapshot(role: { id: string; title: string; platform: ApplyRoleSnapshot["platform"]; level: ApplyRoleSnapshot["level"] }): ApplyRoleSnapshot {
  return {
    id: role.id,
    title: role.title,
    platform: role.platform,
    level: role.level,
  };
}

function buildCandidateSelection() {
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

async function loadApplyMergeCandidates(email: string, role: { id: string; platform: ApplyRoleSnapshot["platform"]; level: ApplyRoleSnapshot["level"] }) {
  const fuzzyMatch: Record<string, unknown>[] = [{ roleId: null }, { level: role.level }];
  if (role.platform) {
    fuzzyMatch.push({ platform: role.platform });
  }
  const where = {
    email: { equals: email, mode: "insensitive" as const },
    OR: [{ roleId: role.id }, { AND: fuzzyMatch }],
  };

  const candidates = await prisma.candidate.findMany({
    where: {
      ...where,
      deletedAt: null,
    },
    select: buildCandidateSelection(),
  });

  const softDeletedCandidates = await prisma.candidate.findMany({
    where: {
      ...where,
      deletedAt: { not: null },
    },
    select: buildCandidateSelection(),
  });

  return { activeCandidates: candidates as ApplyCandidateSnapshot[], softDeletedCandidates: softDeletedCandidates as ApplyCandidateSnapshot[] };
}

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) {
    return originError;
  }

  const limit = checkRateLimit(request, "apply", { limit: 3 });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec);
  }

  let formData: FormData;

  try {
    formData = await request.formData();
  } catch (error) {
    console.error("[apply-formdata-parse]", error);
    return redirectAfterApplyError(request, getRoleIdFromReferer(request), "resume_too_large");
  }

  const requestedRoleId = String(formData.get("roleId") ?? "").trim();

  const resume = formData.get("resume");
  if (!(resume instanceof File)) {
    return redirectAfterApplyError(request, requestedRoleId, "resume_missing");
  }

  if (resume.size > MAX_RESUME_BYTES) {
    return redirectAfterApplyError(request, requestedRoleId, "resume_too_large");
  }

  const rawData = {
    roleId: requestedRoleId,
    email: String(formData.get("email") ?? "").trim().toLowerCase(),
    firstName: String(formData.get("firstName") ?? "").trim(),
    lastName: String(formData.get("lastName") ?? "").trim(),
    phone: String(formData.get("phone") ?? "").trim(),
    currentLocation: String(formData.get("currentLocation") ?? "").trim(),
    willingToRelocate: boolFromForm(formData.get("willingToRelocate")),
    totalExperience: String(formData.get("totalExperience") ?? "").trim(),
    relevantExperience: String(formData.get("relevantExperience") ?? "").trim() || undefined,
    hasAgencyExperience: boolFromForm(formData.get("hasAgencyExperience")),
    hasNicheExperience: boolFromForm(formData.get("hasNicheExperience")),
    currentCtc: String(formData.get("currentCtc") ?? "").trim(),
    expectedCtc: String(formData.get("expectedCtc") ?? "").trim(),
    noticePeriod: String(formData.get("noticePeriod") ?? "").trim() || undefined,
    linkedinUrl: String(formData.get("linkedinUrl") ?? "").trim() || undefined,
    source: String(formData.get("source") ?? "other").trim(),
    referredBy: String(formData.get("referredBy") ?? "").trim() || undefined,
    coverNote: String(formData.get("coverNote") ?? "").trim() || undefined,
  };

  const parsed = applySchema.safeParse(rawData);
  if (!parsed.success) {
    return redirectAfterApplyError(request, requestedRoleId, "invalid");
  }

  const role = await prisma.role.findFirst({
    where: {
      id: parsed.data.roleId,
      status: "open",
    },
    select: {
      id: true,
      title: true,
      platform: true,
      level: true,
    },
  });
  if (!role) {
    return redirectAfterApplyError(request, requestedRoleId, "invalid");
  }

  const form = toApplyForm(parsed.data);
  const roleSnapshot = toRoleSnapshot(role);

  const extension = path.extname(resume.name).toLowerCase();
  if (!extension || ![".pdf"].includes(extension)) {
    return redirectAfterApplyError(request, requestedRoleId, "resume_type");
  }

  const uploadDir = path.join(process.cwd(), "data/uploads/resumes");
  await fs.mkdir(uploadDir, { recursive: true });

  const fileName = `${Date.now()}-${randomUUID()}-${cleanFileName(resume.name)}`;
  const filePath = path.join(uploadDir, fileName);
  const buffer = Buffer.from(await resume.arrayBuffer());
  const resumeFingerprint = computeResumeFingerprint(buffer);
  await fs.writeFile(filePath, buffer);
  try {
    const mergeCandidates = await loadApplyMergeCandidates(form.email, role);
    const mergeTarget = resolveApplyMergeTarget({
      email: form.email,
      role: roleSnapshot,
      activeCandidates: mergeCandidates.activeCandidates,
      softDeletedCandidates: mergeCandidates.softDeletedCandidates,
    });

    if (mergeTarget) {
      const update = buildApplyUpdateData({
        candidate: mergeTarget.candidate,
        form,
        role: roleSnapshot,
        resume: {
          originalName: resume.name,
          path: filePath,
          fingerprint: resumeFingerprint,
        },
      });

      await prisma.$transaction(async (tx) => {
        await tx.candidate.update({
          where: { id: mergeTarget.candidate.id },
          data: update.data,
        });

        if (!update.keepExistingScore) {
          await createMonicaReviewJob({
            candidateId: mergeTarget.candidate.id,
            trigger: "application_received",
            tx,
          });
        }
      });

      if (!update.keepExistingScore) {
        kickOffMonicaReviewProcessing({ limit: 1, reason: "application_received" });
      }

      const publicStatus = await ensurePublicStatusToken(mergeTarget.candidate.id);
      return redirectAfterApplySuccess(request, publicStatus.token);
    }

    try {
      const created = await prisma.$transaction(async (tx) => {
        const candidate = await tx.candidate.create({
          data: buildApplyCreateData({
            form,
            role: roleSnapshot,
            resume: {
              originalName: resume.name,
              path: filePath,
              fingerprint: resumeFingerprint,
            },
          }),
        });

        await tx.stageHistory.create({
          data: {
            candidateId: candidate.id,
            fromStage: null,
            toStage: "applied",
            changedBy: "candidate",
            reason: "Application submitted",
          },
        });

        await createMonicaReviewJob({
          candidateId: candidate.id,
          trigger: "application_received",
          tx,
        });

        return candidate;
      });

      const publicStatus = await ensurePublicStatusToken(created.id);

      try {
        await queueEmail("application_received", created.id);
      } catch (error) {
        console.error("application_received email failed", error);
      }

      kickOffMonicaReviewProcessing({ limit: 1, reason: "application_received" });
      return redirectAfterApplySuccess(request, publicStatus.token);
    } catch (error) {
      if (!isUniqueConstraintError(error)) {
        throw error;
      }

      const retryCandidates = await loadApplyMergeCandidates(form.email, role);
      const retryTarget = resolveApplyMergeTarget({
        email: form.email,
        role: roleSnapshot,
        activeCandidates: retryCandidates.activeCandidates,
        softDeletedCandidates: retryCandidates.softDeletedCandidates,
      });

      if (!retryTarget) {
        throw error;
      }

      const update = buildApplyUpdateData({
        candidate: retryTarget.candidate,
        form,
        role: roleSnapshot,
        resume: {
          originalName: resume.name,
          path: filePath,
          fingerprint: resumeFingerprint,
        },
      });

      await prisma.$transaction(async (tx) => {
        await tx.candidate.update({
          where: { id: retryTarget.candidate.id },
          data: update.data,
        });

        if (!update.keepExistingScore) {
          await createMonicaReviewJob({
            candidateId: retryTarget.candidate.id,
            trigger: "application_received",
            tx,
          });
        }
      });

      if (!update.keepExistingScore) {
        kickOffMonicaReviewProcessing({ limit: 1, reason: "application_received" });
      }

      const publicStatus = await ensurePublicStatusToken(retryTarget.candidate.id);
      return redirectAfterApplySuccess(request, publicStatus.token);
    }
  } catch (error) {
    await fs.unlink(filePath).catch(() => {});
    throw error;
  }
}
