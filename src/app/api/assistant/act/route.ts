import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";
import { evaluateAction } from "@/lib/monica-trust";

const actSchema = z.object({
  actionType: z.enum(["reject", "advance", "draft_reply", "send_email", "follow_up"]),
  candidateId: z.string().min(1),
  payload: z.record(z.string(), z.unknown()).default({}),
  reason: z.string().min(1),
  candidateScore: z.number().optional(),
  targetStage: z.string().optional(),
  replyContent: z.string().optional(),
  overridingHumanDecision: z.boolean().optional(),
});

export async function POST(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const parsed = actSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid payload", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const result = await evaluateAction(parsed.data);

  return NextResponse.json(result);
}
