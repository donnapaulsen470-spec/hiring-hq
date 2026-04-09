import fs from "node:fs/promises";
import path from "node:path";

import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getRequestOrigin } from "@/lib/request-security";

function resolveContainedPath(inputPath: string, rootDir: string) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedFile = path.resolve(inputPath);
  if (!resolvedFile.startsWith(`${resolvedRoot}${path.sep}`) && resolvedFile !== resolvedRoot) {
    return null;
  }
  return resolvedFile;
}

function normalizeLegacyNdaPath(inputPath: string, rootDir: string) {
  const fileName = path.basename(inputPath);
  return path.join(rootDir, fileName);
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login", getRequestOrigin(request)));
  }

  const { id } = await context.params;

  const nda = await prisma.candidateNda.findUnique({
    where: { candidateId: id },
    select: {
      signedPdfPath: true,
      acceptedName: true,
      acceptedAt: true,
      candidate: {
        select: {
          firstName: true,
          lastName: true,
          deletedAt: true,
        },
      },
    },
  });

  if (!nda || !nda.signedPdfPath || nda.candidate.deletedAt) {
    return NextResponse.json({ error: "Signed NDA not found" }, { status: 404 });
  }

  const ndaRoot = path.join(process.cwd(), "data/uploads/nda");

  let safePath = resolveContainedPath(nda.signedPdfPath, ndaRoot);
  if (!safePath && nda.signedPdfPath.includes("/monica-hire/data/uploads/nda/")) {
    safePath = resolveContainedPath(normalizeLegacyNdaPath(nda.signedPdfPath, ndaRoot), ndaRoot);
  }

  if (!safePath) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  let file: Buffer;
  try {
    file = await fs.readFile(safePath);
  } catch {
    return NextResponse.json({ error: "Signed NDA file missing" }, { status: 404 });
  }

  const fileName = `${nda.candidate.firstName}_${nda.candidate.lastName}_NDA.pdf`.replace(/[^a-zA-Z0-9._-]/g, "_");

  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${fileName}"`,
    },
  });
}
