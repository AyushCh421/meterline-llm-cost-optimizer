import { describe, expect, it } from 'vitest';
import { parseIntake, extractJson } from '../src/intake/parse';
import { IntakeDraftSchema, MAX_INTAKE_CHARS } from '../src/intake/schema';
import { checkIp, checkSpend, recordSpend, resetLimits, LIMITS } from '../src/server/limits';

const SYS = 'sys';
const validLine = {
  id: 'chat', currentModelId: 'gpt-6.3-astra', requestsPerMonth: 40000,
  avgInputTokens: 2000, avgOutputTokens: 400, taskType: 'chat', quality: 'good_enough',
  repeatedPrefixShare: 0.6, batchableShare: 0, inferred: ['avgInputTokens'],
};
const validJson = JSON.stringify({ lines: [validLine] });

describe('intake validation', () => {
  it('accepts a valid draft', async () => {
    const r = await parseIntake('support bot', SYS, async () => validJson);
    expect(r.ok).toBe(true);
  });

  it('rejects a model id that is not in the catalog', () => {
    const bad = { lines: [{ ...validLine, currentModelId: 'made-up-9000' }] };
    expect(IntakeDraftSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects out-of-range shares and negative volumes', () => {
    expect(IntakeDraftSchema.safeParse({ lines: [{ ...validLine, repeatedPrefixShare: 1.5 }] }).success).toBe(false);
    expect(IntakeDraftSchema.safeParse({ lines: [{ ...validLine, requestsPerMonth: -1 }] }).success).toBe(false);
  });

  it('rejects a task type or quality outside the allowed set', () => {
    expect(IntakeDraftSchema.safeParse({ lines: [{ ...validLine, taskType: 'poetry' }] }).success).toBe(false);
    expect(IntakeDraftSchema.safeParse({ lines: [{ ...validLine, quality: 'whatever' }] }).success).toBe(false);
  });
});

describe('intake fallback', () => {
  it('falls back to the manual form when the model returns invalid JSON', async () => {
    const r = await parseIntake('support bot', SYS, async () => 'sorry, I cannot do that');
    expect(r).toMatchObject({ ok: false, fallback: true });
  });

  it('falls back when the model returns JSON that fails the schema', async () => {
    const r = await parseIntake('x', SYS, async () => JSON.stringify({ lines: [{ id: 'x' }] }));
    expect(r).toMatchObject({ ok: false, fallback: true });
  });

  it('falls back when the call throws', async () => {
    const r = await parseIntake('x', SYS, async () => { throw new Error('network'); });
    expect(r).toMatchObject({ ok: false, fallback: true });
  });

  it('falls back when the call times out, without waiting for the model', async () => {
    const hang = (_s: string, _u: string, signal: AbortSignal) =>
      new Promise<string>((_resolve, reject) => {
        signal.addEventListener('abort', () => reject(new Error('aborted')));
      });
    const started = Date.now();
    const r = await parseIntake('x', SYS, hang, 50);
    expect(r).toMatchObject({ ok: false, fallback: true });
    expect(Date.now() - started).toBeLessThan(1000);
  });

  it('rejects empty and over-long descriptions before calling the model', async () => {
    let called = false;
    const call = async () => { called = true; return validJson; };
    expect((await parseIntake('   ', SYS, call)).ok).toBe(false);
    expect((await parseIntake('a'.repeat(MAX_INTAKE_CHARS + 1), SYS, call)).ok).toBe(false);
    expect(called).toBe(false);
  });

  it('strips a Markdown code fence the model may have added', async () => {
    const r = await parseIntake('x', SYS, async () => '```json\n' + validJson + '\n```');
    expect(r.ok).toBe(true);
    expect(extractJson('```\n{"a":1}\n```')).toBe('{"a":1}');
  });
});

describe('abuse limits', () => {
  it('rate-limits one IP after the per-minute allowance', () => {
    resetLimits();
    const t = Date.now();
    for (let i = 0; i < LIMITS.perIpPerMinute; i++) expect(checkIp('1.2.3.4', t).ok).toBe(true);
    expect(checkIp('1.2.3.4', t)).toMatchObject({ ok: false, reason: 'rate_limited' });
    expect(checkIp('5.6.7.8', t).ok).toBe(true);
  });

  it('stops LLM calls once the daily spend cap is reached', () => {
    resetLimits();
    const now = new Date('2026-12-17T10:00:00Z');
    expect(checkSpend(now).ok).toBe(true);
    recordSpend(LIMITS.dailySpendCapUsd, now);
    expect(checkSpend(now)).toMatchObject({ ok: false, reason: 'daily_cap_reached' });
    // The next UTC day starts with a fresh budget.
    expect(checkSpend(new Date('2026-12-18T00:00:01Z')).ok).toBe(true);
  });
});

import { parseGeminiResponse, intakeCostUsd } from '../src/intake/gemini';

describe('Gemini adapter', () => {
  it('joins the text parts and reads token usage from a Gemini response', () => {
    const r = parseGeminiResponse({
      candidates: [{ content: { parts: [{ text: '{"lines":' }, { text: '[]}' }] } }],
      usageMetadata: { promptTokenCount: 800, candidatesTokenCount: 120 },
    });
    expect(r.text).toBe('{"lines":[]}');
    expect(r.usage).toEqual({ inputTokens: 800, outputTokens: 120 });
  });

  it('returns empty text and zero usage when the response has no candidates', () => {
    const r = parseGeminiResponse({});
    expect(r.text).toBe('');
    expect(r.usage).toEqual({ inputTokens: 0, outputTokens: 0 });
  });

  it('estimates intake cost at list price for the spend cap', () => {
    // 1M input at $0.25 plus 1M output at $1.50 = $1.75
    expect(intakeCostUsd({ inputTokens: 1_000_000, outputTokens: 1_000_000 })).toBeCloseTo(1.75, 6);
  });
});
