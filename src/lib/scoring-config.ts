import { getSetting } from "@/lib/settings";

export type ScoringThresholds = {
  advanceThreshold: number;
  reviewThreshold: number;
};

export type ScoringWeights = {
  platformExperience: number;
  spendScale: number;
  agencyBrandQuality: number;
  communication: number;
  redFlags: number;
};

const DEFAULT_THRESHOLDS: ScoringThresholds = {
  advanceThreshold: 60,
  reviewThreshold: 40,
};

const DEFAULT_WEIGHTS: ScoringWeights = {
  platformExperience: 30,
  spendScale: 25,
  agencyBrandQuality: 20,
  communication: 15,
  redFlags: 10,
};

function parseIntSafe(raw: string, fallback: number): number {
  const parsed = Number.parseInt(raw, 10);
  return Number.isNaN(parsed) ? fallback : parsed;
}

export async function getScoringThresholds(): Promise<ScoringThresholds> {
  const [advanceRaw, reviewRaw] = await Promise.all([
    getSetting("ai_score_advance_threshold", String(DEFAULT_THRESHOLDS.advanceThreshold)),
    getSetting("ai_score_review_threshold", String(DEFAULT_THRESHOLDS.reviewThreshold)),
  ]);

  return {
    advanceThreshold: parseIntSafe(advanceRaw, DEFAULT_THRESHOLDS.advanceThreshold),
    reviewThreshold: parseIntSafe(reviewRaw, DEFAULT_THRESHOLDS.reviewThreshold),
  };
}

export async function getScoringWeights(): Promise<ScoringWeights> {
  const [pe, ss, abq, comm, rf] = await Promise.all([
    getSetting("ai_score_weight_platform_experience", String(DEFAULT_WEIGHTS.platformExperience)),
    getSetting("ai_score_weight_spend_scale", String(DEFAULT_WEIGHTS.spendScale)),
    getSetting("ai_score_weight_agency_brand_quality", String(DEFAULT_WEIGHTS.agencyBrandQuality)),
    getSetting("ai_score_weight_communication", String(DEFAULT_WEIGHTS.communication)),
    getSetting("ai_score_weight_red_flags", String(DEFAULT_WEIGHTS.redFlags)),
  ]);

  return {
    platformExperience: parseIntSafe(pe, DEFAULT_WEIGHTS.platformExperience),
    spendScale: parseIntSafe(ss, DEFAULT_WEIGHTS.spendScale),
    agencyBrandQuality: parseIntSafe(abq, DEFAULT_WEIGHTS.agencyBrandQuality),
    communication: parseIntSafe(comm, DEFAULT_WEIGHTS.communication),
    redFlags: parseIntSafe(rf, DEFAULT_WEIGHTS.redFlags),
  };
}
