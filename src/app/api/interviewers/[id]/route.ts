import { NextResponse } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

const patchSchema = z
  .object({
    name: z.string().min(2).max(120).optional(),
    calendarEmail: z.string().email().optional(),
    roleLabel: z.string().min(2).max(80).optional(),
    stageScope: z.string().min(1).max(120).optional(),
    platformScope: z.enum(["meta", "google", "both", "amazon", "quick_commerce"]).optional(),
    workStartHour: z.coerce.number().int().min(0).max(23).optional(),
    workEndHour: z.coerce.number().int().min(1).max(24).optional(),
    maxSlotsPerDay: z.coerce.number().int().min(1).max(12).optional(),
    daysAhead: z.coerce.number().int().min(1).max(14).optional(),
    leadHours: z.coerce.number().int().min(1).max(168).optional(),
    sortOrder: z.coerce.number().int().min(0).max(999).optional(),
    isActive: z.coerce.boolean().optional(),
  })
  .strict();

function parseBodyByContentType(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return request.json();
  }
  return request.formData().then((fd) => Object.fromEntries(fd.entries()));
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  await requireAdmin();

  const { id } = await context.params;
  const existing = await prisma.interviewer.findUnique({ where: { id } });
  if (!existing) {
    return NextResponse.json({ error: "Interviewer not found" }, { status: 404 });
  }

  const body = await parseBodyByContentType(request);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const startHour = parsed.data.workStartHour ?? existing.workStartHour;
  const endHour = parsed.data.workEndHour ?? existing.workEndHour;
  if (endHour <= startHour) {
    return NextResponse.json({ error: "workEndHour must be greater than workStartHour" }, { status: 400 });
  }

  const updated = await prisma.interviewer.update({
    where: { id },
    data: parsed.data,
  });

  return NextResponse.json({ ok: true, interviewer: updated });
}
