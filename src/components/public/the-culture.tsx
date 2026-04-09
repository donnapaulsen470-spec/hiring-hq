const TRAITS = [
  {
    title: "Clarity beats theatre",
    description:
      "The sample preset assumes teams value direct communication, clear expectations, and fast feedback over polished but vague process.",
  },
  {
    title: "Details still matter",
    description:
      "Small things shape hiring quality. Template wording, stage ownership, and review notes all affect whether the next decision is easy or messy.",
  },
  {
    title: "Ownership stays visible",
    description:
      "Every stage should have a clear owner. The person making a decision should have the context they need, not a relay chain of second-hand updates.",
  },
  {
    title: "Automation supports people",
    description:
      "The built-in assistant can handle reminders, routing, and draft work. People still own judgement, escalation, and final decisions.",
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
