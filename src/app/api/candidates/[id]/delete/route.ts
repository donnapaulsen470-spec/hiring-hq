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

  const { id } = await context.params;

  if (session.role !== "admin") {
    return redirectTo(request, `/pipeline/${id}?error=${encodeURIComponent("Only admins can delete candidates")}`);
  }

  const existing = await prisma.candidate.findUnique({
    where: { id },
    select: { id: true, stage: true, deletedAt: true },
  });

  if (!existing) {
    return redirectTo(request, `/pipeline?error=${encodeURIComponent("Candidate not found")}`);
  }

  if (existing.deletedAt) {
    return redirectTo(request, "/pipeline?deleted=1");
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.candidate.update({
        where: { id },
        data: {
          deletedAt: new Date(),
          deletedBy: session.email,
        },
      });

      await tx.stageHistory.create({
        data: {
          candidateId: id,
          fromStage: existing.stage,
          toStage: existing.stage,
          changedBy: session.email,
          reason: "Candidate soft deleted (30-day retention)",
        },
      });
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Delete failed";
    return redirectTo(request, `/pipeline/${id}?error=${encodeURIComponent(message)}`);
  }

  return redirectTo(request, "/pipeline?deleted=1");
}
