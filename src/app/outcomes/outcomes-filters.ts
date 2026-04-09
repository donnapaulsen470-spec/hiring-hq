import { Prisma } from "@prisma/client";

export type OutcomeStatus = "hired" | "rejected";
export type OutcomePlatform = "meta" | "google" | "both" | "amazon" | "quick_commerce";

export const OUTCOME_STATUS_TABS: Array<{ id: OutcomeStatus; label: string }> = [
  { id: "hired", label: "Hired" },
  { id: "rejected", label: "Rejected" },
];

export const OUTCOME_PLATFORM_OPTIONS: Array<{ value: OutcomePlatform; label: string }> = [
  { value: "meta", label: "Meta" },
  { value: "google", label: "Google" },
  { value: "both", label: "Both" },
  { value: "amazon", label: "Amazon" },
  { value: "quick_commerce", label: "Quick Commerce" },
];

export function safeOutcomeStatus(value: string): OutcomeStatus {
  return value === "rejected" ? "rejected" : "hired";
}

export function safeOutcomePlatform(value: string): OutcomePlatform | "" {
  if (value === "meta" || value === "google" || value === "both" || value === "amazon" || value === "quick_commerce") {
    return value;
  }

  return "";
}

export function buildOutcomeHref(input: {
  status: OutcomeStatus;
  query: string;
  from: string;
  to: string;
  platform: OutcomePlatform | "";
  roleId: string;
  reason: string;
}) {
  const params = new URLSearchParams();
  params.set("status", input.status);
  if (input.query) params.set("q", input.query);
  if (input.from) params.set("from", input.from);
  if (input.to) params.set("to", input.to);
  if (input.platform) params.set("platform", input.platform);
  if (input.roleId) params.set("roleId", input.roleId);
  if (input.reason) params.set("reason", input.reason);
  return `/outcomes?${params.toString()}`;
}

export function buildOutcomeBaseWhere(input: {
  query: string;
  from: string;
  to: string;
  platform: OutcomePlatform | "";
  roleId: string;
}): Prisma.CandidateWhereInput {
  const where: Prisma.CandidateWhereInput = {
    deletedAt: null,
  };

  if (input.query) {
    where.OR = [
      { firstName: { contains: input.query, mode: "insensitive" } },
      { lastName: { contains: input.query, mode: "insensitive" } },
      { email: { contains: input.query, mode: "insensitive" } },
    ];
  }

  if (input.platform) {
    where.platform = input.platform;
  }

  if (input.roleId === "unassigned") {
    where.roleId = null;
  } else if (input.roleId) {
    where.roleId = input.roleId;
  }

  if (input.from || input.to) {
    where.stageUpdatedAt = {
      ...(input.from ? { gte: new Date(`${input.from}T00:00:00`) } : {}),
      ...(input.to ? { lte: new Date(`${input.to}T23:59:59`) } : {}),
    };
  }

  return where;
}

export function buildOutcomeWhere(input: {
  status: OutcomeStatus;
  query: string;
  from: string;
  to: string;
  platform: OutcomePlatform | "";
  roleId: string;
  reason: string;
}): Prisma.CandidateWhereInput {
  const where: Prisma.CandidateWhereInput = {
    ...buildOutcomeBaseWhere(input),
    stage: input.status,
  };

  if (input.reason) {
    where.stageHistory = {
      some: {
        toStage: input.status,
        reason: {
          contains: input.reason,
          mode: "insensitive",
        },
      },
    };
  }

  return where;
}
