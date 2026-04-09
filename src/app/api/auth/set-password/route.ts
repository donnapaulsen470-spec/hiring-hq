import { NextResponse } from "next/server";

import { hashPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, getRequestOrigin, rateLimitResponse } from "@/lib/request-security";

function redirectToSetPassword(request: Request, query: string, token = "") {
  const url = new URL("/set-password", getRequestOrigin(request));
  if (token) {
    url.searchParams.set("token", token);
  }
  url.searchParams.set("error", query);
  return NextResponse.redirect(url);
}

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) {
    return originError;
  }

  const limit = checkRateLimit(request, "set-password", { limit: 10 });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec);
  }

  const formData = await request.formData();
  const token = String(formData.get("token") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  if (!token) {
    return redirectToSetPassword(request, "missing_token");
  }

  if (password.length < 8) {
    return redirectToSetPassword(request, "password_too_short", token);
  }

  if (password !== confirmPassword) {
    return redirectToSetPassword(request, "mismatch", token);
  }

  const user = await prisma.user.findFirst({
    where: {
      passwordResetToken: token,
      passwordResetExpiry: {
        gte: new Date(),
      },
    },
  });

  if (!user) {
    return redirectToSetPassword(request, "invalid_or_expired");
  }

  const hashedPassword = await hashPassword(password);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      password: hashedPassword,
      passwordResetToken: null,
      passwordResetExpiry: null,
    },
  });

  return NextResponse.redirect(new URL("/login?password_set=1", getRequestOrigin(request)));
}
