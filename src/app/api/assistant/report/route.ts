import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";
import { createCalibrationEntry, resolveCalibrationOutcome } from "@/lib/monica-calibration";
import { writeMemory } from "@/lib/monica-memory";

const reportSchema = z.discriminatedUnion("type", [
  // Report a decision Monica made (creates calibration entry)
  z.object({
    type: z.literal("decision"),
    candidateId: z.string().min(1),
    monicaAction: z.string().min(1),
    monicaScore: z.number().int().min(0).max(100).optional(),
    monicaReviewJobId: z.string().optional(),
  }),
  // Report an outcome that resolves a calibration entry
  z.object({
    type: z.literal("outcome"),
    calibrationId: z.string().min(1),
    actualOutcome: z.string().min(1),
    outcomeStage: z.string().optional(),
    humanOverride: z.boolean().optional(),
    overrideDirection: z.enum(["promoted", "demoted"]).optional(),
    feedbackNote: z.string().optional(),
  }),
  // Store a memory about a candidate or global insight
  z.object({
    type: z.literal("memory"),
    candidateId: z.string().nullable().optional(),
    memoryType: z.enum([
      "policy_commitment",
      "candidate_preference",
      "interaction_note",
      "tone_feedback",
      "tone_aggregate",
      "rubric_adjustment",
    ]),
    content: z.string().min(1),
    source: z.string().min(1),
    confidence: z.number().min(0).max(1).optional(),
    expiresAt: z.string().datetime().optional(),
  }),
]);

export async function POST(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = reportSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const data = parsed.data;

  if (data.type === "decision") {
    const entry = await createCalibrationEntry({
      candidateId: data.candidateId,
      monicaAction: data.monicaAction,
      monicaScore: data.monicaScore ?? null,
      monicaReviewJobId: data.monicaReviewJobId ?? null,
    });
    return NextResponse.json({ ok: true, calibrationId: entry.id });
  }

  if (data.type === "outcome") {
    const updated = await resolveCalibrationOutcome(data.calibrationId, {
      actualOutcome: data.actualOutcome,
      outcomeStage: data.outcomeStage,
      humanOverride: data.humanOverride,
      overrideDirection: data.overrideDirection,
      feedbackNote: data.feedbackNote,
    });
    return NextResponse.json({ ok: true, calibrationId: updated.id });
  }

  if (data.type === "memory") {
    const memory = await writeMemory({
      candidateId: data.candidateId ?? null,
      type: data.memoryType,
      content: data.content,
      source: data.source,
      confidence: data.confidence,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
    });
    return NextResponse.json({ ok: true, memoryId: memory.id });
  }

  return NextResponse.json({ error: "Unknown report type" }, { status: 400 });
}
