import { IntakeDraftSchema, type IntakeDraft, MAX_INTAKE_CHARS } from './schema';

/** Calls an LLM with a system prompt and user text, returning its raw text output. */
export type LlmCall = (system: string, user: string, signal: AbortSignal) => Promise<string>;

export type IntakeResult =
  | { ok: true; draft: IntakeDraft }
  | { ok: false; fallback: true; reason: string };

export const INTAKE_TIMEOUT_MS = 8000;

/**
 * Turns a plain-English workload description into structured lines.
 * Never throws: every failure returns { ok: false, fallback: true } so the UI can show the manual form.
 */
export async function parseIntake(
  text: string,
  system: string,
  call: LlmCall,
  timeoutMs = INTAKE_TIMEOUT_MS,
): Promise<IntakeResult> {
  const trimmed = text.trim();
  if (trimmed.length === 0) return fail('empty description');
  if (trimmed.length > MAX_INTAKE_CHARS) return fail(`description longer than ${MAX_INTAKE_CHARS} characters`);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let raw: string;
  try {
    raw = await call(system, trimmed, controller.signal);
  } catch {
    return fail('the AI step timed out or failed');
  } finally {
    clearTimeout(timer);
  }

  let json: unknown;
  try {
    json = JSON.parse(extractJson(raw));
  } catch {
    return fail('the AI step returned text that is not JSON');
  }

  const parsed = IntakeDraftSchema.safeParse(json);
  if (!parsed.success) return fail('the AI step returned data that failed validation');
  return { ok: true, draft: parsed.data };
}

/** Strips a Markdown code fence if the model added one. */
export function extractJson(raw: string): string {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  return (fenced?.[1] ?? raw).trim();
}

function fail(reason: string): IntakeResult {
  return { ok: false, fallback: true, reason };
}
