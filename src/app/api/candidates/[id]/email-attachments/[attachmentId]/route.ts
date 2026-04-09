import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { ensureCandidateEmailAttachmentFile, getCandidateEmailAttachmentRoot } from "@/lib/candidate-email-attachments";
import { prisma } from "@/lib/db";
import { getRequestOrigin } from "@/lib/request-security";

const SAFE_ATTACHMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/gif",
  "image/jpeg",
  "image/png",
  "image/webp",
  "text/csv",
  "text/plain",
]);

function resolveContainedPath(inputPath: string, rootDir: string) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedFile = path.resolve(inputPath);
  if (!resolvedFile.startsWith(`${resolvedRoot}${path.sep}`) && resolvedFile !== resolvedRoot) {
    return null;
  }
  return resolvedFile;
}

function getAttachmentContentType(mimeType: string | null) {
  const normalized = (mimeType || "").trim().toLowerCase();
  if (!normalized) {
    return "application/octet-stream";
  }

  return SAFE_ATTACHMENT_MIME_TYPES.has(normalized) ? normalized : "application/octet-stream";
}

export async function GET(request: Request, context: { params: Promise<{ id: string; attachmentId: string }> }) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login", getRequestOrigin(request)));
  }

  const { id, attachmentId } = await context.params;
  const attachment = await prisma.candidateEmailAttachment.findUnique({
    where: { id: attachmentId },
    include: {
      candidate: {
        select: {
          firstName: true,
          lastName: true,
          deletedAt: true,
        },
      },
    },
  });

  if (!attachment || attachment.candidateId !== id || attachment.candidate.deletedAt) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  const rootDir = getCandidateEmailAttachmentRoot();
  const safePath = resolveContainedPath(attachment.storagePath, rootDir);
  if (!safePath) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  try {
    await ensureCandidateEmailAttachmentFile({
      candidateId: attachment.candidateId,
      messageId: attachment.messageId,
      attachmentId: attachment.attachmentId,
      filename: attachment.filename,
      storagePath: safePath,
    });
  } catch {
    return NextResponse.json({ error: "Attachment file missing" }, { status: 404 });
  }

  let file: Buffer;
  try {
    file = await fs.readFile(safePath);
  } catch {
    return NextResponse.json({ error: "Attachment file missing" }, { status: 404 });
  }

  const fileName = `${attachment.candidate.firstName}_${attachment.candidate.lastName}_${attachment.filename}`.replace(
    /[^a-zA-Z0-9._-]/g,
    "_",
  );

  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": getAttachmentContentType(attachment.mimeType),
      "Content-Disposition": `inline; filename="${fileName}"`,
    },
  });
}
