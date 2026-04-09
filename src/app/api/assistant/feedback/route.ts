import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const bodySchema = z.object({
  candidateId: z.string().uuid(),
  correct: z.boolean(),
  note: z.string().optional(),
});

export async function POST(request: NextRequest) {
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

  const { candidateId, correct, note } = parsed.data;

  const calibration = await prisma.monicaCalibration.findFirst({
    where: {
      candidateId,
      resolvedAt: null,
    },
    orderBy: { createdAt: "desc" },
  });

  if (!calibration) {
    return NextResponse.json({ error: "No unresolved calibration found for candidate" }, { status: 404 });
  }

  const updated = await prisma.monicaCalibration.update({
    where: { id: calibration.id },
    data: {
      humanOverride: !correct,
      feedbackNote: note ?? null,
      resolvedAt: new Date(),
    },
  });

  return NextResponse.json({ ok: true, calibrationId: updated.id });
}
