import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

import { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, SESSION_REFRESH_AFTER_SECONDS } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";

export const PROTECTED_PREFIXES = [
  "/pipeline",
  "/outcomes",
  "/analytics",
  "/hiring-process",
  "/templates",
  "/roles",
  "/settings",
  "/email-queue",
  "/documents",
  "/nda",
];
export const PROTECTED_API_PREFIXES = [
  "/api/candidates",
  "/api/templates",
  "/api/roles",
  "/api/settings",
  "/api/users",
  "/api/email-queue",
  "/api/interviewers",
];

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function getSecret() {
  const secret = process.env.BA_JWT_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    return null;
  }
  return new TextEncoder().encode(secret);
}

type SessionValidation = {
  valid: boolean;
  payload?: JWTPayload;
};

async function validateSession(token: string | undefined): Promise<SessionValidation> {
  if (!token) {
    return { valid: false };
  }

  const secret = getSecret();
  if (!secret) {
    return { valid: false };
  }

  try {
    const { payload } = await jwtVerify(token, secret);
    return { valid: true, payload };
  } catch {
    return { valid: false };
  }
}

async function maybeRefreshToken(payload: JWTPayload | undefined) {
  if (!payload) return null;

  const issuedAt = typeof payload.iat === "number" ? payload.iat : null;
  const userId = typeof payload.sub === "string" ? payload.sub : "";
  const email = typeof payload.email === "string" ? payload.email : "";
  const name = typeof payload.name === "string" ? payload.name : "";
  const role = payload.role === "admin" || payload.role === "reviewer" ? payload.role : "";

  if (!issuedAt || !userId || !email || !name || !role) {
    return null;
  }

  const ageSeconds = Math.floor(Date.now() / 1000) - issuedAt;
  if (ageSeconds < SESSION_REFRESH_AFTER_SECONDS) {
    return null;
  }

  const secret = getSecret();
  if (!secret) {
    return null;
  }

  return new SignJWT({
    sub: userId,
    email,
    name,
    role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(secret);
}

function resolveExpectedOrigin(request: NextRequest) {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = forwardedHost || request.headers.get("host") || request.nextUrl.host;
  const proto = request.headers.get("x-forwarded-proto") || request.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}



function enforceGlobalApiRateLimit(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith("/api/")) {
    return null;
  }

  if (request.nextUrl.pathname.startsWith("/api/health")) {
    return null;
  }

  const limit = checkRateLimit(request, "api-global", { limit: 60 });
  if (limit.allowed) {
    return null;
  }

  return NextResponse.json({ error: "Rate limit exceeded", retryAfterSec: limit.retryAfterSec }, {
    status: 429,
    headers: {
      "Retry-After": String(limit.retryAfterSec),
    },
  });
}

function isCsrfRequestBlocked(request: NextRequest) {
  if (!request.nextUrl.pathname.startsWith("/api/")) return false;
  if (SAFE_METHODS.has(request.method.toUpperCase())) return false;
  if (request.nextUrl.pathname.startsWith("/api/assistant/")) return false;
  if (request.nextUrl.pathname.startsWith("/api/interview-attempts/")) return false;
  if (request.nextUrl.pathname === "/api/health") return false;

  const hasInternalSecret = Boolean(request.headers.get("x-assistant-secret") || request.headers.get("x-internal-secret"));
  if (hasInternalSecret) {
    return false;
  }

  const origin = request.headers.get("origin");
  if (!origin) {
    return true;
  }

  const expectedOrigin = resolveExpectedOrigin(request);
  return origin !== expectedOrigin;
}

function applySessionCookie(response: NextResponse, token: string) {
  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const validation = await validateSession(token);
  const isAuthenticated = validation.valid;

  const globalRateLimit = enforceGlobalApiRateLimit(request);
  if (globalRateLimit) {
    return globalRateLimit;
  }

  if (isCsrfRequestBlocked(request)) {
    return NextResponse.json({ error: "CSRF blocked" }, { status: 403 });
  }

  const isPublicNdaToken = /^\/nda\/[a-zA-Z0-9_-]+$/i.test(pathname);
  const isPublicBackgroundVerificationToken = /^\/background-verification\/[a-zA-Z0-9_-]+$/i.test(pathname);
  const isPublicReferenceCheckToken = /^\/reference-check\/[a-zA-Z0-9_-]+$/i.test(pathname);
  const protectedPage =
    !isPublicNdaToken &&
    !isPublicBackgroundVerificationToken &&
    !isPublicReferenceCheckToken &&
    PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const protectedApi = PROTECTED_API_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isLocalAnalyticsPreview = process.env.NODE_ENV !== "production" && pathname.startsWith("/analytics");

  if ((protectedPage || protectedApi) && !isAuthenticated && !isLocalAnalyticsPreview) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  if (pathname === "/login" && isAuthenticated) {
    const url = request.nextUrl.clone();
    url.pathname = "/pipeline";
    const response = NextResponse.redirect(url);
    const refreshed = await maybeRefreshToken(validation.payload);
    if (refreshed) {
      return applySessionCookie(response, refreshed);
    }
    return response;
  }

  const refreshed = await maybeRefreshToken(validation.payload);
  if (refreshed) {
    return applySessionCookie(NextResponse.next(), refreshed);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/pipeline/:path*",
    "/outcomes/:path*",
    "/analytics/:path*",
    "/hiring-process/:path*",
    "/analytics/:path*",
    "/hiring-process/:path*",
    "/templates/:path*",
    "/roles/:path*",
    "/nda/:path*",
    "/documents/:path*",
    "/background-verification/:path*",
    "/reference-check/:path*",
    "/settings/:path*",
    "/email-queue/:path*",
    "/api/:path*",
  ],
};
