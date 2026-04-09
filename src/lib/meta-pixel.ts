export type MetaPixelParams =
  | Record<string, string | number | boolean | null | undefined>
  | undefined;

type TrackOptions = {
  dedupeKey?: string;
  dedupeWindowMs?: number;
};

type QueuedEvent = {
  eventName: string;
  params?: MetaPixelParams;
};

const DEDUPE_WINDOW_MS = 2000;
const dedupeCache = new Map<string, number>();

const PUBLIC_EXACT_PATHS = new Set(["/", "/thank-you"]);

export function isPublicTrackingPath(pathname: string): boolean {
  if (!pathname || pathname.startsWith("/api")) {
    return false;
  }

  if (PUBLIC_EXACT_PATHS.has(pathname)) {
    return true;
  }

  if (pathname.startsWith("/apply/")) {
    return true;
  }

  if (pathname.startsWith("/call/") || pathname.startsWith("/c/")) {
    return true;
  }

  if ((pathname.startsWith("/nda/") && pathname !== "/nda") || pathname.startsWith("/n/")) {
    return true;
  }

  return false;
}

function getFbq() {
  if (typeof window === "undefined") {
    return null;
  }

  return typeof window.fbq === "function" ? window.fbq : null;
}

function shouldTrack(dedupeKey?: string, dedupeWindowMs = DEDUPE_WINDOW_MS): boolean {
  if (!dedupeKey) {
    return true;
  }

  const now = Date.now();
  const previous = dedupeCache.get(dedupeKey);

  if (previous && now - previous < dedupeWindowMs) {
    return false;
  }

  dedupeCache.set(dedupeKey, now);

  if (dedupeCache.size > 200) {
    for (const [key, value] of dedupeCache) {
      if (now - value > 60_000) {
        dedupeCache.delete(key);
      }
    }
  }

  return true;
}

function queueEvent(eventName: string, params?: MetaPixelParams) {
  if (typeof window === "undefined") {
    return;
  }

  if (!Array.isArray(window.__metaPixelQueue)) {
    window.__metaPixelQueue = [];
  }

  window.__metaPixelQueue.push({ eventName, params: params as Record<string, unknown> | undefined });

  if (!window.__metaPixelReadyListenerAttached) {
    window.__metaPixelReadyListenerAttached = true;
    window.addEventListener("meta-pixel-ready", flushQueuedPixelEvents);
  }
}

function sendTrack(eventName: string, params?: MetaPixelParams) {
  const fbq = getFbq();

  if (!fbq) {
    return;
  }

  if (params && Object.keys(params).length > 0) {
    fbq("track", eventName, params);
    return;
  }

  fbq("track", eventName);
}

export function flushQueuedPixelEvents() {
  if (typeof window === "undefined") {
    return;
  }

  const fbq = getFbq();
  if (!fbq) {
    return;
  }

  const queued = Array.isArray(window.__metaPixelQueue) ? [...window.__metaPixelQueue] : [];
  window.__metaPixelQueue = [];

  for (const event of queued as QueuedEvent[]) {
    sendTrack(event.eventName, event.params);
  }
}

export function trackPageView(pathname: string, search = "") {
  if (!isPublicTrackingPath(pathname)) {
    return;
  }

  const key = `pv:${pathname}${search}`;
  trackEvent("PageView", undefined, { dedupeKey: key });
}

export function trackEvent(eventName: string, params?: MetaPixelParams, options?: TrackOptions) {
  if (!shouldTrack(options?.dedupeKey, options?.dedupeWindowMs)) {
    return;
  }

  if (!getFbq()) {
    queueEvent(eventName, params);
    return;
  }

  flushQueuedPixelEvents();
  sendTrack(eventName, params);
}
