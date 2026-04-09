import { canVeloxApplyCompletion, getCompletionStage, isInternalAiInterviewLink } from "@/lib/ai-interview/stage-ownership";
import { prisma } from "@/lib/db";
import { transitionCandidate } from "@/lib/stage";

function normalize(value: string) {
  return value.toLowerCase().replace(/\s+/g, " ").trim();
}

function normalizeEmail(value: string | null | undefined) {
  return (value || "").toLowerCase().trim();
}

type VeloxMatchInput = {
  candidateName: string;
  candidateEmail?: string | null;
  roleHint?: string | null;
};

export function isLegacyVeloxInterviewCandidate(input: {
  interviewLink: string | null | undefined;
  hasInternalAttempt: boolean;
}) {
  const hasInternalAttempt = input.hasInternalAttempt && isInternalAiInterviewLink(input.interviewLink);
  const hasLegacyInterviewLink = Boolean(input.interviewLink?.trim()) && !isInternalAiInterviewLink(input.interviewLink);

  return canVeloxApplyCompletion({ hasInternalAttempt }) && hasLegacyInterviewLink;
}

export async function findVeloxCandidateMatch(input: VeloxMatchInput) {
  const targetName = normalize(input.candidateName);
  const targetEmail = normalizeEmail(input.candidateEmail);
  const roleHint = normalize(input.roleHint || "");

  let candidates = await prisma.candidate.findMany({
    where: {
      stage: "ai_interview",
      deletedAt: null,
      ...(targetEmail ? { email: targetEmail } : {}),
    },
    include: {
      role: {
        select: {
          title: true,
        },
      },
      assessmentAttempts: {
        select: {
          id: true,
        },
        take: 1,
      },
    },
    take: targetEmail ? 5 : 300,
  });

  candidates = candidates.filter((candidate) =>
    isLegacyVeloxInterviewCandidate({
      interviewLink: candidate.interviewLink,
      hasInternalAttempt: candidate.assessmentAttempts.length > 0,
    }),
  );

  if (targetEmail && candidates.length === 1) {
    return candidates[0];
  }

  candidates = candidates.filter((candidate) => {
    const fullName = normalize(`${candidate.firstName} ${candidate.lastName}`);
    return fullName === targetName;
  });

  if (roleHint) {
    const roleFiltered = candidates.filter((candidate) => normalize(candidate.role?.title || "").includes(roleHint));
    if (roleFiltered.length === 1) {
      return roleFiltered[0];
    }
    if (roleFiltered.length > 1) {
      return null;
    }
  }

  candidates = candidates.filter((candidate) => {
    return isLegacyVeloxInterviewCandidate({
      interviewLink: candidate.interviewLink,
      hasInternalAttempt: candidate.assessmentAttempts.length > 0,
    });
  });

  if (candidates.length === 1) {
    return candidates[0];
  }

  return null;
}

export async function applyVeloxEventToCandidate(input: {
  eventId: string;
  candidateId: string;
  changedBy: string;
}) {
  const event = await prisma.veloxHireEvent.findUnique({ where: { id: input.eventId } });
  if (!event) {
    throw new Error("Velox event not found");
  }

  const candidate = await prisma.candidate.findUnique({
    where: { id: input.candidateId },
    include: {
      role: {
        select: {
          title: true,
        },
      },
      assessmentAttempts: {
        select: {
          id: true,
        },
        take: 1,
      },
    },
  });
  if (!candidate || candidate.deletedAt) {
    throw new Error("Candidate not found");
  }

  if (
    !isLegacyVeloxInterviewCandidate({
      interviewLink: candidate.interviewLink,
      hasInternalAttempt: candidate.assessmentAttempts.length > 0,
    })
  ) {
    throw new Error("Candidate is using the internal AI interview flow");
  }

  const hasInternalAttempt = candidate.assessmentAttempts.length > 0 && isInternalAiInterviewLink(candidate.interviewLink);
  const hasLegacyInterviewLink = Boolean(candidate.interviewLink?.trim()) && !isInternalAiInterviewLink(candidate.interviewLink);

  const noteLines = [
    event.assessmentName ? `Assessment: ${event.assessmentName}` : "",
    event.interviewScore !== null && event.interviewScore !== undefined ? `Interview score: ${event.interviewScore}/10` : "",
    event.proctoringScore !== null && event.proctoringScore !== undefined ? `Proctoring score: ${event.proctoringScore}/10` : "",
    event.communicationScore !== null && event.communicationScore !== undefined ? `Communication score: ${event.communicationScore}/10` : "",
    event.summaryText ? `Summary: ${event.summaryText}` : "",
  ].filter(Boolean);

  const interviewNote = noteLines.join(" | ").slice(0, 4000);
  const now = new Date();
  const completionStage = getCompletionStage({
    hasInternalAttempt,
    hasLegacyInterviewLink,
  });

  if (candidate.stage === "ai_interview") {
    await transitionCandidate({
      candidateId: candidate.id,
      toStage: completionStage,
      changedBy: input.changedBy,
      reason: "VeloxHire completion ingested",
      data: {
        interviewCompletedAt: now,
        interviewNotes: interviewNote || candidate.interviewNotes,
      },
    });
  } else {
    await prisma.candidate.updateMany({
      where: { id: candidate.id, deletedAt: null },
      data: {
        interviewCompletedAt: now,
        interviewNotes: interviewNote || candidate.interviewNotes,
      },
    });
  }

  return prisma.veloxHireEvent.update({
    where: { id: event.id },
    data: {
      candidateId: candidate.id,
      status: "applied",
      matchedAt: event.matchedAt ?? now,
      appliedAt: now,
      resolvedBy: input.changedBy,
    },
  });
}
