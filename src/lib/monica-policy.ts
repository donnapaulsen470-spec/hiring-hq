import { prisma } from "@/lib/db";
import { POLICY_PATTERNS, stripQuotedText, writeMemory } from "@/lib/monica-memory";

// --- Types ---

export interface PolicyCommitment {
  type: "time_bound" | "process" | "boundary";
  sentence: string;
  matchedPhrase: string;
}

// --- computeExpiresAt ---

const DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

export function computeExpiresAt(matchedPhrase: string): Date | null {
  const phrase = matchedPhrase.toLowerCase();

  // Match "N hours/days/weeks"
  const numericMatch = /(\d+)\s*(hours?|days?|weeks?)/i.exec(phrase);
  if (numericMatch) {
    const amount = parseInt(numericMatch[1], 10);
    const unit = numericMatch[2].toLowerCase();
    const now = Date.now();
    let ms: number;
    if (unit.startsWith("hour")) {
      ms = amount * 60 * 60 * 1000;
    } else if (unit.startsWith("day")) {
      ms = amount * 24 * 60 * 60 * 1000;
    } else {
      ms = amount * 7 * 24 * 60 * 60 * 1000;
    }
    return new Date(now + ms);
  }

  // Match day names (e.g., "friday")
  for (const day of DAY_NAMES) {
    if (phrase.includes(day)) {
      const today = new Date();
      const todayDay = today.getDay();
      const targetDay = DAY_NAMES.indexOf(day);
      let daysUntil = targetDay - todayDay;
      if (daysUntil <= 0) daysUntil += 7;
      const result = new Date(today);
      result.setDate(result.getDate() + daysUntil);
      result.setHours(23, 59, 59, 0);
      return result;
    }
  }

  return null;
}

// --- extractCommitments ---

export function extractCommitments(emailBody: string): PolicyCommitment[] {
  const stripped = stripQuotedText(emailBody);

  // Split into sentences on . ! ?
  const sentences = stripped
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const results: PolicyCommitment[] = [];

  for (const sentence of sentences) {
    for (const { type, pattern } of POLICY_PATTERNS) {
      const match = pattern.exec(sentence);
      if (match) {
        results.push({ type, sentence, matchedPhrase: match[0] });
        break; // one match per sentence
      }
    }
  }

  return results;
}

// --- extractAndSavePolicyCommitments ---

export async function extractAndSavePolicyCommitments(
  candidateId: string,
  emailBody: string,
): Promise<void> {
  const commitments = extractCommitments(emailBody);
  for (const commitment of commitments) {
    const expiresAt = computeExpiresAt(commitment.matchedPhrase);
    await writeMemory({
      candidateId,
      type: "policy_commitment",
      content: commitment.sentence,
      source: "email_body",
      confidence: 0.9,
      expiresAt,
    });
  }
}

// --- checkExpiredCommitments ---

export async function checkExpiredCommitments(): Promise<void> {
  const now = new Date();

  const expired = await prisma.monicaMemory.findMany({
    where: {
      type: "policy_commitment",
      expiresAt: { not: null, lte: now },
    },
    select: { id: true, candidateId: true, content: true },
  });

  for (const memory of expired) {
    if (!memory.candidateId) continue;

    const candidate = await prisma.candidate.findUnique({
      where: { id: memory.candidateId },
      select: { id: true },
    });

    if (!candidate) continue;

    await prisma.monicaPendingAction.create({
      data: {
        actionType: "follow_up",
        candidateId: memory.candidateId,
        payload: { memoryId: memory.id, commitment: memory.content },
        reason: `Policy commitment expired: ${memory.content}`,
        trustConfidence: 0.5,
        status: "pending",
        expiresAt: new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000),
      },
    });
  }
}
