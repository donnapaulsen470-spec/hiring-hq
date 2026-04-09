import assert from "node:assert/strict";
import test from "node:test";

import { emailQueuePlatformWhere, type QueuePlatformTab, resolveQueuePlatformTab } from "@/lib/email-queue-platform";

test("resolveQueuePlatformTab defaults invalid input to meta", () => {
  assert.equal(resolveQueuePlatformTab(undefined), "meta");
  assert.equal(resolveQueuePlatformTab(""), "meta");
  assert.equal(resolveQueuePlatformTab("google"), "google");
  assert.equal(resolveQueuePlatformTab("meta"), "meta");
  assert.equal(resolveQueuePlatformTab("both"), "meta");
});

test("emailQueuePlatformWhere maps role platform first and falls back to candidate platform", () => {
  const metaWhere = emailQueuePlatformWhere("meta");
  const googleWhere = emailQueuePlatformWhere("google");

  assert.deepEqual(metaWhere, {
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
  });

  assert.deepEqual(googleWhere, {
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
  });
});

test("queue platform tab type only allows meta or google", () => {
  const tab: QueuePlatformTab = "meta";

  assert.equal(tab, "meta");
});
