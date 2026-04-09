import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { assertSameOrigin, getRequestOrigin } from "@/lib/request-security";

function redirect303(request: Request, to: string) {
  return NextResponse.redirect(new URL(to, getRequestOrigin(request)), 303);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const originError = assertSameOrigin(request);
  if (originError) {
    return originError;
  }

  const session = await getSessionUser();
  if (!session) {
    return redirect303(request, "/login");
  }

  const { id } = await context.params;
  const formData = await request.formData();
  const notes = String(formData.get("humanNotes") ?? "").trim();
  const referer = request.headers.get("referer") || `/pipeline/${id}`;

  const candidate = await prisma.candidate.findUnique({
    where: { id },
    select: { id: true, deletedAt: true },
  });

  if (!candidate || candidate.deletedAt) {
    const url = new URL(referer, getRequestOrigin(request));
    url.searchParams.set("error", "Candidate not found");
    return NextResponse.redirect(url, 303);
  }

  await prisma.candidate.update({
    where: { id },
    data: { humanNotes: notes || null },
  });

  return NextResponse.redirect(new URL(referer, getRequestOrigin(request)), 303);
}
