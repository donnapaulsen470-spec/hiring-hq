"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

import { trackPageView } from "@/lib/meta-pixel";

export function MetaPageviewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname) {
      return;
    }

    const search = typeof window === "undefined" ? "" : window.location.search || "";
    trackPageView(pathname, search);
  }, [pathname]);

  return null;
}
