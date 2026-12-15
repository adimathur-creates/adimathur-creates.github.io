// Builds a self-contained static site (index.html) from out/report.json.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const r = JSON.parse(readFileSync('out/report.json', 'utf8'));
const count = (b) => r.flatRows.filter((f) => f.bucket === b).length;
const dues = [...new Set(r.interestRows.map((x) => x.dueDate))].sort();
const paids = [...new Set(r.interestRows.map((x) => x.paidDate).filter(Boolean))].sort();
const flatIds = [...new Set(r.interestRows.map((x) => x.flatId))];
const rows = r.interestRows
  .map((x) => `${dues.indexOf(x.dueDate)},${Math.round(x.principal * 100)},${x.paidDate ? paids.indexOf(x.paidDate) : -1},${flatIds.indexOf(x.flatId)}`)
  .join(';');
const data = {
  t: r.totals,
  appCollected: Math.round(r.settlements.reduce((a, s) => a + s.net, 0)),
  appCredited: Math.round(r.settlements.reduce((a, s) => a + s.net, 0) - r.totals.feeUnbooked),
  appPayments: r.settlements.reduce((a, s) => a + s.txns, 0),
  settlements: r.settlements.length,
  batchMin: Math.min(...r.settlements.map((s) => s.txns)),
  batchMax: Math.max(...r.settlements.map((s) => s.txns)),
  match: r.matchStats,
  buckets: [
    ['1 to 30 days', r.buckets['1-30'], count('1-30')],
    ['31 to 60 days', r.buckets['31-60'], count('31-60')],
    ['61 to 90 days', r.buckets['61-90'], count('61-90')],
    ['Over 90 days', r.buckets['90+'], count('90+')],
  ],
  oldest: r.defaulters[0],
  dues, paids, flatIds, rows,
};
const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const direct = r.matchStats.high + r.matchStats.medium + r.matchStats.low + r.matchStats.suspense;
const flatsArrears = data.buckets.reduce((a, b) => a + b[2], 0);
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Society dues, matched to the bank</title>
<style>
:root{--ink:#251f21;--ink2:#585254;--hair:#eae9ea;--teal:#73a89a;--sand:#f4efec}
*{box-sizing:border-box}
body{margin:0;background:#fff;color:var(--ink);font:16px/1.55 "Helvetica Neue",Helvetica,Arial,sans-serif}
main{max-width:760px;margin:0 auto;padding:40px 20px 72px}
h1{font-family:Georgia,serif;font-weight:400;font-size:34px;line-height:1.15;margin:0 0 8px;letter-spacing:-.4px}
.sub{color:var(--ink2);font-size:14px;margin:0 0 18px}
h2{font-family:Georgia,serif;font-weight:400;font-size:22px;margin:38px 0 12px}
p{margin:0 0 12px}
.facts{border-top:1px solid var(--hair)}
.fact{display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid var(--hair);font-size:15px}
.fact span:first-child{color:var(--ink2)}
.fact span:last-child{font-weight:600;text-align:right}
ol,ul{margin:0 0 12px;padding-left:22px}
li{margin:0 0 8px}
table{width:100%;border-collapse:collapse;font-size:14px;margin:8px 0 12px}
th,td{text-align:right;padding:8px 6px;border-bottom:1px solid var(--hair)}
th:first-child,td:first-child{text-align:left;color:var(--ink2);font-weight:400}
th{font-weight:600;color:var(--ink)}
.ctrl{display:flex;flex-wrap:wrap;gap:18px;align-items:flex-end;margin:10px 0 6px}
label{display:block;font-size:13px;color:var(--ink2);margin-bottom:4px}
select{font:inherit;font-size:15px;padding:7px 10px;border:1px solid #cfcccd;border-radius:6px;background:#fff}
.out{font-size:19px;font-weight:600;margin:10px 0 4px}
.out small{font-weight:400;color:var(--ink2);font-size:14px}
.note{background:var(--sand);border-radius:10px;padding:12px 14px;font-size:14px;color:var(--ink2);margin:12px 0}
footer{margin-top:44px;padding-top:14px;border-top:1px solid var(--hair);color:var(--ink2);font-size:13px}
code{background:#f5f3f2;padding:1px 5px;border-radius:4px;font-size:13px}
@media(max-width:520px){.fact{flex-direction:column;gap:2px}.fact span:last-child{text-align:left}}
</style></head><body><main>
<h1>Society dues, matched to the bank</h1>
<p class="sub">${r.totals.flats} flats · Oct to Dec 2026 · simulated</p>
<p>A society's monthly billing and collection cycle, rebuilt on the surface MyGate sells: maintenance billed per square foot with GST on each charge head, committee-set interest rules, member-wise ledgers. The bill is the easy part. The bank statement is not.</p>

<h2>The three months</h2>
<div class="facts">
<div class="fact"><span>Billed</span><span>${inr(r.totals.billed)} across ${r.totals.invoices.toLocaleString('en-IN')} invoices</span></div>
<div class="fact"><span>Collected and applied</span><span>${inr(r.totals.collected)}, ${r.totals.collectionPct.toFixed(1)}% of billed</span></div>
<div class="fact"><span>Arrears at 15 Dec</span><span>${inr(r.totals.outstandingDue)} across ${flatsArrears} flats</span></div>
<div class="fact"><span>Credits that could not be placed</span><span>${inr(r.totals.suspenseTotal)} on ${r.totals.suspenseCount} lines</span></div>
<div class="fact"><span>Aggregator fee not in expenses</span><span>${inr(r.totals.feeUnbooked)}</span></div>
<div class="fact"><span>Interest at 21%, 10-day grace</span><span>${inr(r.totals.interestTotal)} across ${r.totals.flatsWithInterest} flats</span></div>
</div>

<h2>The statement is not a list of residents</h2>
<p>63% of the money arrives as ${data.settlements} aggregate settlement credits, each covering ${data.batchMin} to ${data.batchMax} app payments. The bank credits them net of the aggregator's 1.9% fee, so ${inr(data.appCollected)} collected reaches the account as ${inr(data.appCredited)}. The rest arrives as ${direct} direct credits, carrying a flat number, a resident's name, or neither.</p>
<div class="facts">
<div class="fact"><span>${data.settlements} settlement credits, split back across ${data.appPayments} app payments, from ${inr(data.appCollected)} paid</span><span>${inr(data.appCredited)} credited</span></div>
<div class="fact"><span>${direct} direct credits, ${r.matchStats.medium} matched on the resident's name</span><span>${inr(r.totals.collected - data.appCollected)}</span></div>
<div class="fact"><span>${r.totals.suspenseCount} credits in suspense, one for a flat that is not in the register</span><span>${inr(r.totals.suspenseTotal)}</span></div>
</div>

<h2>What the reconciliation found</h2>
<ol>
<li>The app shows collections gross; the bank credits them net. ${inr(r.totals.feeUnbooked)} of aggregator fee and GST over three months sits nowhere in the society's expense book, so the books understate cost by about ${inr(r.totals.feeUnbooked / 3)} a month.</li>
<li>A cheque for ₹4,863 was credited twice, five days apart. Another cheque bounced after its receipt had already been issued to the resident.</li>
<li>Three flats paid the same invoice twice, once in the app and once by NEFT. ${inr(r.totals.creditBalances)} sat as credit balances the app counted as collected.</li>
<li>${inr(r.totals.refundedInApp)} of refunded app payments still count in the app's own collection total.</li>
<li>The largest debt is ${inr(r.defaulters[0].outstandingDue)} on one flat, ${r.defaulters[0].ageDays} days old. Aged by the newest invoice instead of the oldest unpaid month, the same money reads as this month's dues.</li>
</ol>

<h2>Arrears by age</h2>
<div class="facts">
${data.buckets.map((b) => `<div class="fact"><span>${b[0]} · ${b[2]} ${b[2] === 1 ? 'flat' : 'flats'}</span><span>${inr(b[1])}</span></div>`).join('\n')}
</div>
<p class="sub" style="margin-top:10px">Age is measured from the due date of the oldest unpaid month, not from the invoice the payment system last generated.</p>

<h2>The interest rule is a product decision</h2>
<p>Interest and penalties are configurable in the accounting module. Change the rule below and this page recomputes the interest on the same book, invoice by invoice.</p>
<div class="ctrl">
<div><label for="rate">Rate a year</label><select id="rate"><option>12</option><option>18</option><option selected>21</option><option>24</option></select></div>
<div><label for="grace">Grace after due date</label><select id="grace"><option>5</option><option selected>10</option><option>15</option></select></div>
</div>
<p class="out" id="out"></p>
<div class="note" id="note"></div>

<h2>How it was built</h2>
<ul>
<li>Four modules: a seeded society generator, a statement builder with the exceptions baked in, the reconciliation engine, and the report.</li>
<li>11 tests, including reference parsing, namesakes disambiguated by the amount due, interest inside and outside the grace period, oldest-invoice-first application, a duplicate cheque, an unplaceable credit, the settlement split, and a full-book tie-out where billed minus collected equals arrears.</li>
<li>Node, no dependencies. <code>node run.mjs</code> rebuilds every number on this page from the same seed; <code>node --test test/recon.test.mjs</code> runs the suite.</li>
</ul>
<footer>Simulated society, residents, statement and payments. No real data, and nothing here is connected to MyGate. Report dated 15 Dec 2026.</footer>
</main>
<script>
const DUE = ${JSON.stringify(data.dues)};
const PAID = ${JSON.stringify(data.paids)};
const FLATS = ${JSON.stringify(data.flatIds)};
const ROWS = ${JSON.stringify(data.rows)}.split(';').map(s => s.split(',').map(Number));
const inr = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
const DAY = 86400000;
function interest(principalPaise, dueDate, paidDate, asOf, rate, graceDays) {
  const start = new Date(new Date(dueDate).getTime() + graceDays * DAY);
  const end = new Date(paidDate && paidDate < asOf ? paidDate : asOf);
  const days = Math.max(0, Math.round((end - start) / DAY));
  return (principalPaise / 100) * rate * days / 365;
}
function run(rate, grace) {
  let total = 0;
  const flats = new Set();
  for (const [d, paise, p, f] of ROWS) {
    const v = interest(paise, DUE[d], p >= 0 ? PAID[p] : '', '2026-12-15', rate, grace);
    total += v;
    if (v > 0.5) flats.add(FLATS[f]);
  }
  return { total, flats: flats.size };
}
const out = document.getElementById('out');
const note = document.getElementById('note');
function render() {
  const rate = Number(document.getElementById('rate').value) / 100;
  const grace = Number(document.getElementById('grace').value);
  const { total, flats } = run(rate, grace);
  out.innerHTML = inr(total) + ' <small>across ' + flats + ' flats, at ' + Math.round(rate * 100) + '% with a ' + grace + '-day grace</small>';
  note.textContent = 'At 21% with a 10-day grace the same book carries ' + inr(${r.totals.interestTotal}) + ' across ' + ${r.totals.flatsWithInterest} + ' flats. At 18% with 15 days it is ₹6,437 across 116. Nothing in the underlying arrears changes.';
}
document.getElementById('rate').addEventListener('change', render);
document.getElementById('grace').addEventListener('change', render);
render();
</script>
</body></html>`;
mkdirSync('/downloads/site', { recursive: true });
writeFileSync('/downloads/site/index.html', html);
console.log('wrote index.html', html.length, 'bytes; rows', rows.length);
