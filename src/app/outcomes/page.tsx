import Link from "next/link";

import { RestartButton } from "@/components/hiring/restart-button";
import { TopNav } from "@/components/shared/top-nav";
import { canRestartAiInterviewExpiryCandidate } from "@/lib/candidate-restart";
import { requireSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateIST, formatDateTimeIST } from "@/lib/utils";
import {
  buildOutcomeBaseWhere,
  buildOutcomeHref,
  buildOutcomeWhere,
  OUTCOME_PLATFORM_OPTIONS,
  OUTCOME_STATUS_TABS,
  safeOutcomePlatform,
  safeOutcomeStatus,
  type OutcomeStatus,
} from "./outcomes-filters";

export const dynamic = "force-dynamic";

function formatFinalisedDate(candidate: { stage: string; rejectedAt: Date | null; stageUpdatedAt: Date }) {
  if (candidate.stage === "rejected" && candidate.rejectedAt) {
    return formatDateTimeIST(candidate.rejectedAt);
  }
  return formatDateTimeIST(candidate.stageUpdatedAt);
}

function reasonText(candidate: {
  stage: string;
  rejectionReason: string | null;
  offerSentAt: Date | null;
}) {
  if (candidate.stage === "rejected") {
    return candidate.rejectionReason?.trim() || "-";
  }

  if (candidate.offerSentAt) {
    return `LOI sent on ${formatDateIST(candidate.offerSentAt)}`;
  }

  return "-";
}

function rejectedByText(candidate: {
  stage: string;
  stageHistory: Array<{ changedBy: string }>;
}) {
  if (candidate.stage !== "rejected") {
    return "-";
  }

  const changedBy = candidate.stageHistory[0]?.changedBy?.trim();
  return changedBy || "-";
}

