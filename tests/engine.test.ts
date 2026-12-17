import { describe, expect, it } from 'vitest';
import {
  COMMITTED_DISCOUNT,
  optimise,
  perRequestCost,
  ROUTING_EASY_SHARE,
  topOptions,
} from '../src/engine';
import type { ModelPricing, WorkloadLine } from '../src/engine';

// Fixture prices, deliberately simple. Real catalog lives in src/data once sourced.
const SOURCE = { sourceUrl: 'https://example.test/pricing', checkedAt: '2026-12-17' };
const big: ModelPricing = {
  id: 'big', provider: 'Fixture', label: 'Big', inputPerM: 10, outputPerM: 30,
  cacheReadPerM: 1, cacheWritePerM: 12.5, batchMultiplier: 0.5, tier: 'frontier', ...SOURCE,
};
const mid: ModelPricing = {
  id: 'mid', provider: 'Fixture', label: 'Mid', inputPerM: 3, outputPerM: 15,
  cacheReadPerM: 0.3, cacheWritePerM: 3.75, batchMultiplier: 0.5, tier: 'strong', ...SOURCE,
};
const small: ModelPricing = {
  id: 'small', provider: 'Fixture', label: 'Small', inputPerM: 0.25, outputPerM: 1.25,
  cacheReadPerM: 0.025, cacheWritePerM: 0.3125, batchMultiplier: 0.5, tier: 'efficient', ...SOURCE,
};
const nocache: ModelPricing = {
  id: 'nocache', provider: 'Fixture', label: 'No cache', inputPerM: 1, outputPerM: 4,
  cacheReadPerM: null, cacheWritePerM: null, batchMultiplier: 0.5, tier: 'strong', ...SOURCE,
};
const models = [big, mid, small, nocache];

