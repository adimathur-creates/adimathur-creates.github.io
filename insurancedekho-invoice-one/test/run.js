// node test/run.js  — scores the engine against the injected labels it never sees,
// checks the early-warning dates, and writes results/ for the page.
'use strict';
const fs = require('fs'), path = require('path');
const D = require('../src/data'), R = require('../src/recon'), W = require('../src/watch'), Lm = require('../src/layout');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

const book = D.generate();
// The engine gets our bookings without any hidden fields.
const visible = { ...book, policies: book.policies.map(({ _endorsedOd, cancelledAtInsurer, ...p }) => p) };
const { rows, orphans } = R.reconcile(visible, D.INSURERS);

const expectMap = { CLEAN: 'MATCHED', LATE: 'MATCHED_LATE', DUPLICATE: 'OVERPAID_DUPLICATE', SHORT_BASE: 'SHORT_BASE', TYPO: 'PROBABLE_MATCH', CANCELLED: 'REVERSED', WRONG_CODE: 'MISSING_FROM_STATEMENT', SHORT_RATE: 'SHORT_RATE_OLD_CARD', UNPAID: 'UNPAID_NO_ADVICE' };
const conf = {};
let right = 0;
for (const r of rows) { const t = book.truth[r.id]; const k = t + ' -> ' + r.status; conf[k] = (conf[k] || 0) + 1; if (expectMap[t] === r.status) right++; }
ok(rows.length === book.policies.length, `every policy gets one status (${rows.length})`);
ok(orphans.length === 0, `no insurer line left unexplained (${orphans.length})`);
ok(right === rows.length, `status matches the hidden label on ${right} of ${rows.length}`);
ok(rows.every(r => R.STATUS[r.status]), 'every status has an owner and a next step');

// Robustness: a second seed the rules were not tuned on.
const book2 = D.generate(7);
const v2 = { ...book2, policies: book2.policies.map(({ _endorsedOd, cancelledAtInsurer, ...p }) => p) };
const r2 = R.reconcile(v2, D.INSURERS).rows;
const right2 = r2.filter(r => expectMap[book2.truth[r.id]] === r.status).length;
ok(right2 / r2.length > 0.99, `second seed: ${right2} of ${r2.length} right`);
const wrong2 = {}; r2.filter(r => expectMap[book2.truth[r.id]] !== r.status).forEach(r => { const k = book2.truth[r.id] + ' -> ' + r.status; wrong2[k] = (wrong2[k] || 0) + 1; });

// Early warning.
const w = W.run(visible, D.INSURERS);
ok(w.first.C && w.first.C.S1 && w.first.C.S1.openInv <= 1, `C: silent insurer raised at ${w.first.C.S1.date} with ${w.first.C.S1.openInv} invoice open`);
ok(w.asis.C && w.asis.C.openInv >= 4, `C: monthly total view raises it at ${w.asis.C.date} with ${w.asis.C.openInv} invoices open`);
ok(w.first.B && w.first.B.S2, `B: old rate card raised at ${w.first.B.S2.date}`);
ok(!w.asis.B, 'B: monthly total view never raises the old rate card');
ok(!w.first.A || Object.keys(w.first.A).length === 0, 'A: clean insurer raises nothing (no false alarm)');

// Layout mapper.
const m1 = Lm.proposeMapping(['Pol No', 'Issued On', 'Gross Premium', 'Comm %', 'Comm Amount', 'Branch']);
ok(!m1.needsPerson && m1.map.brokerage === 'Comm Amount', 'layout: known synonyms map without a person');
const m2 = Lm.proposeMapping(['Policy Number', 'Risk Start Date', 'OD Premium', 'Net Premium', 'Brokerage', 'GST']);
ok(m2.needsPerson && m2.unsure.some(u => u.field === 'premium'), 'layout: two premium columns go to a person, not a guess');

// Results for the page.
const byStatus = {}; rows.forEach(r => { const s = byStatus[r.status] = byStatus[r.status] || { lines: 0, gap: 0 }; s.lines++; s.gap += r.gap; });
const perIns = {};
for (const k of Object.keys(D.INSURERS)) {
  const rs = rows.filter(r => r.insurer === k);
  const billed = book.invoices.filter(i => i.insurer === k).reduce((s, i) => s + i.brokerage, 0);
  perIns[k] = { billed: Math.round(billed), owed: Math.round(rs.reduce((s, r) => s + R.owed(r), 0)), ours: Math.round(rs.filter(r => ['REVERSED', 'SHORT_BASE'].includes(r.status)).reduce((s, r) => s + r.gap, 0)), overpaid: Math.round(-rs.filter(r => r.status === 'OVERPAID_DUPLICATE').reduce((s, r) => s + r.gap, 0)) };
}
// Work for a person: every exception line, except unpaid and old-card lines, which are claimed per insurer-month.
const perLine = rows.filter(r => !['MATCHED', 'MATCHED_LATE', 'UNPAID_NO_ADVICE', 'SHORT_RATE_OLD_CARD'].includes(r.status)).length;
const perBatch = new Set(rows.filter(r => ['UNPAID_NO_ADVICE', 'SHORT_RATE_OLD_CARD'].includes(r.status)).map(r => r.insurer + r.month)).size;
const MIN_MANUAL = 1.5, MIN_EXC = 6, MIN_BATCH = 30; // my assumptions
const hours = { manual: rows.length * MIN_MANUAL / 60, exceptions: (perLine * MIN_EXC + perBatch * MIN_BATCH) / 60, perLine, perBatch, lines: rows.length, MIN_MANUAL, MIN_EXC, MIN_BATCH };

// Claim packs: one file per insurer that owes us, policy by policy, with the evidence.
const csv = a => a.map(x => x.map(v => /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v).join(',')).join('\n');
for (const k of ['B', 'C']) {
  const rs = rows.filter(r => r.insurer === k && R.owed(r) > 0).sort((a, b) => a.month.localeCompare(b.month));
  fs.writeFileSync(path.join(__dirname, `../results/claim_pack_insurer_${k}.csv`), csv([['policy_no', 'issue_month', 'line', 'expected_brokerage', 'received', 'claim', 'status', 'rule', 'evidence'], ...rs.map(r => [r.policyNo, r.month, r.lob, r.expected, r.received, r.gap, r.status, r.rule, r.evidence])]));
}
const sample = rows.filter(r => !['MATCHED', 'MATCHED_LATE'].includes(r.status)).reduce((acc, r) => { if (!acc.some(a => a.status === r.status)) acc.push(r); return acc; }, []);
const invoiceView = book.invoices.map(i => ({ ...i, owed: Math.round(rows.filter(r => r.insurer === i.insurer && r.month === i.month).reduce((s, r) => s + R.owed(r), 0)) }));
fs.writeFileSync(path.join(__dirname, '../results/results.json'), JSON.stringify({ conf, right, total: rows.length, right2, total2: r2.length, wrong2, byStatus, perIns, hours, watch: { first: w.first, asis: w.asis, avgBill: w.avgBill, timeline: w.timeline, RULES: W.RULES }, sample, invoiceView, params: book.params, months: book.MONTHS }, null, 1));
console.log(JSON.stringify({ conf, wrong2, perIns, hours }, null, 1));
console.log(fails ? `${fails} FAILED` : 'ALL PASS');
process.exit(fails ? 1 : 0);
