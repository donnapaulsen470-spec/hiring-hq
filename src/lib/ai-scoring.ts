import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { z } from "zod";

import { callDefaultWithFallback, extractJsonFromResponse } from "@/lib/ai-provider";
import { prisma } from "@/lib/db";
import { resolveResumePath } from "@/lib/resume-path";
import { getScoringThresholds, getScoringWeights, type ScoringThresholds, type ScoringWeights } from "@/lib/scoring-config";
import { getSetting } from "@/lib/settings";
import { approveCandidate, rejectCandidateAtCurrentStage, transitionCandidate } from "@/lib/stage";

/**
 * Base schema for AI scoring output. The breakdown maxes are validated
 * loosely here (0-100 each) since the actual weight limits are
 * configurable via DB settings. The prompt instructs the AI on the
 * real per-category caps.
 */
const scoringSchema = z.object({
  score: z.number().min(0).max(100),
  recommendation: z.enum(["advance", "review", "reject"]),
  summary: z.string(),
  breakdown: z.object({
    platformExperience: z.number().min(0).max(100),
    spendScale: z.number().min(0).max(100),
    agencyBrandQuality: z.number().min(0).max(100),
    communication: z.number().min(0).max(100),
    redFlags: z.number().min(0).max(100),
  }),
  observations: z.array(z.string()).max(8),
});

type ScoringResult = z.infer<typeof scoringSchema>;

type CandidateScoringRecord = {
  id: string;
  deletedAt: Date | null;
  stage: string;
  resumePath: string;
  platform: string | null;
  level: "junior" | "senior";
  monicaScore: number | null;
  monicaEvaluation: unknown;
  roleId?: string | null;
  scoredAt?: Date | null;
  resumeFingerprint?: string | null;
  scoredResumeFingerprint?: string | null;
  role?: {
    title: string | null;
  } | null;
};

type CandidateFindUniqueArgs = {
  where: { id: string };
  include?: {
    role?: {
      select: {
        title: true;
      };
    };
  };
};

type CandidateUpdateArgs = {
  where: { id: string };
  data: Record<string, unknown>;
};

type PrismaCandidateRepository = {
  findUnique: (args: CandidateFindUniqueArgs) => Promise<CandidateScoringRecord | null>;
  update: (args: CandidateUpdateArgs) => Promise<unknown>;
};

type ScoringDependencies = {
  prisma: {
    candidate: PrismaCandidateRepository;
  };
  extractResumeText: (resumePath: string) => Promise<string>;
  scoreWithProvider: (prompt: string, resumeText: string) => Promise<ScoringResult>;
  approveCandidate: typeof approveCandidate;
  rejectCandidateAtCurrentStage: typeof rejectCandidateAtCurrentStage;
  transitionCandidate: typeof transitionCandidate;
  now?: () => Date;
  getScoringThresholds?: () => Promise<ScoringThresholds>;
  getScoringWeights?: () => Promise<ScoringWeights>;
  getSetting?: (key: string, fallback?: string) => Promise<string>;
};

const execFileAsync = promisify(execFile);

export function normalizeScoringPayload(payload: unknown) {
  if (!payload || typeof payload !== "object") {
    return payload;
  }

  const normalized = { ...(payload as Record<string, unknown>) };

  if (Array.isArray(normalized.observations) && normalized.observations.length > 8) {
    normalized.observations = normalized.observations.slice(0, 8);
  }

  return normalized;
}

async function extractResumeText(resumePath: string) {
  const absolute = await resolveResumePath(resumePath);
  if (!absolute) {
    throw new Error(`Resume file not found: ${resumePath}`);
  }

  const pdfParseBin = path.join(process.cwd(), "node_modules/.bin/pdf-parse");
  const args = ["text", absolute, "--format", "text"];

  try {
    const { stdout } = await execFileAsync(pdfParseBin, args, {
      maxBuffer: 20 * 1024 * 1024,
    });

    return stdout.slice(0, 20000);
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown parse error";
    throw new Error(`Resume parsing failed: ${message}`);
  }
}

function buildPrompt(input: {
  roleTitle: string;
  companyName: string;
  assistantName: string;
  weights: ScoringWeights;
  thresholds: ScoringThresholds;
}) {
  const { roleTitle, companyName, assistantName, weights, thresholds } = input;

  return `You are ${assistantName}, a hiring reviewer for ${companyName}.

Task:
Evaluate the candidate ONLY from resume text. Do not use external assumptions. Do not use form metadata. If resume evidence is missing, score conservatively.

Target role:
${roleTitle}

Scoring rubric (total 100):
1) platformExperience (0-${weights.platformExperience})
- Depth of hands-on execution in relevant ad platforms
- Campaign types, optimisation ownership, attribution understanding
- Certifications can support but do not replace execution proof

2) spendScale (0-${weights.spendScale})
- Monthly budgets handled
- Scale complexity, D2C performance context, accountability level

3) agencyBrandQuality (0-${weights.agencyBrandQuality})
- Quality of agencies or brands worked with
- Strength of business context and commercial exposure

4) communication (0-${weights.communication})
- Resume clarity, structure, specificity, measurable outcomes
- Penalise vague buzzwords and generic claims

5) redFlags (0-${weights.redFlags})
- ${weights.redFlags} means no major risk found in resume
- Deduct for likely instability signals such as frequent short stints, large unexplained gaps, copy-paste style profile

Decision policy:
- score >= ${thresholds.advanceThreshold} => recommendation "advance"
- score ${thresholds.reviewThreshold}-${thresholds.advanceThreshold - 1} => recommendation "review"
- score < ${thresholds.reviewThreshold} => recommendation "reject"

Output requirements:
- Return strict JSON only
- No markdown, no prose outside JSON
- summary must be 2-4 sentences
- observations should be concise evidence-led points

Return this exact JSON shape:
{
  "score": number,
  "recommendation": "advance" | "review" | "reject",
  "summary": string,
  "breakdown": {
    "platformExperience": number,
    "spendScale": number,
    "agencyBrandQuality": number,
    "communication": number,
    "redFlags": number
  },
  "observations": ["string"]
}`;
}

