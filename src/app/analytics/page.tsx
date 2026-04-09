import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowUpRight, BarChart3, CheckCircle2, Clock3, TrendingDown, Users } from "lucide-react";
import type { ReactNode } from "react";

import { TopNav } from "@/components/shared/top-nav";
import { formatAnalyticsDateRange, getAnalyticsPageData, type AnalyticsRangePreset } from "@/lib/analytics";
import { getSessionUser, type SessionUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const LOCAL_PREVIEW_USER: SessionUser = {
  id: "local-preview",
  email: "preview@localhost",
  name: "Local Preview",
  role: "reviewer",
};

const RANGE_OPTIONS: Array<{ key: AnalyticsRangePreset; label: string }> = [
  { key: "7d", label: "7d" },
  { key: "14d", label: "14d" },
  { key: "30d", label: "30d" },
  { key: "max", label: "Maximum" },
];

const numberFormatter = new Intl.NumberFormat("en-IN");

function analyticsHref(range: AnalyticsRangePreset) {
  const params = new URLSearchParams();
  params.set("range", range);
  return `/analytics?${params.toString()}`;
}

function rangeChipClass(active: boolean) {
  return active
    ? "border-[#c7d9f1] bg-[#e6eff9] text-slate-900"
    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50";
}

function rangeBadgeLabel(preset: AnalyticsRangePreset) {
  if (preset === "max") return "Maximum";
  if (preset === "custom") return "Custom";
  return preset;
}

function formatCount(value: number) {
  return numberFormatter.format(value);
}

function percentageLabel(count: number, total: number) {
  if (total <= 0) return "—";
  return `${Math.round((count / total) * 100)}%`;
}

function percentageWidth(count: number, total: number) {
  if (total <= 0) return "0%";
  return `${Math.max(0, Math.min(100, Math.round((count / total) * 100)))}%`;
}

function ProgressBar({ percent, tone = "blue" }: { percent: number; tone?: "blue" | "rose" | "amber" | "slate" }) {
  const toneClasses = {
    blue: "bg-[#004AAD]",
    rose: "bg-rose-500",
    amber: "bg-amber-500",
    slate: "bg-slate-700",
  } as const;

  return (
    <div className="mt-2 h-1.5 rounded-full bg-slate-200">
      <div className={`h-full rounded-full ${toneClasses[tone]}`} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>
  );
}

function SectionHeading({
  eyebrow,
  title,
  description,
  badge,
}: {
  eyebrow: string;
  title: string;
  description: string;
  badge?: string;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#004AAD]">{eyebrow}</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
      </div>
      {badge ? <span className="rounded-full bg-[#e6eff9] px-3 py-1 text-xs font-semibold text-slate-900">{badge}</span> : null}
    </div>
  );
}

function StatCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: string | number;
  detail: string;
  icon: ReactNode;
}) {
  return (
    <article className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">{label}</p>
        <div className="rounded-xl border border-slate-200 bg-white p-2 text-[#004AAD] shadow-sm">{icon}</div>
      </div>
      <p className="mt-4 text-3xl font-semibold tracking-tight text-slate-900">{value}</p>
      <p className="mt-2 text-sm leading-6 text-slate-600">{detail}</p>
    </article>
  );
}

function MetricCell({ count, total }: { count: number; total: number }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-slate-900">{formatCount(count)}</span>
        <span className="text-xs text-slate-500">{percentageLabel(count, total)}</span>
      </div>
      <ProgressBar percent={Number.parseInt(percentageWidth(count, total), 10)} />
    </div>
  );
}

