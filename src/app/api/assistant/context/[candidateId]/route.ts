import { NextRequest, NextResponse } from "next/server";

import { prisma } from "@/lib/db";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";
import { getMemoriesForPrompt, formatMemoriesForPrompt } from "@/lib/monica-memory";
import { getAllTrustLevels } from "@/lib/monica-calibration";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ candidateId: string }> },
) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) return auth.response;

  const { candidateId } = await params;

  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      stage: true,
      platform: true,
      level: true,
      monicaScore: true,
      needsResponse: true,
      stageUpdatedAt: true,
      lastInboundMessageAt: true,
      role: { select: { title: true } },
    },
  });

  if (!candidate) {
    return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
  }

  // Structured memories from our learning system
  const memoriesRaw = await prisma.$queryRaw<
    Array<{ type: string; content: string; confidence: number; createdAt: Date }>
  >`
    SELECT type, content, confidence, "createdAt"
    FROM monica_memories
    WHERE ("candidateId" = ${candidateId} OR "candidateId" IS NULL)
    AND confidence > 0.1
    AND ("expiresAt" IS NULL OR "expiresAt" > NOW())
    ORDER BY confidence DESC
    LIMIT 15
  `;

  // Recent calibration history for this candidate
  const calibrations = await prisma.monicaCalibration.findMany({
    where: { candidateId },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      monicaAction: true,
      monicaScore: true,
      actualOutcome: true,
      humanOverride: true,
      overrideDirection: true,
      feedbackNote: true,
      resolvedAt: true,
      createdAt: true,
    },
  });

  // Current trust levels (global, not per-candidate)
  const trustLevels = await getAllTrustLevels();

  // Pending actions for this candidate
  const pendingActions = await prisma.monicaPendingAction.findMany({
    where: { candidateId, status: "pending" },
    orderBy: { createdAt: "desc" },
    take: 5,
    select: {
      id: true,
      actionType: true,
      reason: true,
      trustConfidence: true,
      expiresAt: true,
      createdAt: true,
    },
  });

  // Format memories as a prompt-ready string
  const promptMemories = formatMemoriesForPrompt(
    memoriesRaw.map((m) => ({ type: m.type, content: m.content, confidence: m.confidence })),
    10,
  );

  return NextResponse.json({
    candidate,
    memories: {
      raw: memoriesRaw,
      formatted: promptMemories || null,
    },
    calibrations,
    trustLevels: trustLevels.map((t) => ({
      actionType: t.actionType,
      mode: t.mode,
      confidence: t.confidence,
      totalDecisions: t.totalDecisions,
    })),
    pendingActions,
  });
}
