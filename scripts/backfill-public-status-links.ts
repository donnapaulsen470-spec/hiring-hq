import { prisma } from "@/lib/db";
import { backfillPublicStatusTokens } from "@/lib/public-status-backfill";

async function main() {
  const summary = await backfillPublicStatusTokens({ prisma });
  console.log(
    `[public-status-backfill] finished. total=${summary.totalCandidates} issued=${summary.issuedTokens} reused=${summary.reusedTokens}`,
  );
}

main()
  .catch((error) => {
    console.error("[public-status-backfill] failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
