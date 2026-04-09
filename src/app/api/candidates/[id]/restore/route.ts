import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { getRequestOrigin } from "@/lib/request-security";

function redirectTo(request: Request, target: string) {
  return NextResponse.redirect(new URL(target, getRequestOrigin(request)), 303);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser();
  if (!session) {
    return redirectTo(request, "/login");
  }

  if (session.role !== "admin") {
    return redirectTo(request, "/pipeline?error=Only admins can restore candidates");
  }

  const { id } = await context.params;
  const candidate = await prisma.candidate.findUnique({ where: { id }, select: { id: true, deletedAt: true, stage: true } });
  if (!candidate || !candidate.deletedAt) {
    return redirectTo(request, "/pipeline?error=Candidate not found");
  }

  await prisma.$transaction(async (tx) => {
    await tx.candidate.update({
      where: { id },
      data: {
        deletedAt: null,
        deletedBy: null,
      },
    });

    await tx.stageHistory.create({
      data: {
        candidateId: id,
        fromStage: candidate.stage,
        toStage: candidate.stage,
        changedBy: session.email,
        reason: "Candidate restored from soft delete",
      },
    });
  });

  return redirectTo(request, `/pipeline/${id}`);
}
