# Meterline LLM Cost Optimizer

A free tool that shows how much an LLM API bill could drop. Describe your workload in plain English or fill in the form. You get the cheaper models that meet your quality need, the caching, batch and routing savings, and an estimated monthly and annual figure. It's built for engineers and founders who pick one model at launch and never revisit it.

**Status: in progress.** Built so far: the cost engine, the price catalog, the plain-English intake with fallback, the results page, and abuse limits. Not yet built: saved and shareable reports, lead capture, the Open Graph image, and transactional email.

- Deployed URL: _to add after deployment_
- Demo video: _to add_

## Screenshots

_Add three screenshots after the UI is finished: the intake, the results headline, and the line-by-line options._

## Quick start

Requirements: Node 22 or later.

```bash
npm install
cp .env.example .env.local   # then add your GEMINI_API_KEY
npm run dev                  # http://localhost:3000
```

Without `GEMINI_API_KEY`, the plain-English intake falls back to the manual form, and the rest of the tool still works.

### Checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
```

### Deploy (Vercel)

1. Push the repo to GitHub.
2. In Vercel, choose "Add New Project", import the repo, and accept the Next.js defaults.
3. Under Environment Variables, add `GEMINI_API_KEY` and `DAILY_SPEND_CAP_USD` (use 3).
4. Deploy, then check the URL loads.

### Environment variables

| Name | Required | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | For plain-English intake | Server-only key for Gemini 3.1 Flash-Lite (free tier). Never sent to the browser. |
| `DAILY_SPEND_CAP_USD` | No (default 3) | Hard daily ceiling on estimated LLM spend. Keep at or below 5. |

## Decisions

1. **The LLM only extracts; it never calculates.** Prices and savings come from the catalog and deterministic code, so they can be tested and checked. The model's only job is to turn text into structured lines, and it is validated afterwards.
2. **Levers apply in a fixed order, each measured against the cost left by the previous step.** Savings add up exactly, so nothing is double-counted. Caching is never credited to a model the downgrade already replaced.
3. **Every price comes from an official pricing page, recorded with its check date.** Where two official sources disagree (Mistral Large 4), I use the API page and flag the conflict.
4. **Abuse protection is layered.** A per-IP rate limit, an input length cap, a timeout, and a daily spend cap. The spend cap is tracked from real token usage.
5. **Limits are in memory for now.** This is simple and honest, but it isn't a global limit on serverless. The fix (a shared store) is written down in ARCHITECTURE.md, not hidden.

## Licence

All rights reserved for now. The author will decide the licence before public release.
