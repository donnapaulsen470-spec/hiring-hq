import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { completeMonicaInboxJob } from "@/lib/monica-inbox";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";

const completeSchema = z.object({
  subject: z.string().min(1),
  bodyText: z.string().min(1),
  provider: z.string().optional(),
  completedAt: z.string().optional(),
  createdBy: z.string().optional(),
});

export async function POST(request: NextRequest, context: { params: Promise<{ id: string }> }) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const parsed = completeSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const { id } = await context.params;

  try {
    const result = await completeMonicaInboxJob(id, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Inbox job not found";
    const status = message === "Inbox job not found" ? 404 : message === "Inbox job is not active" ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
