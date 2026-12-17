import type { ModelPricing } from '../engine';

/**
 * Model catalog. Every price is copied from the provider's official pricing page listed in
 * PRICING_SOURCES.md, checked on 2026-12-17. Tiers are draft judgements; see MODEL_TIERS.md.
 *
 * Conventions:
 *  - batchMultiplier 0.5 = batch price is half of list. 1 = no batch discount verified.
 *  - cacheWritePerM equals inputPerM where the provider charges no write premium.
 *  - cacheReadPerM null = no cache price verified; caching is skipped for that model.
 */
const CHECKED = '2026-12-17';

export const CATALOG: ModelPricing[] = [
  // OpenAI
  {
    id: 'gpt-6.3-astra', provider: 'OpenAI', label: 'GPT-6.3 Astra (flagship)',
    inputPerM: 8, outputPerM: 40, cacheReadPerM: 0.4, cacheWritePerM: 8,
    batchMultiplier: 0.5, tier: 'frontier',
    sourceUrl: 'https://developers.openai.com/api/docs/pricing', checkedAt: CHECKED,
  },
  {
    id: 'gpt-6.1-terra', provider: 'OpenAI', label: 'GPT-6.1 Terra (mid)',
    inputPerM: 1, outputPerM: 5, cacheReadPerM: 0.05, cacheWritePerM: 1,
    batchMultiplier: 0.5, tier: 'strong',
    sourceUrl: 'https://developers.openai.com/api/docs/pricing', checkedAt: CHECKED,
  },
  {
    id: 'gpt-6-luna', provider: 'OpenAI', label: 'GPT-6 Luna (smallest)',
    inputPerM: 0.1, outputPerM: 0.5, cacheReadPerM: 0.01, cacheWritePerM: 0.1,
    batchMultiplier: 0.5, tier: 'efficient',
    sourceUrl: 'https://developers.openai.com/api/docs/pricing', checkedAt: CHECKED,
  },

  // Anthropic (short-prompt tier for Haiku 5.5; the >100k-token tier is not modelled yet)
  {
    id: 'claude-fable-5-2', provider: 'Anthropic', label: 'Claude Fable 5.2 (flagship)',
    inputPerM: 8, outputPerM: 40, cacheReadPerM: 0.2, cacheWritePerM: 10,
    batchMultiplier: 0.5, tier: 'frontier',
    sourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing', checkedAt: CHECKED,
  },
  {
    id: 'claude-opus-5-5', provider: 'Anthropic', label: 'Claude Opus 5.5',
    inputPerM: 4, outputPerM: 20, cacheReadPerM: 0.2, cacheWritePerM: 5,
    batchMultiplier: 0.5, tier: 'frontier',
    sourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing', checkedAt: CHECKED,
  },
  {
    id: 'claude-sonnet-5-5', provider: 'Anthropic', label: 'Claude Sonnet 5.5 (mid)',
    inputPerM: 2, outputPerM: 10, cacheReadPerM: 0.1, cacheWritePerM: 2.5,
    batchMultiplier: 0.5, tier: 'strong',
    sourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing', checkedAt: CHECKED,
  },
  {
    id: 'claude-haiku-5-5', provider: 'Anthropic', label: 'Claude Haiku 5.5 (smallest)',
    inputPerM: 0.1, outputPerM: 0.5, cacheReadPerM: 0.01, cacheWritePerM: 0.125,
    batchMultiplier: 0.5, tier: 'efficient',
    sourceUrl: 'https://platform.claude.com/docs/en/about-claude/pricing', checkedAt: CHECKED,
  },

  // Google Gemini (preview model; cache storage fees are excluded from the model)
  {
    id: 'gemini-3.1-pro-preview', provider: 'Google', label: 'Gemini 3.1 Pro preview (flagship)',
    inputPerM: 2, outputPerM: 12, cacheReadPerM: 0.2, cacheWritePerM: 2,
    batchMultiplier: 0.5, tier: 'frontier',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing', checkedAt: CHECKED,
  },
  {
    id: 'gemini-3.5-flash', provider: 'Google', label: 'Gemini 3.5 Flash (mid)',
    inputPerM: 1.5, outputPerM: 9, cacheReadPerM: 0.15, cacheWritePerM: 1.5,
    batchMultiplier: 0.5, tier: 'strong',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing', checkedAt: CHECKED,
  },
  {
    id: 'gemini-3.1-flash-lite', provider: 'Google', label: 'Gemini 3.1 Flash-Lite (smallest)',
    inputPerM: 0.25, outputPerM: 1.5, cacheReadPerM: 0.025, cacheWritePerM: 0.25,
    batchMultiplier: 0.5, tier: 'efficient',
    sourceUrl: 'https://ai.google.dev/gemini-api/docs/pricing', checkedAt: CHECKED,
  },

  // Mistral (API docs page; conflicts with the marketing page, see PRICING_SOURCES.md)
  {
    id: 'mistral-large-4-0', provider: 'Mistral', label: 'Mistral Large 4 (flagship)',
    inputPerM: 0.7, outputPerM: 2.1, cacheReadPerM: 0.07, cacheWritePerM: 0.7,
    batchMultiplier: 0.5, tier: 'strong',
    sourceUrl: 'https://docs.mistral.ai/inference/pricing', checkedAt: CHECKED,
  },
  {
    id: 'mistral-small-4-0-26-03', provider: 'Mistral', label: 'Mistral Small 4 (mid)',
    inputPerM: 0.15, outputPerM: 0.6, cacheReadPerM: null, cacheWritePerM: null,
    batchMultiplier: 0.5, tier: 'efficient',
    sourceUrl: 'https://docs.mistral.ai/inference/pricing', checkedAt: CHECKED,
  },
  {
    id: 'ministral-3-3b-25-12', provider: 'Mistral', label: 'Ministral 3 3B (smallest)',
    inputPerM: 0.1, outputPerM: 0.1, cacheReadPerM: null, cacheWritePerM: null,
    batchMultiplier: 0.5, tier: 'efficient',
    sourceUrl: 'https://docs.mistral.ai/inference/pricing', checkedAt: CHECKED,
  },

  // DeepSeek (peak-hour rates, which are the higher ones; no batch tier listed)
  {
    id: 'deepseek-v4-pro', provider: 'DeepSeek', label: 'DeepSeek V4 Pro (flagship)',
    inputPerM: 1.32, outputPerM: 3.96, cacheReadPerM: 0.044, cacheWritePerM: 1.32,
    batchMultiplier: 1, tier: 'strong',
    sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing', checkedAt: CHECKED,
  },
  {
    id: 'deepseek-flash', provider: 'DeepSeek', label: 'DeepSeek Flash (smallest listed)',
    inputPerM: 0.3, outputPerM: 1.2, cacheReadPerM: 0.006, cacheWritePerM: 0.3,
    batchMultiplier: 1, tier: 'efficient',
    sourceUrl: 'https://api-docs.deepseek.com/quick_start/pricing', checkedAt: CHECKED,
  },

  // Open-weight models on Groq (gpt-oss is the open-weight option Groq lists with a price)
  {
    id: 'openai/gpt-oss-120b', provider: 'Groq', label: 'GPT-OSS 120B on Groq (open-weight)',
    inputPerM: 0.33, outputPerM: 0.71, cacheReadPerM: null, cacheWritePerM: null,
    batchMultiplier: 1, tier: 'strong',
    sourceUrl: 'https://groq.com/pricing', checkedAt: CHECKED,
  },
  {
    id: 'openai/gpt-oss-20b', provider: 'Groq', label: 'GPT-OSS 20B on Groq (open-weight)',
    inputPerM: 0.17, outputPerM: 0.36, cacheReadPerM: null, cacheWritePerM: null,
    batchMultiplier: 1, tier: 'efficient',
    sourceUrl: 'https://groq.com/pricing', checkedAt: CHECKED,
  },
];
