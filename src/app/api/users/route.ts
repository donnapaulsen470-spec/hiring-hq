import { randomBytes } from "node:crypto";

import { NextResponse } from "next/server";

import { hashPassword, requireAdmin } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { sendUserInviteEmail } from "@/lib/email";

function redirectToSettings(request: Request, query: string) {
  return NextResponse.redirect(new URL(`/settings?${query}`, process.env.APP_URL || request.url));
}

function isValidRole(role: string): role is "admin" | "reviewer" {
  return role === "admin" || role === "reviewer";
}

function buildSetPasswordLink(request: Request, token: string) {
  const url = new URL("/set-password", process.env.APP_URL || request.url);
  url.searchParams.set("token", token);
  return url.toString();
}

export async function POST(request: Request) {
  const session = await requireAdmin();
  const formData = await request.formData();

  const action = String(formData.get("action") ?? "").trim();

  if (action === "create") {
    const name = String(formData.get("name") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const roleRaw = String(formData.get("role") ?? "reviewer").trim();

    if (!name || !email || !isValidRole(roleRaw)) {
      return redirectToSettings(request, "user_error=invalid_create");
    }

    const exists = await prisma.user.findUnique({ where: { email } });
    if (exists) {
      return redirectToSettings(request, "user_error=email_exists");
    }

    const resetToken = randomBytes(32).toString("hex");
    const resetExpiry = new Date(Date.now() + 48 * 60 * 60 * 1000);
    const unusablePassword = await hashPassword(randomBytes(48).toString("hex"));

    const createdUser = await prisma.user.create({
      data: {
        name,
        email,
        password: unusablePassword,
        role: roleRaw,
        passwordResetToken: resetToken,
        passwordResetExpiry: resetExpiry,
      },
    });

    const inviteLink = buildSetPasswordLink(request, resetToken);
    const inviteResult = await sendUserInviteEmail({
      toEmail: createdUser.email,
      name: createdUser.name,
      setPasswordLink: inviteLink,
      expiresAt: resetExpiry,
    });

    if (inviteResult.status !== "sent") {
      console.error("[user-invite]", inviteResult.errorMessage);
      return redirectToSettings(request, "user_error=invite_failed");
    }

    return redirectToSettings(request, "user_created=1");
  }

  if (action === "update_role") {
    const userId = String(formData.get("userId") ?? "").trim();
    const roleRaw = String(formData.get("role") ?? "").trim();

    if (!userId || !isValidRole(roleRaw)) {
      return redirectToSettings(request, "user_error=invalid_role_update");
    }

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) {
      return redirectToSettings(request, "user_error=user_not_found");
    }

    if (target.role === "admin" && roleRaw === "reviewer") {
      const adminCount = await prisma.user.count({ where: { role: "admin" } });
      if (adminCount <= 1) {
        return redirectToSettings(request, "user_error=last_admin");
      }
    }

    await prisma.user.update({
      where: { id: userId },
      data: { role: roleRaw },
    });

    if (session.id === userId && roleRaw === "reviewer") {
      return NextResponse.redirect(new URL("/pipeline?user_role_updated=1", process.env.APP_URL || request.url));
    }

    return redirectToSettings(request, "user_role_updated=1");
  }

  if (action === "reset_password") {
    const userId = String(formData.get("userId") ?? "").trim();
    const newPassword = String(formData.get("newPassword") ?? "").trim();

    if (!userId || !newPassword) {
      return redirectToSettings(request, "user_error=invalid_password_reset");
    }

    if (newPassword.length < 8) {
      return redirectToSettings(request, "user_error=password_too_short");
    }

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) {
      return redirectToSettings(request, "user_error=user_not_found");
    }

    const hashed = await hashPassword(newPassword);
    await prisma.user.update({
      where: { id: userId },
      data: {
        password: hashed,
        passwordResetToken: null,
        passwordResetExpiry: null,
      },
    });

    return redirectToSettings(request, "user_password_reset=1");
  }

  if (action === "delete") {
    const userId = String(formData.get("userId") ?? "").trim();

    if (!userId) {
      return redirectToSettings(request, "user_error=invalid_delete");
    }

    if (userId === session.id) {
      return redirectToSettings(request, "user_error=cannot_delete_self");
    }

    const target = await prisma.user.findUnique({ where: { id: userId } });
    if (!target) {
      return redirectToSettings(request, "user_error=user_not_found");
    }

    if (target.role === "admin") {
      const adminCount = await prisma.user.count({ where: { role: "admin" } });
      if (adminCount <= 1) {
        return redirectToSettings(request, "user_error=last_admin");
      }
    }

    try {
      await prisma.emailTemplate.updateMany({
        where: { updatedById: userId },
        data: { updatedById: null },
      });

      await prisma.user.delete({ where: { id: userId } });
    } catch (error) {
      console.error("[delete-user]", error);
      return redirectToSettings(request, "user_error=delete_failed");
    }

    return redirectToSettings(request, "user_deleted=1");
  }

  return redirectToSettings(request, "user_error=invalid_action");
}
