import { NextResponse } from "next/server";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function getRequestOrigin(request: Request) {
  const requestUrl = new URL(request.url);
  const headers = request.headers;
  const forwardedHost = headers.get("x-forwarded-host");
  const host = forwardedHost || headers.get("host") || requestUrl.host;
  const proto = headers.get("x-forwarded-proto") || requestUrl.protocol.replace(/:$/, "");

  if (!host) {
    return requestUrl.origin;
  }

  return `${proto}://${host}`;
}

export function assertSameOrigin(request: Request) {
  if (SAFE_METHODS.has(request.method.toUpperCase())) {
    return null;
  }

  const hasInternalSecret = Boolean(request.headers.get("x-assistant-secret") || request.headers.get("x-internal-secret"));
  if (hasInternalSecret) {
    return null;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    return NextResponse.json({ error: "Missing origin" }, { status: 403 });
  }

  const expected = getRequestOrigin(request);
  if (!expected || expected !== origin) {
    return NextResponse.json({ error: "Origin mismatch" }, { status: 403 });
  }

  return null;
}

export function rateLimitResponse(retryAfterSec: number) {
  return NextResponse.json(
    { error: `Too many requests. Try again in ${retryAfterSec}s.` },
    {
      status: 429,
      headers: {
        "Retry-After": String(retryAfterSec),
      },
    },
  );
}
