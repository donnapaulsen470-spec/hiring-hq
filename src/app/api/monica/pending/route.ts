import { NextRequest, NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET(request: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = request.nextUrl;
  const status = searchParams.get("status") ?? "pending";
  const limitParam = searchParams.get("limit");
  const limit = limitParam ? Math.min(Math.max(1, Number.parseInt(limitParam, 10)), 100) : 50;

  const actions = await prisma.monicaPendingAction.findMany({
    where: { status },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      candidate: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          stage: true,
        },
      },
    },
  });

  return NextResponse.json({ actions });
}
