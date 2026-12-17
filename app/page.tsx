'use client';

import { useEffect, useState } from 'react';
import { CATALOG } from '../src/data/catalog';
import type { LineDraft } from '../src/intake/schema';

type Totals = { baselineMonthly: number; optimisedMonthly: number; annualSavings: number };
interface Step { lever: string; savings: number; skippedReason?: string }
interface LineResult {
  line: { id: string };
  current: { label: string };
  recommended: { label: string };
  baselineMonthly: number;
  optimisedMonthly: number;
  annualSavings: number;
  steps: Step[];
  options: { id: string; label: string; tier: string; inputPerM: number; outputPerM: number }[];
}

const STORAGE_KEY = 'meterline-form-v1';
const TASKS = ['chat', 'classification_extraction', 'summarisation', 'code_generation', 'rag_qa', 'agentic'];
const QUALITY: [string, string][] = [
  ['must_stay_frontier', 'Must stay frontier'],
  ['good_enough', 'Good enough is fine'],
  ['cheapest_that_works', 'Cheapest that works'],
];
const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
const DEFAULT_LINE: LineDraft = {
  id: 'line-1', currentModelId: 'gpt-6.3-astra', requestsPerMonth: 10000, avgInputTokens: 1000,
  avgOutputTokens: 300, taskType: 'chat', quality: 'good_enough', repeatedPrefixShare: 0, batchableShare: 0, inferred: [],
};

