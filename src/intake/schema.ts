import { z } from 'zod';
import { TASK_TYPES } from '../engine/types';
import { CATALOG } from '../data/catalog';

const QUALITY = ['must_stay_frontier', 'good_enough', 'cheapest_that_works'] as const;
const CATALOG_IDS = new Set(CATALOG.map((m) => m.id));

/** Fields the LLM may mark as inferred rather than stated by the user. */
export const FIELD_NAMES = [
  'currentModelId', 'requestsPerMonth', 'avgInputTokens', 'avgOutputTokens',
  'taskType', 'quality', 'repeatedPrefixShare', 'batchableShare',
] as const;

export const LineDraftSchema = z.object({
  id: z.string().min(1).max(40),
  currentModelId: z.string().refine((id) => CATALOG_IDS.has(id), 'unknown model id'),
  requestsPerMonth: z.number().nonnegative().max(1_000_000_000),
  avgInputTokens: z.number().positive().max(1_000_000),
  avgOutputTokens: z.number().nonnegative().max(1_000_000),
  taskType: z.enum(TASK_TYPES),
  quality: z.enum(QUALITY),
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  /** Which fields were inferred rather than stated. Shown to the user for review. */
  inferred: z.array(z.enum(FIELD_NAMES)).max(FIELD_NAMES.length).default([]),
});

export const IntakeDraftSchema = z.object({
  lines: z.array(LineDraftSchema).min(1).max(10),
});

export type LineDraft = z.infer<typeof LineDraftSchema>;
export type IntakeDraft = z.infer<typeof IntakeDraftSchema>;

/** Plain-English descriptions are capped to keep LLM cost bounded. */
export const MAX_INTAKE_CHARS = 2000;
