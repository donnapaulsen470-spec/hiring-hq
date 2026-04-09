import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getSessionUser } from "@/lib/auth";
import { approvePendingAction, rejectPendingAction } from "@/lib/monica-trust";

const bodySchema = z.object({
  decision: z.enum(["approve", "reject"]),
  note: z.string().optional(),
});

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 422 });
  }

  const { id } = await params;
  const { decision, note } = parsed.data;

  try {
    if (decision === "approve") {
      const result = await approvePendingAction(id, session.id);
      return NextResponse.json({ ok: true, action: result });
    } else {
      const result = await rejectPendingAction(id, session.id, note);
      return NextResponse.json({ ok: true, action: result });
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : "Failed to process decision";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
