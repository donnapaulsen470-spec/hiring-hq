import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";

const ackSchema = z.object({
  candidateId: z.string().min(3),
  notifiedAt: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const limitRaw = Number.parseInt(request.nextUrl.searchParams.get("limit") || "100", 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 300) : 100;

  const candidates = await prisma.candidate.findMany({
    where: {
      ndaSignedAt: { not: null },
      deletedAt: null,
    },
    include: {
      role: {
        select: {
          title: true,
        },
      },
    },
    orderBy: { ndaSignedAt: "asc" },
    take: 1000,
  });

  const items = candidates
    .filter((candidate) =>
      candidate.ndaSignedAt && (!candidate.ndaSlackNotifiedAt || candidate.ndaSlackNotifiedAt < candidate.ndaSignedAt),
    )
    .slice(0, limit);

  return NextResponse.json({
    items,
    count: items.length,
  });
}

export async function POST(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const parsed = ackSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const notifiedAt = parsed.data.notifiedAt ? new Date(parsed.data.notifiedAt) : new Date();
  const safeNotifiedAt = Number.isNaN(notifiedAt.getTime()) ? new Date() : notifiedAt;

  const candidate = await prisma.candidate.updateMany({
    where: { id: parsed.data.candidateId, deletedAt: null },
    data: {
      ndaSlackNotifiedAt: safeNotifiedAt,
    },
  });

  if (candidate.count === 0) {
    return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
