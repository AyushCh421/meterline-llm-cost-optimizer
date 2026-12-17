import type { LlmCall } from './parse';

/**
 * Server-only. Calls Google's Gemini API for the plain-English intake.
 * The free tier is used by default. On the free tier, Google may use prompts to improve its products,
 * so the FAQ must say that visitor descriptions are sent to Google.
 */
export const INTAKE_MODEL = 'gemini-3.1-flash-lite';

/** USD per 1M tokens at paid list price, from PRICING_SOURCES.md. Used only for the spend cap estimate. */
export const INTAKE_LIST_PRICE = { inputPerM: 0.25, outputPerM: 1.5 } as const;

export interface CallUsage {
  inputTokens: number;
  outputTokens: number;
}

interface GeminiResponse {
  candidates?: { content?: { parts?: { text?: string }[] } }[];
  usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
}

/** Pulls the text and token usage out of a Gemini response. Returns empty text if none is present. */
export function parseGeminiResponse(body: GeminiResponse): { text: string; usage: CallUsage } {
  const parts = body.candidates?.[0]?.content?.parts ?? [];
  return {
    text: parts.map((p) => p.text ?? '').join(''),
    usage: {
      inputTokens: body.usageMetadata?.promptTokenCount ?? 0,
      outputTokens: body.usageMetadata?.candidatesTokenCount ?? 0,
    },
  };
}

export async function callGemini(
  system: string,
  user: string,
  signal: AbortSignal,
  apiKey: string = process.env.GEMINI_API_KEY ?? '',
): Promise<{ text: string; usage: CallUsage }> {
  if (!apiKey) throw new Error('GEMINI_API_KEY is not set');
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${INTAKE_MODEL}:generateContent`,
    {
      method: 'POST',
      signal,
      headers: { 'content-type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 1024, temperature: 0 },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini returned HTTP ${res.status}`);
  return parseGeminiResponse((await res.json()) as GeminiResponse);
}

/** Estimated USD cost of one intake call at list price. Recorded even on the free tier, so the cap still protects if billing is enabled later. */
export function intakeCostUsd(usage: CallUsage): number {
  return (usage.inputTokens * INTAKE_LIST_PRICE.inputPerM + usage.outputTokens * INTAKE_LIST_PRICE.outputPerM) / 1_000_000;
}

/** Adapter so parseIntake can use Gemini with a usage callback for the spend cap. */
export function makeLlmCall(onUsage: (usd: number) => void, apiKey?: string): LlmCall {
  return async (system, user, signal) => {
    const { text, usage } = await callGemini(system, user, signal, apiKey);
    onUsage(intakeCostUsd(usage));
    return text;
  };
}
