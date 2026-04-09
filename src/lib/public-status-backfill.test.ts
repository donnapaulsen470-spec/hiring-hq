import assert from "node:assert/strict";
import test from "node:test";

import { backfillPublicStatusTokens } from "@/lib/public-status-backfill";

test("backfillPublicStatusTokens reissues missing or revoked tokens and reuses active ones", async () => {
  const issued: string[] = [];

  const summary = await backfillPublicStatusTokens({
    prisma: {
      candidate: {
        async findMany(args) {
          assert.deepEqual(args.where, { deletedAt: null });
          assert.deepEqual(args.orderBy, { createdAt: "asc" });
          assert.deepEqual(args.select, {
            id: true,
            publicStatusTokenHash: true,
            publicStatusTokenRevokedAt: true,
          });

          return [
            {
              id: "candidate-active",
              publicStatusTokenHash: "hash-active",
              publicStatusTokenRevokedAt: null,
            },
            {
              id: "candidate-missing",
              publicStatusTokenHash: null,
              publicStatusTokenRevokedAt: null,
            },
            {
              id: "candidate-revoked",
              publicStatusTokenHash: "hash-revoked",
              publicStatusTokenRevokedAt: new Date("2026-03-29T00:00:00.000Z"),
            },
          ];
        },
      },
    },
    issueToken: async (candidateId) => {
      issued.push(candidateId);
      return {
        candidateId,
        token: `token-${candidateId}`,
        tokenHash: `hash-${candidateId}`,
        version: 2,
        issuedAt: new Date("2026-03-29T00:00:00.000Z"),
        revokedAt: null,
        link: `https://example.com/status/token-${candidateId}`,
      };
    },
    logger: { log() {} },
  });

  assert.deepEqual(issued, ["candidate-active", "candidate-missing", "candidate-revoked"]);
  assert.deepEqual(summary, {
    totalCandidates: 3,
    reusedTokens: 1,
    issuedTokens: 2,
  });
});
