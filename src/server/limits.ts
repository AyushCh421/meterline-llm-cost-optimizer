/**
 * Abuse protection for the public LLM endpoint.
 *
 * LIMITATION: state is held in process memory. On serverless hosts each instance keeps its own
 * counters, so the limits are per instance, not global. Before launch, move the counters to a
 * shared store (Upstash Redis or the Supabase database) so the daily cap is truly global.
 */

export const LIMITS = {
  perIpPerMinute: 5,
  perIpPerDay: 30,
  /** Hard daily ceiling on estimated LLM spend across all visitors, in USD. The brief requires <= $5. */
  dailySpendCapUsd: Number(process.env.DAILY_SPEND_CAP_USD ?? 3),
} as const;

interface Window { minuteStart: number; minuteCount: number; dayStart: number; dayCount: number }

const ipWindows = new Map<string, Window>();
let spend = { day: '', usd: 0 };

const MINUTE = 60_000;
const DAY = 86_400_000;

export type LimitDecision = { ok: true } | { ok: false; reason: 'rate_limited' | 'daily_cap_reached'; retryAfterSec: number };

/** Checks and records one request from an IP address. */
export function checkIp(ip: string, now = Date.now()): LimitDecision {
  const w = ipWindows.get(ip) ?? { minuteStart: now, minuteCount: 0, dayStart: now, dayCount: 0 };
  if (now - w.minuteStart >= MINUTE) { w.minuteStart = now; w.minuteCount = 0; }
  if (now - w.dayStart >= DAY) { w.dayStart = now; w.dayCount = 0; }
  if (w.minuteCount >= LIMITS.perIpPerMinute) {
    ipWindows.set(ip, w);
    return { ok: false, reason: 'rate_limited', retryAfterSec: Math.ceil((w.minuteStart + MINUTE - now) / 1000) };
  }
  if (w.dayCount >= LIMITS.perIpPerDay) {
    ipWindows.set(ip, w);
    return { ok: false, reason: 'rate_limited', retryAfterSec: Math.ceil((w.dayStart + DAY - now) / 1000) };
  }
  w.minuteCount += 1;
  w.dayCount += 1;
  ipWindows.set(ip, w);
  return { ok: true };
}

/** Refuses new LLM calls once today's estimated spend has reached the cap. */
export function checkSpend(now = new Date()): LimitDecision {
  const day = now.toISOString().slice(0, 10);
  if (spend.day !== day) spend = { day, usd: 0 };
  if (spend.usd >= LIMITS.dailySpendCapUsd) {
    const midnight = new Date(`${day}T00:00:00Z`).getTime() + DAY;
    return { ok: false, reason: 'daily_cap_reached', retryAfterSec: Math.ceil((midnight - now.getTime()) / 1000) };
  }
  return { ok: true };
}

export function recordSpend(usd: number, now = new Date()): void {
  const day = now.toISOString().slice(0, 10);
  if (spend.day !== day) spend = { day, usd: 0 };
  spend.usd += usd;
}

export function currentSpend(): number {
  return spend.usd;
}

/** Test helper. Resets all counters. */
export function resetLimits(): void {
  ipWindows.clear();
  spend = { day: '', usd: 0 };
}
