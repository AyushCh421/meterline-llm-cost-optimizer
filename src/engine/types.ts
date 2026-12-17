/** The task types the brief asks users to choose from. */
export const TASK_TYPES = [
  'chat',
  'classification_extraction',
  'summarisation',
  'code_generation',
  'rag_qa',
  'agentic',
] as const;
export type TaskType = (typeof TASK_TYPES)[number];

/** The three quality answers a user can give for a workload line. */
export type QualityRequirement = 'must_stay_frontier' | 'good_enough' | 'cheapest_that_works';

/** Quality tiers, ordered from least to most capable. */
export type QualityTier = 'efficient' | 'strong' | 'frontier';

/**
 * Published pricing for one model, in USD per 1M tokens.
 * `cacheReadPerM` and `cacheWritePerM` are null when the provider has no prompt caching for this model.
 * `batchMultiplier` is the fraction of list price charged for batch requests (typically 0.5).
 * `sourceUrl` and `checkedAt` must point at the official pricing page and the date it was read.
 */
export interface ModelPricing {
  id: string;
  provider: string;
  label: string;
  inputPerM: number;
  outputPerM: number;
  cacheReadPerM: number | null;
  cacheWritePerM: number | null;
  batchMultiplier: number;
  /** Default quality tier, used for any task type without an override. */
  tier: QualityTier;
  /** Per-task overrides, sourced in MODEL_TIERS.md. */
  taskTiers?: Partial<Record<TaskType, QualityTier>>;
  sourceUrl: string;
  checkedAt: string;
}

/** One line of a user's workload, e.g. "support chatbot on Model A". */
export interface WorkloadLine {
  id: string;
  currentModelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  quality: QualityRequirement;
  /** Fraction (0 to 1) of input tokens that are a repeated prefix such as a system prompt. */
  repeatedPrefixShare: number;
  /** Fraction (0 to 1) of requests that can wait up to 24 hours. */
  batchableShare: number;
}
