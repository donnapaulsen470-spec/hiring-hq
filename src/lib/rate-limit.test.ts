import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { checkRateLimit, resetRateLimiter, applyAssistantRateLimit } from "./rate-limit.js";

describe("checkRateLimit", () => {
  it("allows requests under the limit", () => {
    resetRateLimiter();
    const req = new Request("https://example.com", { headers: { "x-real-ip": "1.2.3.4" } });
    const result = checkRateLimit(req, "test", { limit: 5 });
    assert.equal(result.allowed, true);
  });

  it("blocks requests over the limit (5 allowed, 6th blocked)", () => {
    resetRateLimiter();
    const req = new Request("https://example.com", { headers: { "x-real-ip": "1.2.3.5" } });
    for (let i = 0; i < 5; i++) {
      checkRateLimit(req, "test", { limit: 5 });
    }
    const result = checkRateLimit(req, "test", { limit: 5 });
    assert.equal(result.allowed, false);
  });

  it("tracks IPs independently", () => {
    resetRateLimiter();
    const req1 = new Request("https://example.com", { headers: { "x-real-ip": "1.2.3.6" } });
    const req2 = new Request("https://example.com", { headers: { "x-real-ip": "1.2.3.7" } });
    for (let i = 0; i < 5; i++) {
      checkRateLimit(req1, "test", { limit: 5 });
    }
    const result = checkRateLimit(req2, "test", { limit: 5 });
    assert.equal(result.allowed, true);
  });

  it("expires old windows (windowMs=1, busy-wait 5ms, should allow again)", () => {
    resetRateLimiter();
    const req = new Request("https://example.com", { headers: { "x-real-ip": "1.2.3.8" } });
    for (let i = 0; i < 5; i++) {
      checkRateLimit(req, "test", { limit: 5, windowMs: 1 });
    }
    // Busy-wait 5ms so the 1ms window expires
    const start = Date.now();
    while (Date.now() - start < 5) { /* spin */ }
    const result = checkRateLimit(req, "test", { limit: 5, windowMs: 1 });
    assert.equal(result.allowed, true);
  });
});

describe("applyAssistantRateLimit", () => {
  it("extracts IP from x-forwarded-for header", () => {
    resetRateLimiter();
    const req = new Request("https://example.com/api/assistant", {
      headers: { "x-forwarded-for": "10.0.0.1, 10.0.0.2" },
    });
    const result = applyAssistantRateLimit(req);
    assert.equal(result.allowed, true);
  });

  it("falls back to x-real-ip header", () => {
    resetRateLimiter();
    const req = new Request("https://example.com/api/assistant", {
      headers: { "x-real-ip": "10.0.0.3" },
    });
    const result = applyAssistantRateLimit(req);
    assert.equal(result.allowed, true);
  });
});
