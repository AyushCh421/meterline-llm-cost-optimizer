import type {
  ModelPricing,
  QualityRequirement,
  QualityTier,
  TaskType,
  WorkloadLine,
} from './types';

/* ------------------------------------------------------------------ */
/* Assumptions. Every value here is stated in ARCHITECTURE.md / the UI. */
/* ------------------------------------------------------------------ */

/** Share of cached-prefix reads that hit the cache (the rest pay the write price). */
export const CACHE_HIT_RATE = 0.9;

/**
 * Smallest prefix a provider will cache. Below this, caching is treated as unavailable.
 * 1,024 tokens is the lowest minimum among the providers we model.
 */
export const MIN_CACHEABLE_TOKENS = 1024;

/**
 * Share of requests for each task type that are "easy" enough to route to the
 * smallest model that meets the efficient tier. Rough judgement, flagged as such in the UI.
 */
export const ROUTING_EASY_SHARE: Record<TaskType, number> = {
  classification_extraction: 0.5,
  summarisation: 0.3,
  chat: 0.3,
  rag_qa: 0.2,
  code_generation: 0.1,
  agentic: 0.05,
};

/** Meterline's committed-use discount, applied to the cost remaining after every other lever. */
export const COMMITTED_DISCOUNT = 0.2;

const TIER_RANK: Record<QualityTier, number> = { efficient: 1, strong: 2, frontier: 3 };

const MIN_TIER: Record<QualityRequirement, QualityTier> = {
  must_stay_frontier: 'frontier',
  good_enough: 'strong',
  cheapest_that_works: 'efficient',
};

/* ------------------------------------------------------------------ */
/* Quality                                                             */
/* ------------------------------------------------------------------ */

export function tierFor(model: ModelPricing, task: TaskType): QualityTier {
  return model.taskTiers?.[task] ?? model.tier;
}

export function meetsRequirement(
  model: ModelPricing,
  task: TaskType,
  quality: QualityRequirement,
): boolean {
  return TIER_RANK[tierFor(model, task)] >= TIER_RANK[MIN_TIER[quality]];
}

/* ------------------------------------------------------------------ */
/* Cost of one request under a set of levers                           */
/* ------------------------------------------------------------------ */

export interface LeverFlags {
  cache: boolean;
  batch: boolean;
}

/** Whether caching can apply to this line on this model. */
export function isCacheable(model: ModelPricing, line: WorkloadLine): boolean {
  if (model.cacheReadPerM === null || model.cacheWritePerM === null) return false;
  return line.avgInputTokens * line.repeatedPrefixShare >= MIN_CACHEABLE_TOKENS;
}

/** Expected cost in USD of one request on `model`, with the given levers applied. */
export function perRequestCost(
  model: ModelPricing,
  line: WorkloadLine,
  flags: LeverFlags,
): number {
  const inRate = model.inputPerM / 1_000_000;
  const outRate = model.outputPerM / 1_000_000;
  const prefixTokens = line.avgInputTokens * line.repeatedPrefixShare;

  let inputCost = line.avgInputTokens * inRate;
  if (flags.cache && isCacheable(model, line)) {
    const readRate = (model.cacheReadPerM ?? 0) / 1_000_000;
    const writeRate = (model.cacheWritePerM ?? 0) / 1_000_000;
    const cachedRate = CACHE_HIT_RATE * readRate + (1 - CACHE_HIT_RATE) * writeRate;
    inputCost = (line.avgInputTokens - prefixTokens) * inRate + prefixTokens * cachedRate;
  }

  let cost = inputCost + line.avgOutputTokens * outRate;
  if (flags.batch) {
    cost *= 1 - line.batchableShare * (1 - model.batchMultiplier);
  }
  return cost;
}

/* ------------------------------------------------------------------ */
/* Plans                                                               */
/* ------------------------------------------------------------------ */

export interface Route {
  model: ModelPricing;
  /** Fraction of requests sent to `model` instead of `main`. */
  share: number;
}

/** The full set of choices applied to one workload line. */
export interface Plan {
  main: ModelPricing;
  cache: boolean;
  batch: boolean;
  route: Route | null;
  committed: boolean;
}

/** Expected monthly USD cost of a line under a plan. */
export function monthlyCost(line: WorkloadLine, plan: Plan): number {
  const flags = { cache: plan.cache, batch: plan.batch };
  const mainCost = perRequestCost(plan.main, line, flags);
  const blended = plan.route
    ? (1 - plan.route.share) * mainCost +
      plan.route.share * perRequestCost(plan.route.model, line, flags)
    : mainCost;
  const discounted = plan.committed ? blended * (1 - COMMITTED_DISCOUNT) : blended;
  return discounted * line.requestsPerMonth;
}

/* ------------------------------------------------------------------ */
/* Choosing models                                                     */
/* ------------------------------------------------------------------ */

function byCostThenId(line: WorkloadLine) {
  return (a: ModelPricing, b: ModelPricing): number => {
    const diff = perRequestCost(a, line, { cache: false, batch: false }) -
      perRequestCost(b, line, { cache: false, batch: false });
    return diff !== 0 ? diff : a.id.localeCompare(b.id);
  };
}

/** Every model that meets the line's quality requirement, cheapest first. */
export function qualifyingModels(line: WorkloadLine, models: ModelPricing[]): ModelPricing[] {
  return models
    .filter((m) => meetsRequirement(m, line.taskType, line.quality))
    .sort(byCostThenId(line));
}

