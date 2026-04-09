import { timingSafeEqual } from "node:crypto";

import { NextResponse } from "next/server";

export function verifyMonicaAgentRequest(request: Request) {
  const expected = process.env.MONICA_AGENT_SECRET?.trim();
  if (!expected) {
    return {
      ok: false,
      response: NextResponse.json({ error: "MONICA_AGENT_SECRET is not configured" }, { status: 500 }),
    } as const;
  }

  const provided =
    request.headers.get("x-monica-secret")?.trim() ||
    request.headers.get("x-internal-secret")?.trim() ||
    "";

  if (!provided) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    } as const;
  }

  const expectedBuf = Buffer.from(expected);
  const providedBuf = Buffer.from(provided);

  if (expectedBuf.length !== providedBuf.length || !timingSafeEqual(expectedBuf, providedBuf)) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    } as const;
  }

  return { ok: true } as const;
}
