// Early warning: when would each pattern have been raised, and how big was it by then?
// Compares invoice-level rules against a total-receivables view.
'use strict';
const { reconcile, owed } = require('./recon');

const addDays = (d, n) => new Date(new Date(d + 'T00:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);
const monthEnd = m => { const [y, mm] = m.split('-').map(Number); return new Date(Date.UTC(y, mm, 0)).toISOString().slice(0, 10); };

// Weekly checkpoints from first due date to end of Jan 2026.
function checkpoints(start, end) { const out = []; for (let d = start; d <= end; d = addDays(d, 7)) out.push(d); return out; }

// What the broker knows on a given date: advice for a month arrives with its bank receipt on the 20th of the next month.
function knownMonth(date) { const [y, m, d] = date.split('-').map(Number); let mm = m - (d >= 20 ? 1 : 2), yy = y; while (mm < 1) { mm += 12; yy--; } return `${yy}-${String(mm).padStart(2, '0')}`; }

const RULES = {
  S1: 'An invoice is 15 days past due and the insurer has sent no remittance advice for its month.',
  S2: 'Short-pay that no cancellation, endorsement or duplicate explains is above 2% of billed brokerage for two months of advice in a row.',
  S3: 'Past-due brokerage from one insurer exceeds one month of its average billing.',
  ASIS: 'One insurer\'s past-due brokerage passes three months of its average billing, looked at once a month.',
};

function run(book, rateCards) {
  const ins = Object.keys(rateCards);
  const firstDue = book.invoices.map(i => i.due).sort()[0];
  const cps = checkpoints(firstDue, '2026-01-31');
  const avgBill = Object.fromEntries(ins.map(k => { const v = book.invoices.filter(i => i.insurer === k); return [k, v.reduce((s, i) => s + i.brokerage, 0) / v.length]; }));
  const first = {}; // insurer -> rule -> {date, invoicesOpen, rupees}
  const asis = {};
  const timeline = Object.fromEntries(ins.map(k => [k, []]));
  let cache = {};

  for (const date of cps) {
    const km = knownMonth(date);
    if (!cache[km]) cache[km] = reconcile(book, rateCards, km);
    const { rows } = cache[km];
    for (const k of ins) {
      const invs = book.invoices.filter(i => i.insurer === k && i.date <= date);
      const pastDue = invs.filter(i => i.due < date);
      const byMonth = m => rows.filter(r => r.insurer === k && r.month === m);
      // Open = past-due invoices where a rupee gap > 0.5% of the invoice remains.
      let openInv = 0, openRs = 0, shortRs = 0;
      const shortPct = {};
      for (const i of pastDue) {
        const rs = byMonth(i.month);
        const gap = rs.reduce((s, r) => s + owed(r), 0);
        const unexplained = rs.filter(r => r.status === 'SHORT_RATE_OLD_CARD' || r.status === 'SHORT_UNEXPLAINED').reduce((s, r) => s + r.gap, 0);
        shortPct[i.month] = unexplained / i.brokerage;
        if (gap > 0.005 * i.brokerage) { openInv++; openRs += gap; }
        shortRs += unexplained;
      }
      timeline[k].push({ date, openInv, openRs: Math.round(openRs) });
      const hit = (rule, cond) => { first[k] = first[k] || {}; if (cond && !first[k][rule]) first[k][rule] = { date, openInv, openRs: Math.round(openRs) }; };
      // S1
      hit('S1', pastDue.some(i => addDays(i.due, 15) <= date && byMonth(i.month).every(r => r.status === 'UNPAID_NO_ADVICE')));
      // S2 runs when advice arrives, not at the due date: a short-pay is visible the day the money lands.
      for (const i of invs) if (i.month <= km && shortPct[i.month] === undefined) {
        const rs = byMonth(i.month);
        shortPct[i.month] = rs.filter(r => r.status === 'SHORT_RATE_OLD_CARD' || r.status === 'SHORT_UNEXPLAINED').reduce((s, r) => s + r.gap, 0) / i.brokerage;
      }
      const months = Object.keys(shortPct).sort();
      let s2 = false; for (let j = 1; j < months.length; j++) if (shortPct[months[j]] > 0.02 && shortPct[months[j - 1]] > 0.02) s2 = true;
      hit('S2', s2);
      // S3
      hit('S3', openRs > avgBill[k]);
    }
    // As-is: month-end only, total past-due vs 3 months of any one insurer's billing.
    if (date >= monthEnd(date.slice(0, 7)) || addDays(date, 7) > monthEnd(date.slice(0, 7))) {
      for (const k of ins) {
        const t = timeline[k][timeline[k].length - 1];
        if (!asis[k] && t.openRs > 3 * avgBill[k]) asis[k] = { date, openInv: t.openInv, openRs: t.openRs };
      }
    }
  }
  return { first, asis, timeline, avgBill, RULES };
}

module.exports = { run, RULES, knownMonth };
