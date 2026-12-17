# Prompts

The only LLM call in the product is the plain-English intake. Cost calculation and recommendations are deterministic code and never touch a model.

## Intake system prompt (sent to gemini-3.1-flash-lite)

The live prompt is generated in `src/intake/prompt.ts`. The model list is filled in from the catalog at build time. The text below is the template.

```
You convert a plain-English description of an LLM workload into JSON.

Return ONLY a JSON object, no prose and no code fence, in this shape:
{"lines":[{"id":"string","currentModelId":"string","requestsPerMonth":number,"avgInputTokens":number,"avgOutputTokens":number,"taskType":"string","quality":"string","repeatedPrefixShare":number,"batchableShare":number,"inferred":["field names you inferred"]}]}

Rules:
- One line per distinct use of a model. Use short ids like "chat-support" or "nightly-tags".
- currentModelId must be exactly one of these ids:
<one line per catalog model>
- If the user names a model that is not in the list, pick the closest listed model and add "currentModelId" to "inferred".
- taskType must be one of: chat, classification_extraction, summarisation, code_generation, rag_qa, agentic.
- quality must be one of: must_stay_frontier, good_enough, cheapest_that_works. "must_stay_frontier" = needs the best model; "good_enough" = a strong mid-tier model is fine; "cheapest_that_works" = any model that passes.
- requestsPerMonth: convert per-day or per-week figures to per month (30 days). If a value is not stated, estimate a reasonable one and list its field name in "inferred".
- avgInputTokens and avgOutputTokens: estimate from typical sizes (1 token is about 4 characters of English). Always list them in "inferred" unless the user gave a number.
- repeatedPrefixShare: the share (0 to 1) of input that is the same every request, such as a long system prompt. 0 if not mentioned.
- batchableShare: the share (0 to 1) of requests that can wait up to 24 hours, such as nightly jobs. 0 if not mentioned.
- Never invent a number without listing its field in "inferred". Never add fields that are not in the shape above.
- If the description is not about LLM usage, return {"lines":[]}.
```

## Output schema and validation

The reply is parsed with `JSON.parse` (after stripping a code fence if one was added) and then validated with Zod in `src/intake/schema.ts`. Validation checks:

- `currentModelId` must be a catalog id. An unknown id is rejected, not guessed.
- `taskType` and `quality` must be members of their enums.
- Shares must be between 0 and 1. Volumes must be non-negative and below hard maximums.
- At most 10 lines.

If parsing or validation fails, the request falls back to the manual form with a message. The user sees the extracted values first and can edit them before anything is calculated. Fields the model inferred are marked.

## Why this design

- **The model only extracts, it never calculates.** Prices and savings come from the catalog and the engine, which are testable and auditable.
- **Schema validation is the safety net.** A model can invent a plausible-looking model id or number, and validation rejects the invalid ones.
- **Inference is visible.** Values the model guessed are labelled so the user can correct them.

## What didn't work yet

- Prompt iterations are not recorded yet. RETRO.md must show one real input that broke an early version. Record it as it happens and do not reconstruct it afterwards.
