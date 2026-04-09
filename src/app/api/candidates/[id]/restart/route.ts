import { NextResponse } from "next/server";

import { getSessionUser } from "@/lib/auth";
import { canRestartAiInterviewExpiryCandidate } from "@/lib/candidate-restart";
import { prisma } from "@/lib/db";
import { cancelPendingEmailsByTemplate, queueEmail } from "@/lib/email-queue";
import { ensurePublicStatusToken } from "@/lib/public-status";
import { getRequestOrigin } from "@/lib/request-security";
import { sendSlackMessage } from "@/lib/slack";
import { prepareAiInterviewStageData } from "@/lib/stage";

const RESTART_HISTORY_REASON = "Reopened after AI interview expiry";

function safeRedirectPath(request: Request, fallback: string): string {
  const referer = request.headers.get("referer");
  if (!referer) return fallback;
  try {
    const url = new URL(referer);
    return url.pathname + url.search;
  } catch {
    return fallback;
  }
}

function redirectTo(request: Request, path: string) {
  return NextResponse.redirect(new URL(path, getRequestOrigin(request)), 303);
}

function redirectWithError(request: Request, path: string, error: string) {
  const sep = path.includes("?") ? "&" : "?";
  return redirectTo(request, `${path}${sep}error=${encodeURIComponent(error)}`);
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSessionUser();
  if (!session) {
    return redirectTo(request, "/login");
  }

  const { id } = await context.params;
  const returnPath = safeRedirectPath(request, "/outcomes?status=rejected");

  const candidate = await prisma.candidate.findUnique({
    where: { id },
    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      deletedAt: true,
      stage: true,
      rejectedStage: true,
      rejectionReason: true,
      role: { select: { title: true } },
      _count: {
        select: {
          stageHistory: {
            where: { fromStage: "rejected", toStage: "ai_interview", reason: RESTART_HISTORY_REASON },
          },
        },
      },
    },
  });

  if (!candidate || candidate.deletedAt) {
    return redirectWithError(request, returnPath, "Candidate not found");
  }

  if (!canRestartAiInterviewExpiryCandidate({ ...candidate, previousRestartCount: candidate._count.stageHistory })) {
    return redirectWithError(request, returnPath, "This candidate cannot be restarted");
  }

  try {
    const stageData = await prepareAiInterviewStageData(id, session.email);

    const updated = await prisma.$transaction(async (tx) => {
      const candidateRow = await tx.candidate.update({
        where: { id },
        data: {
          ...stageData,
          rejectedAt: null,
          rejectedStage: null,
          rejectionReason: null,
          stage: "ai_interview",
        },
      });

      await tx.stageHistory.create({
        data: {
          candidateId: id,
          fromStage: "rejected",
          toStage: "ai_interview",
          changedBy: session.email,
          reason: RESTART_HISTORY_REASON,
        },
      });

      return candidateRow;
    });

    await ensurePublicStatusToken(id);

    // Cancel any pending "expired" emails that haven't sent yet
    await cancelPendingEmailsByTemplate(id, "ai_interview_expired", session.email);

    const interviewLink = updated.interviewLink?.trim();
    if (!interviewLink) {
      await sendSlackMessage(
        `Warning: ${candidate.firstName} ${candidate.lastName} (${candidate.email}) was restarted by ${session.email} but has no interview link. They need a manual invite.`,
      );
      return redirectWithError(request, returnPath, "Candidate restarted but interview link is missing — send invite manually");
    }

    await queueEmail("ai_interview_restart_invite", id, {
      interviewLink,
      roleTitle: candidate.role?.title ?? "the open role",
    });

    await sendSlackMessage(
      `Restart: ${candidate.firstName} ${candidate.lastName} (${candidate.email}) was reopened to AI interview by ${session.email}.`,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "candidate_restart_failed";
    return redirectWithError(request, returnPath, message);
  }

  return redirectTo(request, returnPath);
}
