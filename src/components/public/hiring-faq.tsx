import { HIRING_FAQS } from "@/lib/faq-data";

export function HiringFaq() {
  return (
    <section className="rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">FAQs</p>
        <h2 className="mt-1 text-xl font-semibold text-[#0f172a]">Common candidate questions</h2>
      </div>

      <div className="space-y-2">
        {HIRING_FAQS.map((item) => (
          <details key={item.question} className="group rounded-xl border border-[#e3edf9] bg-[#f8fbff] p-3">
            <summary className="cursor-pointer list-none text-sm font-semibold text-[#0f172a]">
              <span className="inline-flex items-center gap-2">
                <span className="text-[#004AAD]">+</span>
                {item.question}
              </span>
            </summary>
            <p className="mt-2 pl-5 text-sm text-slate-600">{item.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
