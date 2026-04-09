import { NextRequest, NextResponse } from "next/server";

import { buildMonicaReviewClaimPayload, claimNextMonicaReviewJob, failMonicaReviewJob } from "@/lib/monica-review";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";

export async function POST(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const claimed = await claimNextMonicaReviewJob();
  if (!claimed) {
    return NextResponse.json({ job: null });
  }

  try {
    const payload = await buildMonicaReviewClaimPayload(claimed.id, request.url);
    return NextResponse.json({ job: payload });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed preparing assistant review job";
    await failMonicaReviewJob(claimed.id, { errorMessage: message });
    return NextResponse.json({ error: "Failed preparing assistant review job" }, { status: 500 });
  }
}
