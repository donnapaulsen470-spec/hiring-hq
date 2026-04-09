import { NextResponse } from "next/server";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

const createSchema = z.object({
  slug: z.string().min(2).max(60).regex(/^[a-z0-9_-]+$/),
  name: z.string().min(2).max(120),
  calendarEmail: z.string().email(),
  roleLabel: z.string().min(2).max(80),
  stageScope: z.string().min(1).max(120),
  platformScope: z.enum(["meta", "google", "both", "amazon", "quick_commerce"]),
  workStartHour: z.coerce.number().int().min(0).max(23),
  workEndHour: z.coerce.number().int().min(1).max(24),
  maxSlotsPerDay: z.coerce.number().int().min(1).max(12),
  daysAhead: z.coerce.number().int().min(1).max(14),
  leadHours: z.coerce.number().int().min(1).max(168),
  sortOrder: z.coerce.number().int().min(0).max(999),
  isActive: z.coerce.boolean().optional().default(true),
});

function parseBodyByContentType(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return request.json();
  }
  return request.formData().then((fd) => Object.fromEntries(fd.entries()));
}

export async function GET() {
  await requireAdmin();

  const items = await prisma.interviewer.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
  });

  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  await requireAdmin();

  const body = await parseBodyByContentType(request);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  if (parsed.data.workEndHour <= parsed.data.workStartHour) {
    return NextResponse.json({ error: "workEndHour must be greater than workStartHour" }, { status: 400 });
  }

  const created = await prisma.interviewer.create({
    data: parsed.data,
  });

  return NextResponse.json({ ok: true, interviewer: created }, { status: 201 });
}
