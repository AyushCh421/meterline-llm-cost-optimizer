# Tests

Run all tests with `npm test`. Run the full check with `npm run lint && npm run typecheck && npm test && npm run build`.

| File | What it covers | Count |
|---|---|---|
| `tests/engine.test.ts` | Per-request cost from published prices; downgrade to the cheapest qualifying model; must-stay-frontier never downgrades; caching credited when the prefix is long enough; caching **not** credited to a model the downgrade replaced; caching skipped below the 1,024-token minimum; batch applies only to the batchable share; routing sends easy requests to an efficient-tier model; committed capacity applied to what remains; **no double-counting** (step savings sum exactly to baseline minus optimised); annualisation; top options ranking; unknown model throws | 13 |
| `tests/catalog.test.ts` | Unique ids; every model has an https source URL and a check date; positive prices and sane cache and batch values; all six required providers are present | 4 |
| `tests/intake.test.ts` | Valid draft accepted; unknown model id rejected; out-of-range shares and negative volumes rejected; invalid task type and quality rejected; falls back on invalid JSON, on schema failure, on a thrown error, and on timeout (without waiting for the model); empty and over-length input rejected before any LLM call; Markdown code fence stripped; per-IP rate limit; daily spend cap stops calls and resets the next UTC day | 12 |

**Total: 29 automated tests.** The brief requires at least 8, including at least 5 on the cost engine and at least 2 on LLM output validation. Both are met: 13 engine tests and 10 intake validation and fallback tests.

CI (`.github/workflows/ci.yml`) runs lint, type-check, tests and build on every push to `main`.
