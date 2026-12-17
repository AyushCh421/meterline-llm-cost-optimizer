import { describe, expect, it } from 'vitest';
import { CATALOG } from '../src/data/catalog';

describe('model catalog', () => {
  it('has unique ids', () => {
    const ids = CATALOG.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('gives every model an official source URL and a check date', () => {
    for (const m of CATALOG) {
      expect(m.sourceUrl, m.id).toMatch(/^https:\/\//);
      expect(m.checkedAt, m.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('has positive list prices and sane cache and batch values', () => {
    for (const m of CATALOG) {
      expect(m.inputPerM, m.id).toBeGreaterThan(0);
      expect(m.outputPerM, m.id).toBeGreaterThan(0);
      expect(m.batchMultiplier, m.id).toBeGreaterThan(0);
      expect(m.batchMultiplier, m.id).toBeLessThanOrEqual(1);
      if (m.cacheReadPerM !== null) expect(m.cacheReadPerM, m.id).toBeLessThan(m.inputPerM);
    }
  });

  it('covers the six required providers', () => {
    const providers = new Set(CATALOG.map((m) => m.provider));
    for (const name of ['OpenAI', 'Anthropic', 'Google', 'Mistral', 'DeepSeek', 'Groq']) {
      expect(providers.has(name), name).toBe(true);
    }
  });
});
