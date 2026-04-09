import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, getRequestOrigin, rateLimitResponse } from "@/lib/request-security";
import { sendManualCandidateReply } from "@/lib/email";

function appUrl(request: Request) {
  return getRequestOrigin(request);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const originError = assertSameOrigin(request);
  if (originError) {
    return originError;
  }

  const limit = checkRateLimit(request, "candidate-reply", { limit: 30 });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec);
  }

  const session = await getSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login", appUrl(request)), 303);
  }

  const { id } = await context.params;
  const formData = await request.formData();

  const subject = String(formData.get("subject") ?? "").trim();
  const bodyText = String(formData.get("bodyText") ?? "").trim();
  const referer = request.headers.get("referer") || `/pipeline/${id}`;

  if (!subject || !bodyText) {
    const url = new URL(referer, appUrl(request));
    url.searchParams.set("error", "Subject and message are required");
    return NextResponse.redirect(url, 303);
  }

  try {
    await sendManualCandidateReply({
      candidateId: id,
      subject,
      bodyText,
      sentBy: session.email,
    });

    const url = new URL(referer, appUrl(request));
    url.searchParams.set("sent", "1");
    return NextResponse.redirect(url, 303);
  } catch (error) {
    const url = new URL(referer, appUrl(request));
    url.searchParams.set("error", error instanceof Error ? error.message : "Reply send failed");
    return NextResponse.redirect(url, 303);
  }
}
