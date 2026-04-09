import { NextResponse } from "next/server";

import { submitBackgroundVerificationByToken } from "@/lib/background-verification";
import { sendHiringEmailToRecipient } from "@/lib/email";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, rateLimitResponse } from "@/lib/request-security";
import { formatDateIST } from "@/lib/utils";

function resolveRedirect(request: Request, token: string, query: Record<string, string>) {
  const base = process.env.APP_URL || request.url;
  const url = new URL(`/background-verification/${token}`, base);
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

  const limit = checkRateLimit(request, "background-verification-submit", { limit: 10 });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec);
  }

  const formData = await request.formData();
  const token = String(formData.get("token") ?? "").trim();
  if (!token) {
    return NextResponse.redirect(new URL("/", process.env.APP_URL || request.url), 303);
  }

  const payslips = formData.getAll("payslips").filter((item): item is File => item instanceof File && item.size > 0);

  try {
    const result = await submitBackgroundVerificationByToken({
      token,
      accepted: String(formData.get("accepted") ?? "") === "1",
      references: [
        {
          slot: 1,
          name: String(formData.get("reference1Name") ?? ""),
          email: String(formData.get("reference1Email") ?? ""),
          phone: String(formData.get("reference1Phone") ?? ""),
          relationship: String(formData.get("reference1Relationship") ?? ""),
        },
        {
          slot: 2,
          name: String(formData.get("reference2Name") ?? ""),
          email: String(formData.get("reference2Email") ?? ""),
          phone: String(formData.get("reference2Phone") ?? ""),
          relationship: String(formData.get("reference2Relationship") ?? ""),
        },
      ],
      payslips,
    });

    for (const reference of result.references) {
      try {
        await sendHiringEmailToRecipient("background_reference_questionnaire", result.candidateId, reference.email, {
          referenceName: reference.name,
          referenceCheckLink: reference.link,
          referenceDueDate: formatDateIST(reference.responseDueAt ?? result.dueAt),
        });
      } catch (error) {
        console.error("background reference questionnaire send failed", {
          candidateId: result.candidateId,
          referenceId: reference.id,
          error,
        });
      }
    }

    return NextResponse.redirect(resolveRedirect(request, token, { done: "1" }), 303);
  } catch (error) {
    const code = error instanceof Error ? error.message : "failed";
    return NextResponse.redirect(resolveRedirect(request, token, { error: code }), 303);
  }
}
