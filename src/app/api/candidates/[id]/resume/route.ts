import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getRequestOrigin } from "@/lib/request-security";
import { resolveResumePath } from "@/lib/resume-path";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login", getRequestOrigin(request)));
  }

  const { id } = await context.params;
  const candidate = await prisma.candidate.findUnique({ where: { id } });
  if (!candidate || candidate.deletedAt) {
    return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
  }

  const resumesRoot = path.join(process.cwd(), "data/uploads/resumes");
  const safePath = await resolveResumePath(candidate.resumePath, { currentRootDir: resumesRoot });
  if (!safePath) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  const fileBuffer = await fs.readFile(safePath);
  const safeName = candidate.resumeOriginalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const extension = safeName.toLowerCase().split(".").pop();
  const contentType =
    extension === "docx"
      ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      : extension === "doc"
        ? "application/msword"
        : "application/pdf";

  return new NextResponse(fileBuffer, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `inline; filename="${safeName}"`,
    },
  });
}
