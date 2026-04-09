import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { prisma } from "@/lib/db";
import { completeLatestActiveMonicaInboxJobForCandidate } from "@/lib/monica-inbox";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";

const upsertDraftSchema = z.object({
  draftId: z.string().optional(),
  candidateId: z.string().min(3),
  sourceMessageId: z.string().optional(),
  subject: z.string().min(1),
  bodyText: z.string().min(1),
  createdBy: z.string().optional(),
});

export async function GET(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const candidateId = request.nextUrl.searchParams.get("candidateId") || undefined;
  const status = request.nextUrl.searchParams.get("status") || "draft";
  const limitRaw = Number.parseInt(request.nextUrl.searchParams.get("limit") || "100", 10);
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), 300) : 100;

  const drafts = await prisma.candidateReplyDraft.findMany({
    where: {
      ...(candidateId ? { candidateId } : {}),
      ...(status === "all" ? {} : { status }),
      candidate: { deletedAt: null },
    },
    include: {
      candidate: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          stage: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
    take: limit,
  });

  return NextResponse.json({ drafts });
}

export async function POST(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const body = await request.json().catch(() => null);
  const parsed = upsertDraftSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const input = parsed.data;

  const candidate = await prisma.candidate.findFirst({
    where: { id: input.candidateId, deletedAt: null },
    select: { id: true },
  });

  if (!candidate) {
    return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
  }

  const draft = input.draftId
    ? await prisma.candidateReplyDraft.update({
        where: { id: input.draftId },
        data: {
          subject: input.subject.trim(),
          bodyText: input.bodyText,
          sourceMessageId: input.sourceMessageId?.trim() || null,
          updatedBy: input.createdBy || "monica",
          status: "draft",
        },
      })
    : await prisma.candidateReplyDraft.create({
        data: {
          candidateId: input.candidateId,
          sourceMessageId: input.sourceMessageId?.trim() || null,
          subject: input.subject.trim(),
          bodyText: input.bodyText,
          createdBy: input.createdBy || "monica",
          status: "draft",
        },
      });

  await prisma.candidate.updateMany({
    where: { id: input.candidateId, deletedAt: null },
    data: { needsResponse: true },
  });

  await completeLatestActiveMonicaInboxJobForCandidate(input.candidateId, {
    provider: input.createdBy || "monica",
  });

  return NextResponse.json({ ok: true, draft });
}
