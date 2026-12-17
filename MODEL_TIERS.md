# Model quality tiers

**Status: DRAFT. Not yet defensible.** The tier placements in `src/data/catalog.ts` are my own judgement. Each placement must be backed by a public benchmark or provider documentation link before submission, and that has not been done yet. The brief says "Model X is better" is not a reason, so until the links are added, the recommendations are not ready to show.

## How tiers are used

Three tiers, ordered: `efficient` < `strong` < `frontier`.

| User's quality answer | Models allowed |
|---|---|
| Must stay frontier | frontier only |
| Good enough is fine | strong or frontier |
| Cheapest that works | any tier |

Routing sends easy requests only to models in the `efficient` tier for that task type.

## Draft placements

| Model | Provider | Draft tier | Source needed |
|---|---|---|---|
| gpt-6.3-astra | OpenAI | frontier | benchmark or model card link |
| claude-fable-5-2 | Anthropic | frontier | benchmark or model card link |
| claude-opus-5-5 | Anthropic | frontier | benchmark or model card link |
| gemini-3.1-pro-preview | Google | frontier | benchmark or model card link. Preview model. |
| gpt-6.1-terra | OpenAI | strong | benchmark or model card link |
| claude-sonnet-5-5 | Anthropic | strong | benchmark or model card link |
| gemini-3.5-flash | Google | strong | benchmark or model card link |
| mistral-large-4-0 | Mistral | strong | benchmark or model card link |
| deepseek-v4-pro | DeepSeek | strong | benchmark or model card link |
| openai/gpt-oss-120b | Groq | strong | benchmark or model card link |
| gpt-6-luna | OpenAI | efficient | benchmark or model card link |
| claude-haiku-5-5 | Anthropic | efficient | benchmark or model card link |
| gemini-3.1-flash-lite | Google | efficient | benchmark or model card link |
| mistral-small-4-0-26-03 | Mistral | efficient | benchmark or model card link |
| ministral-3-3b-25-12 | Mistral | efficient | benchmark or model card link |
| deepseek-flash | DeepSeek | efficient | benchmark or model card link |
| openai/gpt-oss-20b | Groq | efficient | benchmark or model card link |

## Known problems

- **No per-task benchmarks yet.** The catalog has one tier per model. The brief asks for tiers per task type, and the code supports overrides, but none are set. Classification and chat probably need different tiers than agentic work.
- **Groq's gpt-oss-120b is placed as "strong" with no evidence.** It currently wins the downgrade for "good enough" chat workloads, so the headline recommendation rests on an unsourced placement.
- **Judgement areas:** where I had to choose between two models' tiers without a benchmark, I chose the lower tier, so the tool never recommends a model I can't back up. This is flagged in the results UI as "estimated tier".

## Sources to add before submission

Use public, dated leaderboards or model cards. Examples: Artificial Analysis, LMArena, provider model cards, and provider benchmark tables. Record the URL and the date checked against each row above.
