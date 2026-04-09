"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback } from "react";

const NDA_OPTIONS = [
  { value: "", label: "All NDA statuses" },
  { value: "signed", label: "Signed" },
  { value: "pending", label: "Pending" },
  { value: "expired", label: "Expired" },
  { value: "not_started", label: "Not started" },
] as const;

export function DocumentSearch() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const updateParam = useCallback(
    (key: string, value: string) => {
      const params = new URLSearchParams(searchParams.toString());
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
      params.delete("page");
      router.push(`/documents?${params.toString()}`);
    },
    [router, searchParams],
  );

  return (
    <div className="mt-4 flex flex-wrap items-center gap-3">
      <input
        type="text"
        placeholder="Search by name or email…"
        defaultValue={searchParams.get("search") ?? ""}
        onKeyDown={(e) => {
          if (e.key === "Enter") updateParam("search", e.currentTarget.value);
        }}
        onBlur={(e) => {
          if (e.currentTarget.value !== (searchParams.get("search") ?? "")) {
            updateParam("search", e.currentTarget.value);
          }
        }}
        className="w-64 rounded-lg border border-[#d7e5f8] bg-white px-3 py-1.5 text-sm text-slate-800 placeholder:text-slate-400 focus:border-[#004AAD] focus:outline-none"
      />
      <select
        defaultValue={searchParams.get("nda") ?? ""}
        onChange={(e) => updateParam("nda", e.target.value)}
        className="rounded-lg border border-[#d7e5f8] bg-white px-3 py-1.5 text-sm text-slate-700 focus:border-[#004AAD] focus:outline-none"
      >
        {NDA_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
    </div>
  );
}
