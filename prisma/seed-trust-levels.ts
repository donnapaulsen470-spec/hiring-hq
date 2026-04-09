import { PrismaClient } from "@prisma/client";

const ACTION_TYPES = ["reject", "advance", "draft_reply", "send_email", "follow_up"] as const;

export async function seedTrustLevels(prisma: PrismaClient) {
  for (const actionType of ACTION_TYPES) {
    await prisma.monicaTrustLevel.upsert({
      where: { actionType },
      update: {},
      create: {
        actionType,
        mode: "draft",
        confidence: 0.0,
        threshold: 0.9,
        totalDecisions: 0,
        correctDecisions: 0,
        minDecisions: 30,
      },
    });
  }
  console.log(`Seeded ${ACTION_TYPES.length} trust level rows`);
}
