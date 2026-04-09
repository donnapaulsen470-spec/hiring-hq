"use client";

import { useRef, useState } from "react";

type CopyLinkButtonProps = {
  value: string;
  className?: string;
};

export function CopyLinkButton({ value, className }: CopyLinkButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const resetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function handleCopy() {
    if (!navigator.clipboard?.writeText) {
      setStatus("failed");
      return;
    }

    try {
      await navigator.clipboard.writeText(value);
      setStatus("copied");

      if (resetTimerRef.current) {
        clearTimeout(resetTimerRef.current);
      }

      resetTimerRef.current = setTimeout(() => {
        setStatus("idle");
      }, 1500);
    } catch {
      setStatus("failed");
    }
  }

  return (
    <button type="button" onClick={handleCopy} className={className}>
      {status === "copied" ? "Copied" : status === "failed" ? "Copy manually" : "Copy link"}
    </button>
  );
}
