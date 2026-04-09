import { Prisma } from "@prisma/client";

export const QUEUE_PLATFORM_TABS = [
  { id: "meta", label: "Meta" },
  { id: "google", label: "Google" },
] as const;

export type QueuePlatformTab = (typeof QUEUE_PLATFORM_TABS)[number]["id"];

export function resolveQueuePlatformTab(value: string | undefined): QueuePlatformTab {
  return value === "google" ? "google" : "meta";
}

export function emailQueuePlatformWhere(platform: QueuePlatformTab): Prisma.EmailQueueWhereInput {
  if (platform === "google") {
    return {
      OR: [
        {
          candidate: {
            role: {
              is: {
                platform: "google",
              },
            },
          },
        },
        {
          candidate: {
            roleId: null,
            platform: "google",
          },
        },
      ],
    };
  }

  return {
    OR: [
      {
        candidate: {
          role: {
            is: {
              platform: {
                in: ["meta", "both"],
              },
            },
          },
        },
      },
      {
        candidate: {
          roleId: null,
          platform: {
            in: ["meta", "both"],
          },
        },
      },
    ],
  };
}
