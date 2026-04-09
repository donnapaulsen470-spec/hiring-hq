import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { getDefaultProvider, callWithFallback } from "@/lib/ai-provider";

describe("getDefaultProvider", () => {
  it("returns moonshot when AI_PROVIDER is unset", () => {
    delete process.env.AI_PROVIDER;
    assert.equal(getDefaultProvider(), "moonshot");
  });

  it("returns openai when AI_PROVIDER is openai", () => {
    process.env.AI_PROVIDER = "openai";
    assert.equal(getDefaultProvider(), "openai");
    delete process.env.AI_PROVIDER;
  });
});

describe("callWithFallback", () => {
  it("uses primary provider first", async () => {
    const calls: string[] = [];
    const primary = async () => {
      calls.push("primary");
      return "primary result";
    };
    const fallback = async () => {
      calls.push("fallback");
      return "fallback result";
    };

    const result = await callWithFallback({ primaryCall: primary, fallbackCall: fallback });
    assert.equal(result, "primary result");
    assert.deepEqual(calls, ["primary"]);
  });

  it("falls back when primary throws", async () => {
    const calls: string[] = [];
    const primary = async () => {
      calls.push("primary");
      throw new Error("primary failed");
    };
    const fallback = async () => {
      calls.push("fallback");
      return "fallback result";
    };

    const result = await callWithFallback({ primaryCall: primary, fallbackCall: fallback });
    assert.equal(result, "fallback result");
    assert.deepEqual(calls, ["primary", "fallback"]);
  });

  it("throws when both fail", async () => {
    const primary = async () => {
      throw new Error("primary failed");
    };
    const fallback = async () => {
      throw new Error("fallback failed");
    };

    await assert.rejects(
      () => callWithFallback({ primaryCall: primary, fallbackCall: fallback }),
      (err: Error) => {
        assert.equal(err.message, "fallback failed");
        return true;
      },
    );
  });
});
