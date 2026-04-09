import { NextResponse } from "next/server";

import { SESSION_COOKIE } from "@/lib/auth";
import { getRequestOrigin } from "@/lib/request-security";
import { SESSION_COOKIE_DOMAIN } from "@/lib/session-config";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/login", getRequestOrigin(request)), 303);
  response.cookies.set({
    name: SESSION_COOKIE,
    value: "",
    path: "/",
    domain: SESSION_COOKIE_DOMAIN,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    maxAge: 0,
  });
  return response;
}
