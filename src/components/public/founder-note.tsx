import Image from "next/image";

export function FounderNote() {
  return (
    <section className="rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-8">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">
          Using the sample preset
        </p>

        <blockquote className="mt-4 space-y-4 text-sm leading-relaxed text-slate-700 sm:text-base">
          <p>
            The sample company preset is here to make the product easier to evaluate. You can open
            the careers site, review seeded roles, and walk through the end-to-end hiring flow
            without inventing everything from scratch first.
          </p>
          <p>
            Treat it as a working reference, not a final operating model. Replace the company name,
            role content, templates, and decision rules with your own before you use it for real
            hiring.
          </p>
          <p>
            The goal is simple. Start with a setup that feels complete, then customise the parts
            that need to reflect how your team actually hires.
          </p>
          <p className="font-medium text-[#0f172a]">
            Sample company preset. Real workflow. Your rules.
          </p>
        </blockquote>

        <div className="mt-6 flex items-center gap-3">
          <Image
            src="/logo.jpg"
            alt="Hiring HQ"
            width={40}
            height={40}
            className="rounded-full"
          />
          <div>
            <p className="text-sm font-semibold text-[#0f172a]">Hiring HQ</p>
            <p className="text-xs text-slate-500">Reference company setup</p>
          </div>
        </div>
      </div>
    </section>
  );
}