export default async function AnalyticsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSessionUser();
  const user = session ?? (process.env.NODE_ENV !== "production" ? LOCAL_PREVIEW_USER : null);
  if (!user) {
    redirect("/login");
  }

  const params = await searchParams;
  const range = typeof params.range === "string" ? params.range : undefined;
  const from = typeof params.from === "string" ? params.from : undefined;
  const to = typeof params.to === "string" ? params.to : undefined;

  const { resolvedRange, report } = await getAnalyticsPageData({ range, from, to });

  const statusCards = [
    {
      label: "Active pipeline",
      value: formatCount(report.statusStrip.activePipeline),
      detail: "Candidates open right now.",
      icon: <Users className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: "Applied",
      value: formatCount(report.statusStrip.applied),
      detail: report.statusStrip.appliedDelta === "—" ? "No comparison window." : `${report.statusStrip.appliedDelta} vs prior window.`,
      icon: <ArrowUpRight className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: "Avg days to hire",
      value: report.statusStrip.avgDaysToHire,
      detail: "Application to hire time.",
      icon: <Clock3 className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: "Offer close rate",
      value: report.statusStrip.offerCloseRate,
      detail: "Hires divided by offers.",
      icon: <CheckCircle2 className="h-4 w-4" aria-hidden="true" />,
    },
    {
      label: "Needs action >48h",
      value: formatCount(report.statusStrip.needsActionCount),
      detail: "Candidates stuck on a stage.",
      icon: <TrendingDown className="h-4 w-4" aria-hidden="true" />,
    },
  ];

  const stageAgeingRows = [...report.operatingSignals.stageAgeing.rows]
    .filter((row) => row.activeCount > 0)
    .sort((a, b) => (b.averageAgeHours ?? -1) - (a.averageAgeHours ?? -1))
    .slice(0, 5);

  const dropOffRows = [...report.operatingSignals.dropOff.rows]
    .sort((a, b) => {
      const percentDelta = (b.dropOffPercent ?? -1) - (a.dropOffPercent ?? -1);
      if (percentDelta !== 0) return percentDelta;
      const lostDelta = b.lostCount - a.lostCount;
      if (lostDelta !== 0) return lostDelta;
      return a.key.localeCompare(b.key);
    })
    .slice(0, 3);

  const sourceRows = report.sourceEffectiveness;
  const funnelCards = [report.funnel.meta, report.funnel.google];
  const qualityCards = [
    { label: "Meta", ...report.quality.meta },
    { label: "Google", ...report.quality.google },
  ];

  return (
    <main className="min-h-screen bg-slate-50 md:pl-64">
      <TopNav user={user} />

      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-5 border-b border-slate-200 p-6 sm:p-8 xl:flex-row xl:items-end xl:justify-between">
            <div className="max-w-3xl">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#004AAD]">Analytics</p>
              <div className="mt-3 flex items-center gap-3">
                <div className="rounded-xl border border-[#d7e5f8] bg-[#e6eff9] p-2 text-[#004AAD]">
                  <BarChart3 className="h-5 w-5" aria-hidden="true" />
                </div>
                <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                  Hiring pipeline overview
                </h1>
              </div>
              <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
                Funnel health, bottlenecks, and conversion for {formatAnalyticsDateRange(resolvedRange)}.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#e6eff9] px-3 py-1 text-xs font-semibold text-slate-900">Read only</span>
              {RANGE_OPTIONS.map((option) => {
                const active = resolvedRange.preset === option.key;

                return (
                  <Link
                    key={option.key}
                    href={analyticsHref(option.key)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${rangeChipClass(active)}`}
                    aria-current={active ? "page" : undefined}
                  >
                    {option.label}
                  </Link>
                );
              })}
            </div>
          </div>

          <div className="border-b border-slate-200 px-6 py-5 sm:px-8">
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">Status strip</p>
              <span className="rounded-full bg-[#e6eff9] px-3 py-1 text-xs font-semibold text-slate-900">
                {rangeBadgeLabel(resolvedRange.preset)}
              </span>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              {statusCards.map((item) => (
                <StatCard key={item.label} label={item.label} value={item.value} detail={item.detail} icon={item.icon} />
              ))}
            </div>
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeading
            eyebrow="Operating signals"
            title="Bottlenecks, leaks, and closing rate"
            description="Where candidates are stuck, where they drop, and whether offers convert."
            badge="Top 3 leaks"
          />

          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            <article className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Ageing stages</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {report.operatingSignals.stageAgeing.slowestStage
                      ? `Slowest stage: ${report.operatingSignals.stageAgeing.slowestStage.label}`
                      : "No live stages yet."}
                  </p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-2 text-[#004AAD] shadow-sm">
                  <Clock3 className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {stageAgeingRows.length > 0 ? (
                  stageAgeingRows.map((row) => (
                    <div key={row.stage} className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{row.label}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatCount(row.activeCount)} active, {row.averageLabel} average age.
                          </p>
                        </div>
                        <span className="rounded-full bg-[#e6eff9] px-2.5 py-1 text-[11px] font-semibold text-slate-900">
                          {row.averageLabel}
                        </span>
                      </div>

                      {row.candidateNames.length > 0 ? (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {row.candidateNames.map((candidate) => (
                            <Link
                              key={candidate.id}
                              href={`/pipeline/${candidate.id}`}
                              className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-300 hover:bg-white hover:text-slate-900"
                            >
                              {candidate.label}
                            </Link>
                          ))}
                          {row.activeCount > row.candidateNames.length ? (
                            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-500">
                              +{row.activeCount - row.candidateNames.length} more
                            </span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                  ))
                ) : (
                  <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
                    No active stages yet.
                  </p>
                )}
              </div>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Top drop-offs</p>
                  <p className="mt-1 text-xs text-slate-500">Largest leaks in the funnel, capped at three.</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-2 text-[#004AAD] shadow-sm">
                  <TrendingDown className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>

              <div className="mt-4 space-y-3">
                {dropOffRows.length > 0 ? (
                  dropOffRows.map((row) => (
                    <div key={row.key} className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {row.fromLabel} to {row.toLabel}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            {formatCount(row.fromCount)} reached the first step, {formatCount(row.lostCount)} fell out.
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-semibold text-slate-900">{row.dropOffLabel}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {row.dropOffPercent === null ? "No baseline yet." : `${formatCount(row.toCount)} made it through.`}
                          </p>
                        </div>
                      </div>
                      <ProgressBar percent={row.dropOffPercent ?? 0} tone="rose" />
                    </div>
                  ))
                ) : (
                  <p className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-6 text-sm text-slate-500">
                    Not enough movement to identify a leak.
                  </p>
                )}
              </div>
            </article>

            <article className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Offer close</p>
                  <p className="mt-1 text-xs text-slate-500">Hires divided by offers in this window.</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-2 text-[#004AAD] shadow-sm">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                </div>
              </div>

              <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                <p className="text-4xl font-semibold tracking-tight text-slate-900">
                  {report.operatingSignals.offerAcceptance.acceptanceRate}
                </p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  {formatCount(report.operatingSignals.offerAcceptance.hiredCount)} hires from{" "}
                  {formatCount(report.operatingSignals.offerAcceptance.offerCount)} offers.
                </p>
                <div className="mt-4 rounded-2xl bg-slate-50 p-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">What it says</p>
                  <p className="mt-1 text-sm leading-6 text-slate-700">
                    {report.operatingSignals.offerAcceptance.offerCount === 0
                      ? "No offers are in play yet."
                      : "This is the close rate from live offers, not a vanity metric."}
                  </p>
                </div>
              </div>
            </article>
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeading
            eyebrow="Source effectiveness"
            title="Source conversion"
            description="Per-source progression from applied through intro, audit, and hire, with average Monica score."
          />

          <div className="mt-5 overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-0">
              <thead>
                <tr className="text-left text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                  <th className="border-b border-slate-200 px-4 py-3">Source</th>
                  <th className="border-b border-slate-200 px-4 py-3">Applied</th>
                  <th className="border-b border-slate-200 px-4 py-3">Intro</th>
                  <th className="border-b border-slate-200 px-4 py-3">Audit</th>
                  <th className="border-b border-slate-200 px-4 py-3">Offer / hired</th>
                  <th className="border-b border-slate-200 px-4 py-3">Avg Monica score</th>
                </tr>
              </thead>
              <tbody>
                {sourceRows.map((row) => (
                  <tr key={row.source} className="align-top">
                    <td className="border-b border-slate-100 px-4 py-4">
                      <p className="text-sm font-semibold text-slate-900">{row.label}</p>
                      <p className="mt-1 text-xs text-slate-500">{row.source}</p>
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4">
                      <div className="space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">{formatCount(row.applied)}</span>
                          <span className="text-xs text-slate-500">100%</span>
                        </div>
                        <ProgressBar percent={100} />
                      </div>
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4">
                      <MetricCell count={row.reachedIntro} total={row.applied} />
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4">
                      <MetricCell count={row.reachedAudit} total={row.applied} />
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4">
                      <MetricCell count={row.offerOrHired} total={row.applied} />
                    </td>
                    <td className="border-b border-slate-100 px-4 py-4">
                      <p className="text-sm font-semibold text-slate-900">{row.avgScore === null ? "—" : row.avgScore.toFixed(1)}</p>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeading
            eyebrow="Funnel conversion"
            title="Meta and Google side by side"
            description="Applied cohort tracked through five pipeline milestones per channel."
            badge={`${report.funnel.unmappedCount} unmapped`}
          />

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {funnelCards.map((channel) => (
              <article key={channel.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{channel.label}</p>
                    <p className="mt-1 text-xs text-slate-500">{formatCount(channel.cohortCount)} candidates in this cohort.</p>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">5 milestones</span>
                </div>

                <div className="mt-4 space-y-3">
                  {channel.rows.map((row) => (
                    <div key={row.key} className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{row.label}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {row.key === "applied" ? "Base cohort." : `${row.stepConversionRate} from the previous step.`}
                          </p>
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{formatCount(row.count)}</p>
                      </div>
                      <ProgressBar percent={percentageLabel(row.count, channel.cohortCount) === "—" ? 0 : Math.round((row.count / channel.cohortCount) * 100)} />
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeading
            eyebrow="Candidate quality"
            title="Audit progression by score band"
            description="How each Monica score band converts into the audit stage, split by channel."
          />

          <p className="mt-4 text-sm leading-6 text-slate-600">{report.quality.overallTakeaway}</p>

          <div className="mt-5 grid gap-4 lg:grid-cols-2">
            {qualityCards.map((channel) => (
              <article key={channel.label} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{channel.label}</p>
                    <p className="mt-1 text-xs text-slate-500">{formatCount(channel.cohortCount)} candidates in this channel.</p>
                  </div>
                  <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">Audit progression</span>
                </div>

                <p className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">{channel.takeaway}</p>

                <div className="mt-4 space-y-3">
                  {channel.bands.map((band) => (
                    <div key={band.key} className="rounded-2xl border border-slate-200 bg-white p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{band.label}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {band.count} candidates. {band.shareOfChannel} of the channel.
                          </p>
                        </div>
                        <p className="text-sm font-semibold text-slate-900">{band.auditProgressionRate}</p>
                      </div>
                      <ProgressBar percent={band.auditProgressionPercent} tone="amber" />
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-5 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <SectionHeading
            eyebrow="AI interview runtime"
            title="Assessment throughput"
            description="AI interview pipeline counts for the selected period."
          />

          <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                Invited {formatCount(report.aiInterview.invited)}
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                Started {formatCount(report.aiInterview.started)}
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                Completed {formatCount(report.aiInterview.completed)}
              </span>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                Review ready {formatCount(report.aiInterview.reviewReady)}
              </span>
              <span className="rounded-full bg-[#e6eff9] px-3 py-1 text-xs font-semibold text-slate-900">
                {report.aiInterview.summary}
              </span>
            </div>
          </div>
        </section>

        <footer className="px-1 py-6 text-xs text-slate-500">Read-only. Data refreshes on page load.</footer>
      </div>
    </main>
  );
}
