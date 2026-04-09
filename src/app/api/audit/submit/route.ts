import { NextResponse } from "next/server";

import { submitAuditByToken } from "@/lib/audit-submission";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, rateLimitResponse } from "@/lib/request-security";

function resolveRedirect(request: Request, token: string, query: Record<string, string>) {
  const base = process.env.APP_URL || request.url;
  const url = new URL(`/audit/${token}`, base);
  for (const [key, value] of Object.entries(query)) {
    url.searchParams.set(key, value);
  }
  return url;
}

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) {
    return originError;
  }

  const limit = checkRateLimit(request, "audit-submit", { limit: 10 });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec);
  }

  const formData = await request.formData();
  const token = String(formData.get("token") ?? "").trim();
  if (!token) {
    return NextResponse.redirect(new URL("/", process.env.APP_URL || request.url), 303);
  }

  const files = formData.getAll("files").filter((item): item is File => item instanceof File && item.size > 0);
  const notes = String(formData.get("notes") ?? "");

  try {
    await submitAuditByToken({ token, notes, files });
    return NextResponse.redirect(resolveRedirect(request, token, { done: "1" }), 303);
  } catch (error) {
    const code = error instanceof Error ? error.message : "failed";
    return NextResponse.redirect(resolveRedirect(request, token, { error: code }), 303);
  }
}
