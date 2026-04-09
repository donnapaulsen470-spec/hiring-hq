const TRAITS = [
  {
    title: "We say it directly",
    description:
      "If something's not working, we say it. If you made a mistake, own it. If you disagree, tell them. No politics, no passive-aggressive Slack messages.",
  },
  {
    title: "Details matter here",
    description:
      "The difference between good and great is in the details. The naming convention, the creative brief, the way you explain a CPM spike to a client. We notice these things.",
  },
  {
    title: "You own the client",
    description:
      "Each Brand Lead owns a set of clients, everything from strategy to execution to communication. No account managers relaying messages. The person the client talks to is the person doing the work.",
  },
  {
    title: "We're still figuring it out",
    description:
      "We don't have all the answers. If you want to be told exactly what to do, this might not be the place. If you want to build something and grow with it, you'll do well here.",
  },
] as const;

export function TheCulture() {
  return (
    <section className="rounded-2xl border border-[#d7e5f8] bg-white p-5 shadow-sm sm:p-8">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#004AAD]">
        The Culture
      </p>
      <h2 className="mt-1 text-xl font-semibold text-[#0f172a] sm:text-2xl">
        How we work together
      </h2>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {TRAITS.map((trait) => (
          <div key={trait.title} className="flex gap-3">
            <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#004AAD]" />
            <div>
              <h3 className="text-sm font-semibold text-[#0f172a]">{trait.title}</h3>
              <p className="mt-1 text-sm leading-relaxed text-slate-600">{trait.description}</p>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
