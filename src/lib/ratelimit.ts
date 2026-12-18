const buckets = new Map<string, number[]>();

export interface LimitResult {
  ok: boolean;
  retryAfterSeconds: number;
  remaining: number;
}

/** Fixed-memory sliding window. Fine for a single-process deployment. */
export function rateLimit(key: string, limit: number, windowMs: number): LimitResult {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    const oldest = hits[0] ?? now;
    buckets.set(key, hits);
    return { ok: false, retryAfterSeconds: Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000)), remaining: 0 };
  }
  hits.push(now);
  buckets.set(key, hits);
  return { ok: true, retryAfterSeconds: 0, remaining: limit - hits.length };
}

/**
 * The visitor's address, as the proxy reports it first in X-Forwarded-For.
 * The last entry is the proxy hop itself and it differs between edge nodes, so
 * keying on it spread one client's traffic over several buckets and let a
 * script slip past the per-address limit.
 */
export function clientIp(request: Request): string {
  const header = request.headers.get("x-forwarded-for");
  if (header) {
    const parts = header.split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length > 0) return parts[0];
  }
  return request.headers.get("x-real-ip") ?? "unknown";
}

// Keep the map from growing without bound during a long uptime.
if (!("__jcRateSweep" in globalThis)) {
  (globalThis as { __jcRateSweep?: NodeJS.Timeout }).__jcRateSweep = setInterval(() => {
    const now = Date.now();
    for (const [key, hits] of buckets) {
      if (hits.every((t) => now - t > 15 * 60_000)) buckets.delete(key);
    }
  }, 5 * 60_000);
  (globalThis as { __jcRateSweep?: NodeJS.Timeout }).__jcRateSweep?.unref?.();
}
