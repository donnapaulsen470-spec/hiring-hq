const ONE_MINUTE = 60_000;

export type RateLimitWindow = {
  limit: number;
  windowMs?: number;
};

type Counter = {
  count: number;
  resetAt: number;
};

const counters = new Map<string, Counter>();

function nowMs() {
  return Date.now();
}

function cleanupExpired(current: number) {
  if (counters.size < 5000) return;

  for (const [key, value] of counters.entries()) {
    if (value.resetAt <= current) {
      counters.delete(key);
    }
  }
}

function getClientIp(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    const forwardedChain = forwarded
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
    return forwardedChain[forwardedChain.length - 1] || "unknown";
  }
  return request.headers.get("x-real-ip") || "unknown";
}

export function checkRateLimit(request: Request, bucket: string, config: RateLimitWindow) {
  const windowMs = config.windowMs ?? ONE_MINUTE;
  const current = nowMs();
  cleanupExpired(current);

  const ip = getClientIp(request);
  const key = `${bucket}:${ip}`;
  const existing = counters.get(key);

  if (!existing || existing.resetAt <= current) {
    const next: Counter = { count: 1, resetAt: current + windowMs };
    counters.set(key, next);
    return {
      allowed: true,
      remaining: Math.max(config.limit - 1, 0),
      retryAfterSec: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= config.limit) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - current) / 1000)),
    };
  }

  existing.count += 1;
  counters.set(key, existing);

  return {
    allowed: true,
    remaining: Math.max(config.limit - existing.count, 0),
    retryAfterSec: Math.max(1, Math.ceil((existing.resetAt - current) / 1000)),
  };
}

export function resetRateLimiter(): void {
  counters.clear();
}

export function applyAssistantRateLimit(request: Request): { allowed: boolean } {
  const result = checkRateLimit(request, "assistant", { limit: 60, windowMs: ONE_MINUTE });
  return { allowed: result.allowed };
}
