"use client";

import { useEffect, useRef } from "react";

import type { MetaPixelParams } from "@/lib/meta-pixel";
import { trackEvent } from "@/lib/meta-pixel";

type MetaTrackOnLoadProps = {
  eventName: string;
  params?: MetaPixelParams;
  dedupeKey?: string;
};

export function MetaTrackOnLoad({ eventName, params, dedupeKey }: MetaTrackOnLoadProps) {
  const lastFiredDedupeKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (dedupeKey && lastFiredDedupeKeyRef.current === dedupeKey) {
      return;
    }

    trackEvent(eventName, params, { dedupeKey });

    if (dedupeKey) {
      lastFiredDedupeKeyRef.current = dedupeKey;
    }
  }, [eventName, params, dedupeKey]);

  return null;
}
