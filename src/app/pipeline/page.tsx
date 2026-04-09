import Link from "next/link";
import { redirect } from "next/navigation";

import { Platform, Prisma } from "@prisma/client";

import { PipelineCandidateCard } from "@/components/hiring/pipeline-candidate-card";
import { buildSiblingApplicationLabelMap } from "@/components/hiring/pipeline-sibling-applications";
import { PipelineShortcuts } from "@/components/hiring/pipeline-shortcuts";
import { TopNav } from "@/components/shared/top-nav";
import { requireSession } from "@/lib/auth";
import { STAGE_LABELS, STAGE_OPTIONS } from "@/lib/constants";
import { prisma } from "@/lib/db";
import { getStageRouteErrorMessage } from "@/lib/stage-route-errors";
import { formatDateTimeIST } from "@/lib/utils";

export const dynamic = "force-dynamic";

const PLATFORM_TABS = [
  { id: "meta", label: "Meta" },
  { id: "google", label: "Google" },
  { id: "amazon", label: "Amazon" },
  { id: "quick_commerce", label: "Quick Commerce" },
] as const;

type PlatformTab = (typeof PLATFORM_TABS)[number]["id"];

const kanbanColumns: Array<{ id: string; label: string; stages: string[] }> = [
  { id: "applied", label: "Applied", stages: ["applied"] },
  { id: "ai", label: "AI Interview", stages: ["ai_interview", "interview_pending"] },
  { id: "ai-review", label: "AI Review", stages: ["interview_review"] },
  { id: "intro", label: "Introduction", stages: ["zia_call", "zia_review"] },
  { id: "nda", label: "NDA", stages: ["nda_audit"] },
  { id: "audit", label: "Audit", stages: ["audit_pending", "audit_review"] },
  { id: "technical-review", label: "Technical Review", stages: ["technical_review"] },
  { id: "founder", label: "Founder", stages: ["founder_call", "founder_review"] },
  { id: "founder-call-2", label: "Founder Call 2", stages: ["founder_call_2"] },
  { id: "verification", label: "Background Verification", stages: ["background_verification"] },
  { id: "offer", label: "Letter of Intent", stages: ["offer"] },
];

function countStages(counts: Array<{ stage: string; _count: { _all: number } }>, stages: string[]) {
  return counts
    .filter((item) => stages.includes(item.stage))
    .reduce((sum, item) => sum + item._count._all, 0);
}

function tabHref(input: {
  platform: PlatformTab;
  query: string;
  stage: string;
  from: string;
  to: string;
  collapseColumns?: boolean;
}) {
  const params = new URLSearchParams();
  params.set("platform", input.platform);
  if (input.query) params.set("q", input.query);
  if (input.stage) params.set("stage", input.stage);
  if (input.from) params.set("from", input.from);
  if (input.to) params.set("to", input.to);
  if (input.collapseColumns) params.set("collapse", "1");
  return `/pipeline?${params.toString()}`;
}

function platformWhere(platform: PlatformTab): Prisma.CandidateWhereInput {
  const platformsForTab: Record<PlatformTab, Platform[]> = {
    meta: ["meta", "both"],
    google: ["google", "both"],
    amazon: ["amazon"],
    quick_commerce: ["quick_commerce"],
  };
  const matchPlatforms = platformsForTab[platform];
  return {
    OR: [
      { role: { is: { platform: { in: matchPlatforms } } } },
      {
        roleId: null,
        platform: { in: matchPlatforms },
      },
    ],
  };
}

function sortForBoard<T extends { level: "senior" | "junior"; createdAt: Date }>(list: T[]) {
  return [...list].sort((a, b) => {
    const levelRankA = a.level === "senior" ? 0 : 1;
    const levelRankB = b.level === "senior" ? 0 : 1;
    if (levelRankA !== levelRankB) return levelRankA - levelRankB;
    return b.createdAt.getTime() - a.createdAt.getTime();
  });
}

