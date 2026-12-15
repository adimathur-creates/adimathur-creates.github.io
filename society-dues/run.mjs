// Runs the simulated society end to end and writes out/report.json for the page.
import { writeFileSync, mkdirSync } from 'node:fs';
import { buildSociety, CHARGES } from './lib/society.mjs';
import { buildBank } from './lib/bank.mjs';
import { reconcile, whatIf } from './lib/recon.mjs';

const society = buildSociety(20261215);
const bank = buildBank(society, 77);
const cfg = { rate: 0.21, graceDays: 10, asOf: '2026-12-15' };
const r = reconcile({ flats: society.flats, invoices: society.invoices, appBatches: bank.appBatches, bankLines: bank.lines, cfg });

const scenarios = [
  { rate: 0.12, graceDays: 15 },
  { rate: 0.18, graceDays: 15 },
  { rate: 0.21, graceDays: 10 },
  { rate: 0.24, graceDays: 5 },
].map((s) => ({ ...s, ...whatIf(r.interestRows, { ...s, asOf: cfg.asOf }) }));

const rates = [0.12, 0.18, 0.21, 0.24];
const graces = [5, 10, 15];
const matrix = rates.map((rate) => ({ rate, cells: graces.map((graceDays) => ({ graceDays, ...whatIf(r.interestRows, { rate, graceDays, asOf: cfg.asOf }) })) }));

const out = {
  meta: { society: society.meta.society, asOf: cfg.asOf, seed: society.meta.seed, charges: CHARGES, config: cfg, simulated: true },
  totals: r.totals,
  matchStats: r.matchStats,
  buckets: r.buckets,
  settlements: r.settlements,
  suspense: r.suspense,
  overpayments: r.overpayments,
  defaulters: r.defaulters,
  findings: r.findings,
  scenarios,
  rates,
  graces,
  matrix,
  flatRows: r.flatRows,
  interestRows: r.interestRows,
};
mkdirSync('out', { recursive: true });
writeFileSync('out/report.json', JSON.stringify(out));

const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
console.log('--- totals');
for (const [k, v] of Object.entries(r.totals)) console.log(k.padEnd(20), typeof v === 'number' ? (k.toLowerCase().includes('pct') ? v : inr(v)) : v);
console.log('--- match', r.matchStats);
console.log('--- buckets', Object.fromEntries(Object.entries(r.buckets).map(([k, v]) => [k, inr(v)])));
console.log('--- suspense', r.suspense.map((s) => `${s.date} ${s.amount} ${s.reason}`));
console.log('--- overpay', r.overpayments.map((o) => `${o.flatId} ${o.resident} excess ${inr(o.excess)}`));
console.log('--- findings', r.findings);
console.log('--- scenarios', scenarios.map((s) => `${s.rate * 100}%/${s.graceDays}d -> ${inr(s.total)} across ${s.flats} flats`));
console.log('--- settlement rows', r.settlements.length, 'fee', inr(r.totals.feeUnbooked));
console.log('--- matrix', matrix.map((m) => `${m.rate * 100}%: ` + m.cells.map((c) => `${c.graceDays}d=${inr(c.total)}/${c.flats}`).join(' ')));
console.log('--- top defaulters', r.defaulters.slice(0, 3).map((d) => `${d.flatId} ${inr(d.outstandingDue)} age ${d.ageDays}d`));
