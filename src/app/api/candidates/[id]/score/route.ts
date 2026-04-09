import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { createMonicaReviewJob, kickOffMonicaReviewProcessing } from "@/lib/monica-review";
import { assertSameOrigin, getRequestOrigin } from "@/lib/request-security";

function redirectTo(request: Request, target: string) {
  return NextResponse.redirect(new URL(target, getRequestOrigin(request)), 303);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const originError = assertSameOrigin(request);
  if (originError) {
    return originError;
  }

  const session = await getSessionUser();
  const { id } = await context.params;

  if (!session) {
    return redirectTo(request, "/login");
  }

  const referer = request.headers.get("referer") || `/pipeline/${id}`;

  try {
    const job = await createMonicaReviewJob({
      candidateId: id,
      trigger: "manual_rerun",
    });

    kickOffMonicaReviewProcessing({ limit: 1, reason: "manual_rerun" });

    const okUrl = new URL(referer, getRequestOrigin(request));
    okUrl.searchParams.set(job.created ? "reviewQueued" : "reviewPending", "1");
    return NextResponse.redirect(okUrl, 303);
  } catch (error) {
    const errorUrl = new URL(referer, getRequestOrigin(request));
    errorUrl.searchParams.set("error", error instanceof Error ? error.message : "score_failed");
    return NextResponse.redirect(errorUrl, 303);
  }
}
