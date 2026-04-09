import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SECONDS,
  SESSION_REFRESH_AFTER_SECONDS,
} from "@/lib/session-config";

export { SESSION_COOKIE, SESSION_MAX_AGE_SECONDS, SESSION_REFRESH_AFTER_SECONDS };

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "reviewer";
};

function getSecret() {
  const secret = process.env.BA_JWT_SECRET || process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("BA_JWT_SECRET/JWT_SECRET is missing");
  }
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

export async function signAuthToken(user: SessionUser) {
  return new SignJWT({
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_MAX_AGE_SECONDS}s`)
    .sign(getSecret());
}

export async function verifyAuthToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    const rawRole = String(payload.role || "");
    const role: SessionUser["role"] = rawRole === "admin" ? "admin" : "reviewer";
    const user = {
      id: payload.sub,
      email: payload.email,
      name: payload.name,
      role,
    };

    if (!user.id || !user.email || !user.name) {
      return null;
    }

    return user as SessionUser;
  } catch {
    return null;
  }
}

export async function getSessionUser() {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) {
    return null;
  }
  return verifyAuthToken(token);
}

export async function requireSession() {
  const session = await getSessionUser();
  if (!session) {
    redirect("/login");
  }
  return session;
}

export async function requireAdmin() {
  const session = await requireSession();
  if (session.role !== "admin") {
    redirect("/pipeline");
  }
  return session;
}
