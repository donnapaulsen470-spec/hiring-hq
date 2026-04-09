import { NextResponse } from "next/server";

import { requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  await requireAdmin();

  const { id } = await context.params;
  const current = await prisma.interviewer.findUnique({ where: { id } });
  if (!current) {
    return NextResponse.json({ error: "Interviewer not found" }, { status: 404 });
  }

  const updated = await prisma.interviewer.update({
    where: { id },
    data: { isActive: !current.isActive },
  });

  return NextResponse.json({ ok: true, interviewer: updated });
}
