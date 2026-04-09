import { canVeloxApplyCompletion, getCompletionStage, isInternalAiInterviewLink } from "@/lib/ai-interview/stage-ownership";
import { prisma } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { transitionCandidate } from "@/lib/stage";
import { findVeloxCandidateMatch, isLegacyVeloxInterviewCandidate } from "@/lib/velox";

type GogThread = {
  id?: string;
  subject?: string | null;
  snippet?: string | null;
};

type GogSearchResponse = {
  threads?: GogThread[];
};

const EMAIL_PATTERN = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi;
const REPORT_SUBJECT_PATTERNS = [
  /invitation to view\s+(.+?)['’]s report/i,
  /view\s+(.+?)['’]s report/i,
];

function parseGogSearchResponse(stdout: string): GogSearchResponse {
  try {
    const parsed = JSON.parse(stdout) as GogSearchResponse;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function normalizeName(name: string) {
  return name.replace(/\s+/g, " ").trim();
}

function extractCandidateName(subject: string | null | undefined) {
  const value = subject?.trim() ?? "";
  for (const pattern of REPORT_SUBJECT_PATTERNS) {
    const match = value.match(pattern);
    if (match?.[1]) {
      return normalizeName(match[1]);
    }
  }
  return null;
}

export function extractVeloxMailboxHints(stdout: string) {
  const parsed = parseGogSearchResponse(stdout);
  const threads = Array.isArray(parsed.threads) ? parsed.threads : [];
  const candidateEmails = new Set<string>();
  const candidateNames = new Set<string>();

  for (const thread of threads) {
    const candidateName = extractCandidateName(thread.subject);
    if (candidateName) {
      candidateNames.add(candidateName);
    }

    for (const text of [thread.subject, thread.snippet]) {
      const matches = text?.match(EMAIL_PATTERN) ?? [];
      for (const match of matches) {
        candidateEmails.add(match.toLowerCase());
      }
    }
  }

  return {
    scannedThreadCount: threads.length,
    candidateEmails: Array.from(candidateEmails),
    candidateNames: Array.from(candidateNames),
  };
}

export function shouldRunVeloxMailboxRecovery(input: { activeLegacyAiInterviewCandidates: number }) {
  return input.activeLegacyAiInterviewCandidates > 0;
}

export async function countActiveLegacyAiInterviewCandidates() {
  const candidates = await prisma.candidate.findMany({
    where: {
      stage: "ai_interview",
      deletedAt: null,
      interviewCompletedAt: null,
      interviewLink: {
        not: null,
      },
    },
    select: {
      interviewLink: true,
      assessmentAttempts: {
        select: {
          id: true,
        },
        take: 1,
      },
    },
  });

  return candidates.filter((candidate) =>
    isLegacyVeloxInterviewCandidate({
      interviewLink: candidate.interviewLink,
      hasInternalAttempt: candidate.assessmentAttempts.length > 0,
    }),
  ).length;
}

async function transitionLegacyAiInterviewCandidate(candidateId: string, changedBy: string) {
  const candidate = await prisma.candidate.findUnique({
    where: { id: candidateId },
    include: {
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

  const hasInternalAttempt = candidate.assessmentAttempts.length > 0 && isInternalAiInterviewLink(candidate.interviewLink);
  const hasLegacyInterviewLink = Boolean(candidate.interviewLink?.trim()) && !isInternalAiInterviewLink(candidate.interviewLink);

  if (!canVeloxApplyCompletion({ hasInternalAttempt }) || !hasLegacyInterviewLink) {
    return false;
  }

  await transitionCandidate({
    candidateId,
    toStage: getCompletionStage({
      hasInternalAttempt,
      hasLegacyInterviewLink,
    }),
    changedBy,
    reason: "VeloxHire completion email detected",
    data: {
      interviewCompletedAt: new Date(),
    },
  });

  return true;
}

export async function recoverVeloxMailboxCandidates(input: {
  stdout: string;
  changedBy: string;
}) {
  const hints = extractVeloxMailboxHints(input.stdout);
  const moved = [];
  const unmatchedEmails: string[] = [];
  const unmatchedNames: string[] = [];
  const seenCandidateIds = new Set<string>();

  for (const email of hints.candidateEmails) {
    const candidate = await prisma.candidate.findFirst({
      where: {
        email,
        stage: "ai_interview",
        deletedAt: null,
      },
      orderBy: [{ createdAt: "desc" }],
      select: {
        id: true,
        email: true,
        interviewLink: true,
        firstName: true,
        lastName: true,
        assessmentAttempts: {
          select: {
            id: true,
          },
          take: 1,
        },
      },
    });

    if (!candidate) {
      unmatchedEmails.push(email);
      continue;
    }

    if (seenCandidateIds.has(candidate.id)) {
      continue;
    }

    const hasCurrentInternalAttempt = candidate.assessmentAttempts.length > 0 && isInternalAiInterviewLink(candidate.interviewLink);
    if (!canVeloxApplyCompletion({ hasInternalAttempt: hasCurrentInternalAttempt })) {
      unmatchedEmails.push(email);
      continue;
    }

    const movedCandidate = await transitionLegacyAiInterviewCandidate(candidate.id, input.changedBy);
    if (!movedCandidate) {
      unmatchedEmails.push(email);
      continue;
    }
    seenCandidateIds.add(candidate.id);
    moved.push({
      id: candidate.id,
      email: candidate.email,
      name: `${candidate.firstName} ${candidate.lastName}`,
    });
  }

  for (const name of hints.candidateNames) {
    const candidate = await findVeloxCandidateMatch({ candidateName: name });
    if (!candidate) {
      unmatchedNames.push(name);
      continue;
    }

    if (seenCandidateIds.has(candidate.id)) {
      continue;
    }

    const movedCandidate = await transitionLegacyAiInterviewCandidate(candidate.id, input.changedBy);
    if (!movedCandidate) {
      unmatchedNames.push(name);
      continue;
    }
    seenCandidateIds.add(candidate.id);
    moved.push({
      id: candidate.id,
      email: candidate.email,
      name: `${candidate.firstName} ${candidate.lastName}`,
    });
  }

  return {
    ...hints,
    moved,
    unmatchedEmails,
    unmatchedNames,
  };
}

export async function runVeloxMailboxRecovery(changedBy: string) {
  const account = await getSetting("monica_email_account", "hiring@example.com");
  const { execFile } = await import("node:child_process");
  const { promisify } = await import("node:util");
  const execFileAsync = promisify(execFile);
  const { stdout } = await execFileAsync("gog", [
    "gmail",
    "search",
    "--account",
    account,
    "--json",
    "--max=30",
    "from:veloxhire",
    "newer_than:7d",
  ]);

  const result = await recoverVeloxMailboxCandidates({
    stdout,
    changedBy,
  });

  return {
    account,
    ...result,
  };
}
