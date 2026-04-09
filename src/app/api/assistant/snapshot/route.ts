import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";

function parseSince(raw: string | null) {
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

export async function GET(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const since = parseSince(request.nextUrl.searchParams.get("since"));
  const cursor = request.nextUrl.searchParams.get("cursor") || undefined;
  const limitRaw = Number.parseInt(request.nextUrl.searchParams.get("limit") || "200", 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 500) : 200;

  const where: Prisma.CandidateWhereInput = {
    deletedAt: null,
    ...(since
      ? {
          OR: [
            { updatedAt: { gte: since } },
            { stageUpdatedAt: { gte: since } },
            { ndaSignedAt: { gte: since } },
            { lastInboundMessageAt: { gte: since } },
          ],
        }
      : {}),
  };

  const [candidates, stageMoves, unresolvedVelox, ndaSignedCandidates] = await Promise.all([
    prisma.candidate.findMany({
      where,
      orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      take: limit,
      include: {
        role: {
          select: {
            id: true,
            title: true,
          },
        },
      },
    }),
    prisma.stageHistory.findMany({
      where: since ? { createdAt: { gte: since }, candidate: { deletedAt: null } } : { candidate: { deletedAt: null } },
      orderBy: { createdAt: "desc" },
      take: 400,
    }),
    prisma.veloxHireEvent.findMany({
      where: {
        status: "unresolved",
        OR: [{ candidateId: null }, { candidate: { deletedAt: null } }],
      },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
          },
        },
      },
    }),
    prisma.candidate.findMany({
      where: { ndaSignedAt: { not: null }, deletedAt: null },
      select: { id: true, ndaSignedAt: true, ndaSlackNotifiedAt: true },
      take: 1000,
    }),
  ]);

  const pendingNdaSlack = ndaSignedCandidates.filter(
    (candidate) =>
      candidate.ndaSignedAt &&
      (!candidate.ndaSlackNotifiedAt || candidate.ndaSlackNotifiedAt < candidate.ndaSignedAt),
  ).length;

  const nextCursor = candidates.length === limit ? candidates[candidates.length - 1]?.id : null;

  return NextResponse.json({
    generatedAt: new Date().toISOString(),
    since: since?.toISOString() ?? null,
    nextCursor,
    summary: {
      candidates: candidates.length,
      stageMoves: stageMoves.length,
      unresolvedVelox: unresolvedVelox.length,
      pendingNdaSlack,
      pendingResponses: candidates.filter((candidate) => candidate.needsResponse).length,
    },
    candidates,
    stageMoves,
    unresolvedVelox,
  });
}
