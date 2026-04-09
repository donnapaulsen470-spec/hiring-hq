import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { applyVeloxEventToCandidate } from "@/lib/velox";

function appUrl(base: string) {
  return process.env.APP_URL || base;
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login", appUrl(request.url)), 303);
  }

  const { id } = await context.params;
  const formData = await request.formData();
  const action = String(formData.get("action") ?? "").trim();
  const candidateId = String(formData.get("candidateId") ?? "").trim();
  const referer = request.headers.get("referer") || "/pipeline";

  try {
    if (action === "ignore") {
      await prisma.veloxHireEvent.update({
        where: { id },
        data: {
          status: "ignored",
          resolvedBy: session.email,
        },
      });
      return NextResponse.redirect(new URL(referer, appUrl(request.url)), 303);
    }

    if (action === "match" && candidateId) {
      await applyVeloxEventToCandidate({
        eventId: id,
        candidateId,
        changedBy: session.email,
      });
      return NextResponse.redirect(new URL(referer, appUrl(request.url)), 303);
    }

    const url = new URL(referer, appUrl(request.url));
    url.searchParams.set("error", "Invalid Velox resolve action");
    return NextResponse.redirect(url, 303);
  } catch (error) {
    const url = new URL(referer, appUrl(request.url));
    url.searchParams.set("error", error instanceof Error ? error.message : "Velox resolve failed");
    return NextResponse.redirect(url, 303);
  }
}
