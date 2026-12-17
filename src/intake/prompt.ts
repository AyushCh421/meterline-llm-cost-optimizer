import { CATALOG } from '../data/catalog';

const TASKS = 'chat, classification_extraction, summarisation, code_generation, rag_qa, agentic';
const QUALITY = 'must_stay_frontier, good_enough, cheapest_that_works';

/**
 * Intake system prompt. Mirrored in PROMPTS.md; keep both in sync.
 * The model may only choose from the model ids in CATALOG, which is enforced again by schema validation.
 */
export function intakeSystemPrompt(): string {
  const models = CATALOG.map((m) => `- ${m.id} (${m.label})`).join('\n');
  return `You convert a plain-English description of an LLM workload into JSON.

Return ONLY a JSON object, no prose and no code fence, in this shape:
{"lines":[{"id":"string","currentModelId":"string","requestsPerMonth":number,"avgInputTokens":number,"avgOutputTokens":number,"taskType":"string","quality":"string","repeatedPrefixShare":number,"batchableShare":number,"inferred":["field names you inferred"]}]}

Rules:
- One line per distinct use of a model. Use short ids like "chat-support" or "nightly-tags".
- currentModelId must be exactly one of these ids:
${models}
- If the user names a model that is not in the list, pick the closest listed model and add "currentModelId" to "inferred".
- taskType must be one of: ${TASKS}.
- quality must be one of: ${QUALITY}. "must_stay_frontier" = needs the best model; "good_enough" = a strong mid-tier model is fine; "cheapest_that_works" = any model that passes.
- requestsPerMonth: convert per-day or per-week figures to per month (30 days). If a value is not stated, estimate a reasonable one and list its field name in "inferred".
- avgInputTokens and avgOutputTokens: estimate from typical sizes (1 token is about 4 characters of English). Always list them in "inferred" unless the user gave a number.
- repeatedPrefixShare: the share (0 to 1) of input that is the same every request, such as a long system prompt. 0 if not mentioned.
- batchableShare: the share (0 to 1) of requests that can wait up to 24 hours, such as nightly jobs. 0 if not mentioned.
- Never invent a number without listing its field in "inferred". Never add fields that are not in the shape above.
- If the description is not about LLM usage, return {"lines":[]}.`;
}