/** The top options for a line, for the comparison table on the results page. */
export function topOptions(line: WorkloadLine, models: ModelPricing[], count = 3): ModelPricing[] {
  return qualifyingModels(line, models).slice(0, count);
}

/** Cheapest qualifying model, or the current model if nothing qualifying is cheaper. */
export function chooseDowngrade(
  line: WorkloadLine,
  current: ModelPricing,
  models: ModelPricing[],
): ModelPricing {
  const currentCost = perRequestCost(current, line, { cache: false, batch: false });
  const best = qualifyingModels(line, models)[0];
  if (!best) return current;
  const bestCost = perRequestCost(best, line, { cache: false, batch: false });
  return bestCost < currentCost ? best : current;
}

/* ------------------------------------------------------------------ */
/* Optimisation with lever attribution                                  */
/* ------------------------------------------------------------------ */

export type LeverName = 'downgrade' | 'caching' | 'batch' | 'routing' | 'committed';

export interface LeverStep {
  lever: LeverName;
  monthlyBefore: number;
  monthlyAfter: number;
  /** monthlyBefore - monthlyAfter. Each lever is measured on the cost left by the levers before it. */
  savings: number;
  /** Set when the lever was skipped and why. */
  skippedReason?: string;
}

export interface OptimisationResult {
  line: WorkloadLine;
  current: ModelPricing;
  recommended: ModelPricing;
  baselineMonthly: number;
  optimisedMonthly: number;
  annualSavings: number;
  steps: LeverStep[];
  plan: Plan;
}

/**
 * Apply levers in a fixed order, measuring each against the cost left by the previous step:
 *   1. downgrade to the cheapest qualifying model
 *   2. prompt caching on the recommended model
 *   3. batch pricing on the batchable share
 *   4. routing easy requests to the smallest efficient-tier model
 *   5. Meterline committed capacity, applied to what remains
 *
 * Because each saving is the difference between consecutive costs, the sum of savings
 * equals baseline minus optimised. Nothing is counted twice.
 */
export function optimise(
  line: WorkloadLine,
  models: ModelPricing[],
): OptimisationResult {
  const current = models.find((m) => m.id === line.currentModelId);
  if (!current) {
    throw new Error(`Unknown model "${line.currentModelId}" on line "${line.id}"`);
  }

  const steps: LeverStep[] = [];
  let plan: Plan = { main: current, cache: false, batch: false, route: null, committed: false };
  let cost = monthlyCost(line, plan);
  const baselineMonthly = cost;

  const apply = (lever: LeverName, next: Plan, skippedReason?: string): void => {
    const nextCost = monthlyCost(line, next);
    // A lever that would raise cost is never applied.
    const accept = skippedReason === undefined && nextCost <= cost;
    const finalPlan = accept ? next : plan;
    const finalCost = accept ? nextCost : cost;
    steps.push({
      lever,
      monthlyBefore: cost,
      monthlyAfter: finalCost,
      savings: cost - finalCost,
      ...(accept ? {} : { skippedReason: skippedReason ?? 'would increase cost' }),
    });
    plan = finalPlan;
    cost = finalCost;
  };

  // 1. Downgrade
  const recommended = chooseDowngrade(line, current, models);
  apply(
    'downgrade',
    { ...plan, main: recommended },
    recommended.id === current.id ? 'no cheaper model meets the quality requirement' : undefined,
  );

  // 2. Caching on whichever model is now the main model
  apply(
    'caching',
    { ...plan, cache: true },
    isCacheable(plan.main, line) ? undefined : 'prefix too short or no provider cache pricing',
  );

  // 3. Batch
  apply(
    'batch',
    { ...plan, batch: true },
    line.batchableShare > 0 ? undefined : 'no requests marked as batchable',
  );

  // 4. Routing: easy requests to the cheapest efficient-tier model, only if quality allows it
  const routeTarget = cheapestEfficientBelow(line, plan.main, models);
  const routeShare = ROUTING_EASY_SHARE[line.taskType];
  let routeSkip: string | undefined;
  if (line.quality === 'must_stay_frontier') routeSkip = 'quality requirement is must-stay-frontier';
  else if (!routeTarget) routeSkip = 'no cheaper efficient-tier model';
  apply(
    'routing',
    { ...plan, route: routeTarget ? { model: routeTarget, share: routeShare } : null },
    routeSkip,
  );

  // 5. Meterline committed capacity
  apply('committed', { ...plan, committed: true });

  return {
    line,
    current,
    recommended,
    baselineMonthly,
    optimisedMonthly: cost,
    annualSavings: (baselineMonthly - cost) * 12,
    steps,
    plan,
  };
}

function cheapestEfficientBelow(
  line: WorkloadLine,
  main: ModelPricing,
  models: ModelPricing[],
): ModelPricing | null {
  const mainCost = perRequestCost(main, line, { cache: false, batch: false });
  // Easy requests only go to models that are efficient-tier for this task type.
  const candidates = models
    .filter((m) => m.id !== main.id && tierFor(m, line.taskType) === 'efficient')
    .filter((m) => perRequestCost(m, line, { cache: false, batch: false }) < mainCost)
    .sort(byCostThenId(line));
  return candidates[0] ?? null;
}
