import { prisma as defaultPrisma } from "@/lib/db";
import { ensurePublicStatusToken } from "@/lib/public-status";

export type PublicStatusBackfillCandidate = {
  id: string;
  publicStatusTokenHash: string | null;
  publicStatusTokenRevokedAt: Date | null;
};

export type PublicStatusBackfillSummary = {
  totalCandidates: number;
  issuedTokens: number;
  reusedTokens: number;
};

export type PublicStatusBackfillLogger = Pick<Console, "log">;

export type PublicStatusBackfillDependencies = {
  prisma?: {
    candidate: {
      findMany(args: {
        where: { deletedAt: null };
        orderBy: { createdAt: "asc" };
        select: {
          id: true;
          publicStatusTokenHash: true;
          publicStatusTokenRevokedAt: true;
        };
      }): Promise<PublicStatusBackfillCandidate[]>;
    };
  };
  issueToken?: (candidateId: string) => Promise<Awaited<ReturnType<typeof ensurePublicStatusToken>>>;
  logger?: PublicStatusBackfillLogger;
};

export async function backfillPublicStatusTokens({
  prisma = defaultPrisma,
  issueToken = ensurePublicStatusToken,
  logger = console,
}: PublicStatusBackfillDependencies = {}): Promise<PublicStatusBackfillSummary> {
  const candidates = await prisma.candidate.findMany({
    where: { deletedAt: null },
    orderBy: { createdAt: "asc" },
    select: {
      id: true,
      publicStatusTokenHash: true,
      publicStatusTokenRevokedAt: true,
    },
  });

  let issuedTokens = 0;
  let reusedTokens = 0;

  for (const candidate of candidates) {
    const needsFreshToken = !candidate.publicStatusTokenHash || Boolean(candidate.publicStatusTokenRevokedAt);
    if (needsFreshToken) {
      issuedTokens += 1;
    } else {
      reusedTokens += 1;
    }

    await issueToken(candidate.id);
  }

  logger.log(
    `[public-status-backfill] complete. total=${candidates.length} issued=${issuedTokens} reused=${reusedTokens}`,
  );

  return {
    totalCandidates: candidates.length,
    issuedTokens,
    reusedTokens,
  };
}
