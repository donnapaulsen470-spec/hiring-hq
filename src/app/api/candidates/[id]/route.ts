import { NextResponse } from "next/server";
import { z } from "zod";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { assertSameOrigin } from "@/lib/request-security";

const candidatePatchSchema = z
  .object({
    roleId: z.string().optional(),
    platform: z.enum(["meta", "google", "both", "amazon", "quick_commerce"]).nullable().optional(),
    level: z.enum(["junior", "senior"]).optional(),
    source: z.enum(["linkedin", "referral", "cold_outreach", "job_board", "manual_link", "other"]).optional(),
    willingToRelocate: z.boolean().optional(),
    hasAgencyExperience: z.boolean().optional(),
    hasNicheExperience: z.boolean().optional(),
    phone: z.string().min(3).max(50).optional(),
    currentLocation: z.string().min(2).max(120).optional(),
    totalExperience: z.string().min(1).max(120).optional(),
    relevantExperience: z.string().max(120).optional(),
    currentCtc: z.string().max(80).optional(),
    expectedCtc: z.string().max(80).optional(),
    noticePeriod: z.string().max(80).optional(),
    linkedinUrl: z.string().max(300).optional(),
    portfolioUrl: z.string().max(300).optional(),
    referredBy: z.string().max(120).optional(),
  })
  .strict();

const nullableStringFields = new Set([
  "relevantExperience",
  "currentCtc",
  "noticePeriod",
  "linkedinUrl",
  "portfolioUrl",
  "referredBy",
]);

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const originError = assertSameOrigin(request);
  if (originError) {
    return originError;
  }
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;

  const existing = await prisma.candidate.findUnique({ where: { id } });
  if (!existing || existing.deletedAt) {
    return NextResponse.json({ error: "Candidate not found" }, { status: 404 });
  }

  const body = await request.json();
  const parsed = candidatePatchSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const entries = Object.entries(parsed.data);
  if (entries.length === 0) {
    return NextResponse.json({ error: "No fields provided" }, { status: 400 });
  }

  const data: Record<string, string | boolean | null> = {};

  const hasRoleUpdate = typeof parsed.data.roleId === "string";

  if (hasRoleUpdate) {
    const roleId = (parsed.data.roleId ?? "").trim();
    if (!roleId) {
      data.roleId = null;
    } else {
      const role = await prisma.role.findUnique({
        where: { id: roleId },
        select: {
          id: true,
          platform: true,
          level: true,
        },
      });

      if (!role) {
        return NextResponse.json({ error: "Role not found" }, { status: 400 });
      }

      data.roleId = role.id;
      data.platform = role.platform ?? null;
      data.level = role.level;
    }
  }

  for (const [key, value] of entries) {
    if (key === "roleId") {
      continue;
    }
    if (hasRoleUpdate && (key === "platform" || key === "level")) {
      continue;
    }

    if (typeof value === "string") {
      const trimmed = value.trim();
      if (nullableStringFields.has(key)) {
        data[key] = trimmed === "" ? null : trimmed;
      } else {
        data[key] = trimmed;
      }
    } else {
      data[key] = value;
    }
  }

  const updated = await prisma.candidate.update({
    where: { id },
    data,
    select: {
      id: true,
      roleId: true,
      platform: true,
      level: true,
      source: true,
      willingToRelocate: true,
      hasAgencyExperience: true,
      hasNicheExperience: true,
      phone: true,
      currentLocation: true,
      totalExperience: true,
      relevantExperience: true,
      currentCtc: true,
      expectedCtc: true,
      noticePeriod: true,
      linkedinUrl: true,
      portfolioUrl: true,
      referredBy: true,
      updatedAt: true,
    },
  });

  return NextResponse.json({ ok: true, candidate: updated });
}
