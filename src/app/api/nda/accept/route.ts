import { NextResponse } from "next/server";

import { acceptNdaByToken } from "@/lib/nda";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, rateLimitResponse } from "@/lib/request-security";

function resolveRedirect(request: Request, token: string, query: Record<string, string>) {
  const base = process.env.APP_URL || request.url;
  const url = new URL(`/n/${token}`, base);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  return url;
}

function extractClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || "";
  }
  return request.headers.get("x-real-ip") || "";
}

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) {
    return originError;
  }

  const limit = checkRateLimit(request, "nda-accept", { limit: 10 });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec);
  }

  const formData = await request.formData();

  const token = String(formData.get("token") ?? "").trim();
  const acceptedName = String(formData.get("acceptedName") ?? "").trim();
  const auditAccessEmail = String(formData.get("auditAccessEmail") ?? "").trim();
  const accepted = String(formData.get("accepted") ?? "") === "1";

  if (!token) {
    return NextResponse.redirect(new URL("/", process.env.APP_URL || request.url), 303);
  }

  try {
    await acceptNdaByToken({
      token,
      acceptedName,
      auditAccessEmail,
      accepted,
      acceptedIp: extractClientIp(request),
      acceptedUserAgent: request.headers.get("user-agent") ?? "",
    });

    return NextResponse.redirect(resolveRedirect(request, token, { done: "1" }), 303);
  } catch (error) {
    const code = error instanceof Error ? error.message : "failed";
    return NextResponse.redirect(resolveRedirect(request, token, { error: code }), 303);
  }
}
