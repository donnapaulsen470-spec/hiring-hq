import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { markBackgroundVerificationPayslipsVerified } from "@/lib/background-verification";
import { getRequestOrigin } from "@/lib/request-security";

function redirectTo(request: Request, pathname: string) {
  return NextResponse.redirect(new URL(pathname, getRequestOrigin(request)), 303);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser();
  if (!session) {
    return redirectTo(request, "/login");
  }

  const { id } = await context.params;
  const referer = request.headers.get("referer") || `/pipeline/${id}`;

  try {
    await markBackgroundVerificationPayslipsVerified(id);
  } catch (error) {
    const url = new URL(referer, getRequestOrigin(request));
    url.searchParams.set("error", error instanceof Error ? error.message : "payslip_verification_failed");
    return NextResponse.redirect(url, 303);
  }

  return NextResponse.redirect(new URL(referer, getRequestOrigin(request)), 303);
}
