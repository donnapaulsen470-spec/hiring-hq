import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildJobEvent } from "@/lib/monica-job-events";

describe("buildJobEvent", () => {
  it("creates a valid event payload with required fields", () => {
    const result = buildJobEvent({
      jobType: "review",
      jobId: "job-123",
      event: "claimed",
    });

    assert.equal(result.jobType, "review");
    assert.equal(result.jobId, "job-123");
    assert.equal(result.event, "claimed");
  });

  it("includes durationMs when provided", () => {
    const result = buildJobEvent({
      jobType: "inbox",
      jobId: "job-456",
      event: "completed",
      durationMs: 1500,
    });

    assert.equal(result.durationMs, 1500);
  });

  it("includes metadata when provided", () => {
    const metadata = { candidateId: "c-1", attempt: 2 };
    const result = buildJobEvent({
      jobType: "review",
      jobId: "job-789",
      event: "failed",
      metadata,
    });

    assert.deepEqual(result.metadata, metadata);
  });
});
