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
  const payslip = await prisma.candidateBackgroundPayslip.findUnique({
    where: { id },
    include: {
      verification: {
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

  if (!payslip || payslip.verification.candidate.deletedAt) {
    return NextResponse.json({ error: "Payslip not found" }, { status: 404 });
  }

  const payslipRoot = path.join(process.cwd(), "data/uploads/background-verification/payslips");
  const safePath = resolveContainedPath(payslip.filePath, payslipRoot);
  if (!safePath) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  let file: Buffer;
  try {
    file = await fs.readFile(safePath);
  } catch {
    return NextResponse.json({ error: "Payslip file missing" }, { status: 404 });
  }

  const safeName = payslip.originalName.replace(/[^a-zA-Z0-9._-]/g, "_");
  const extension = safeName.toLowerCase().split(".").pop();
  const contentType =
    extension === "png" ? "image/png" : extension === "jpg" || extension === "jpeg" ? "image/jpeg" : "application/pdf";
  const fileName = `${payslip.verification.candidate.firstName}_${payslip.verification.candidate.lastName}_${safeName}`.replace(
    /[^a-zA-Z0-9._-]/g,
    "_",
  );

  return new NextResponse(new Uint8Array(file), {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `inline; filename="${fileName}"`,
    },
  });
}
