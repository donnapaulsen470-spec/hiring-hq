import { NextResponse } from "next/server";

import { submitBackgroundReferenceByToken } from "@/lib/background-verification";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, rateLimitResponse } from "@/lib/request-security";

function resolveRedirect(request: Request, token: string, query: Record<string, string>) {
  const base = process.env.APP_URL || request.url;
  const url = new URL(`/reference-check/${token}`, base);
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

  const limit = checkRateLimit(request, "reference-check-submit", { limit: 10 });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec);
  }

  const formData = await request.formData();
  const token = String(formData.get("token") ?? "").trim();
  if (!token) {
    return NextResponse.redirect(new URL("/", process.env.APP_URL || request.url), 303);
  }

  try {
    await submitBackgroundReferenceByToken({
      token,
      respondentName: String(formData.get("respondentName") ?? ""),
      respondentRoleCompany: String(formData.get("respondentRoleCompany") ?? ""),
      workingRelationship: String(formData.get("workingRelationship") ?? ""),
      workedTogetherDuration: String(formData.get("workedTogetherDuration") ?? ""),
      directlyManagedCandidate: String(formData.get("directlyManagedCandidate") ?? ""),
      reliabilityRating: String(formData.get("reliabilityRating") ?? ""),
      ownershipRating: String(formData.get("ownershipRating") ?? ""),
      communicationRating: String(formData.get("communicationRating") ?? ""),
      professionalismRating: String(formData.get("professionalismRating") ?? ""),
      roleFitRating: String(formData.get("roleFitRating") ?? ""),
      strengths: String(formData.get("strengths") ?? ""),
      improvementAreas: String(formData.get("improvementAreas") ?? ""),
      concerns: String(formData.get("concerns") ?? ""),
      rehireDecision: String(formData.get("rehireDecision") ?? ""),
      rehireDetails: String(formData.get("rehireDetails") ?? ""),
    });

    return NextResponse.redirect(resolveRedirect(request, token, { done: "1" }), 303);
  } catch (error) {
    const code = error instanceof Error ? error.message : "failed";
    return NextResponse.redirect(resolveRedirect(request, token, { error: code }), 303);
  }
}
