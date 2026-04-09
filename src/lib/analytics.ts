import type { Platform, Prisma, Source } from "@prisma/client";

import { prisma } from "@/lib/db";
import { APP_TIME_ZONE, formatDateIST } from "@/lib/utils";

export type AnalyticsRangePreset = "7d" | "14d" | "30d" | "max" | "custom";

export type AnalyticsStageEvent = {
  fromStage: string | null;
  toStage: string;
  createdAt: Date;
};

export type AnalyticsCandidateSnapshot = {
  id: string;
  createdAt: Date;
  stage: string;
  platform: Platform | null;
  source: Source;
  firstName: string;
  lastName: string;
  monicaScore: number | null;
  rolePlatform: Platform | null;
  stageUpdatedAt: Date | null;
  stageHistory: AnalyticsStageEvent[];
};

export type AnalyticsResolvedRange = {
  preset: AnalyticsRangePreset;
  from: Date;
  to: Date;
  fromInput: string;
  toInput: string;
  previousFrom: Date | null;
  previousTo: Date | null;
  previousFromInput: string | null;
  previousToInput: string | null;
};

export type AnalyticsInterviewAttemptSnapshot = {
  id: string;
  createdAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  reviewPacketCompletedAt: Date | null;
  status: string;
  reviewStatus: string;
};

type StatusStrip = {
  activePipeline: number;
  applied: number;
  appliedDelta: string;
  avgDaysToHire: string;
  offerCloseRate: string;
  needsActionCount: number;
};

type SourceEffectivenessRow = {
  source: Source;
  label: string;
  applied: number;
  reachedIntro: number;
  reachedAudit: number;
  offerOrHired: number;
  avgScore: number | null;
};

type FunnelRow = {
  key: string;
  label: string;
  count: number;
  stepConversionRate: string;
  stepConversionPercent: number | null;
};

type StageDurationRow = {
  stage: string;
  label: string;
  averageHours: number | null;
  averageLabel: string;
  completedCount: number;
  currentlyWaitingCount: number;
};

type StageAgeingRow = {
  stage: string;
  label: string;
  averageAgeHours: number | null;
  averageLabel: string;
  activeCount: number;
  candidateNames: Array<{
    id: string;
    label: string;
  }>;
};

type DropOffRow = {
  key: string;
  fromKey: string;
  fromLabel: string;
  toKey: string;
  toLabel: string;
  fromCount: number;
  toCount: number;
  lostCount: number;
  dropOffPercent: number | null;
  dropOffLabel: string;
};

type OperatingSignals = {
  stageAgeing: {
    rows: StageAgeingRow[];
    slowestStage: StageAgeingRow | null;
  };
  dropOff: {
    rows: DropOffRow[];
    biggestLeak: DropOffRow | null;
  };
  offerAcceptance: {
    offerCount: number;
    hiredCount: number;
    acceptancePercent: number | null;
    acceptanceRate: string;
  };
};

type QualityBandRow = {
  key: "80+" | "60-79" | "40-59" | "<40" | "Unscored";
  label: string;
  count: number;
  shareOfChannel: string;
  auditProgressionRate: string;
  auditProgressionPercent: number;
};

type ChannelQuality = {
  takeaway: string;
  cohortCount: number;
  bands: QualityBandRow[];
};

type AiInterviewMetrics = {
  invited: number;
  started: number;
  completed: number;
  reviewReady: number;
  summary: string;
};

export type AnalyticsReport = {
  statusStrip: StatusStrip;
  sourceEffectiveness: SourceEffectivenessRow[];
  funnel: {
    meta: {
      label: string;
      cohortCount: number;
      rows: FunnelRow[];
    };
    google: {
      label: string;
      cohortCount: number;
      rows: FunnelRow[];
    };
    unmappedCount: number;
  };
  stageDurations: StageDurationRow[];
  operatingSignals: OperatingSignals;
  quality: {
    meta: ChannelQuality;
    google: ChannelQuality;
    overallTakeaway: string;
  };
  aiInterview: AiInterviewMetrics;
};

type AnalyticsPageData = {
  resolvedRange: AnalyticsResolvedRange;
  report: AnalyticsReport;
};

type ResolveAnalyticsRangeInput = {
  range?: string;
  from?: string;
  to?: string;
};

