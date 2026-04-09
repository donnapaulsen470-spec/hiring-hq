import { HIRING_PROCESS_STEPS } from "@/lib/faq-data";

export function HiringProcessSteps() {
  return (
    <section className="rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">Our Hiring Process</p>
          <h2 className="mt-1 text-lg font-semibold text-[#0f172a] sm:text-xl">What happens after you apply</h2>
        </div>
        <p className="text-xs text-slate-500">Typical timeline: 14 days</p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {HIRING_PROCESS_STEPS.map((step, index) => (
          <article key={step.key} className="rounded-xl border border-[#e3edf9] bg-[#f8fbff] p-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#004AAD] text-xs font-semibold text-white">
                {index + 1}
              </span>
              <h3 className="text-sm font-semibold text-[#0f172a]">{step.title}</h3>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-600">{step.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
