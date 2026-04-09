import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db";

type JobEventInput = {
  jobType: "review" | "inbox";
  jobId: string;
  event: "claimed" | "completed" | "failed" | "expired" | "poison";
  durationMs?: number;
  provider?: string;
  metadata?: Record<string, unknown>;
};

export function buildJobEvent(input: JobEventInput) {
  return {
    jobType: input.jobType,
    jobId: input.jobId,
    event: input.event,
    ...(input.durationMs !== undefined && { durationMs: input.durationMs }),
    ...(input.provider !== undefined && { provider: input.provider }),
    ...(input.metadata !== undefined && { metadata: input.metadata as Prisma.InputJsonValue }),
  };
}

export async function logJobEvent(input: JobEventInput) {
  try {
    await prisma.monicaJobEvent.create({
      data: buildJobEvent(input),
    });
  } catch (err) {
    console.error("[logJobEvent] failed to log job event", err);
  }
}