export default async function PipelinePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireSession();
  const params = await searchParams;

  const platformParam = typeof params.platform === "string" ? params.platform : "";
  const stage = typeof params.stage === "string" ? params.stage : "";
  const query = typeof params.q === "string" ? params.q.trim() : "";
  const from = typeof params.from === "string" ? params.from : "";
  const to = typeof params.to === "string" ? params.to : "";
  const collapseColumns = params.collapse === "1";
  const errorText =
    typeof params.error === "string"
      ? getStageRouteErrorMessage(params.error) ?? decodeURIComponent(params.error)
      : "";
  const deleted = params.deleted === "1";

  const validPlatforms = new Set<string>(PLATFORM_TABS.map((t) => t.id));
  const selectedPlatform: PlatformTab = validPlatforms.has(platformParam) ? (platformParam as PlatformTab) : "meta";

  if (stage === "hired" || stage === "rejected") {
    const redirectParams = new URLSearchParams();
    redirectParams.set("status", stage);
    if (query) redirectParams.set("q", query);
    if (from) redirectParams.set("from", from);
    if (to) redirectParams.set("to", to);
    redirect(`/outcomes?${redirectParams.toString()}`);
  }

  const whereFilters: Prisma.CandidateWhereInput[] = [{ deletedAt: null }, platformWhere(selectedPlatform)];

  if (stage) {
    whereFilters.push({ stage });
  }

  if (query) {
    whereFilters.push({
      OR: [
        { firstName: { contains: query, mode: "insensitive" } },
        { lastName: { contains: query, mode: "insensitive" } },
        { email: { contains: query, mode: "insensitive" } },
        { phone: { contains: query, mode: "insensitive" } },
      ],
    });
  }

  if (from || to) {
    whereFilters.push({
      createdAt: {
        ...(from ? { gte: new Date(`${from}T00:00:00`) } : {}),
        ...(to ? { lte: new Date(`${to}T23:59:59`) } : {}),
      },
    });
  }

  const where: Prisma.CandidateWhereInput = {
    AND: whereFilters,
  };
  const slaCutoff = new Date();
  slaCutoff.setHours(slaCutoff.getHours() - 24);

  const activeTabWhere: Prisma.CandidateWhereInput = { deletedAt: null, stage: { notIn: ["hired", "rejected"] } };
  const [candidates, grouped, manualReviewNeeded, unresolvedVelox, aiInterviewCandidates, metaCount, googleCount, amazonCount, quickCommerceCount, slaBreachCount] = await Promise.all([
    prisma.candidate.findMany({
      where,
      orderBy: [{ createdAt: "desc" }],
      take: 300,
      include: {
        role: {
          select: {
            title: true,
          },
        },
      },
    }),
    prisma.candidate.groupBy({
      by: ["stage"],
      where,
      _count: { _all: true },
    }),
    prisma.candidate.count({
      where: {
        ...platformWhere(selectedPlatform),
        deletedAt: null,
        stage: "applied",
        monicaScore: {
          gte: 40,
          lte: 59,
        },
      },
    }),
    prisma.veloxHireEvent.findMany({
      where: {
        status: "unresolved",
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.candidate.findMany({
      where: { stage: "ai_interview", deletedAt: null },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        role: {
          select: {
            title: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.candidate.count({ where: { ...platformWhere("meta"), ...activeTabWhere } }),
    prisma.candidate.count({ where: { ...platformWhere("google"), ...activeTabWhere } }),
    prisma.candidate.count({ where: { ...platformWhere("amazon"), ...activeTabWhere } }),
    prisma.candidate.count({ where: { ...platformWhere("quick_commerce"), ...activeTabWhere } }),
    prisma.candidate.count({
      where: {
        ...platformWhere(selectedPlatform),
        deletedAt: null,
        stage: { notIn: ["hired", "rejected"] },
        stageUpdatedAt: { lte: slaCutoff },
      },
    }),
  ]);

  const summary = {
    totalApplied: countStages(grouped, ["applied"]),
    manualReviewNeeded,
    inInterview: countStages(grouped, ["ai_interview", "interview_pending", "interview_review", "zia_call", "zia_review"]),
    inReview: countStages(grouped, ["audit_review", "founder_review", "technical_review"]),
    offersSent: countStages(grouped, ["offer"]),
    slaBreached: slaBreachCount,
  };

  const tabCountMap: Record<PlatformTab, number> = {
    meta: metaCount,
    google: googleCount,
    amazon: amazonCount,
    quick_commerce: quickCommerceCount,
  };

  const activeCandidates = candidates.filter((candidate) => candidate.stage !== "hired" && candidate.stage !== "rejected");
  const visibleCandidateEmails = Array.from(new Set(activeCandidates.map((candidate) => candidate.email.trim().toLowerCase())));
  const siblingCandidates =
    visibleCandidateEmails.length > 0
      ? await prisma.candidate.findMany({
          where: {
            deletedAt: null,
            stage: { notIn: ["hired", "rejected"] },
            OR: visibleCandidateEmails.map((email) => ({
              email: {
                equals: email,
                mode: "insensitive",
              },
            })),
          },
          select: {
            id: true,
            email: true,
            roleId: true,
            platform: true,
            level: true,
            role: {
              select: {
                title: true,
              },
            },
          },
        })
      : [];
  const siblingApplicationLabelMap = buildSiblingApplicationLabelMap(siblingCandidates);
  const columnCandidateMap = new Map(
    kanbanColumns.map((column) => [
      column.id,
      sortForBoard(activeCandidates.filter((candidate) => column.stages.includes(candidate.stage))),
    ]),
  );
  const visibleColumns = collapseColumns ? kanbanColumns.filter((column) => (columnCandidateMap.get(column.id)?.length ?? 0) > 0) : kanbanColumns;

  return (
    <main className="min-h-screen md:pl-64">
      <TopNav user={user} />
      <PipelineShortcuts />

      <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
        {errorText ? (
          <div className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{errorText}</div>
        ) : null}

        {deleted ? (
          <div className="mb-3 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Candidate deleted.</div>
        ) : null}

        <div className="rounded-xl border border-[#d7e5f8] bg-white p-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h1 className="text-xl font-semibold text-[#0f172a]">Hiring Pipeline</h1>
              <p className="mt-1 text-xs text-slate-600">Platform-wise board. Senior cards are shown before junior cards.</p>
            </div>
          </div>

          <div className="mt-3 overflow-x-auto">
            <div className="inline-flex min-w-full gap-2 pb-1">
              {PLATFORM_TABS.map((tab) => {
                const active = selectedPlatform === tab.id;
                const count = tabCountMap[tab.id];

                return (
                  <Link
                    key={tab.id}
                    href={tabHref({ platform: tab.id, query, stage, from, to, collapseColumns })}
                    className={`rounded-md border px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors ${
                      active
                        ? "border-[#004AAD] bg-[#004AAD] !text-white"
                        : "border-[#c8d9f3] bg-white text-[#1f2a44] hover:border-[#004AAD]"
                    }`}
                    style={active ? { color: "#ffffff" } : undefined}
                  >
                    {tab.label} ({count})
                  </Link>
                );
              })}
            </div>
          </div>

          <form className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_180px_150px_150px_170px]">
            <input type="hidden" name="platform" value={selectedPlatform} />
            {collapseColumns ? <input type="hidden" name="collapse" value="1" /> : null}
            <input
              name="q"
              defaultValue={query}
              id="pipeline-search"
              placeholder="Search name, email, or phone"
              className="h-10 rounded-md border border-[#c8d9f3] px-3 text-sm"
            />

            <select name="stage" defaultValue={stage} className="h-10 rounded-md border border-[#c8d9f3] px-2 text-sm">
              <option value="">All stages</option>
              {STAGE_OPTIONS.map((stageKey) => (
                <option key={stageKey} value={stageKey}>
                  {STAGE_LABELS[stageKey] ?? stageKey}
                </option>
              ))}
            </select>

            <input type="date" name="from" defaultValue={from} className="h-10 rounded-md border border-[#c8d9f3] px-2 text-sm" />
            <input type="date" name="to" defaultValue={to} className="h-10 rounded-md border border-[#c8d9f3] px-2 text-sm" />

            <button className="h-10 rounded-md bg-[#004AAD] px-4 text-sm font-semibold text-white" type="submit">
              Apply Filters
            </button>
          </form>
        </div>

        {unresolvedVelox.length > 0 ? (
          <section className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-amber-800">Unresolved VeloxHire Events</h2>
              <span className="text-xs font-medium text-amber-900">{unresolvedVelox.length} pending</span>
            </div>
            <p className="mt-1 text-xs text-amber-800">Assistant could not map these interview completion emails. Resolve here to patch candidate profiles.</p>

            <div className="mt-3 space-y-2">
              {unresolvedVelox.map((event) => (
                <div key={event.id} className="rounded-md border border-amber-200 bg-white p-3 text-xs">
                  <p className="font-semibold text-slate-900">{event.candidateName}</p>
                  <p className="text-slate-600">{event.assessmentName || "Interview label not provided"}</p>
                  <p className="text-slate-500">Created: {formatDateTimeIST(event.createdAt)}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <form action={`/api/assistant/velox-events/${event.id}/resolve`} method="post" className="flex flex-wrap items-center gap-2">
                      <input type="hidden" name="action" value="match" />
                      <select name="candidateId" className="h-8 rounded-md border border-[#c8d9f3] px-2 text-xs">
                        <option value="">Select AI interview candidate</option>
                        {aiInterviewCandidates.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.firstName} {candidate.lastName} ({candidate.role?.title || "Unassigned"})
                          </option>
                        ))}
                      </select>
                      <button type="submit" className="rounded-md border border-[#c8d9f3] px-2 py-1 font-semibold text-[#004AAD]">
                        Match and Apply
                      </button>
                    </form>

                    <form action={`/api/assistant/velox-events/${event.id}/resolve`} method="post">
                      <input type="hidden" name="action" value="ignore" />
                      <button type="submit" className="rounded-md border border-red-200 px-2 py-1 font-semibold text-red-700">
                        Ignore
                      </button>
                    </form>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <div className="mt-3 grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard
            label="Applied"
            value={summary.totalApplied}
            href={tabHref({ platform: selectedPlatform, query, stage: "applied", from, to, collapseColumns })}
          />
          <StatCard label="Manual Review" value={summary.manualReviewNeeded} />
          <StatCard
            label="Interview"
            value={summary.inInterview}
            href={tabHref({ platform: selectedPlatform, query, stage: "ai_interview", from, to, collapseColumns })}
          />
          <StatCard
            label="Review"
            value={summary.inReview}
            href={tabHref({ platform: selectedPlatform, query, stage: "audit_review", from, to, collapseColumns })}
          />
          <StatCard
            label="LOI Sent"
            value={summary.offersSent}
            href={tabHref({ platform: selectedPlatform, query, stage: "offer", from, to, collapseColumns })}
          />
          <StatCard label="SLA >24h" value={summary.slaBreached} danger />
        </div>

        <section className="mt-3 rounded-xl border border-[#d7e5f8] bg-white p-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Kanban</h2>
            <div className="flex items-center gap-3">
              <Link
                href={tabHref({
                  platform: selectedPlatform,
                  query,
                  stage,
                  from,
                  to,
                  collapseColumns: !collapseColumns,
                })}
                className="inline-flex items-center gap-2 rounded-full border border-[#c8d9f3] bg-[#f8fbff] px-3 py-1.5 text-xs font-medium text-[#1f2a44] transition hover:border-[#004AAD]"
              >
                <span>Collapse columns</span>
                <span
                  className={`relative inline-flex h-5 w-9 items-center rounded-full transition-colors ${
                    collapseColumns ? "bg-[#004AAD]" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                      collapseColumns ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </Link>
              <p className="text-xs text-slate-500">Introduction -&gt; NDA -&gt; Audit -&gt; Founder -&gt; Technical Review or Founder Call 2 -&gt; Background Verification</p>
            </div>
          </div>

          <div className="mt-2 overflow-x-auto pb-2">
            <div className="flex items-stretch gap-2">
              {visibleColumns.map((column) => {
                const columnCandidates = columnCandidateMap.get(column.id) ?? [];

                return (
                  <div key={column.id} className="w-[250px] shrink-0 rounded-lg border border-[#e8f0fb] bg-[#f8fbff] p-2.5">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-semibold text-[#0f172a]">{column.label}</p>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[#004AAD]">{columnCandidates.length}</span>
                    </div>

                    {columnCandidates.length > 0 ? (
                      <div className="mt-2 space-y-2">
                        {columnCandidates.map((candidate) => {
                          return (
                            <PipelineCandidateCard
                              key={candidate.id}
                              candidate={candidate}
                              siblingApplicationLabel={siblingApplicationLabelMap.get(candidate.id) ?? null}
                              isAdmin={user.role === "admin"}
                            />
                          );
                        })}
                      </div>
                    ) : (
                      <div className="mt-2 min-h-[220px] rounded-md border border-dashed border-[#d7e5f8] bg-white/70 p-3">
                        <p className="text-sm text-slate-500">No candidates.</p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

function StatCard({
  label,
  value,
  href,
  danger,
}: {
  label: string;
  value: number;
  href?: string;
  danger?: boolean;
}) {
  const cardClass = `rounded-lg border p-3 ${danger ? "border-red-200 bg-red-50" : "border-[#d7e5f8] bg-white"}`;
  const labelClass = `text-[11px] uppercase tracking-wide ${danger ? "text-red-600" : "text-slate-500"}`;
  const valueClass = `mt-1 text-xl font-semibold ${danger ? "text-red-600" : "text-[#004AAD]"}`;

  const content = (
    <>
      <p className={labelClass}>{label}</p>
      <p className={valueClass}>{value}</p>
    </>
  );

  if (!href) {
    return <div className={cardClass}>{content}</div>;
  }

  return (
    <Link href={href} className={`${cardClass} transition hover:border-[#004AAD]`}>
      {content}
    </Link>
  );
}
