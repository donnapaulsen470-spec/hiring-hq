import { NextResponse } from "next/server";

import { SESSION_COOKIE, signAuthToken, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { SESSION_COOKIE_DOMAIN, SESSION_MAX_AGE_SECONDS } from "@/lib/session-config";
import { checkRateLimit } from "@/lib/rate-limit";
import { assertSameOrigin, getRequestOrigin, rateLimitResponse } from "@/lib/request-security";

async function emitMcLoginEvent(email: string) {
  const endpoint = process.env.MC_LOGIN_EVENTS_URL;
  const token = process.env.MC_LOGIN_EVENTS_TOKEN;
  if (!endpoint || !token) return;

  try {
    await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-MC-Login-Token": token,
      },
      body: JSON.stringify({
        email,
        app: "hiring_hq",
        last_login_at: new Date().toISOString(),
      }),
    });
  } catch {
    // non-blocking telemetry
  }
}

function redirect303(request: Request, to: string) {
  return NextResponse.redirect(new URL(to, getRequestOrigin(request)), 303);
}

export async function POST(request: Request) {
  const originError = assertSameOrigin(request);
  if (originError) {
    return originError;
  }

  const limit = checkRateLimit(request, "login", { limit: 5 });
  if (!limit.allowed) {
    return rateLimitResponse(limit.retryAfterSec);
  }

  const contentType = request.headers.get("content-type") ?? "";

  let email = "";
  let password = "";

  if (contentType.includes("application/json")) {
    const body = (await request.json()) as { email?: string; password?: string };
    email = body.email?.trim().toLowerCase() ?? "";
    password = body.password ?? "";
  } else {
    const formData = await request.formData();
    email = String(formData.get("email") ?? "").trim().toLowerCase();
    password = String(formData.get("password") ?? "");
  }

  if (!email || !password) {
    return redirect303(request, "/login?error=missing");
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    return redirect303(request, "/login?error=invalid");
  }

  const validPassword = await verifyPassword(password, user.password);
  if (!validPassword) {
    return redirect303(request, "/login?error=invalid");
  }

  const token = await signAuthToken({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  const response = redirect303(request, "/pipeline");
  response.cookies.set({
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    domain: SESSION_COOKIE_DOMAIN,
    maxAge: SESSION_MAX_AGE_SECONDS,
  });

  void emitMcLoginEvent(user.email);

  return response;
}