async function scoreWithProvider(prompt: string, resumeText: string): Promise<ScoringResult> {
  const messages = [
    { role: "system" as const, content: "You evaluate resumes with strict hiring standards and return JSON only." },
    { role: "user" as const, content: `${prompt}\n\nResume text:\n${resumeText}` },
  ];

  const content = await callDefaultWithFallback(messages, { temperature: 0.2 });
  const json = extractJsonFromResponse(content);
  return scoringSchema.parse(normalizeScoringPayload(JSON.parse(json)));
}

function getDefaultScoringDependencies(): ScoringDependencies {
  return {
    prisma: prisma as unknown as ScoringDependencies["prisma"],
    extractResumeText,
    scoreWithProvider,
    approveCandidate,
    rejectCandidateAtCurrentStage,
    transitionCandidate,
    now: () => new Date(),
  };
}

function hasReusableScore(candidate: CandidateScoringRecord) {
  return (
    candidate.monicaScore !== null &&
    candidate.resumeFingerprint !== undefined &&
    candidate.resumeFingerprint !== null &&
    candidate.resumeFingerprint === candidate.scoredResumeFingerprint &&
    candidate.monicaEvaluation !== null
  );
}

function getFallbackRoleTitle(candidate: CandidateScoringRecord) {
  return `${candidate.level === "senior" ? "Senior" : "Junior"} ${candidate.platform === "meta" ? "Meta Ads" : candidate.platform === "google" ? "Google Ads" : "Media Buyer"}`;
}

export async function scoreCandidateWithDependencies(candidateId: string, deps: ScoringDependencies) {
  const now = deps.now ?? (() => new Date());
  const candidate = await deps.prisma.candidate.findUnique({
    where: { id: candidateId },
    include: {
      role: {
        select: {
          title: true,
        },
      },
    },
  });

  if (!candidate || candidate.deletedAt) {
    throw new Error("Candidate not found");
  }

  if (hasReusableScore(candidate)) {
    const cached = scoringSchema.safeParse(candidate.monicaEvaluation);
    if (cached.success) {
      return cached.data;
    }
  }

  const resumeText = await deps.extractResumeText(candidate.resumePath);
  if (resumeText.length < 50) {
    throw new Error("Resume text extraction returned insufficient content");
  }
  const roleTitle = candidate.role?.title ?? getFallbackRoleTitle(candidate);

  const resolveSetting = deps.getSetting ?? getSetting;
  const [thresholds, weights, companyName, assistantName] = await Promise.all([
    (deps.getScoringThresholds ?? getScoringThresholds)(),
    (deps.getScoringWeights ?? getScoringWeights)(),
    resolveSetting("company_name", "Hiring HQ"),
    resolveSetting("ai_assistant_name", "AI Reviewer"),
  ]);

  const prompt = buildPrompt({ roleTitle, companyName, assistantName, weights, thresholds });

  const result = await deps.scoreWithProvider(prompt, resumeText);

  await deps.prisma.candidate.update({
    where: { id: candidateId },
    data: {
      monicaScore: result.score,
      monicaEvaluation: result,
      scoredAt: now(),
      scoredResumeFingerprint: candidate.resumeFingerprint ?? null,
    } as Record<string, unknown>,
  });

  if (result.score >= thresholds.advanceThreshold) {
    if (candidate.stage === "applied") {
      await deps.approveCandidate(candidateId, "monica", {});
    }
  } else if (result.score >= thresholds.reviewThreshold) {
    if (candidate.stage === "applied") {
      await deps.transitionCandidate({
        candidateId,
        toStage: "applied",
        changedBy: "monica",
        reason: "Manual review required",
      });
    }
  } else if (candidate.stage !== "rejected") {
    await deps.rejectCandidateAtCurrentStage(candidateId, "monica", "Auto-rejected: score below threshold");
  }

  return result;
}

export async function scoreCandidate(candidateId: string) {
  return scoreCandidateWithDependencies(candidateId, getDefaultScoringDependencies());
}

export async function scorePendingApplications() {
  const retryCutoff = new Date(Date.now() - 4 * 60 * 60 * 1000);

  const pending = await prisma.candidate.findMany({
    where: {
      stage: "applied",
      deletedAt: null,
      monicaScore: null,
      OR: [{ scoredAt: null }, { scoredAt: { lt: retryCutoff } }],
    },
    orderBy: { createdAt: "asc" },
    take: 10,
  });

  for (const candidate of pending) {
    try {
      await scoreCandidate(candidate.id);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown scoring error";
      console.error(`Failed scoring candidate ${candidate.id}`, error);
      await prisma.candidate.update({
        where: { id: candidate.id },
        data: {
          scoredAt: new Date(),
          monicaEvaluation: {
            error: message,
          },
        },
      });
    }
  }

  return pending.length;
}
