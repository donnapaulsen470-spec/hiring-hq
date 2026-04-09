import Image from "next/image";

export function FounderNote() {
  return (
    <section className="rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-8">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">
          A note from us
        </p>

        <blockquote className="mt-4 space-y-4 text-sm leading-relaxed text-slate-700 sm:text-base">
          <p>
            When we started Hiring HQ, we didn&apos;t have a grand vision. We just knew that the
            agency experience, both as clients and as people who&apos;d worked inside agencies, was
            mostly terrible. Slow responses. Generic strategies. People who didn&apos;t really
            understand your business telling you what to do.
          </p>
          <p>
            We wanted to build something different. An agency where the people doing the work
            actually cared. Where founders felt like they had a partner, not a vendor. Where
            someone would tell them the truth even when it was uncomfortable.
          </p>
          <p>
            We&apos;re not perfect. We&apos;re still figuring a lot of this out. But we show up
            every day trying to earn the trust our clients place in us.
          </p>
          <p className="font-medium text-[#0f172a]">
            If you&apos;re reading this, you might be the next person we build with.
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
            <p className="text-sm font-semibold text-[#0f172a]">Bhanu &amp; Krishna</p>
            <p className="text-xs text-slate-500">Co-founders, Hiring HQ</p>
          </div>
        </div>
      </div>
    </section>
  );
}
