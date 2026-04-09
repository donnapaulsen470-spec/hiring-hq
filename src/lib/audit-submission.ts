import fs from "node:fs/promises";
import path from "node:path";
import { createHmac, randomBytes, randomUUID } from "node:crypto";

import { prisma } from "@/lib/db";
import { transitionCandidate } from "@/lib/stage";

const AUDIT_SUBMISSION_TOKEN_DAYS = 14;
const DEFAULT_APP_URL = "https://localhost:3001";
const AUDIT_UPLOAD_DIR = path.join(process.cwd(), "data/uploads/audit-submissions");
const MAX_FILE_BYTES = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = new Set([".pdf", ".jpg", ".jpeg", ".png", ".doc", ".docx", ".xls", ".xlsx", ".pptx", ".zip"]);

function getAuditSecrets() {
  const values = [process.env.NDA_LINK_SECRET, process.env.JWT_SECRET].filter(
    (value): value is string => Boolean(value && value.trim()),
  );
  const unique = Array.from(new Set(values));
  if (unique.length === 0) {
    throw new Error("NDA_LINK_SECRET is missing");
  }
  return unique;
}

function hashTokenWithSecret(token: string, secret: string) {
  return createHmac("sha256", secret).update(token).digest("hex");
}

function hashAuditToken(token: string) {
  return hashTokenWithSecret(token, getAuditSecrets()[0]);
}

function buildAuditTokenHashes(token: string) {
  return Array.from(new Set(getAuditSecrets().map((secret) => hashTokenWithSecret(token, secret))));
}

function cleanFileName(originalName: string) {
  return originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
}

export function isAuditTokenExpired(tokenExpiresAt: Date, now: Date = new Date()) {
  return tokenExpiresAt.getTime() < now.getTime();
}

export function buildAuditSubmissionLink(token: string, origin?: string) {
  const base = (origin || process.env.APP_URL || DEFAULT_APP_URL).replace(/\/$/, "");
  return `${base}/audit/${token}`;
}

export async function createOrRotateAuditSubmission(candidateId: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: { id: true },
  });

  if (!candidate) {
    throw new Error("Candidate not found");
  }

  const token = randomBytes(16).toString("base64url");
  const tokenHash = hashAuditToken(token);
  const now = new Date();
  const tokenExpiresAt = new Date(now.getTime() + AUDIT_SUBMISSION_TOKEN_DAYS * 24 * 60 * 60 * 1000);

  const link = buildAuditSubmissionLink(token);

  await prisma.$transaction([
    prisma.candidateAuditSubmission.upsert({
      where: { candidateId },
      update: {
        tokenHash,
        tokenExpiresAt,
        tokenUsedAt: null,
        submittedAt: null,
        notes: null,
      },
      create: {
        candidateId,
        tokenHash,
        tokenExpiresAt,
      },
    }),
    prisma.candidate.update({
      where: { id: candidateId },
      data: { auditSubmissionLink: link },
    }),
  ]);

  return { token, link };
}

export async function getAuditSubmissionByToken(token: string) {
  const tokenHashes = buildAuditTokenHashes(token);

  const record = await prisma.candidateAuditSubmission.findFirst({
    where: {
      tokenHash: { in: tokenHashes },
    },
    include: {
      candidate: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          stage: true,
          auditBrand: true,
          auditBrandUrl: true,
          auditDeadline: true,
          deletedAt: true,
        },
      },
      files: {
        orderBy: { uploadedAt: "asc" },
      },
    },
  });

  if (!record || record.candidate.deletedAt) {
    return null;
  }

  return record;
}

async function saveAuditFiles(submissionId: string, files: File[]) {
  await fs.mkdir(AUDIT_UPLOAD_DIR, { recursive: true });

  const created: Array<{ filePath: string; originalName: string }> = [];
  for (const file of files) {
    const originalName = file.name.trim();
    const extension = path.extname(originalName).toLowerCase();

    if (!extension || !ALLOWED_EXTENSIONS.has(extension)) {
      throw new Error("invalid_file_type");
    }
    if (file.size > MAX_FILE_BYTES) {
      throw new Error("file_too_large");
    }

    const fileName = `${Date.now()}-${randomUUID()}-${cleanFileName(originalName)}`;
    const filePath = path.join(AUDIT_UPLOAD_DIR, fileName);
    const buffer = Buffer.from(await file.arrayBuffer());
    await fs.writeFile(filePath, buffer);
    created.push({ filePath, originalName });
  }

  if (created.length === 0) {
    throw new Error("file_required");
  }

  await prisma.candidateAuditFile.createMany({
    data: created.map((f) => ({
      submissionId,
      filePath: f.filePath,
      originalName: f.originalName,
    })),
  });
}

type SubmitAuditInput = {
  token: string;
  notes: string;
  files: File[];
};

export async function submitAuditByToken(input: SubmitAuditInput) {
  const record = await getAuditSubmissionByToken(input.token.trim());

  if (!record) {
    throw new Error("invalid_token");
  }

  if (record.submittedAt) {
    throw new Error("already_submitted");
  }

  if (record.tokenExpiresAt.getTime() < Date.now()) {
    throw new Error("token_expired");
  }

  if (record.candidate.stage !== "audit_pending") {
    throw new Error("invalid_stage");
  }

  await saveAuditFiles(record.id, input.files);

  await prisma.candidateAuditSubmission.update({
    where: { id: record.id },
    data: {
      submittedAt: new Date(),
      tokenUsedAt: new Date(),
      notes: input.notes.trim() || null,
    },
  });

  await prisma.candidate.update({
    where: { id: record.candidateId },
    data: { auditSubmittedAt: new Date() },
  });

  await transitionCandidate({
    candidateId: record.candidateId,
    toStage: "audit_review",
    changedBy: "system",
    reason: "Audit submitted by candidate",
  });

  return { candidateId: record.candidateId };
}