export default function Home() {
  const [lines, setLines] = useState<LineDraft[]>([DEFAULT_LINE]);
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<string>('');
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<{ totals: Totals; lines: LineResult[] } | null>(null);

  // Form state persists across reloads.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setLines(JSON.parse(saved) as LineDraft[]);
    } catch { /* storage unavailable: keep the default */ }
  }, []);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(lines)); } catch { /* ignore */ }
  }, [lines]);

  const update = (i: number, patch: Partial<LineDraft>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  async function readDescription() {
    setBusy(true); setStatus('Reading your description…');
    try {
      const res = await fetch('/api/intake', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: description }) });
      const data = await res.json();
      if (data.ok) {
        setLines(data.draft.lines);
        setStatus('Check the values below. Fields marked "inferred" were estimated, so edit any that are wrong.');
      } else {
        setStatus(`${data.reason}. Fill in the form below instead.`);
      }
    } catch {
      setStatus('Could not reach the AI step. Fill in the form below instead.');
    } finally { setBusy(false); }
  }

  async function calculate() {
    setBusy(true); setStatus('Calculating…');
    try {
      const res = await fetch('/api/optimise', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ lines }) });
      const data = await res.json();
      if (!data.ok) { setStatus('Some values are invalid. Check the form.'); setResults(null); return; }
      setResults({ totals: data.totals, lines: data.lines });
      setStatus('');
    } catch {
      setStatus('Could not calculate. Try again.');
    } finally { setBusy(false); }
  }

  return (
    <main>
      <h1>How much could your LLM bill drop?</h1>
      <p className="lead">Describe your workload in plain English, or fill in the form. We compare your models with cheaper options and show the savings from caching, batch pricing, routing and committed capacity.</p>

      <section className="card">
        <label htmlFor="desc">Describe your workload</label>
        <textarea id="desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={2000}
          placeholder="We run a support bot on GPT-6.3 Astra, about 40k chats a month, long system prompt, and a nightly job that tags 200k tickets." />
        <div className="row" style={{ marginTop: 8 }}>
          <button onClick={readDescription} disabled={busy || description.trim().length === 0}>Read my description</button>
          <span className="muted">{description.length}/2000</span>
        </div>
      </section>

      {status && <p role="status" aria-live="polite" className="muted">{status}</p>}

      <h2>Your workload</h2>
      {lines.map((l, i) => (
        <fieldset key={i} className="card" style={{ marginBottom: 12 }}>
          <legend><strong>Line {i + 1}</strong>{l.inferred.length > 0 && <span className="badge">some values inferred</span>}</legend>
          <div className="grid">
            <div>
              <label htmlFor={`m${i}`}>Current model</label>
              <select id={`m${i}`} value={l.currentModelId} onChange={(e) => update(i, { currentModelId: e.target.value, inferred: l.inferred.filter((f) => f !== 'currentModelId') })}>
                {CATALOG.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </div>
            <Num label="Requests per month" id={`r${i}`} value={l.requestsPerMonth} inferred={l.inferred.includes('requestsPerMonth')} onChange={(v) => update(i, { requestsPerMonth: v, inferred: l.inferred.filter((f) => f !== 'requestsPerMonth') })} />
            <Num label="Average input tokens" id={`in${i}`} value={l.avgInputTokens} inferred={l.inferred.includes('avgInputTokens')} onChange={(v) => update(i, { avgInputTokens: v, inferred: l.inferred.filter((f) => f !== 'avgInputTokens') })} />
            <Num label="Average output tokens" id={`out${i}`} value={l.avgOutputTokens} inferred={l.inferred.includes('avgOutputTokens')} onChange={(v) => update(i, { avgOutputTokens: v, inferred: l.inferred.filter((f) => f !== 'avgOutputTokens') })} />
            <div>
              <label htmlFor={`t${i}`}>Task type</label>
              <select id={`t${i}`} value={l.taskType} onChange={(e) => update(i, { taskType: e.target.value as LineDraft['taskType'] })}>
                {TASKS.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor={`q${i}`}>Quality requirement</label>
              <select id={`q${i}`} value={l.quality} onChange={(e) => update(i, { quality: e.target.value as LineDraft['quality'] })}>
                {QUALITY.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
              </select>
            </div>
            <Pct label="Share of input that is a repeated prefix (0–100%)" id={`p${i}`} value={l.repeatedPrefixShare} onChange={(v) => update(i, { repeatedPrefixShare: v })} />
            <Pct label="Share of requests that can wait up to 24 hours (0–100%)" id={`b${i}`} value={l.batchableShare} onChange={(v) => update(i, { batchableShare: v })} />
          </div>
          {lines.length > 1 && <button className="secondary" style={{ marginTop: 8 }} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>Remove line</button>}
        </fieldset>
      ))}
      <div className="row">
        <button className="secondary" onClick={() => setLines((ls) => [...ls, { ...DEFAULT_LINE, id: `line-${ls.length + 1}`, inferred: [] }])} disabled={lines.length >= 10}>Add a line</button>
        <button onClick={calculate} disabled={busy}>Calculate my savings</button>
      </div>

      {results && <Results data={results} />}
    </main>
  );
}

function Num({ label, id, value, onChange, inferred }: { label: string; id: string; value: number; onChange: (v: number) => void; inferred: boolean }) {
  return (
    <div>
      <label htmlFor={id}>{label}{inferred && <span className="badge">inferred</span>}</label>
      <input id={id} type="number" min={0} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </div>
  );
}

function Pct({ label, id, value, onChange }: { label: string; id: string; value: number; onChange: (v: number) => void }) {
  return (
    <div>
      <label htmlFor={id}>{label}</label>
      <input id={id} type="number" min={0} max={100} value={Math.round(value * 100)} onChange={(e) => onChange(Math.min(100, Math.max(0, Number(e.target.value))) / 100)} />
    </div>
  );
}

function Results({ data }: { data: { totals: Totals; lines: LineResult[] } }) {
  const { totals, lines } = data;
  const levers = ['downgrade', 'caching', 'batch', 'routing', 'committed'];
  const leverTotals = levers.map((lv) => ({ lv, v: lines.reduce((a, l) => a + (l.steps.find((s) => s.lever === lv)?.savings ?? 0), 0) }));
  const maxLever = Math.max(1, ...leverTotals.map((x) => x.v));
  const monthlySavings = totals.baselineMonthly - totals.optimisedMonthly;

  return (
    <section aria-labelledby="results">
      <h2 id="results">Your results</h2>
      <div className="grid">
        <div className="card"><div className="muted">Current monthly spend</div><div className="big">{money(totals.baselineMonthly)}</div></div>
        <div className="card"><div className="muted">Optimised monthly spend</div><div className="big">{money(totals.optimisedMonthly)}</div></div>
        <div className="card"><div className="muted">Annual savings</div><div className="big">{money(totals.annualSavings)}</div></div>
      </div>

      {monthlySavings > 1000 && (
        <p className="card" style={{ marginTop: 16 }}>
          At this scale, Meterline&apos;s committed capacity can capture more of these savings. <a href="mailto:hello@meterline.example?subject=Meterline%20savings%20call">Ask for a call</a>. <span className="muted">(Example contact address, to be replaced.)</span>
        </p>
      )}
      {monthlySavings < 50 && (
        <p className="card" style={{ marginTop: 16 }}>
          Your setup is already efficient for these inputs, so we aren&apos;t showing any savings.
        </p>
      )}

      <h2>Where the savings come from</h2>
      <table>
        <tbody>
          {leverTotals.map(({ lv, v }) => (
            <tr key={lv}>
              <td style={{ width: 120 }}>{lv}</td>
              <td><div className="bar" style={{ width: `${(v / maxLever) * 100}%`, minWidth: v > 0 ? 4 : 0 }} /></td>
              <td style={{ width: 110, textAlign: 'right' }}>{money(v)}/mo</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2>Line by line</h2>
      {lines.map((l) => (
        <div key={l.line.id} className="card" style={{ marginBottom: 12 }}>
          <strong>{l.line.id}</strong>: {l.current.label} → {l.recommended.label}
          <p className="muted">Monthly {money(l.baselineMonthly)} → {money(l.optimisedMonthly)} (saves {money(l.baselineMonthly - l.optimisedMonthly)})</p>
          <table>
            <thead><tr><th>Option</th><th>Tier</th><th>Input / output per 1M</th></tr></thead>
            <tbody>{l.options.map((o) => <tr key={o.id}><td>{o.label}</td><td>{o.tier}</td><td>${o.inputPerM} / ${o.outputPerM}</td></tr>)}</tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
