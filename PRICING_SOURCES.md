# Pricing sources

All prices are USD per 1M tokens, standard (non-priority, non-flex) tier, as listed on the official page. Checked **2026-12-17** unless noted.

## OpenAI
- gpt-6.3-astra: input $8.00, cached input $0.40, output $40.00, batch input/cached/output $4.00 / $0.20 / $20.00 — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- gpt-6.1-terra: input $1.00, cached input $0.05, output $5.00, batch $0.50 / $0.025 / $2.50 — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- gpt-6-luna: input $0.10, cached input $0.01, output $0.50, batch $0.05 / $0.005 / $0.25 — https://developers.openai.com/api/docs/pricing — checked 2026-12-17
- Caching: no write premium, so cache write is modelled at the input price.

## Anthropic
- claude-fable-5-2: input $8, output $40, 5-minute cache write $10, cache hit $0.20, batch $4 / $20 — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- claude-opus-5-5: input $4, output $20, 5-minute cache write $5, cache hit $0.20, batch $2 / $10 — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- claude-sonnet-5-5: input $2, output $10, 5-minute cache write $2.50, cache hit $0.10, batch $1 / $5 — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- claude-haiku-5-5 (prompts up to 100,000 tokens): input $0.10, output $0.50, 5-minute cache write $0.125, cache hit $0.01, batch $0.05 / $0.25 — https://platform.claude.com/docs/en/about-claude/pricing — checked 2026-12-17
- **Not modelled:** Haiku 5.5 prompts over 100,000 tokens cost $0.50 / $2.50. The engine has a single price per model, so Haiku lines over 100k-token prompts are understated. Flagged for the UI.
- **Not modelled:** the 1-hour cache write rate. The engine uses the 5-minute write rate.
- **Note:** the page lists display names only. The API strings `claude-fable-5-2`, `claude-opus-5-5`, `claude-sonnet-5-5` and `claude-haiku-5-5` come from Anthropic's model list, not from this page.

## Google Gemini
- gemini-3.1-pro-preview (≤200k-token prompts): input $2.00, cache read $0.20, output $12.00, batch $1.00 / $6.00 — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17. **Preview model.**
- gemini-3.5-flash: input $1.50, cache read $0.15, output $9.00, batch $0.75 / $4.50 — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- gemini-3.1-flash-lite (text/image/video): input $0.25, cache read $0.025, output $1.50, batch $0.125 / $0.75 — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-17
- **Not modelled:** context-cache storage, billed per hour ($1.00 per 1M tokens per hour for most models). Caching savings above are therefore slightly overstated for workloads with a long-lived cache.
- **Not modelled:** prompts over 200k tokens on Pro, which cost more.

## Mistral
- mistral-large-4-0: input $0.70, cached input $0.07, output $2.10, batch 50% off — https://docs.mistral.ai/inference/pricing — checked 2026-12-17
- **CONFLICT:** https://mistral.ai/pricing lists Mistral Large at $0.50 input / $1.50 output. I used the API docs page because it is the API price list. Re-check before submission and cite whichever is the official source.
- mistral-small-4-0-26-03: input $0.15, output $0.60 — https://docs.mistral.ai/inference/pricing — checked 2026-12-17. No cache price listed.
- ministral-3-3b-25-12: input $0.10, output $0.10 — https://docs.mistral.ai/inference/pricing — checked 2026-12-17. No cache price listed.
- **Note:** the page gives model names as URL slugs, not confirmed API ids. Confirm the API ids before shipping.

## DeepSeek
- deepseek-v4-pro (peak hours): input cache-miss $1.32, cache hit $0.044, output $3.96 — https://api-docs.deepseek.com/quick_start/pricing — retrieved 2026-12-16, checked 2026-12-17. Off-peak is half: $0.66 / $1.98.
- deepseek-flash (peak hours): input cache-miss $0.30, cache hit $0.006, output $1.20 — same page. Off-peak is half.
- **Note:** peak hours are 01:00–04:00 and 06:00–10:00 UTC on weekdays. The engine uses peak rates, which are the conservative figures.
- **Note:** DeepSeek lists no batch price, so batch is modelled as no discount.

## Groq (open-weight models)
- openai/gpt-oss-120b: input $0.33, output $0.71 — https://groq.com/pricing — checked 2026-12-17
- openai/gpt-oss-20b: input $0.17, output $0.36 — https://groq.com/pricing — checked 2026-12-17. **Not explicitly labelled on the page.** It appeared in the model listing without a separate heading. Re-check before submission.
- **Note:** the page lists Llama models only as "contact sales", so the brief's Llama example is not priced here. gpt-oss is an open-weight model served by a hosted provider, which meets the requirement.
- Groq batch and cache prices are not on the page, so both are modelled as unavailable.

## Intake model (used for the plain-English step)
- gemini-3.1-flash-lite (free tier): free of charge per https://ai.google.dev/gemini-api/docs/pricing. Paid list price used only for the spend-cap estimate: input $0.25, output $1.50 per 1M tokens — checked 2026-12-17.
- **Free-tier data use:** Google may use prompts sent on the free tier to improve its products. Visitor descriptions are sent to Google, so the FAQ must say so.
- **Free-tier rate limits:** not published on the docs pages. Check them in Google AI Studio at https://aistudio.google.com/rate-limit before launch.