export default async function OutcomesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireSession();
  const params = await searchParams;

  const status = safeOutcomeStatus(typeof params.status === "string" ? params.status : "hired");
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const from = typeof params.from === "string" ? params.from : "";
  const to = typeof params.to === "string" ? params.to : "";
  const platform = safeOutcomePlatform(typeof params.platform === "string" ? params.platform : "");
  const reason = typeof params.reason === "string" ? params.reason.trim() : "";

  const roles = await prisma.role.findMany({
    orderBy: [{ title: "asc" }, { platform: "asc" }, { level: "asc" }, { createdAt: "asc" }],
    select: {
      id: true,
      title: true,
      platform: true,
      level: true,
    },
  });

  const roleIds = new Set(roles.map((role) => role.id));
  const rawRoleId = typeof params.roleId === "string" ? params.roleId.trim() : "";
  const roleId = rawRoleId === "unassigned" || roleIds.has(rawRoleId) ? rawRoleId : "";

  const hiredWhere = buildOutcomeWhere({ status: "hired", query, from, to, platform, roleId, reason });
  const rejectedWhere = buildOutcomeWhere({ status: "rejected", query, from, to, platform, roleId, reason });
  const selectedWhere = status === "hired" ? hiredWhere : rejectedWhere;

  const reasonBaseWhere = buildOutcomeBaseWhere({ query, from, to, platform, roleId });

  const [hiredCount, rejectedCount, candidates, reasonRows] = await Promise.all([
    prisma.candidate.count({ where: hiredWhere }),
    prisma.candidate.count({ where: rejectedWhere }),
    prisma.candidate.findMany({
      where: selectedWhere,
      include: {
        role: {
          select: {
            title: true,
          },
        },
        stageHistory: {
          where: { toStage: "rejected" },
          orderBy: [{ createdAt: "desc" }],
          take: 1,
          select: {
            changedBy: true,
          },
        },
        _count: {
          select: {
            stageHistory: {
              where: { fromStage: "rejected", toStage: "ai_interview", reason: "Reopened after AI interview expiry" },
            },
          },
        },
      },
      orderBy: [{ stageUpdatedAt: "desc" }],
      take: 300,
    }),
    prisma.stageHistory.findMany({
      where: {
        candidate: {
          ...reasonBaseWhere,
          stage: { in: ["hired", "rejected"] },
        },
        toStage: { in: ["hired", "rejected"] },
        reason: {
          not: null,
        },
      },
      distinct: ["reason"],
      select: {
        reason: true,
      },
      orderBy: {
        reason: "asc",
      },
    }),
  ]);

  const reasonOptions = Array.from(
    new Set(
      reasonRows
        .map((row) => row.reason?.trim())
        .filter((value): value is string => Boolean(value)),
    ),
  ).sort((left, right) => left.localeCompare(right));
  const normalizedReasonOptions = reason
    ? reasonOptions.includes(reason)
      ? reasonOptions
      : [reason, ...reasonOptions]
    : reasonOptions;

  const statusCounts: Record<OutcomeStatus, number> = {
    hired: hiredCount,
    rejected: rejectedCount,
  };

  return (
    <main className="min-h-screen md:pl-64">
      <TopNav user={user} />

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <section className="rounded-xl border border-[#d7e5f8] bg-white p-4">
          <h1 className="text-xl font-semibold text-[#0f172a]">Outcomes</h1>
          <p className="mt-1 text-sm text-slate-600">Closed candidates by final decision.</p>

          <div className="mt-3 flex flex-wrap gap-2">
            {OUTCOME_STATUS_TABS.map((tab) => {
              const active = tab.id === status;
              return (
                <Link
                  key={tab.id}
                  href={buildOutcomeHref({
                    status: tab.id,
                    query,
                    from,
                    to,
                    platform,
                    roleId,
                    reason,
                  })}
                  className={`rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "border-[#004AAD] bg-[#004AAD] !text-white"
                      : "border-[#c8d9f3] bg-white text-[#1f2a44] hover:border-[#004AAD]"
                  }`}
                  style={active ? { color: "#ffffff" } : undefined}
                >
                  {tab.label} ({statusCounts[tab.id]})
                </Link>
              );
            })}
          </div>

          <form className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_140px_260px_minmax(0,1.2fr)_150px_150px_170px]">
            <input type="hidden" name="status" value={status} />
            <input
              name="q"
              defaultValue={query}
              placeholder="Search name or email"
              className="h-10 rounded-md border border-[#c8d9f3] px-3 text-sm"
            />

            <select name="platform" defaultValue={platform} className="h-10 rounded-md border border-[#c8d9f3] px-2 text-sm capitalize">
              <option value="">All platforms</option>
              {OUTCOME_PLATFORM_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>

            <select name="roleId" defaultValue={roleId} className="h-10 rounded-md border border-[#c8d9f3] px-2 text-sm">
              <option value="">All roles</option>
              <option value="unassigned">Unassigned</option>
              {roles.map((role) => (
                <option key={role.id} value={role.id}>
                  {role.title} ({role.platform ? `${role.platform} / ` : ""}{role.level})
                </option>
              ))}
            </select>

            <select name="reason" defaultValue={reason} className="h-10 rounded-md border border-[#c8d9f3] px-2 text-sm">
              <option value="">All reasons</option>
              {normalizedReasonOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <input type="date" name="from" defaultValue={from} className="h-10 rounded-md border border-[#c8d9f3] px-2 text-sm" />
            <input type="date" name="to" defaultValue={to} className="h-10 rounded-md border border-[#c8d9f3] px-2 text-sm" />
            <button className="h-10 rounded-md bg-[#004AAD] px-4 text-sm font-semibold text-white" type="submit">
              Apply Filters
            </button>
          </form>
        </section>

        <section className="mt-3 rounded-xl border border-[#d7e5f8] bg-white p-4">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#e8f0fb] text-sm">
              <thead className="bg-[#f8fbff] text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-3 py-2">Candidate</th>
                  <th className="px-3 py-2">Role</th>
                  <th className="px-3 py-2">Platform</th>
                  <th className="px-3 py-2">Level</th>
                  <th className="px-3 py-2">Finalised</th>
                  <th className="px-3 py-2">Reason</th>
                  {status === "rejected" ? <th className="px-3 py-2">Rejected By</th> : null}
                  <th className="px-3 py-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef3fb]">
                {candidates.map((candidate) => (
                  <tr key={candidate.id}>
                    <td className="px-3 py-2">
                      <p className="font-medium text-slate-900">
                        {candidate.firstName} {candidate.lastName}
                      </p>
                      <p className="text-xs text-slate-600">{candidate.email}</p>
                    </td>
                    <td className="px-3 py-2 text-slate-700">{candidate.role?.title ?? "Unassigned"}</td>
                    <td className="px-3 py-2 text-slate-700">{candidate.platform ?? "-"}</td>
                    <td className="px-3 py-2 text-slate-700">{candidate.level}</td>
                    <td className="px-3 py-2 text-slate-700">{formatFinalisedDate(candidate)}</td>
                    <td className="px-3 py-2 text-slate-700">{reasonText(candidate)}</td>
                    {status === "rejected" ? <td className="px-3 py-2 text-slate-700">{rejectedByText(candidate)}</td> : null}
                    <td className="px-3 py-2">
                      <div className="flex flex-col gap-2">
                        <Link
                          href={`/pipeline/${candidate.id}`}
                          className="rounded border border-[#c8d9f3] px-2 py-1 text-xs font-semibold text-[#004AAD]"
                        >
                          View
                        </Link>

                        {status === "rejected" && canRestartAiInterviewExpiryCandidate({ ...candidate, previousRestartCount: candidate._count.stageHistory }) ? (
                          <RestartButton actionUrl={`/api/candidates/${candidate.id}/restart`} variant="compact" />
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            {candidates.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-500">
                {status === "hired" ? "No hired candidates found." : "No rejected candidates found."}
              </p>
            ) : null}
          </div>
        </section>
      </div>
    </main>
  );
}
