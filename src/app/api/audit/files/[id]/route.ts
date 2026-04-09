import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

function resolveContainedPath(inputPath: string, rootDir: string) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedFile = path.resolve(inputPath);
  if (!resolvedFile.startsWith(`${resolvedRoot}${path.sep}`) && resolvedFile !== resolvedRoot) {
    return null;
  }
  return resolvedFile;
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login", process.env.APP_URL || request.url));
  }

  const { id } = await context.params;
  const file = await prisma.candidateAuditFile.findUnique({
    where: { id },
    include: {
      submission: {
        include: {
          candidate: {
            select: {
              firstName: true,
              lastName: true,
              deletedAt: true,
            },
          },
        },
      },
    },
  });

  if (!file || file.submission.candidate.deletedAt) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  const auditRoot = path.join(process.cwd(), "data/uploads/audit-submissions");
  const safePath = resolveContainedPath(file.filePath, auditRoot);
  if (!safePath) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  let data: Buffer;
  try {
    data = await fs.readFile(safePath);
  } catch {
    return NextResponse.json({ error: "File missing" }, { status: 404 });
  }

  const safeName = file.originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const extension = safeName.toLowerCase().split(".").pop();
  const contentTypeMap: Record<string, string> = {
    pdf: "application/pdf",
    png: "image/png",
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    doc: "application/msword",
    docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    xls: "application/vnd.ms-excel",
    xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    zip: "application/zip",
  };
  const contentType = contentTypeMap[extension ?? ""] ?? "application/octet-stream";
  const fileName = `${file.submission.candidate.firstName}_${file.submission.candidate.lastName}_audit_${safeName}`.replace(
    /[^a-zA-Z0-9._-]/g,
    "_",
  );

  return new NextResponse(new Uint8Array(data), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `inline; filename="${fileName}"`,
    },
  });
}
