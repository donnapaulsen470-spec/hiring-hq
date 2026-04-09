import type { ReactNode } from "react";

type RoleSectionData = {
  description: string;
  requirements: string;
  pageIntro?: string | null;
  kraText?: string | null;
  requirementsText?: string | null;
  whyJoinText?: string | null;
  growthPathText?: string | null;
  compensationText?: string | null;
  workModeText?: string | null;
};

type RoleDetailsSectionsProps = {
  aboutTitle: string;
  aboutText: string;
  role: RoleSectionData;
};

function renderTextContent(text: string): ReactNode {
  const blocks = text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    const lines = block
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);

    const isBullets = lines.length > 0 && lines.every((line) => /^[-*]\s+/.test(line));

    if (isBullets) {
      return (
        <ul key={index} className="list-disc space-y-1 pl-5 text-sm text-slate-700">
          {lines.map((line, lineIndex) => (
            <li key={lineIndex}>{line.replace(/^[-*]\s+/, "")}</li>
          ))}
        </ul>
      );
    }

    return (
      <p key={index} className="text-sm leading-6 text-slate-700">
        {lines.join(" ")}
      </p>
    );
  });
}

function Section({ title, text }: { title: string; text?: string | null }) {
  if (!text || !text.trim()) {
    return null;
  }

  return (
    <section className="rounded-xl border border-[#d7e5f8] bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-[#0f172a]">{title}</h2>
      <div className="mt-3 space-y-3">{renderTextContent(text)}</div>
    </section>
  );
}

export function RoleDetailsSections({ aboutTitle, aboutText, role }: RoleDetailsSectionsProps) {
  return (
    <div className="mt-6 space-y-4">
      <Section title={aboutTitle} text={aboutText} />
      <Section title="Role Overview" text={role.pageIntro ?? role.description} />
      <Section title="KRA and Responsibilities" text={role.kraText ?? role.description} />
      <Section title="Requirements" text={role.requirementsText ?? role.requirements} />
      <Section title="Why Hiring HQ" text={role.whyJoinText} />
      <Section title="Growth Path" text={role.growthPathText} />
      <Section title="Compensation" text={role.compensationText} />
      <Section title="Work Mode" text={role.workModeText} />
    </div>
  );
}
