import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { cancelEmail, approveEmail } from "@/lib/email-queue";
import { prisma } from "@/lib/db";
import { emailQueueStageWhere, resolveQueueStageTab } from "@/lib/email-queue-stage";
import { emailQueuePlatformWhere, resolveQueuePlatformTab } from "@/lib/email-queue-platform";

function appUrl(base: string) {
  return process.env.APP_URL || base;
}

export async function GET(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login", appUrl(request.url)));
  }
  if (session.role !== "admin") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const url = new URL(request.url);
  const platform = resolveQueuePlatformTab(url.searchParams.get("platform") ?? undefined);
  const stage = resolveQueueStageTab(url.searchParams.get("stage") ?? undefined);

  const items = await prisma.emailQueue.findMany({
    where: {
      AND: [{ status: "pending" }, emailQueuePlatformWhere(platform), emailQueueStageWhere(stage)],
    },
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
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({ items });
}

export async function POST(request: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.redirect(new URL("/login", appUrl(request.url)));
  }
  if (session.role !== "admin") {
    return NextResponse.redirect(new URL("/pipeline", appUrl(request.url)));
  }

  const formData = await request.formData();
  const action = String(formData.get("action") ?? "").trim();
  const queueId = String(formData.get("queueId") ?? "").trim();
  const platform = resolveQueuePlatformTab(String(formData.get("platform") ?? "").trim() || undefined);
  const stage = resolveQueueStageTab(String(formData.get("stage") ?? "").trim() || undefined);

  function queuePageUrl(query?: Record<string, string>) {
    const url = new URL("/email-queue", appUrl(request.url));
    url.searchParams.set("platform", platform);
    url.searchParams.set("stage", stage);
    Object.entries(query ?? {}).forEach(([key, value]) => {
      url.searchParams.set(key, value);
    });
    return url;
  }

  if (!queueId) {
    return NextResponse.redirect(queuePageUrl({ error: "missing_id" }));
  }

  try {
    if (action === "approve") {
      await approveEmail(queueId, session.email);
      return NextResponse.redirect(queuePageUrl({ approved: "1" }));
    }

    if (action === "cancel") {
      await cancelEmail(queueId, session.email);
      return NextResponse.redirect(queuePageUrl({ cancelled: "1" }));
    }

    return NextResponse.redirect(queuePageUrl({ error: "invalid_action" }));
  } catch (error) {
    const url = queuePageUrl({
      error: error instanceof Error ? error.message : "update_failed",
    });
    return NextResponse.redirect(url);
  }
}
