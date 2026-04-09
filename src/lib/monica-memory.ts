import { prisma } from "@/lib/db";

const TYPE_LABELS: Record<string, string> = {
  policy_commitment: "Policy commitment",
  candidate_preference: "Candidate preference",
  interaction_note: "Interaction note",
  tone_feedback: "Tone feedback",
  tone_aggregate: "Tone guidance",
  rubric_adjustment: "Rubric adjustment",
};

export const POLICY_PATTERNS = [
  {
    type: "time_bound" as const,
    pattern:
      /\b(by|before|within|no later than)\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|\d+\s*(hours?|days?|weeks?))/i,
  },
  {
    type: "process" as const,
    pattern: /\b(next step|you('ll| will) (hear|receive)|we('ll| will) (send|schedule|share))/i,
  },
  {
    type: "boundary" as const,
    pattern: /\b(we (don't|cannot|can't|do not)|our policy|unfortunately)/i,
  },
];

export function formatMemoriesForPrompt(
  memories: { type: string; content: string; confidence: number }[],
  maxMemories = 20,
): string {
  if (memories.length === 0) return "";
  return memories
    .slice(0, maxMemories)
    .map((m) => {
      const label = TYPE_LABELS[m.type] ?? m.type;
      return `- ${label}: ${m.content}`;
    })
    .join("\n");
}

export function stripQuotedText(text: string): string {
  const onWrotePattern = /^On .+wrote:\s*$/m;
  const match = onWrotePattern.exec(text);
  let result = match ? text.slice(0, match.index) : text;

  result = result
    .split("\n")
    .filter((line) => !line.startsWith(">"))
    .join("\n");

  return result.trimEnd();
}

export interface WriteMemoryInput {
  candidateId?: string | null;
  type: string;
  content: string;
  source: string;
  confidence?: number;
  expiresAt?: Date | null;
}

export async function writeMemory(input: WriteMemoryInput) {
  return prisma.monicaMemory.create({
    data: {
      candidateId: input.candidateId ?? null,
      type: input.type,
      content: input.content,
      source: input.source,
      confidence: input.confidence ?? 1.0,
      expiresAt: input.expiresAt ?? null,
    },
  });
}

export async function getMemoriesForPrompt(candidateId: string, maxMemories = 20) {
  const rows = await prisma.$queryRaw<
    { id: string; type: string; content: string; confidence: number }[]
  >`
    SELECT id, type, content, confidence
    FROM monica_memories
    WHERE ("candidateId" = ${candidateId} OR "candidateId" IS NULL)
      AND confidence > 0.1
      AND ("expiresAt" IS NULL OR "expiresAt" > NOW())
    ORDER BY confidence DESC
    LIMIT ${maxMemories}
  `;
  return rows;
}

export async function deleteExpiredMemories() {
  return prisma.monicaMemory.deleteMany({
    where: {
      expiresAt: { lte: new Date() },
    },
  });
}

export async function decayMemoryConfidence() {
  const now = new Date();
  const sixtyDaysAgo = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
  const ninetyDaysAgo = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

  await prisma.$executeRaw`
    UPDATE monica_memories
    SET confidence = confidence * 0.9
    WHERE type = 'tone_feedback'
      AND "createdAt" < ${sixtyDaysAgo}
  `;

  await prisma.$executeRaw`
    UPDATE monica_memories
    SET confidence = confidence * 0.8
    WHERE type = 'rubric_adjustment'
      AND "createdAt" < ${ninetyDaysAgo}
  `;

  await prisma.monicaMemory.deleteMany({
    where: {
      type: "policy_commitment",
      expiresAt: { not: null, lte: now },
    },
  });

  await prisma.monicaMemory.deleteMany({
    where: {
      confidence: { lt: 0.1 },
    },
  });
}
