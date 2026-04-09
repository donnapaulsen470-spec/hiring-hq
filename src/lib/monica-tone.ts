import { prisma } from "@/lib/db";
import { writeMemory } from "@/lib/monica-memory";

// --- Levenshtein ---

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[][] = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1];
      } else {
        dp[i][j] = 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
      }
    }
  }

  return dp[m][n];
}

export function levenshteinRatio(a: string, b: string): number {
  if (a.length === 0 && b.length === 0) return 0;
  const maxLen = Math.max(a.length, b.length);
  return levenshteinDistance(a, b) / maxLen;
}

// --- Tone feedback ---

export function shouldExtractToneFeedback(draft: string, sent: string): boolean {
  return levenshteinRatio(draft, sent) > 0.3;
}

// Greeting patterns (order matters — more formal first)
const GREETING_PATTERNS = [
  /^dear\s/i,
  /^hello\s/i,
  /^hi\s/i,
  /^hey\s/i,
  /^greetings/i,
];

const SIGN_OFF_PATTERNS = [
  /warm regards/i,
  /kind regards/i,
  /best regards/i,
  /sincerely/i,
  /yours truly/i,
  /with appreciation/i,
  /best wishes/i,
  /\bbest\b/i,
  /thanks/i,
  /cheers/i,
];

function detectGreeting(text: string): string | null {
  const firstLine = text.split("\n")[0].trim();
  for (const pattern of GREETING_PATTERNS) {
    if (pattern.test(firstLine)) {
      return firstLine;
    }
  }
  return null;
}

function detectSignOff(text: string): string | null {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  // look in last 4 lines
  const tail = lines.slice(-4);
  for (const line of tail) {
    for (const pattern of SIGN_OFF_PATTERNS) {
      if (pattern.test(line)) {
        return line;
      }
    }
  }
  return null;
}

function greetingStyle(greeting: string | null): string {
  if (!greeting) return "none";
  if (/^dear\s/i.test(greeting)) return "formal";
  if (/^hello\s/i.test(greeting)) return "neutral";
  if (/^hi\s/i.test(greeting) || /^hey\s/i.test(greeting)) return "casual";
  return "other";
}

export function extractTonePatterns(draft: string, sent: string): string[] {
  const patterns: string[] = [];

  // Length change: sent is significantly shorter or longer
  const lengthRatio = sent.length / Math.max(draft.length, 1);
  if (lengthRatio < 0.6 || lengthRatio > 1.67) {
    const direction = sent.length < draft.length ? "shorter" : "longer";
    patterns.push(`length change: sent is ${direction} than draft`);
  }

  // Greeting change
  const draftGreeting = detectGreeting(draft);
  const sentGreeting = detectGreeting(sent);
  const draftStyle = greetingStyle(draftGreeting);
  const sentStyle = greetingStyle(sentGreeting);
  if (draftStyle !== sentStyle) {
    patterns.push(
      `greeting change: "${draftGreeting ?? "none"}" → "${sentGreeting ?? "none"}"`,
    );
  }

  // Sign-off change
  const draftSignOff = detectSignOff(draft);
  const sentSignOff = detectSignOff(sent);
  if (draftSignOff !== sentSignOff) {
    patterns.push(
      `sign-off change: "${draftSignOff ?? "none"}" → "${sentSignOff ?? "none"}"`,
    );
  }

  return patterns;
}

export async function recordToneFeedback(
  candidateId: string,
  draft: string,
  sent: string,
): Promise<void> {
  if (!shouldExtractToneFeedback(draft, sent)) return;

  const patterns = extractTonePatterns(draft, sent);
  if (patterns.length === 0) return;

  await writeMemory({
    candidateId,
    type: "tone_feedback",
    content: patterns.join("; "),
    source: "email_edit",
    confidence: 0.8,
  });
}

export async function aggregateToneGuidance(): Promise<void> {
  const rows = await prisma.monicaMemory.findMany({
    where: { type: "tone_feedback" },
    select: { content: true },
  });

  const counts: Record<string, number> = {};
  for (const row of rows) {
    const parts = row.content.split(";").map((s) => s.trim());
    for (const part of parts) {
      const key = part.split(":")[0].trim();
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }

  if (Object.keys(counts).length === 0) return;

  const summary = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => `${k} (${v}x)`)
    .join(", ");

  await writeMemory({
    candidateId: null,
    type: "tone_aggregate",
    content: `Tone patterns observed: ${summary}`,
    source: "tone_aggregator",
    confidence: 1.0,
  });
}
