import { NextRequest, NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { restoreTrust } from "@/lib/monica-trust";

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ actionType: string }> },
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { actionType } = await params;
  const trustLevel = await restoreTrust(actionType);

  return NextResponse.json({ ok: true, trustLevel });
}
