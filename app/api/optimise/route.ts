import { NextResponse } from 'next/server';
import { optimise, topOptions, type WorkloadLine } from '../../../src/engine';
import { CATALOG } from '../../../src/data/catalog';
import { LineDraftSchema } from '../../../src/intake/schema';
import { z } from 'zod';

export const runtime = 'nodejs';

const Body = z.object({ lines: z.array(LineDraftSchema).min(1).max(10) });

/** Deterministic cost engine. No LLM is used here. */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: 'Invalid workload', issues: parsed.error.issues }, { status: 400 });
  }
  const lines = parsed.data.lines.map((line) => stripInferred(line) as WorkloadLine);
  const results = lines.map((line) => ({
    ...optimise(line, CATALOG),
    options: topOptions(line, CATALOG).map((m) => ({ id: m.id, label: m.label, tier: m.tier, inputPerM: m.inputPerM, outputPerM: m.outputPerM })),
  }));
  const baseline = results.reduce((a, r) => a + r.baselineMonthly, 0);
  const optimised = results.reduce((a, r) => a + r.optimisedMonthly, 0);
  return NextResponse.json({
    ok: true,
    totals: { baselineMonthly: baseline, optimisedMonthly: optimised, annualSavings: (baseline - optimised) * 12 },
    lines: results,
  });
}

function stripInferred(line: z.infer<typeof LineDraftSchema>): Omit<typeof line, 'inferred'> {
  const { inferred: _inferred, ...rest } = line;
  return rest;
}
