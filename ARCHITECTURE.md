# Architecture

## System diagram

```mermaid
flowchart LR
  U[Visitor] -->|plain English| UI[Next.js page]
  U -->|structured form| UI
  UI -->|POST /api/intake| IN[Intake route]
  IN -->|rate limit, length cap, spend cap| LIM[(in-memory limits)]
  IN -->|system prompt + text| LLM[Gemini 3.1 Flash-Lite (free tier)]
  LLM -->|JSON| VAL[Zod schema validation]
  VAL -->|valid draft| UI
  VAL -->|invalid or timeout| FB[Manual form fallback]
  UI -->|POST /api/optimise| OPT[Optimise route]
  OPT --> ENG[Deterministic cost engine]
  CAT[(Price catalog with sources)] --> ENG
  ENG -->|levers, savings, options| UI
```

## Data flow: plain English to report

1. The visitor types a description, or fills in the form directly.
2. **Intake (LLM, optional).** The server calls Gemini 3.1 Flash-Lite (free tier) with the intake prompt. The reply must be JSON that matches the schema. The server never sends the API key to the browser.
3. **Validation (deterministic).** Zod checks every field. Unknown model ids, out-of-range shares, and unknown enum values are rejected. On any failure the visitor sees the manual form with a reason.
4. **Review.** The extracted values are shown in editable form. Inferred fields are marked.
5. **Calculation (deterministic).** `/api/optimise` runs the engine. It applies the levers in a fixed order and records each saving. No model is involved.
6. **Report.** Totals, per-line recommendation, top three options, and a lever breakdown.

## Why this stack

- **Next.js (App Router) on Vercel.** Server routes keep the API key off the client, and Vercel deploys from GitHub with no configuration.
- **TypeScript.** The engine's correctness depends on types: prices, shares, and levers are easy to mix up.
- **Zod.** One schema is both the runtime validator for LLM output and the type for the rest of the code.
- **Vitest.** Fast, and it runs the same in CI as locally.
- **Plain CSS.** Fewer dependencies to explain. Tailwind can be added later if it speeds up the visual polish.
- **No database yet.** The lead capture and saved reports are not built. Supabase is the planned store.

## How LLM cost and latency stay bounded

- **Input cap:** 2,000 characters per description, which bounds the input tokens per call.
- **Output cap:** `max_tokens` is 1,024.
- **Timeout:** the intake call is aborted after 8 seconds, then falls back to the form.
- **Per-IP rate limit:** 5 requests per minute and 30 per day.
- **Daily spend cap:** estimated LLM spend is tracked from real token usage. Calls stop once it reaches the cap, which defaults to $3 and must stay at or below $5.
- **Maximum cost per call:** about $0.002 at Gemini 3.1 Flash-Lite's list price (about 500 input tokens plus the 1,024-token output cap). On the free tier the real cost is $0.

**Limitation:** these counters live in memory, so on serverless each instance has its own. Before launch they must move to a shared store, so the cap holds across all instances.

## What I'd change for 10,000 reports a day

- Move rate limits and the spend cap to a shared store such as Upstash Redis, with atomic counters.
- Cache intake results by a hash of the normalised description. Many visitors paste the same example.
- Store reports in a database and serve the shareable pages from a CDN, with the Open Graph image generated once and cached.
- Run the optimiser behind a queue if the catalog grows large enough to slow the request path.
- Add monitoring on spend per day, error rate on intake, and the share of intakes that fall back.
