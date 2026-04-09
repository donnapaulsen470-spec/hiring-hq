"use client";

import { useState } from "react";

type InlineCollapseProps = {
  closedLabel: string;
  openLabel?: string;
  children: React.ReactNode;
  count?: number;
  defaultOpen?: boolean;
};

export function InlineCollapse({
  closedLabel,
  openLabel = "Hide",
  children,
  count,
  defaultOpen = false,
}: InlineCollapseProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-md border border-[#eef3fb] p-2">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-center justify-between text-left text-xs font-medium text-[#004AAD]"
      >
        <span>
          <span aria-hidden="true">{open ? "▼" : "▶"}</span>{" "}
          <span>{open ? openLabel : closedLabel}</span>
        </span>
        {typeof count === "number" ? (
          <span className="rounded-full bg-[#E6EFF9] px-2 py-0.5 text-[10px] font-semibold text-[#004AAD]">{count}</span>
        ) : null}
      </button>

      {open ? <div className="mt-2 space-y-2">{children}</div> : null}
    </div>
  );
}
