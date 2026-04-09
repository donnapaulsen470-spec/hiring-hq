import { NextRequest, NextResponse } from "next/server";

import { buildMonicaInboxClaimPayload, claimNextMonicaInboxJob, failMonicaInboxJob } from "@/lib/monica-inbox";
import { verifyAssistantAgentRequest } from "@/lib/assistant-auth";

export async function POST(request: NextRequest) {
  const auth = verifyAssistantAgentRequest(request);
  if (!auth.ok) {
    return auth.response;
  }

  const claimed = await claimNextMonicaInboxJob();
  if (!claimed) {
    return NextResponse.json({ job: null });
  }

  try {
    const payload = await buildMonicaInboxClaimPayload(claimed.id);
    return NextResponse.json({ job: payload });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed preparing assistant inbox job";
    await failMonicaInboxJob(claimed.id, { errorMessage: message });
    return NextResponse.json({ error: "Failed preparing assistant inbox job" }, { status: 500 });
  }
}
