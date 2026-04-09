import { TopNav } from "@/components/shared/top-nav";
import { requireSession } from "@/lib/auth";
import {
  DECISION_AUTHORITY_CALLOUT,
  FOUNDER_CLOSING_NOTE,
  FOUNDER_OPENING_NOTE,
  HIRING_FLOW_STAGES,
  HIRING_PLAYBOOK_STAGES,
  HIRING_PROCESS_INTRO,
  HIRING_PROCESS_PRINCIPLES,
  NON_NEGOTIABLES,
  OWNERSHIP_ROWS,
  SYSTEM_HANDLES,
  TEAM_HANDLES,
} from "@/lib/hiring-process-data";

export const dynamic = "force-dynamic";

export default async function HiringProcessPage() {
  const user = await requireSession();

  return (
    <main className="min-h-screen md:pl-64">
      <TopNav user={user} />

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <section className="overflow-hidden rounded-2xl border border-[#d7e5f8] bg-white shadow-sm">
          <div className="border-b border-[#e6eff9] bg-[linear-gradient(135deg,#ffffff_0%,#f5f9ff_55%,#eef5ff_100%)] px-5 py-6 sm:px-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">Reference Playbook</p>
            <h1 className="mt-2 text-3xl font-semibold text-[#0f172a] sm:text-4xl">How the reference hiring system works</h1>
            <p className="mt-3 max-w-3xl text-sm leading-6 text-slate-600 sm:text-base">{HIRING_PROCESS_INTRO}</p>
            <div className="mt-5 max-w-4xl rounded-2xl border border-[#c8d9f3] bg-white/90 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#004AAD]">Why teams use this</p>
              <p className="mt-2 text-sm leading-6 text-slate-700 sm:text-[15px]">{FOUNDER_OPENING_NOTE}</p>
            </div>
          </div>

          <div className="grid gap-3 px-5 py-5 sm:grid-cols-3 sm:px-6">
            {HIRING_PROCESS_PRINCIPLES.map((principle) => (
              <article key={principle.title} className="rounded-2xl border border-[#d7e5f8] bg-[#f8fbff] p-4">
                <h2 className="text-base font-semibold text-[#0f172a]">{principle.title}</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">{principle.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">Overview</p>
          <h2 className="mt-1 text-2xl font-semibold text-[#0f172a]">Hiring flow at a glance</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            This is the simple visual path every candidate moves through once they enter the system.
          </p>

          <div className="mt-5 grid gap-3 lg:grid-cols-6">
            {HIRING_FLOW_STAGES.map((stage, index) => (
              <article key={stage.title} className="relative rounded-2xl border border-[#d7e5f8] bg-[#f8fbff] p-4">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#004AAD] text-xs font-semibold text-white">
                  {index + 1}
                </span>
                <h3 className="mt-3 text-sm font-semibold text-[#0f172a]">{stage.title}</h3>
                <p className="mt-2 text-xs leading-5 text-slate-600">{stage.summary}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">Stage Playbook</p>
              <h2 className="mt-1 text-2xl font-semibold text-[#0f172a]">What happens at each stage</h2>
            </div>
            <p className="max-w-xl text-sm leading-6 text-slate-600">
              Each stage has one job. The system handles admin work. The team handles judgement.
            </p>
          </div>

          <div className="mt-5 grid gap-4 xl:grid-cols-2">
            {HIRING_PLAYBOOK_STAGES.map((stage) => (
              <article key={stage.title} className="rounded-2xl border border-[#d7e5f8] bg-[#fcfdff] p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-[#0f172a]">{stage.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{stage.summary}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full bg-[#E6EFF9] px-3 py-1 text-xs font-semibold text-[#004AAD]">
                      Owner: {stage.owner}
                    </span>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                      Support: {stage.supportOwner}
                    </span>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                  <div className="rounded-2xl border border-[#d7e5f8] bg-[#f8fbff] p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#004AAD]">Automated</p>
                    <ul className="mt-3 space-y-2 text-sm text-slate-700">
                      {stage.automated.map((item) => (
                        <li key={item} className="flex gap-2">
                          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-[#004AAD]" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-[#e7edf7] bg-white p-4">
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-600">Manual</p>
                    <ul className="mt-3 space-y-2 text-sm text-slate-700">
                      {stage.manual.map((item) => (
                        <li key={item} className="flex gap-2">
                          <span className="mt-1 h-1.5 w-1.5 rounded-full bg-slate-400" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-[#d7e5f8] bg-[linear-gradient(180deg,#ffffff_0%,#f5f9ff_100%)] p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#004AAD]">Move forward when</p>
                  <p className="mt-2 text-sm leading-6 text-slate-700">{stage.moveForwardWhen}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-5 grid gap-4 lg:grid-cols-2">
          <article className="rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">Operating Model</p>
            <h2 className="mt-1 text-2xl font-semibold text-[#0f172a]">Automated by the system</h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-700">
              {SYSTEM_HANDLES.map((item) => (
                <li key={item} className="flex gap-3 rounded-2xl border border-[#d7e5f8] bg-[#f8fbff] p-3">
                  <span className="mt-1 h-2 w-2 rounded-full bg-[#004AAD]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">Operating Model</p>
            <h2 className="mt-1 text-2xl font-semibold text-[#0f172a]">Handled manually by the team</h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-700">
              {TEAM_HANDLES.map((item) => (
                <li key={item} className="flex gap-3 rounded-2xl border border-[#e7edf7] bg-white p-3">
                  <span className="mt-1 h-2 w-2 rounded-full bg-slate-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>
        </section>

        <section className="mt-5 rounded-2xl border border-[#bfd4f2] bg-[linear-gradient(135deg,#eef5ff_0%,#f8fbff_100%)] p-5 shadow-sm sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">Decision Authority</p>
          <p className="mt-2 text-base font-semibold text-[#0f172a]">The system never makes a hiring decision.</p>
          <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-700">{DECISION_AUTHORITY_CALLOUT}</p>
        </section>

        <section className="mt-5 rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">Ownership</p>
          <h2 className="mt-1 text-2xl font-semibold text-[#0f172a]">Who owns what</h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-[#e6eff9]">
            <table className="min-w-full divide-y divide-[#e6eff9] text-sm">
              <thead className="bg-[#f8fbff] text-left text-xs uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Stage</th>
                  <th className="px-4 py-3">Primary owner</th>
                  <th className="px-4 py-3">Support owner</th>
                  <th className="px-4 py-3">Decision authority</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eef3fb] bg-white">
                {OWNERSHIP_ROWS.map((row) => (
                  <tr key={row.stage}>
                    <td className="px-4 py-3 font-medium text-[#0f172a]">{row.stage}</td>
                    <td className="px-4 py-3 text-slate-700">{row.primaryOwner}</td>
                    <td className="px-4 py-3 text-slate-700">{row.supportOwner}</td>
                    <td className="px-4 py-3 text-slate-700">{row.decisionAuthority}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-5 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <article className="rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">Non-Negotiables</p>
            <h2 className="mt-1 text-2xl font-semibold text-[#0f172a]">Rules that do not change</h2>
            <ul className="mt-4 space-y-3 text-sm text-slate-700">
              {NON_NEGOTIABLES.map((item) => (
                <li key={item} className="flex gap-3 rounded-2xl border border-[#d7e5f8] bg-[#f8fbff] p-3">
                  <span className="mt-1 h-2 w-2 rounded-full bg-[#004AAD]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">Operating note</p>
            <p className="mt-4 text-sm leading-7 text-slate-700">{FOUNDER_CLOSING_NOTE}</p>
          </article>
        </section>
      </div>
    </main>
  );
}