type ResolveAnalyticsRangeOptions = {
  now?: Date;
  earliestCreatedAt?: Date | null;
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;
const MS_PER_HOUR = 60 * 60 * 1000;

const SOURCE_ORDER: Source[] = ["linkedin", "referral", "cold_outreach", "job_board", "manual_link", "other"];

const SOURCE_LABELS: Record<Source, string> = {
  linkedin: "LinkedIn",
  referral: "Referral",
  cold_outreach: "Cold outreach",
  job_board: "Job board",
  manual_link: "Manual link",
  other: "Other",
};

const INTRODUCTION_PROGRESS_STAGES = [
  "zia_call",
  "zia_review",
  "nda_audit",
  "audit_pending",
  "audit_review",
  "technical_review",
  "founder_call",
  "founder_review",
  "founder_call_2",
  "background_verification",
  "offer",
  "hired",
] as const;

const AUDIT_PROGRESS_STAGES = [
  "audit_pending",
  "audit_review",
  "technical_review",
  "founder_call",
  "founder_review",
  "founder_call_2",
  "background_verification",
  "offer",
  "hired",
] as const;

const MILESTONES = [
  {
    key: "applied",
    label: "Applied",
    stages: [] as string[],
  },
  {
    key: "ai_review",
    label: "AI Review Reached",
    stages: [
      "interview_review",
      "zia_call",
      "zia_review",
      "nda_audit",
      "audit_pending",
      "audit_review",
      "technical_review",
      "founder_call",
      "founder_review",
      "founder_call_2",
      "background_verification",
      "offer",
      "hired",
    ],
  },
  {
    key: "introduction",
    label: "Introduction Reached",
    stages: [...INTRODUCTION_PROGRESS_STAGES],
  },
  {
    key: "founder",
    label: "Founder Reached",
    stages: ["founder_call", "founder_review", "founder_call_2", "background_verification", "offer", "hired"],
  },
  {
    key: "offer_hired",
    label: "Offer or Hired",
    stages: ["offer", "hired"],
  },
] as const;

const TRACKED_STAGE_ORDER = [
  "applied",
  "ai_interview",
  "interview_pending",
  "interview_review",
  "zia_call",
  "zia_review",
  "nda_audit",
  "audit_pending",
  "audit_review",
  "technical_review",
  "founder_call",
  "founder_review",
  "founder_call_2",
  "background_verification",
  "offer",
] as const;

const STAGE_LABELS: Record<string, string> = {
  applied: "Applied",
  ai_interview: "AI Interview",
  interview_pending: "Interview Pending",
  interview_review: "AI Review",
  zia_call: "Introduction Call",
  zia_review: "Introduction Review",
  nda_audit: "NDA",
  audit_pending: "Audit In Progress",
  audit_review: "Audit Review",
  founder_call: "Founder Call",
  founder_review: "Founder Review",
  technical_review: "Technical Review",
  founder_call_2: "Founder Call 2",
  background_verification: "Background Verification",
  offer: "Letter of Intent",
};

const QUALITY_BANDS: Array<{ key: QualityBandRow["key"]; label: string; min: number | null; max: number | null }> = [
  { key: "80+", label: "80+", min: 80, max: null },
  { key: "60-79", label: "60-79", min: 60, max: 79 },
  { key: "40-59", label: "40-59", min: 40, max: 59 },
  { key: "<40", label: "<40", min: null, max: 39 },
  { key: "Unscored", label: "Unscored", min: null, max: null },
];

const analyticsStageHistorySelect = {
  select: {
    fromStage: true,
    toStage: true,
    createdAt: true,
  },
  orderBy: {
    createdAt: "asc" as const,
  },
} satisfies Prisma.StageHistoryFindManyArgs;

const analyticsCandidateSelect = {
  id: true,
  createdAt: true,
  stage: true,
  stageUpdatedAt: true,
  platform: true,
  source: true,
  firstName: true,
  lastName: true,
  monicaScore: true,
  role: {
    select: {
      platform: true,
    },
  },
  stageHistory: analyticsStageHistorySelect,
} satisfies Prisma.CandidateSelect;

const analyticsActiveCandidateSelect = {
  id: true,
  createdAt: true,
  stage: true,
  stageUpdatedAt: true,
  platform: true,
  source: true,
  firstName: true,
  lastName: true,
  monicaScore: true,
  role: {
    select: {
      platform: true,
    },
  },
} satisfies Prisma.CandidateSelect;

const analyticsAttemptSelect = {
  id: true,
  createdAt: true,
  startedAt: true,
  completedAt: true,
  status: true,
  reviewStatus: true,
  jobs: {
    where: {
      jobType: "generate_review_packet",
      status: "completed",
    },
    orderBy: {
      completedAt: "desc" as const,
    },
    take: 1,
    select: {
      completedAt: true,
    },
  },
} satisfies Prisma.AssessmentAttemptSelect;

type CandidateSnapshotRecord = {
  id: string;
  createdAt: Date;
  stage: string;
  stageUpdatedAt?: Date | null;
  platform: Platform | null;
  source: Source;
  firstName: string;
  lastName: string;
  monicaScore: number | null;
  role: { platform: Platform | null } | null;
  stageHistory?: Array<{ fromStage: string | null; toStage: string; createdAt: Date }>;
};

function isWithinRange(value: Date | null | undefined, range: { from: Date; to: Date }) {
  if (!value) {
    return false;
  }

  return value >= range.from && value <= range.to;
}

function parseIstDateBoundary(value: string, endOfDay: boolean) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }

  const suffix = endOfDay ? "T23:59:59.999+05:30" : "T00:00:00.000+05:30";
  const date = new Date(`${value}${suffix}`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfIstDay(input: Date) {
  return parseIstDateBoundary(formatDateIST(input), false) ?? input;
}

function endOfIstDay(input: Date) {
  return parseIstDateBoundary(formatDateIST(input), true) ?? input;
}

function formatPercent(numerator: number, denominator: number) {
  if (denominator <= 0) return "0%";
  return `${Math.round((numerator / denominator) * 100)}%`;
}

function formatHours(value: number | null) {
  if (value === null) return "Not enough exits";
  return `${value.toFixed(1)}h`;
}

function formatAgeHours(value: number | null) {
  if (value === null) return "Not enough activity";
  return `${value.toFixed(1)}h`;
}

function formatDays(value: number | null) {
  if (value === null) return "No hires yet";
  return `${value.toFixed(1)}d`;
}

function formatSignedPercentChange(current: number, previous: number) {
  if (previous <= 0) {
    return "—";
  }

  const change = Math.round(((current - previous) / previous) * 100);
  return `${change > 0 ? "+" : ""}${change}%`;
}

function formatCandidateName(candidate: { firstName: string; lastName: string }) {
  return `${candidate.firstName} ${candidate.lastName}`.trim();
}

function getFirstReachedAt(candidate: AnalyticsCandidateSnapshot, stages: Set<string>) {
  const event = [...candidate.stageHistory]
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .find((item) => stages.has(item.toStage));

  return event?.createdAt ?? null;
}

function resolveChannel(candidate: AnalyticsCandidateSnapshot) {
  if (candidate.rolePlatform === "meta" || candidate.rolePlatform === "google") return candidate.rolePlatform;
  if (candidate.platform === "meta" || candidate.platform === "google") return candidate.platform;
  return null;
}

function getReachedStages(candidate: AnalyticsCandidateSnapshot) {
  const reached = new Set<string>([candidate.stage]);
  for (const event of candidate.stageHistory) {
    reached.add(event.toStage);
  }
  return reached;
}

function hasReachedMilestone(candidate: AnalyticsCandidateSnapshot, stages: readonly string[]) {
  if (stages.length === 0) return true;
  const reached = getReachedStages(candidate);
  return stages.some((stage) => reached.has(stage));
}

function buildChannelFunnel(candidates: AnalyticsCandidateSnapshot[], channel: "meta" | "google") {
  const channelCandidates = candidates.filter((candidate) => resolveChannel(candidate) === channel);

  const rows = MILESTONES.map((milestone, index) => {
    const count = channelCandidates.filter((candidate) => hasReachedMilestone(candidate, milestone.stages)).length;
    const previousCount = index > 0 ? channelCandidates.filter((candidate) => hasReachedMilestone(candidate, MILESTONES[index - 1].stages)).length : channelCandidates.length;
    const stepConversionPercent = index === 0 || previousCount === 0 ? null : Math.round((count / previousCount) * 100);

    return {
      key: milestone.key,
      label: milestone.label,
      count,
      stepConversionPercent,
      stepConversionRate: stepConversionPercent === null ? "-" : `${stepConversionPercent}%`,
    };
  });

  return {
    label: channel === "meta" ? "Meta" : "Google",
    cohortCount: channelCandidates.length,
    rows,
  };
}

function buildStageAgeing(candidates: AnalyticsCandidateSnapshot[], asOf: Date) {
  const stats = new Map<string, { totalMs: number; count: number }>();
  for (const stage of TRACKED_STAGE_ORDER) {
    stats.set(stage, { totalMs: 0, count: 0 });
  }

  for (const candidate of candidates) {
    const stat = stats.get(candidate.stage);
    if (!stat) continue;

    const startedAt = candidate.stageUpdatedAt ?? candidate.createdAt;
    const ageMs = Math.max(0, asOf.getTime() - startedAt.getTime());
    stat.totalMs += ageMs;
    stat.count += 1;
  }

  const rows = TRACKED_STAGE_ORDER.map((stage) => {
    const stat = stats.get(stage) ?? { totalMs: 0, count: 0 };
    const averageAgeHours = stat.count > 0 ? Number((stat.totalMs / stat.count / MS_PER_HOUR).toFixed(1)) : null;
    const candidateNames = candidates
      .filter((candidate) => candidate.stage === stage)
      .map((candidate) => {
        const startedAt = candidate.stageUpdatedAt ?? candidate.createdAt;
        const ageMs = Math.max(0, asOf.getTime() - startedAt.getTime());

        return {
          id: candidate.id,
          label: formatCandidateName(candidate),
          ageMs,
        };
      })
      .sort((a, b) => b.ageMs - a.ageMs)
      .slice(0, 3)
      .map(({ id, label }) => ({ id, label }));

    return {
      stage,
      label: STAGE_LABELS[stage] ?? stage,
      averageAgeHours,
      averageLabel: formatAgeHours(averageAgeHours),
      activeCount: stat.count,
      candidateNames,
    };
  });

  const slowestStage = [...rows]
    .filter((row) => row.averageAgeHours !== null)
    .sort((a, b) => (b.averageAgeHours ?? 0) - (a.averageAgeHours ?? 0))[0] ?? null;

  return {
    rows,
    slowestStage,
  };
}

function buildDropOff(candidates: AnalyticsCandidateSnapshot[]) {
  const rows: DropOffRow[] = [];

  for (let index = 1; index < MILESTONES.length; index += 1) {
    const fromMilestone = MILESTONES[index - 1];
    const toMilestone = MILESTONES[index];
    const fromCount = candidates.filter((candidate) => hasReachedMilestone(candidate, fromMilestone.stages)).length;
    const toCount = candidates.filter((candidate) => hasReachedMilestone(candidate, toMilestone.stages)).length;
    const lostCount = Math.max(0, fromCount - toCount);
    const dropOffPercent = fromCount > 0 ? Math.max(0, 100 - Math.round((toCount / fromCount) * 100)) : null;

    rows.push({
      key: `${fromMilestone.key}->${toMilestone.key}`,
      fromKey: fromMilestone.key,
      fromLabel: fromMilestone.label,
      toKey: toMilestone.key,
      toLabel: toMilestone.label,
      fromCount,
      toCount,
      lostCount,
      dropOffPercent,
      dropOffLabel: dropOffPercent === null ? "No baseline" : `${dropOffPercent}% drop-off`,
    });
  }

  const biggestLeak =
    [...rows]
      .filter((row) => row.dropOffPercent !== null)
      .sort((a, b) => {
        const percentDelta = (b.dropOffPercent ?? 0) - (a.dropOffPercent ?? 0);
        if (percentDelta !== 0) return percentDelta;
        const lostDelta = b.lostCount - a.lostCount;
        if (lostDelta !== 0) return lostDelta;
        return a.key.localeCompare(b.key);
      })[0] ?? null;

  return {
    rows,
    biggestLeak,
  };
}

function buildOfferAcceptance(candidates: AnalyticsCandidateSnapshot[]) {
  const reachedOffer = (candidate: AnalyticsCandidateSnapshot) => getReachedStages(candidate).has("offer");
  const reachedHired = (candidate: AnalyticsCandidateSnapshot) => getReachedStages(candidate).has("hired");

  const offerCount = candidates.filter(reachedOffer).length;
  const hiredCount = candidates.filter(reachedHired).length;
  const acceptancePercent = offerCount > 0 ? Math.round((hiredCount / offerCount) * 100) : null;

  return {
    offerCount,
    hiredCount,
    acceptancePercent,
    acceptanceRate: acceptancePercent === null ? "N/A" : `${acceptancePercent}%`,
  };
}

export function buildSourceEffectiveness(candidates: AnalyticsCandidateSnapshot[]): SourceEffectivenessRow[] {
  const rows = SOURCE_ORDER.map((source) => {
    const sourceCandidates = candidates.filter((candidate) => candidate.source === source);
    const scoreValues = sourceCandidates.map((candidate) => candidate.monicaScore).filter((score): score is number => score !== null);

    return {
      source,
      label: SOURCE_LABELS[source],
      applied: sourceCandidates.length,
      reachedIntro: sourceCandidates.filter((candidate) => hasReachedMilestone(candidate, INTRODUCTION_PROGRESS_STAGES)).length,
      reachedAudit: sourceCandidates.filter((candidate) => hasReachedMilestone(candidate, AUDIT_PROGRESS_STAGES)).length,
      offerOrHired: sourceCandidates.filter((candidate) => hasReachedMilestone(candidate, MILESTONES[4].stages)).length,
      avgScore:
        scoreValues.length > 0 ? Number((scoreValues.reduce((sum, value) => sum + value, 0) / scoreValues.length).toFixed(1)) : null,
    };
  });

  return rows.sort((a, b) => {
    const appliedDelta = b.applied - a.applied;
    if (appliedDelta !== 0) return appliedDelta;
    const conversionDelta = b.offerOrHired - a.offerOrHired;
    if (conversionDelta !== 0) return conversionDelta;
    return a.label.localeCompare(b.label);
  });
}

export function buildStatusStrip(
  cohortCandidates: AnalyticsCandidateSnapshot[],
  activeCandidates: AnalyticsCandidateSnapshot[],
  comparisonCandidates: AnalyticsCandidateSnapshot[],
  range: Pick<AnalyticsResolvedRange, "preset" | "to">,
): StatusStrip {
  const applied = cohortCandidates.length;
  const previousApplied = comparisonCandidates.length;
  const hiredCandidates = cohortCandidates.filter((candidate) => hasReachedMilestone(candidate, MILESTONES[4].stages));
  const hireLeadTimes = hiredCandidates
    .map((candidate) => {
      const hiredAt = getFirstReachedAt(candidate, new Set(["hired"])) ?? (candidate.stage === "hired" ? candidate.stageUpdatedAt ?? candidate.createdAt : null);
      return hiredAt ? (hiredAt.getTime() - candidate.createdAt.getTime()) / MS_PER_DAY : null;
    })
    .filter((value): value is number => value !== null);

  const averageDaysToHire =
    hireLeadTimes.length > 0 ? Number((hireLeadTimes.reduce((sum, value) => sum + value, 0) / hireLeadTimes.length).toFixed(1)) : null;

  return {
    activePipeline: activeCandidates.length,
    applied,
    appliedDelta: range.preset === "max" ? "—" : formatSignedPercentChange(applied, previousApplied),
    avgDaysToHire: formatDays(averageDaysToHire),
    offerCloseRate: buildOfferAcceptance(cohortCandidates).acceptanceRate,
    needsActionCount: activeCandidates.filter((candidate) => {
      const stageStartedAt = candidate.stageUpdatedAt ?? candidate.createdAt;
      return range.to.getTime() - stageStartedAt.getTime() > 48 * MS_PER_HOUR;
    }).length,
  };
}

function buildStageDurations(
  candidates: AnalyticsCandidateSnapshot[],
  activeCandidates: AnalyticsCandidateSnapshot[],
  range: { from: Date; to: Date },
) {
  const stats = new Map<string, { totalMs: number; count: number; waitingCount: number }>();
  for (const stage of TRACKED_STAGE_ORDER) {
    stats.set(stage, { totalMs: 0, count: 0, waitingCount: 0 });
  }

  for (const candidate of candidates) {
    const stageHistory = [...candidate.stageHistory].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    let currentStage = "applied";
    let enteredAt = candidate.createdAt;

    for (const event of stageHistory) {
      const exitedStage = event.fromStage || currentStage;
      if (stats.has(exitedStage) && event.createdAt >= range.from && event.createdAt <= range.to) {
        const stat = stats.get(exitedStage);
        if (stat) {
          stat.totalMs += event.createdAt.getTime() - enteredAt.getTime();
          stat.count += 1;
        }
      }

      currentStage = event.toStage;
      enteredAt = event.createdAt;
    }
  }

  for (const candidate of activeCandidates) {
    const stat = stats.get(candidate.stage);
    if (stat) {
      stat.waitingCount += 1;
    }
  }

  return TRACKED_STAGE_ORDER.map((stage) => {
    const stat = stats.get(stage) ?? { totalMs: 0, count: 0, waitingCount: 0 };
    const averageHours = stat.count > 0 ? Number((stat.totalMs / stat.count / MS_PER_HOUR).toFixed(1)) : null;

    return {
      stage,
      label: STAGE_LABELS[stage] ?? stage,
      averageHours,
      averageLabel: formatHours(averageHours),
      completedCount: stat.count,
      currentlyWaitingCount: stat.waitingCount,
    };
  });
}

function getScoreBand(score: number | null): QualityBandRow["key"] {
  if (score === null || Number.isNaN(score)) return "Unscored";
  if (score >= 80) return "80+";
  if (score >= 60) return "60-79";
  if (score >= 40) return "40-59";
  return "<40";
}

function buildChannelQuality(candidates: AnalyticsCandidateSnapshot[], channel: "meta" | "google"): ChannelQuality {
  const channelCandidates = candidates.filter((candidate) => resolveChannel(candidate) === channel);
  const auditStages = new Set(AUDIT_PROGRESS_STAGES);

  const bands = QUALITY_BANDS.map((band) => {
    const matches = channelCandidates.filter((candidate) => getScoreBand(candidate.monicaScore) === band.key);
    const progressed = matches.filter((candidate) => {
      const reached = getReachedStages(candidate);
      return [...auditStages].some((stage) => reached.has(stage));
    });

    return {
      key: band.key,
      label: band.label,
      count: matches.length,
      shareOfChannel: formatPercent(matches.length, channelCandidates.length),
      auditProgressionRate: formatPercent(progressed.length, matches.length),
      auditProgressionPercent: matches.length > 0 ? Math.round((progressed.length / matches.length) * 100) : 0,
    };
  });

  const highScoreBand = bands.find((band) => band.key === "80+");
  const unscoredBand = bands.find((band) => band.key === "Unscored");

  let takeaway = `No ${channel === "meta" ? "Meta" : "Google"} cohort data in this range.`;
  if (channelCandidates.length > 0) {
    if ((highScoreBand?.count ?? 0) > 0) {
      takeaway =
        (highScoreBand?.auditProgressionPercent ?? 0) >= 70
          ? "High-score candidates are progressing well into Audit."
          : "High-score candidates are not converting as strongly into Audit as expected.";
    } else if ((unscoredBand?.count ?? 0) > Math.floor(channelCandidates.length / 2)) {
      takeaway = "A large share of this cohort is still unscored, which limits quality certainty.";
    } else {
      takeaway = "Most candidates are sitting in mid-score bands, so audit progression matters more than raw score.";
    }
  }

  return {
    takeaway,
    cohortCount: channelCandidates.length,
    bands,
  };
}

function buildOverallQualityTakeaway(meta: ChannelQuality, google: ChannelQuality) {
  if (meta.cohortCount === 0 && google.cohortCount === 0) {
    return "No Meta or Google cohort data exists in this range yet.";
  }

  const metaHigh = meta.bands.find((band) => band.key === "80+");
  const googleHigh = google.bands.find((band) => band.key === "80+");
  const metaUnscored = meta.bands.find((band) => band.key === "Unscored");
  const googleUnscored = google.bands.find((band) => band.key === "Unscored");

  if ((metaHigh?.count ?? 0) > 0 || (googleHigh?.count ?? 0) > 0) {
    const metaRate = metaHigh?.auditProgressionPercent ?? 0;
    const googleRate = googleHigh?.auditProgressionPercent ?? 0;

    if ((metaHigh?.count ?? 0) > 0 && (googleHigh?.count ?? 0) > 0) {
      if (metaRate === googleRate) {
        return `High-score candidate quality is evenly matched. Both Meta and Google are moving 80+ scored candidates into Audit at ${metaRate}%.`;
      }

      const betterChannel = metaRate > googleRate ? "Meta" : "Google";
      const betterRate = betterChannel === "Meta" ? metaRate : googleRate;
      const trailingRate = betterChannel === "Meta" ? googleRate : metaRate;
      const trailingChannel = betterChannel === "Meta" ? "Google" : "Meta";

      return `${betterChannel} is producing the stronger high-score quality signal. ${betterRate}% of 80+ candidates reached Audit versus ${trailingRate}% for ${trailingChannel}.`;
    }

    if ((metaHigh?.count ?? 0) > 0) {
      return `Meta is the only channel with an 80+ score band in this range, and ${metaRate}% of that group reached Audit.`;
    }

    return `Google is the only channel with an 80+ score band in this range, and ${googleRate}% of that group reached Audit.`;
  }

  const metaUnscoredShare = metaUnscored?.shareOfChannel ?? "0%";
  const googleUnscoredShare = googleUnscored?.shareOfChannel ?? "0%";

  if (metaUnscoredShare !== googleUnscoredShare) {
    const lowerChannel = (metaUnscored?.count ?? 0) <= (googleUnscored?.count ?? 0) ? "Meta" : "Google";
    return `${lowerChannel} has the cleaner quality picture right now because less of that cohort is still unscored.`;
  }

  return "Neither channel has a strong high-score signal yet, so score distribution and stage progression need more volume.";
}

function buildAiInterviewMetrics(
  attempts: AnalyticsInterviewAttemptSnapshot[],
  range: { from: Date; to: Date },
): AiInterviewMetrics {
  const invited = attempts.filter((attempt) => isWithinRange(attempt.createdAt, range)).length;
  const started = attempts.filter((attempt) => isWithinRange(attempt.startedAt, range)).length;
  const completed = attempts.filter((attempt) => isWithinRange(attempt.completedAt, range)).length;
  const reviewReady = attempts.filter((attempt) => isWithinRange(attempt.reviewPacketCompletedAt, range)).length;

  let summary = "No AI interview activity in this range.";
  if (invited === 0 && (completed > 0 || reviewReady > 0)) {
    summary = "Older interview backlog is still moving through completion and review packet generation.";
  } else if (invited > 0) {
    if (reviewReady >= completed && completed > 0) {
      summary = `${invited} invited, ${started} started, ${completed} completed, ${reviewReady} review ready.`;
    } else if (completed === 0) {
      summary = `${invited} invited, ${started} started, ${completed} completed, ${reviewReady} review ready.`;
    } else if (reviewReady < completed) {
      summary = `${invited} invited, ${started} started, ${completed} completed, ${reviewReady} review ready.`;
    } else {
      summary = `${invited} invited, ${started} started, ${completed} completed, ${reviewReady} review ready.`;
    }
  } else if (started > 0 || completed > 0 || reviewReady > 0) {
    summary = `${invited} invited, ${started} started, ${completed} completed, ${reviewReady} review ready.`;
  }

  return {
    invited,
    started,
    completed,
    reviewReady,
    summary,
  };
}

export function resolveAnalyticsRange(input: ResolveAnalyticsRangeInput, options: ResolveAnalyticsRangeOptions = {}): AnalyticsResolvedRange {
  const now = options.now ?? new Date();
  const todayStart = startOfIstDay(now);
  const todayEnd = endOfIstDay(now);

  const requestedRange = input.range === "14d" || input.range === "30d" || input.range === "max" || input.range === "custom" ? input.range : "7d";

  let preset: AnalyticsRangePreset = requestedRange;
  let from: Date;
  let to: Date;

  if (requestedRange === "custom") {
    const customFrom = input.from ? parseIstDateBoundary(input.from, false) : null;
    const customTo = input.to ? parseIstDateBoundary(input.to, true) : null;

    if (customFrom && customTo && customFrom <= customTo) {
      from = customFrom;
      to = customTo;
    } else {
      preset = "7d";
      from = startOfIstDay(new Date(todayStart.getTime() - 6 * MS_PER_DAY));
      to = todayEnd;
    }
  } else if (requestedRange === "14d") {
    from = startOfIstDay(new Date(todayStart.getTime() - 13 * MS_PER_DAY));
    to = todayEnd;
  } else if (requestedRange === "30d") {
    from = startOfIstDay(new Date(todayStart.getTime() - 29 * MS_PER_DAY));
    to = todayEnd;
  } else if (requestedRange === "max") {
    from = options.earliestCreatedAt ? new Date(options.earliestCreatedAt) : todayStart;
    to = todayEnd;
  } else {
    from = startOfIstDay(new Date(todayStart.getTime() - 6 * MS_PER_DAY));
    to = todayEnd;
  }

  let previousFrom: Date | null = null;
  let previousTo: Date | null = null;

  if (preset !== "max") {
    const duration = to.getTime() - from.getTime() + 1;
    previousTo = new Date(from.getTime() - 1);
    previousFrom = new Date(previousTo.getTime() - duration + 1);
  }

  return {
    preset,
    from,
    to,
    fromInput: formatDateIST(from),
    toInput: formatDateIST(to),
    previousFrom,
    previousTo,
    previousFromInput: previousFrom ? formatDateIST(previousFrom) : null,
    previousToInput: previousTo ? formatDateIST(previousTo) : null,
  };
}

export function buildAnalyticsReport(input: {
  preset: AnalyticsRangePreset;
  cohortCandidates: AnalyticsCandidateSnapshot[];
  comparisonCandidates: AnalyticsCandidateSnapshot[];
  durationCandidates: AnalyticsCandidateSnapshot[];
  activeCandidates: AnalyticsCandidateSnapshot[];
  aiInterviewAttempts: AnalyticsInterviewAttemptSnapshot[];
  range?: { from: Date; to: Date };
}): AnalyticsReport {
  const range =
    input.range ??
    {
      from: new Date(0),
      to: new Date("9999-12-31T23:59:59.999Z"),
    };

  const funnel = {
    meta: buildChannelFunnel(input.cohortCandidates, "meta"),
    google: buildChannelFunnel(input.cohortCandidates, "google"),
    unmappedCount: input.cohortCandidates.filter((candidate) => resolveChannel(candidate) === null).length,
  };

  const stageDurations = buildStageDurations(input.durationCandidates, input.activeCandidates, range);
  const statusStrip = buildStatusStrip(input.cohortCandidates, input.activeCandidates, input.comparisonCandidates, {
    preset: input.preset,
    to: range.to,
  });
  const sourceEffectiveness = buildSourceEffectiveness(input.cohortCandidates);
  const operatingSignals = {
    stageAgeing: buildStageAgeing(input.activeCandidates, range.to),
    dropOff: buildDropOff(input.cohortCandidates),
    offerAcceptance: buildOfferAcceptance(input.cohortCandidates),
  };
  const quality = {
    meta: buildChannelQuality(input.cohortCandidates, "meta"),
    google: buildChannelQuality(input.cohortCandidates, "google"),
    overallTakeaway: "",
  };
  quality.overallTakeaway = buildOverallQualityTakeaway(quality.meta, quality.google);
  const report: AnalyticsReport = {
    statusStrip,
    sourceEffectiveness,
    funnel,
    stageDurations,
    operatingSignals,
    quality,
    aiInterview: buildAiInterviewMetrics(input.aiInterviewAttempts, range),
  };

  return report;
}

function mapCandidateSnapshot(candidate: CandidateSnapshotRecord): AnalyticsCandidateSnapshot {
  return {
    id: candidate.id,
    createdAt: candidate.createdAt,
    stage: candidate.stage,
    stageUpdatedAt: candidate.stageUpdatedAt ?? null,
    platform: candidate.platform,
    source: candidate.source,
    firstName: candidate.firstName,
    lastName: candidate.lastName,
    monicaScore: candidate.monicaScore,
    rolePlatform: candidate.role?.platform ?? null,
    stageHistory: (candidate.stageHistory ?? []).map((event) => ({
      fromStage: event.fromStage,
      toStage: event.toStage,
      createdAt: event.createdAt,
    })),
  };
}

type DemoStageHistorySeed = {
  fromStage: string | null;
  toStage: string;
  hoursAgo: number;
};

type DemoCandidateSeed = {
  id: string;
  createdHoursAgo: number;
  history: DemoStageHistorySeed[];
  monicaScore: number | null;
  platform: Platform;
  source: Source;
  firstName: string;
  lastName: string;
  rolePlatform: AnalyticsCandidateSnapshot["rolePlatform"];
  stage: string;
  stageUpdatedHoursAgo: number;
};

function hoursAgo(asOf: Date, hours: number) {
  return new Date(asOf.getTime() - hours * MS_PER_HOUR);
}

function buildDemoCandidate(asOf: Date, seed: DemoCandidateSeed): AnalyticsCandidateSnapshot {
  return {
    id: seed.id,
    createdAt: hoursAgo(asOf, seed.createdHoursAgo),
    stage: seed.stage,
    stageUpdatedAt: hoursAgo(asOf, seed.stageUpdatedHoursAgo),
    platform: seed.platform,
    source: seed.source,
    firstName: seed.firstName,
    lastName: seed.lastName,
    monicaScore: seed.monicaScore,
    rolePlatform: seed.rolePlatform,
    stageHistory: seed.history
      .map((event) => ({
        fromStage: event.fromStage,
        toStage: event.toStage,
        createdAt: hoursAgo(asOf, event.hoursAgo),
      }))
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
  };
}

type DemoInterviewAttemptSeed = {
  id: string;
  createdHoursAgo: number;
  startedHoursAgo: number | null;
  completedHoursAgo: number | null;
  reviewReadyHoursAgo: number | null;
  status: string;
  reviewStatus: string;
};

function buildDemoAttempt(asOf: Date, seed: DemoInterviewAttemptSeed): AnalyticsInterviewAttemptSnapshot {
  return {
    id: seed.id,
    createdAt: hoursAgo(asOf, seed.createdHoursAgo),
    startedAt: seed.startedHoursAgo === null ? null : hoursAgo(asOf, seed.startedHoursAgo),
    completedAt: seed.completedHoursAgo === null ? null : hoursAgo(asOf, seed.completedHoursAgo),
    reviewPacketCompletedAt: seed.reviewReadyHoursAgo === null ? null : hoursAgo(asOf, seed.reviewReadyHoursAgo),
    status: seed.status,
    reviewStatus: seed.reviewStatus,
  };
}

function buildDemoAnalyticsPageData(resolvedRange: AnalyticsResolvedRange): AnalyticsPageData {
  const asOf = resolvedRange.to;

  const demoCandidates = [
    buildDemoCandidate(asOf, {
      id: "demo-001",
      createdHoursAgo: 30,
      history: [],
      monicaScore: 48,
      platform: "meta",
      source: "other",
      firstName: "Arjun",
      lastName: "Reddy",
      rolePlatform: "meta",
      stage: "applied",
      stageUpdatedHoursAgo: 30,
    }),
    buildDemoCandidate(asOf, {
      id: "demo-002",
      createdHoursAgo: 160,
      history: [
        { fromStage: null, toStage: "applied", hoursAgo: 160 },
        { fromStage: "applied", toStage: "ai_interview", hoursAgo: 150 },
        { fromStage: "ai_interview", toStage: "interview_review", hoursAgo: 145 },
        { fromStage: "interview_review", toStage: "zia_call", hoursAgo: 140 },
      ],
      monicaScore: 72,
      platform: "meta",
      source: "linkedin",
      firstName: "Meera",
      lastName: "Rao",
      rolePlatform: "meta",
      stage: "zia_call",
      stageUpdatedHoursAgo: 140,
    }),
    buildDemoCandidate(asOf, {
      id: "demo-003",
      createdHoursAgo: 180,
      history: [
        { fromStage: null, toStage: "applied", hoursAgo: 180 },
        { fromStage: "applied", toStage: "ai_interview", hoursAgo: 150 },
        { fromStage: "ai_interview", toStage: "interview_review", hoursAgo: 130 },
        { fromStage: "interview_review", toStage: "zia_call", hoursAgo: 125 },
        { fromStage: "zia_call", toStage: "zia_review", hoursAgo: 120 },
      ],
      monicaScore: 65,
      platform: "google",
      source: "referral",
      firstName: "Kabir",
      lastName: "Menon",
      rolePlatform: "google",
      stage: "zia_review",
      stageUpdatedHoursAgo: 120,
    }),
    buildDemoCandidate(asOf, {
      id: "demo-004",
      createdHoursAgo: 200,
      history: [
        { fromStage: null, toStage: "applied", hoursAgo: 200 },
        { fromStage: "applied", toStage: "ai_interview", hoursAgo: 180 },
        { fromStage: "ai_interview", toStage: "interview_review", hoursAgo: 160 },
        { fromStage: "interview_review", toStage: "zia_call", hoursAgo: 140 },
        { fromStage: "zia_call", toStage: "zia_review", hoursAgo: 120 },
        { fromStage: "zia_review", toStage: "nda_audit", hoursAgo: 96 },
      ],
      monicaScore: 81,
      platform: "meta",
      source: "job_board",
      firstName: "Ananya",
      lastName: "Iyer",
      rolePlatform: "meta",
      stage: "nda_audit",
      stageUpdatedHoursAgo: 96,
    }),
    buildDemoCandidate(asOf, {
      id: "demo-005",
      createdHoursAgo: 110,
      history: [
        { fromStage: null, toStage: "applied", hoursAgo: 110 },
        { fromStage: "applied", toStage: "ai_interview", hoursAgo: 100 },
        { fromStage: "ai_interview", toStage: "interview_review", hoursAgo: 95 },
        { fromStage: "interview_review", toStage: "zia_call", hoursAgo: 90 },
      ],
      monicaScore: 58,
      platform: "google",
      source: "cold_outreach",
      firstName: "Rohan",
      lastName: "Kumar",
      rolePlatform: "google",
      stage: "zia_call",
      stageUpdatedHoursAgo: 90,
    }),
    buildDemoCandidate(asOf, {
      id: "demo-006",
      createdHoursAgo: 220,
      history: [
        { fromStage: null, toStage: "applied", hoursAgo: 220 },
        { fromStage: "applied", toStage: "ai_interview", hoursAgo: 190 },
        { fromStage: "ai_interview", toStage: "interview_review", hoursAgo: 170 },
        { fromStage: "interview_review", toStage: "zia_call", hoursAgo: 160 },
        { fromStage: "zia_call", toStage: "zia_review", hoursAgo: 150 },
      ],
      monicaScore: 87,
      platform: "meta",
      source: "linkedin",
      firstName: "Priya",
      lastName: "Nair",
      rolePlatform: "meta",
      stage: "zia_review",
      stageUpdatedHoursAgo: 150,
    }),
    buildDemoCandidate(asOf, {
      id: "demo-007",
      createdHoursAgo: 720,
      history: [
        { fromStage: null, toStage: "applied", hoursAgo: 720 },
        { fromStage: "applied", toStage: "ai_interview", hoursAgo: 680 },
        { fromStage: "ai_interview", toStage: "interview_review", hoursAgo: 640 },
        { fromStage: "interview_review", toStage: "zia_call", hoursAgo: 600 },
        { fromStage: "zia_call", toStage: "zia_review", hoursAgo: 560 },
        { fromStage: "zia_review", toStage: "nda_audit", hoursAgo: 520 },
        { fromStage: "nda_audit", toStage: "audit_pending", hoursAgo: 500 },
        { fromStage: "audit_pending", toStage: "audit_review", hoursAgo: 480 },
      ],
      monicaScore: 92,
      platform: "google",
      source: "referral",
      firstName: "Vikram",
      lastName: "Das",
      rolePlatform: "google",
      stage: "audit_review",
      stageUpdatedHoursAgo: 480,
    }),
    buildDemoCandidate(asOf, {
      id: "demo-008",
      createdHoursAgo: 300,
      history: [
        { fromStage: null, toStage: "applied", hoursAgo: 300 },
        { fromStage: "applied", toStage: "ai_interview", hoursAgo: 250 },
        { fromStage: "ai_interview", toStage: "interview_review", hoursAgo: 220 },
        { fromStage: "interview_review", toStage: "zia_call", hoursAgo: 200 },
        { fromStage: "zia_call", toStage: "zia_review", hoursAgo: 180 },
        { fromStage: "zia_review", toStage: "nda_audit", hoursAgo: 160 },
        { fromStage: "nda_audit", toStage: "audit_pending", hoursAgo: 120 },
        { fromStage: "audit_pending", toStage: "audit_review", hoursAgo: 96 },
        { fromStage: "audit_review", toStage: "founder_call", hoursAgo: 72 },
        { fromStage: "founder_call", toStage: "offer", hoursAgo: 48 },
      ],
      monicaScore: 73,
      platform: "meta",
      source: "manual_link",
      firstName: "Sana",
      lastName: "Shah",
      rolePlatform: "meta",
      stage: "offer",
      stageUpdatedHoursAgo: 48,
    }),
    buildDemoCandidate(asOf, {
      id: "demo-009",
      createdHoursAgo: 340,
      history: [
        { fromStage: null, toStage: "applied", hoursAgo: 340 },
        { fromStage: "applied", toStage: "ai_interview", hoursAgo: 300 },
        { fromStage: "ai_interview", toStage: "interview_review", hoursAgo: 260 },
        { fromStage: "interview_review", toStage: "zia_call", hoursAgo: 220 },
        { fromStage: "zia_call", toStage: "zia_review", hoursAgo: 200 },
        { fromStage: "zia_review", toStage: "nda_audit", hoursAgo: 180 },
        { fromStage: "nda_audit", toStage: "audit_pending", hoursAgo: 160 },
        { fromStage: "audit_pending", toStage: "audit_review", hoursAgo: 120 },
        { fromStage: "audit_review", toStage: "founder_call", hoursAgo: 96 },
        { fromStage: "founder_call", toStage: "offer", hoursAgo: 72 },
        { fromStage: "offer", toStage: "hired", hoursAgo: 12 },
      ],
      monicaScore: 88,
      platform: "google",
      source: "linkedin",
      firstName: "Aman",
      lastName: "Sen",
      rolePlatform: "google",
      stage: "hired",
      stageUpdatedHoursAgo: 12,
    }),
    buildDemoCandidate(asOf, {
      id: "demo-010",
      createdHoursAgo: 60,
      history: [
        { fromStage: null, toStage: "applied", hoursAgo: 60 },
        { fromStage: "applied", toStage: "ai_interview", hoursAgo: 48 },
        { fromStage: "ai_interview", toStage: "interview_review", hoursAgo: 36 },
      ],
      monicaScore: 44,
      platform: "meta",
      source: "other",
      firstName: "Nisha",
      lastName: "Verma",
      rolePlatform: "meta",
      stage: "interview_review",
      stageUpdatedHoursAgo: 36,
    }),
    buildDemoCandidate(asOf, {
      id: "demo-011",
      createdHoursAgo: 90,
      history: [
        { fromStage: null, toStage: "applied", hoursAgo: 90 },
        { fromStage: "applied", toStage: "ai_interview", hoursAgo: 84 },
        { fromStage: "ai_interview", toStage: "interview_review", hoursAgo: 60 },
      ],
      monicaScore: 79,
      platform: "google",
      source: "job_board",
      firstName: "Aditi",
      lastName: "Rao",
      rolePlatform: "google",
      stage: "interview_review",
      stageUpdatedHoursAgo: 60,
    }),
  ] satisfies AnalyticsCandidateSnapshot[];

  const demoAttempts = [
    buildDemoAttempt(asOf, {
      id: "demo-attempt-001",
      createdHoursAgo: 48,
      startedHoursAgo: null,
      completedHoursAgo: null,
      reviewReadyHoursAgo: null,
      status: "not_started",
      reviewStatus: "pending_packet",
    }),
    buildDemoAttempt(asOf, {
      id: "demo-attempt-002",
      createdHoursAgo: 46,
      startedHoursAgo: 45,
      completedHoursAgo: null,
      reviewReadyHoursAgo: null,
      status: "in_progress",
      reviewStatus: "pending_packet",
    }),
    buildDemoAttempt(asOf, {
      id: "demo-attempt-003",
      createdHoursAgo: 44,
      startedHoursAgo: 43,
      completedHoursAgo: 42,
      reviewReadyHoursAgo: null,
      status: "processing",
      reviewStatus: "pending_packet",
    }),
    buildDemoAttempt(asOf, {
      id: "demo-attempt-004",
      createdHoursAgo: 40,
      startedHoursAgo: 39,
      completedHoursAgo: 38,
      reviewReadyHoursAgo: 37,
      status: "completed",
      reviewStatus: "ready_for_review",
    }),
  ];

  const report = buildAnalyticsReport({
    preset: resolvedRange.preset,
    cohortCandidates: demoCandidates,
    comparisonCandidates: demoCandidates.slice(0, 8),
    durationCandidates: demoCandidates,
    activeCandidates: demoCandidates.filter((candidate) => !["hired", "rejected"].includes(candidate.stage)),
    aiInterviewAttempts: demoAttempts,
    range: {
      from: resolvedRange.from,
      to: resolvedRange.to,
    },
  });

  return {
    resolvedRange,
    report,
  };
}

export async function getAnalyticsPageData(input: ResolveAnalyticsRangeInput): Promise<AnalyticsPageData> {
  let resolvedRange = resolveAnalyticsRange(input);

  try {
    const earliestCandidate = await prisma.candidate.findFirst({
      where: { deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: { createdAt: true },
    });

    resolvedRange = resolveAnalyticsRange(input, {
      earliestCreatedAt: earliestCandidate?.createdAt ?? null,
    });

    const durationSelect = {
      ...analyticsCandidateSelect,
      stageHistory: {
        ...analyticsStageHistorySelect,
        where: {
          createdAt: {
            lte: resolvedRange.to,
          },
        },
      },
    } satisfies Prisma.CandidateSelect;

    const currentWhere = {
      deletedAt: null,
      createdAt: {
        gte: resolvedRange.from,
        lte: resolvedRange.to,
      },
    };

    const comparisonWhere =
      resolvedRange.previousFrom && resolvedRange.previousTo
        ? {
            deletedAt: null,
            createdAt: {
              gte: resolvedRange.previousFrom,
              lte: resolvedRange.previousTo,
            },
          }
        : null;

    const aiInterviewAttemptWhere = buildAiInterviewAttemptAnalyticsWhere({
      from: resolvedRange.from,
      to: resolvedRange.to,
    });

    const [currentCandidates, comparisonCandidates, durationCandidates, activeCandidates, aiInterviewAttempts] =
      await Promise.all([
      prisma.candidate.findMany({
        where: currentWhere,
        orderBy: { createdAt: "asc" },
        select: analyticsCandidateSelect,
      }),
      comparisonWhere
        ? prisma.candidate.findMany({
            where: comparisonWhere,
            orderBy: { createdAt: "asc" },
            select: analyticsCandidateSelect,
          })
        : Promise.resolve([] as CandidateSnapshotRecord[]),
      prisma.candidate.findMany({
        where: {
          deletedAt: null,
          OR: [
            {
              stageHistory: {
                some: {
                  createdAt: {
                    gte: resolvedRange.from,
                    lte: resolvedRange.to,
                  },
                },
              },
            },
            {
              createdAt: {
                gte: resolvedRange.from,
                lte: resolvedRange.to,
              },
            },
          ],
        },
        orderBy: { createdAt: "asc" },
        select: durationSelect,
      }),
      prisma.candidate.findMany({
        where: {
          deletedAt: null,
          stage: {
            notIn: ["hired", "rejected"],
          },
        },
        orderBy: { createdAt: "asc" },
        select: analyticsActiveCandidateSelect,
      }),
      prisma.assessmentAttempt.findMany({
        where: aiInterviewAttemptWhere,
        orderBy: { createdAt: "asc" },
        select: analyticsAttemptSelect,
      }),
    ]);

    const report = buildAnalyticsReport({
      preset: resolvedRange.preset,
      cohortCandidates: currentCandidates.map(mapCandidateSnapshot),
      comparisonCandidates: comparisonCandidates.map(mapCandidateSnapshot),
      durationCandidates: durationCandidates.map(mapCandidateSnapshot),
      activeCandidates: activeCandidates.map((candidate) =>
        mapCandidateSnapshot({
          ...candidate,
          stageHistory: [],
        }),
      ),
      aiInterviewAttempts: aiInterviewAttempts.map((attempt) => ({
        id: attempt.id,
        createdAt: attempt.createdAt,
        startedAt: attempt.startedAt,
        completedAt: attempt.completedAt,
        reviewPacketCompletedAt: attempt.jobs[0]?.completedAt ?? null,
        status: attempt.status,
        reviewStatus: attempt.reviewStatus,
      })),
      range: {
        from: resolvedRange.from,
        to: resolvedRange.to,
      },
    });

    return {
      resolvedRange,
      report,
    };
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      return buildDemoAnalyticsPageData(resolvedRange);
    }

    throw error;
  }
}

export function buildAiInterviewAttemptAnalyticsWhere(range: { from: Date; to: Date }): Prisma.AssessmentAttemptWhereInput {
  return {
    candidate: {
      is: {
        deletedAt: null,
      },
    },
    OR: [
      {
        createdAt: {
          gte: range.from,
          lte: range.to,
        },
      },
      {
        startedAt: {
          gte: range.from,
          lte: range.to,
        },
      },
      {
        completedAt: {
          gte: range.from,
          lte: range.to,
        },
      },
      {
        jobs: {
          some: {
            jobType: "generate_review_packet",
            status: "completed",
            completedAt: {
              gte: range.from,
              lte: range.to,
            },
          },
        },
      },
    ],
  };
}

export function formatAnalyticsDateRange(resolvedRange: AnalyticsResolvedRange) {
  const formatter = new Intl.DateTimeFormat("en-IN", {
    timeZone: APP_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const fromLabel = formatter.format(resolvedRange.from);
  const toLabel = formatter.format(resolvedRange.to);
  return `${fromLabel} to ${toLabel}`;
}
