"use client";

import { useRef, useState } from "react";

type RestartButtonProps = {
  actionUrl: string;
  variant?: "compact" | "full";
};

export function RestartButton({ actionUrl, variant = "full" }: RestartButtonProps) {
  const [confirming, setConfirming] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);

  if (variant === "compact") {
    return (
      <form ref={formRef} action={actionUrl} method="post" className="inline">
        <button
          type="button"
          onClick={() => {
            if (confirming) {
              formRef.current?.submit();
            } else {
              setConfirming(true);
            }
          }}
          onBlur={() => setConfirming(false)}
          className={`rounded border px-2 py-1 text-xs font-semibold transition ${
            confirming
              ? "border-amber-400 bg-amber-100 text-amber-900"
              : "border-amber-200 text-amber-700 hover:bg-amber-50"
          }`}
        >
          {confirming ? "Click again to confirm" : "Restart process"}
        </button>
      </form>
    );
  }

  return (
    <form ref={formRef} action={actionUrl} method="post">
      {!confirming ? (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="h-10 rounded-md border border-amber-300 bg-white px-4 text-sm font-semibold text-amber-800 transition hover:bg-amber-50"
        >
          Restart process
        </button>
      ) : (
        <div className="flex items-center gap-2">
          <button
            type="submit"
            className="h-10 rounded-md border border-amber-400 bg-amber-100 px-4 text-sm font-semibold text-amber-900 transition hover:bg-amber-200"
          >
            Confirm restart
          </button>
          <button
            type="button"
            onClick={() => setConfirming(false)}
            className="h-10 rounded-md border border-transparent px-2 text-sm font-medium text-slate-600"
          >
            Cancel
          </button>
        </div>
      )}
    </form>
  );
}
