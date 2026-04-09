import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";
import { applyVeloxEventToCandidate, findVeloxCandidateMatch } from "@/lib/velox";

const veloxEventSchema = z.object({
  providerMessageId: z.string().min(3),
  providerThreadId: z.string().optional(),
  candidateName: z.string().min(2),
  candidateEmail: z.string().email().optional(),
  assessmentName: z.string().optional(),
  roleHint: z.string().optional(),
  interviewScore: z.number().int().min(0).max(10).optional(),
  proctoringScore: z.number().int().min(0).max(10).optional(),
  communicationScore: z.number().int().min(0).max(10).optional(),
  summaryText: z.string().optional(),
  payload: z.unknown().optional(),
  applyMatch: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const status = request.nextUrl.searchParams.get("status") || "unresolved";
  const limitRaw = Number.parseInt(request.nextUrl.searchParams.get("limit") || "100", 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 500) : 100;

  const items = await prisma.veloxHireEvent.findMany({
    where: status === "all" ? undefined : { status },
    include: {
      candidate: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          stage: true,
          role: {
            select: {
              title: true,
            },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  return NextResponse.json({ items });
}

export async function POST(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const parsed = veloxEventSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const input = parsed.data;
  const applyMatch = input.applyMatch ?? true;

  const baseData = {
    providerThreadId: input.providerThreadId?.trim() || null,
    candidateName: input.candidateName.trim(),
    candidateEmail: input.candidateEmail?.trim().toLowerCase() || null,
    assessmentName: input.assessmentName?.trim() || null,
    roleHint: input.roleHint?.trim() || null,
    interviewScore: input.interviewScore ?? null,
    proctoringScore: input.proctoringScore ?? null,
    communicationScore: input.communicationScore ?? null,
    summaryText: input.summaryText?.trim() || null,
    payload: input.payload ?? {},
  };

  const event = await prisma.veloxHireEvent.upsert({
    where: { providerMessageId: input.providerMessageId.trim() },
    update: baseData,
    create: {
      providerMessageId: input.providerMessageId.trim(),
      ...baseData,
    },
  });

  const matchedCandidate = await findVeloxCandidateMatch({
    candidateName: baseData.candidateName,
    candidateEmail: baseData.candidateEmail,
    roleHint: baseData.roleHint,
  });

  if (!matchedCandidate) {
    const unresolved = await prisma.veloxHireEvent.update({
      where: { id: event.id },
      data: {
        status: "unresolved",
        candidateId: null,
      },
    });

    return NextResponse.json({
      ok: true,
      status: "unresolved",
      event: unresolved,
    });
  }

  const now = new Date();

  const matched = await prisma.veloxHireEvent.update({
    where: { id: event.id },
    data: {
      status: event.appliedAt ? "applied" : "matched",
      candidateId: matchedCandidate.id,
      matchedAt: event.matchedAt ?? now,
    },
  });

  if (!applyMatch || matched.appliedAt) {
    return NextResponse.json({
      ok: true,
      status: matched.status,
      candidateId: matchedCandidate.id,
      event: matched,
    });
  }

  const applied = await applyVeloxEventToCandidate({
    eventId: matched.id,
    candidateId: matchedCandidate.id,
    changedBy: "monica",
  });

  return NextResponse.json({
    ok: true,
    status: applied.status,
    candidateId: matchedCandidate.id,
    event: applied,
  });
}
