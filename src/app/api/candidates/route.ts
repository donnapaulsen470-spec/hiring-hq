import { Prisma } from "@prisma/client";
import { NextRequest, NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

function parseLimit(value: string | null) {
  const parsed = Number.parseInt(value || "50", 10);
  if (!Number.isFinite(parsed)) return 50;
  return Math.max(1, Math.min(parsed, 100));
}

function parseDate(value: string | null, suffix: string) {
  if (!value) return null;
  const date = new Date(`${value}${suffix}`);
  if (Number.isNaN(date.getTime())) return null;
  return date;
}

export async function GET(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const search = request.nextUrl.searchParams;
  const limit = parseLimit(search.get("limit"));
  const cursor = search.get("cursor")?.trim() || undefined;
  const stage = search.get("stage")?.trim() || "";
  const roleId = search.get("roleId")?.trim() || "";
  const platform = search.get("platform")?.trim() || "";
  const q = search.get("q")?.trim() || "";
  const from = parseDate(search.get("from"), "T00:00:00");
  const to = parseDate(search.get("to"), "T23:59:59");

  const baseWhere: Prisma.CandidateWhereInput = {
    deletedAt: null,
  };

  if (roleId) {
    baseWhere.roleId = roleId;
  }

  if (platform && ["meta", "google", "both", "amazon", "quick_commerce"].includes(platform)) {
    baseWhere.platform = platform as "meta" | "google" | "both" | "amazon" | "quick_commerce";
  }

  if (q) {
    baseWhere.OR = [
      { firstName: { contains: q, mode: "insensitive" } },
      { lastName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
    ];
  }

  if (from || to) {
    baseWhere.createdAt = {
      ...(from ? { gte: from } : {}),
      ...(to ? { lte: to } : {}),
    };
  }

  const listWhere: Prisma.CandidateWhereInput = {
    ...baseWhere,
    ...(stage ? { stage } : {}),
  };

  const [items, totalStageCounts] = await Promise.all([
    prisma.candidate.findMany({
      where: listWhere,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      include: {
        role: {
          select: {
            id: true,
            title: true,
            platform: true,
            level: true,
          },
        },
      },
    }),
    prisma.candidate.groupBy({
      by: ["stage"],
      where: baseWhere,
      _count: { _all: true },
    }),
  ]);

  const hasNext = items.length > limit;
  const pageItems = hasNext ? items.slice(0, limit) : items;
  const nextCursor = hasNext ? pageItems[pageItems.length - 1]?.id || null : null;

  return NextResponse.json({
    items: pageItems,
    nextCursor,
    totalStageCounts,
  });
}
