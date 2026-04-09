import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { ingestCandidateMessages } from "@/lib/candidate-messages";
import { prisma } from "@/lib/db";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";

const messageSchema = z.object({
  candidateId: z.string().optional(),
  messageId: z.string().min(3),
  threadId: z.string().min(3),
  direction: z.enum(["inbound", "outbound"]),
  fromEmail: z.string().email(),
  toEmail: z.string().email(),
  candidateEmail: z.string().email().optional(),
  subject: z.string().min(1),
  snippet: z.string().optional(),
  bodyText: z.string().optional(),
  bodyHtml: z.string().optional(),
  occurredAt: z.string(),
});

const ingestSchema = z.object({
  messages: z.array(messageSchema).min(1),
});

function normalizeEmail(value: string | undefined) {
  return (value || "").trim().toLowerCase();
}

export async function POST(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const parsed = ingestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const { ingested, skipped, unresolved } = await ingestCandidateMessages(
    parsed.data.messages.map((item) => ({
      ...item,
      fromEmail: normalizeEmail(item.fromEmail),
      toEmail: normalizeEmail(item.toEmail),
      candidateEmail: normalizeEmail(item.candidateEmail),
    })),
    prisma,
  );

  return NextResponse.json({
    ok: true,
    ingested,
    skipped,
    unresolved,
  });
}

export async function GET(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const candidateId = request.nextUrl.searchParams.get("candidateId") || undefined;
  const threadId = request.nextUrl.searchParams.get("threadId") || undefined;
  const limitRaw = Number.parseInt(request.nextUrl.searchParams.get("limit") || "100", 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 500) : 100;

  const items = await prisma.candidateEmailMessage.findMany({
    where: {
      ...(candidateId ? { candidateId } : {}),
      ...(threadId ? { threadId } : {}),
      candidate: { deletedAt: null },
    },
    orderBy: { occurredAt: "desc" },
    take: limit,
  });

  return NextResponse.json({ items });
}
