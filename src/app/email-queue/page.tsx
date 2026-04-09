import Link from "next/link";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { buildVisibleQueueStageTabs, emailQueueStageWhere, resolveQueueStageTab, type QueueStageTab } from "@/lib/email-queue-stage";
import { emailQueuePlatformWhere, QUEUE_PLATFORM_TABS, resolveQueuePlatformTab } from "@/lib/email-queue-platform";
import { STAGE_LABELS } from "@/lib/constants";
import { formatDateTimeIST } from "@/lib/utils";
import { TopNav } from "@/components/shared/top-nav";

export const dynamic = "force-dynamic";

function friendlyStatus(status: string) {
  return status.replaceAll("_", " ");
}

function stageLabel(stage: string) {
  return STAGE_LABELS[stage] ?? stage.replaceAll("_", " ");
}

function tabHref(platform: "meta" | "google", stage: QueueStageTab) {
  const params = new URLSearchParams();
  params.set("platform", platform);
  params.set("stage", stage);
  return `/email-queue?${params.toString()}`;
}

export default async function EmailQueuePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const user = await requireAdmin();
  const query = await searchParams;
  const selectedPlatform = resolveQueuePlatformTab(typeof query.platform === "string" ? query.platform : undefined);
  const selectedStage = resolveQueueStageTab(typeof query.stage === "string" ? query.stage : undefined);

  const [pendingStageRows, pendingManual, pendingAuto, recent, metaCount, googleCount] = await Promise.all([
    prisma.emailQueue.findMany({
      where: {
        AND: [{ status: "pending" }, emailQueuePlatformWhere(selectedPlatform)],
      },
      select: {
        candidate: {
          select: {
            stage: true,
          },
        },
      },
    }),
    prisma.emailQueue.findMany({
      where: {
        AND: [
          {
            status: "pending",
            autoSend: false,
          },
          emailQueuePlatformWhere(selectedPlatform),
          emailQueueStageWhere(selectedStage),
        ],
      },
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            stage: true,
          },
        },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.emailQueue.findMany({
      where: {
        AND: [
          {
            status: "pending",
            autoSend: true,
          },
          emailQueuePlatformWhere(selectedPlatform),
          emailQueueStageWhere(selectedStage),
        ],
      },
      include: {
        candidate: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            stage: true,
          },
        },
      },
      orderBy: { scheduledFor: "asc" },
      take: 50,
    }),
    prisma.emailQueue.findMany({
      where: {
        AND: [
          {
            status: {
              in: ["sent", "failed", "cancelled", "approved"],
            },
          },
          emailQueuePlatformWhere(selectedPlatform),
          emailQueueStageWhere(selectedStage),
        ],
      },
      include: {
        candidate: {
          select: {
            firstName: true,
            lastName: true,
            email: true,
            stage: true,
          },
        },
      },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
    prisma.emailQueue.count({
      where: {
        AND: [{ status: "pending" }, emailQueuePlatformWhere("meta")],
      },
    }),
    prisma.emailQueue.count({
      where: {
        AND: [{ status: "pending" }, emailQueuePlatformWhere("google")],
      },
    }),
  ]);

  const error = typeof query.error === "string" ? decodeURIComponent(query.error) : "";
  const tabCountMap = {
    meta: metaCount,
    google: googleCount,
  } as const;
  const pendingStageCounts = pendingStageRows.reduce<Record<string, number>>((counts, item) => {
    const stage = item.candidate.stage;
    counts[stage] = (counts[stage] ?? 0) + 1;
    return counts;
  }, {});
  const visibleStageTabs = buildVisibleQueueStageTabs(pendingStageCounts, selectedStage);

  return (
    <main className="min-h-screen md:pl-64">
      <TopNav user={user} pendingManualCount={pendingManual.length} />

      <div className="mx-auto max-w-7xl space-y-4 px-4 py-6 sm:px-6 lg:px-8">
        {query.approved === "1" ? (
          <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Email approved. It will be sent on next queue run.</div>
        ) : null}
        {query.cancelled === "1" ? (
          <div className="rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-700">Email cancelled.</div>
        ) : null}
        {error ? <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div> : null}

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h1 className="text-xl font-semibold text-[#0f172a]">Email Exception Queue</h1>
          <p className="mt-1 text-sm text-slate-600">Approve or cancel exception emails. Auto-send emails go out after 60 seconds.</p>

          <div className="mt-4 overflow-x-auto">
            <div className="inline-flex min-w-full gap-2 pb-1">
              {QUEUE_PLATFORM_TABS.map((tab) => {
                const active = selectedPlatform === tab.id;
                const count = tabCountMap[tab.id];

                return (
                  <Link
                    key={tab.id}
                    href={tabHref(tab.id, selectedStage)}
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

          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-lg border border-[#e8f0fb] p-3">
              <p className="text-xs uppercase tracking-wide text-slate-500">Exception Pending</p>
              <p className="mt-1 text-2xl font-semibold text-[#004AAD]">{pendingManual.length}</p>
            </div>
            <div className="rounded-lg border border-[#e8f0fb] p-3">
              <p className="text-xs uppercase tracking-wide text-slate-500">Auto Pending</p>
              <p className="mt-1 text-2xl font-semibold text-[#004AAD]">{pendingAuto.length}</p>
            </div>
            <div className="rounded-lg border border-[#e8f0fb] p-3">
              <p className="text-xs uppercase tracking-wide text-slate-500">Recent Processed</p>
              <p className="mt-1 text-2xl font-semibold text-[#004AAD]">{recent.length}</p>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <div className="border-b border-[#e8f0fb] pb-4">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">Stage Filter</p>
            <div className="mt-2 overflow-x-auto">
              <div className="inline-flex gap-2 pb-1">
                {visibleStageTabs.map((tab) => {
                  const active = selectedStage === tab.id;

                  return (
                    <Link
                      key={tab.id}
                      href={tabHref(selectedPlatform, tab.id)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? "border-[#004AAD] bg-[#E6EFF9] text-[#004AAD]"
                          : "border-[#d7e5f8] bg-white text-slate-600 hover:border-[#004AAD]"
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </Link>
                  );
                })}
              </div>
            </div>

            <h2 className="mt-4 text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Exception Approval Required</h2>
          </div>
          <div className="mt-3 space-y-3">
            {pendingManual.map((item) => (
              <div key={item.id} className="rounded-lg border border-[#eef3fb] p-3 text-xs">
                <p className="font-semibold text-slate-900">{item.subject}</p>
                <p className="mt-1 text-slate-600">
                  {item.candidate.firstName} {item.candidate.lastName} ({item.toEmail})
                </p>
                <p className="mt-1 text-slate-500">Stage: {stageLabel(item.candidate.stage)}</p>
                <p className="mt-1 text-slate-500">Template: {item.templateKey}</p>
                <div className="mt-2 flex gap-2">
                  <a
                    href={`/api/email-queue/preview?id=${item.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded border border-[#c8d9f3] px-3 py-1 text-xs font-semibold text-[#004AAD]"
                  >
                    View
                  </a>
                  <form action="/api/email-queue" method="post">
                    <input type="hidden" name="action" value="approve" />
                    <input type="hidden" name="queueId" value={item.id} />
                    <input type="hidden" name="platform" value={selectedPlatform} />
                    <input type="hidden" name="stage" value={selectedStage} />
                    <button className="rounded border border-[#c8d9f3] px-3 py-1 text-xs font-semibold text-[#004AAD]" type="submit">
                      Approve
                    </button>
                  </form>
                  <form action="/api/email-queue" method="post">
                    <input type="hidden" name="action" value="cancel" />
                    <input type="hidden" name="queueId" value={item.id} />
                    <input type="hidden" name="platform" value={selectedPlatform} />
                    <input type="hidden" name="stage" value={selectedStage} />
                    <button className="rounded border border-red-200 px-3 py-1 text-xs font-semibold text-red-700" type="submit">
                      Cancel
                    </button>
                  </form>
                </div>
              </div>
            ))}

            {pendingManual.length === 0 ? <p className="text-xs text-slate-500">No exception approvals pending.</p> : null}
          </div>
        </section>

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#004AAD]">Auto Send (60 Second Delay)</h2>
          <div className="mt-3 space-y-2">
            {pendingAuto.map((item) => (
              <div key={item.id} className="rounded-lg border border-[#eef3fb] p-3 text-xs">
                <p className="font-semibold text-slate-900">{item.subject}</p>
                <p className="mt-1 text-slate-600">
                  {item.candidate.firstName} {item.candidate.lastName} ({item.toEmail})
                </p>
                <p className="mt-1 text-slate-500">Stage: {stageLabel(item.candidate.stage)}</p>
                <p className="mt-1 text-slate-500">Scheduled: {item.scheduledFor ? formatDateTimeIST(item.scheduledFor) : "-"}</p>
              </div>
            ))}

            {pendingAuto.length === 0 ? <p className="text-xs text-slate-500">No auto-send emails pending.</p> : null}
          </div>
        </section>

        <section className="rounded-xl border border-[#d7e5f8] bg-white p-5">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between rounded-lg border border-[#e8f0fb] bg-[#f8fbff] px-3 py-2 text-sm font-semibold uppercase tracking-wide text-[#004AAD] [&::-webkit-details-marker]:hidden">
              <span>Recent Queue Activity</span>
              <span className="text-[11px] font-medium normal-case tracking-normal text-slate-500 group-open:hidden">Show</span>
              <span className="hidden text-[11px] font-medium normal-case tracking-normal text-slate-500 group-open:inline">Hide</span>
            </summary>
            <div className="mt-3 space-y-2">
              {recent.map((item) => (
                <div key={item.id} className="rounded-lg border border-[#eef3fb] p-3 text-xs">
                  <p className="font-semibold text-slate-900">{item.subject}</p>
                  <p className="mt-1 text-slate-600">
                    {item.candidate.firstName} {item.candidate.lastName} ({item.toEmail})
                  </p>
                  <p className="mt-1 text-slate-500">Stage: {stageLabel(item.candidate.stage)}</p>
                  <p className="mt-1 text-slate-500">Status: {friendlyStatus(item.status)}</p>
                  {item.errorMessage ? <p className="mt-1 text-red-700">{item.errorMessage}</p> : null}
                </div>
              ))}
              {recent.length === 0 ? <p className="text-xs text-slate-500">No recent queue activity.</p> : null}
            </div>
          </details>
        </section>
      </div>
    </main>
  );
}