const baseLine: WorkloadLine = {
  id: 'l1', currentModelId: 'big', requestsPerMonth: 100_000,
  avgInputTokens: 1000, avgOutputTokens: 500, taskType: 'chat',
  quality: 'good_enough', repeatedPrefixShare: 0, batchableShare: 0,
};

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe('cost engine', () => {
  it('computes per-request cost from published per-token prices', () => {
    // 1000 * $10/M + 500 * $30/M = $0.01 + $0.015
    expect(perRequestCost(big, baseLine, { cache: false, batch: false })).toBeCloseTo(0.025, 10);
  });

  it('downgrades to the cheapest model that meets a good-enough requirement', () => {
    const r = optimise(baseLine, models);
    // Strong-tier candidates are mid and nocache; nocache is cheaper per request.
    expect(r.recommended.id).toBe('nocache');
    expect(r.steps[0]?.lever).toBe('downgrade');
    expect(r.steps[0]?.savings).toBeGreaterThan(0);
  });

  it('never downgrades a must-stay-frontier line', () => {
    const r = optimise({ ...baseLine, quality: 'must_stay_frontier' }, models);
    expect(r.recommended.id).toBe('big');
    expect(r.steps.find((s) => s.lever === 'routing')?.skippedReason).toMatch(/frontier/);
  });

  it('credits prompt caching when the prefix is long enough and the model supports it', () => {
    const line: WorkloadLine = {
      ...baseLine, taskType: 'rag_qa', quality: 'must_stay_frontier',
      avgInputTokens: 4000, repeatedPrefixShare: 0.5,
    };
    const r = optimise(line, models);
    // Before: 4000 * $10/M + 500 * $30/M = $0.055 per request.
    // After: 2000 uncached at $10/M, 2000 cached at 0.9 * $1/M + 0.1 * $12.5/M = $2.15/M.
    //        cost = 0.02 + 0.0043 + 0.015 = $0.0393 per request. Saving $0.0157 * 100k = $1,570.
    const cache = r.steps.find((s) => s.lever === 'caching');
    expect(cache?.savings).toBeCloseTo(1570, 6);
  });

  it('does not credit caching to a model the downgrade already replaced', () => {
    // Recommended model is "nocache", which has no cache pricing, so caching must be skipped.
    const line: WorkloadLine = { ...baseLine, avgInputTokens: 4000, repeatedPrefixShare: 0.5 };
    const r = optimise(line, models);
    expect(r.recommended.id).toBe('nocache');
    const cache = r.steps.find((s) => s.lever === 'caching');
    expect(cache?.savings).toBe(0);
    expect(cache?.skippedReason).toBeDefined();
  });

  it('skips caching when the repeated prefix is below the provider minimum', () => {
    const line: WorkloadLine = {
      ...baseLine, taskType: 'rag_qa', quality: 'must_stay_frontier',
      avgInputTokens: 1000, repeatedPrefixShare: 0.5, // 500-token prefix, under 1024
    };
    const cache = optimise(line, models).steps.find((s) => s.lever === 'caching');
    expect(cache?.savings).toBe(0);
  });

  it('applies batch pricing only to the batchable share', () => {
    // 40% batchable at a 50% batch price: 1 - 0.4 * 0.5 = 0.8 of the cost remains.
    const line: WorkloadLine = { ...baseLine, quality: 'must_stay_frontier', batchableShare: 0.4 };
    const batch = optimise(line, models).steps.find((s) => s.lever === 'batch');
    expect(batch?.savings).toBeCloseTo(batch!.monthlyBefore * 0.2, 6);
  });

  it('routes easy requests to an efficient-tier model and keeps the rest on the main model', () => {
    const line: WorkloadLine = { ...baseLine, taskType: 'classification_extraction' };
    const r = optimise(line, models);
    // Main = nocache at $0.003/request. Route = small at $0.000875/request.
    // Blended with a 0.5 easy share: 0.5 * 0.003 + 0.5 * 0.000875 = $0.0019375.
    // Saving: ($0.003 - $0.0019375) * 100k = $106.25.
    expect(ROUTING_EASY_SHARE.classification_extraction).toBe(0.5);
    expect(r.steps.find((s) => s.lever === 'routing')?.savings).toBeCloseTo(106.25, 6);
  });

  it('applies Meterline committed capacity to what remains after every other lever', () => {
    const r = optimise({ ...baseLine, quality: 'must_stay_frontier' }, models);
    const committed = r.steps.find((s) => s.lever === 'committed');
    expect(committed?.savings).toBeCloseTo(committed!.monthlyBefore * COMMITTED_DISCOUNT, 6);
  });

  it('never double-counts: step savings sum exactly to baseline minus optimised', () => {
    const line: WorkloadLine = {
      ...baseLine, taskType: 'classification_extraction', avgInputTokens: 4000,
      repeatedPrefixShare: 0.6, batchableShare: 0.3, quality: 'good_enough',
    };
    const r = optimise(line, models);
    expect(sum(r.steps.map((s) => s.savings))).toBeCloseTo(r.baselineMonthly - r.optimisedMonthly, 6);
    // Each step starts where the previous one ended.
    for (let i = 1; i < r.steps.length; i++) {
      expect(r.steps[i]!.monthlyBefore).toBeCloseTo(r.steps[i - 1]!.monthlyAfter, 9);
    }
  });

  it('annualises monthly savings by 12', () => {
    const r = optimise(baseLine, models);
    expect(r.annualSavings).toBeCloseTo((r.baselineMonthly - r.optimisedMonthly) * 12, 6);
  });

  it('ranks the top options by per-request cost among qualifying models', () => {
    const top = topOptions({ ...baseLine, quality: 'good_enough' }, models);
    expect(top.map((m) => m.id)).toEqual(['nocache', 'mid', 'big']);
  });

  it('throws on an unknown current model rather than guessing', () => {
    expect(() => optimise({ ...baseLine, currentModelId: 'nope' }, models)).toThrow(/Unknown model/);
  });
});
