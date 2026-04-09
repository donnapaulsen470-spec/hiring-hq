import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { assertSameOrigin, getRequestOrigin } from "@/lib/request-security";
import { ensurePublicStatusToken } from "@/lib/public-status";
import { renderHiringEmail, sendRenderedHiringEmail } from "@/lib/email";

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
  if (session.role !== "admin" && session.role !== "reviewer") {
    return redirect303(request, "/pipeline");
  }

  const { id } = await context.params;
  const referer = request.headers.get("referer") || `/pipeline/${id}`;

  try {
    const candidate = await prisma.candidate.findUnique({
      where: { id },
      select: {
        id: true,
        deletedAt: true,
      },
    });

    if (!candidate || candidate.deletedAt) {
      throw new Error("Candidate not found");
    }

    const publicStatus = await ensurePublicStatusToken(candidate.id);
    const rendered = await renderHiringEmail("public_status_link", candidate.id, {
      publicStatusLink: publicStatus.link,
    });
    const result = await sendRenderedHiringEmail(rendered);

    if (result.status !== "sent") {
      throw new Error(result.errorMessage || "Failed to send public status link");
    }

    const url = new URL(referer, getRequestOrigin(request));
    url.searchParams.set("publicStatusSent", "1");
    return NextResponse.redirect(url, 303);
  } catch (error) {
    const url = new URL(referer, getRequestOrigin(request));
    url.searchParams.set("error", error instanceof Error ? error.message : "Failed to resend status link");
    return NextResponse.redirect(url, 303);
  }
}
