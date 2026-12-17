import type { LlmCall } from './parse';
import { CATALOG } from '../data/catalog';

/** Server-only. Reads the key from the environment and never sends it to the browser. */
export const INTAKE_MODEL = 'claude-haiku-5-5';

/** USD per 1M tokens for the intake model, from PRICING_SOURCES.md. */
export const INTAKE_PRICE = { inputPerM: 0.1, outputPerM: 0.5 } as const;

export interface CallUsage {
  inputTokens: number;
  outputTokens: number;
}

/** Calls the Anthropic Messages API. Returns the text and the token usage for spend tracking. */
export async function callAnthropic(
  system: string,
  user: string,
  signal: AbortSignal,
  apiKey: string = process.env.ANTHROPIC_API_KEY ?? '',
): Promise<{ text: string; usage: CallUsage }> {
  if (!apiKey) throw new Error('ANTHROPIC_API_KEY is not set');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: INTAKE_MODEL,
      max_tokens: 1024,
      system,
      messages: [{ role: 'user', content: user }],
    }),
  });
  if (!res.ok) throw new Error(`Anthropic returned HTTP ${res.status}`);
  const body = (await res.json()) as {
    content: { type: string; text?: string }[];
    usage: { input_tokens: number; output_tokens: number };
  };
  const text = body.content.filter((c) => c.type === 'text').map((c) => c.text ?? '').join('');
  return {
    text,
    usage: { inputTokens: body.usage.input_tokens, outputTokens: body.usage.output_tokens },
  };
}

/** Estimated USD cost of one intake call, from real token usage. */
export function intakeCostUsd(usage: CallUsage): number {
  return (usage.inputTokens * INTAKE_PRICE.inputPerM + usage.outputTokens * INTAKE_PRICE.outputPerM) / 1_000_000;
}

export const CATALOG_IDS_FOR_PROMPT = CATALOG.map((m) => m.id).join(', ');

/** Adapter so parseIntake can use Anthropic with a usage side-channel for the spend cap. */
export function makeLlmCall(onUsage: (usd: number) => void, apiKey?: string): LlmCall {
  return async (system, user, signal) => {
    const { text, usage } = await callAnthropic(system, user, signal, apiKey);
    onUsage(intakeCostUsd(usage));
    return text;
  };
}
