import { NextResponse } from 'next/server';
import { parseIntake } from '../../../src/intake/parse';
import { makeLlmCall } from '../../../src/intake/anthropic';
import { intakeSystemPrompt } from '../../../src/intake/prompt';
import { checkIp, checkSpend, recordSpend } from '../../../src/server/limits';
import { MAX_INTAKE_CHARS } from '../../../src/intake/schema';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown';
  const ipCheck = checkIp(ip);
  if (!ipCheck.ok) {
    return NextResponse.json(
      { ok: false, fallback: true, reason: 'Too many requests. Use the manual form or try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(ipCheck.retryAfterSec) } },
    );
  }
  const spendCheck = checkSpend();
  if (!spendCheck.ok) {
    return NextResponse.json(
      { ok: false, fallback: true, reason: 'The AI step is paused for today. Use the manual form to continue.' },
      { status: 503 },
    );
  }

  let text = '';
  try {
    const body = (await req.json()) as { text?: unknown };
    text = typeof body.text === 'string' ? body.text : '';
  } catch {
    return NextResponse.json({ ok: false, fallback: true, reason: 'Invalid request.' }, { status: 400 });
  }
  if (text.length > MAX_INTAKE_CHARS) {
    return NextResponse.json({ ok: false, fallback: true, reason: `Keep it under ${MAX_INTAKE_CHARS} characters.` }, { status: 413 });
  }

  const result = await parseIntake(text, intakeSystemPrompt(), makeLlmCall((usd) => recordSpend(usd)));
  return NextResponse.json(result, { status: 200 });
}
