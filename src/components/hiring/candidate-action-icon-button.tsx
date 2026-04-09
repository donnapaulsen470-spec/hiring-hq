import type { ReactNode } from "react";

import Link from "next/link";

type CandidateActionIconButtonProps = {
  ariaLabel: string;
  children: ReactNode;
  dataShortcut?: string;
  href?: string;
  tone?: "primary" | "danger" | "neutral" | "highlight";
  type?: "button" | "submit";
};

function classNameForTone(tone: CandidateActionIconButtonProps["tone"]) {
  switch (tone) {
    case "danger":
      return "border-red-200 text-red-700 hover:bg-red-50";
    case "neutral":
      return "border-[#c8d9f3] text-slate-700 hover:bg-[#f5f9ff]";
    case "highlight":
      return "border-[#004AAD] bg-[#E6EFF9] text-[#004AAD] hover:bg-[#d8e6f8]";
    default:
      return "border-[#c8d9f3] text-[#004AAD] hover:bg-[#f5f9ff]";
  }
}

export function CandidateActionIconButton({
  ariaLabel,
  children,
  dataShortcut,
  href,
  tone = "primary",
  type = "submit",
}: CandidateActionIconButtonProps) {
  const className = `inline-flex h-8 w-8 items-center justify-center rounded border bg-white transition-colors ${classNameForTone(tone)}`;

  if (href) {
    return (
      <Link aria-label={ariaLabel} className={className} data-shortcut={dataShortcut} href={href}>
        {children}
      </Link>
    );
  }

  return (
    <button aria-label={ariaLabel} className={className} data-shortcut={dataShortcut} type={type}>
      {children}
    </button>
  );
}
