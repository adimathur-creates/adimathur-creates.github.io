// Three-way brokerage reconciliation: our bookings -> insurer remittance advice -> bank receipts.
// Every policy gets exactly one status, the rule that decided it, the rupee gap, and who acts next.
'use strict';

const TOL = 1.0; // rupees; rounding differences below this are not worth anyone's time

const norm = s => String(s).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/^0+/, '');

const STATUS = {
  MATCHED:              { who: 'none',     what: 'Paid in full.' },
  MATCHED_LATE:         { who: 'none',     what: 'Paid in full, one or more cycles late.' },
  SHORT_RATE_OLD_CARD:  { who: 'insurer',  what: 'Paid at the previous rate card. Claim the difference with the signed revision attached.' },
  SHORT_BASE:           { who: 'us',       what: 'Insurer paid on a lower premium, likely an endorsement. Pull the endorsement and correct our booking, or claim if there was none.' },
  SHORT_UNEXPLAINED:    { who: 'person',   what: 'Short-paid and no rule explains it. A person looks.' },
  REVERSED:             { who: 'us',       what: 'Insurer reversed the brokerage, usually a cancellation. Confirm, then issue a credit note. This one is our error, not theirs.' },
  OVERPAID_DUPLICATE:   { who: 'us',       what: 'Paid twice. Offset against the next receipt before the insurer finds it.' },
  PROBABLE_MATCH:       { who: 'person',   what: 'Not found by policy number, but one unclaimed line has the same issue date and premium. A person confirms before it counts.' },
  MISSING_FROM_STATEMENT: { who: 'us',     what: 'Insurer paid other policies that month but not this one. Check the intermediary code on the policy (post-merger code mix-ups land here).' },
  UNPAID_NO_ADVICE:     { who: 'insurer',  what: 'Nothing from the insurer for this month at all. Chase the remittance advice, not the money.' },
};

function reconcile(book, rateCards, asOfMonth = '9999-99') {
  const { policies, statements } = book;
  const stmt = statements.filter(l => l.month <= asOfMonth);
  const byNo = new Map();
  stmt.forEach((l, i) => { const k = l.insurer + '|' + norm(l.policyNo); if (!byNo.has(k)) byNo.set(k, []); byNo.get(k).push({ ...l, i }); });
  const used = new Set();
  // Months the insurer has sent advice FOR (by issue month), not months it paid IN.
  const monthsWithAdvice = new Set(stmt.map(l => l.insurer + '|' + l.issueDate.slice(0, 7)));

  const prevRate = (ins, lob, month) => {
    const vs = rateCards[ins].rates.filter(v => v.from <= month);
    return vs.length > 1 ? vs[vs.length - 2] : null;
  };

  const out = [];
  const pending = [];
  for (const p of policies) {
    if (p.month > asOfMonth) continue;
    const lines = byNo.get(p.insurer + '|' + norm(p.policyNo)) || [];
    if (!lines.length) { pending.push(p); continue; }
    lines.forEach(l => used.add(l.i));
    const pays = lines.filter(l => l.brokerage > 0), revs = lines.filter(l => l.brokerage < 0);
    const net = lines.reduce((s, l) => s + l.brokerage, 0);
    const lastMonth = lines.map(l => l.month).sort().pop();
    let status, rule, gap = +(p.expected - net).toFixed(2), evidence = '';

    if (revs.length && Math.abs(net) <= TOL) { status = 'REVERSED'; rule = 'R1 reversal nets the payment to zero'; evidence = `reversed in ${revs[0].month}`; }
    else if (pays.length >= 2 && pays.every(l => Math.abs(l.brokerage - pays[0].brokerage) <= TOL)) { status = 'OVERPAID_DUPLICATE'; rule = 'R2 same line paid more than once'; evidence = `${pays.length} identical payments`; }
    else if (Math.abs(gap) <= TOL) { status = lastMonth > p.month ? 'MATCHED_LATE' : 'MATCHED'; rule = 'R3 paid within ₹1 of expected'; }
    else if (gap > TOL) {
      const pv = prevRate(p.insurer, p.lob, p.month);
      const stmtPremium = pays[0] ? pays[0].premium : p.premium;
      if (pv && Math.abs(net - p.base * pv.r[p.lob]) <= TOL) { status = 'SHORT_RATE_OLD_CARD'; rule = 'R4 paid amount = base × previous rate card'; evidence = `paid ${(pv.r[p.lob] * 100).toFixed(1)}% (card from ${pv.from}); due ${(p.rate * 100).toFixed(1)}% (card from ${p.rateVersion})`; }
      else if (stmtPremium < p.premium - TOL) { status = 'SHORT_BASE'; rule = 'R5 insurer premium lower than ours'; evidence = `insurer premium ₹${stmtPremium.toLocaleString('en-IN')} vs ours ₹${p.premium.toLocaleString('en-IN')}`; }
      else { status = 'SHORT_UNEXPLAINED'; rule = 'R6 short, no rule fits'; }
    } else { status = 'SHORT_UNEXPLAINED'; rule = 'R6 overpaid, no rule fits'; }
    out.push({ id: p.id, policyNo: p.policyNo, insurer: p.insurer, month: p.month, lob: p.lob, expected: p.expected, received: +net.toFixed(2), gap, status, rule, evidence });
  }

  // Second pass for policies not found by number: same insurer, same issue date, same premium, unclaimed.
  const loose = stmt.map((l, i) => ({ ...l, i })).filter(l => !used.has(l.i) && l.brokerage > 0);
  for (const p of pending) {
    const cands = loose.filter(l => l.insurer === p.insurer && l.issueDate === p.issueDate && Math.abs(l.premium - p.premium) <= TOL && !used.has(l.i));
    let status, rule, received = 0, evidence = '';
    if (cands.length === 1) { status = 'PROBABLE_MATCH'; rule = 'R7 one unclaimed line with same date and premium'; received = cands[0].brokerage; used.add(cands[0].i); evidence = `insurer wrote ${cands[0].policyNo}`; }
    else if (cands.length > 1) { status = 'SHORT_UNEXPLAINED'; rule = 'R7b several lines could fit; not guessing'; }
    else if (monthsWithAdvice.has(p.insurer + '|' + p.month)) { status = 'MISSING_FROM_STATEMENT'; rule = 'R8 insurer sent advice for the month but skipped this policy'; }
    else { status = 'UNPAID_NO_ADVICE'; rule = 'R9 no advice from the insurer for the month'; }
    out.push({ id: p.id, policyNo: p.policyNo, insurer: p.insurer, month: p.month, lob: p.lob, expected: p.expected, received, gap: +(p.expected - received).toFixed(2), status, rule, evidence });
  }
  const orphans = loose.filter(l => !used.has(l.i));
  return { rows: out, orphans };
}

// Rupees the insurer still owes us on a row (our own errors and over-payments excluded).
const OWED = new Set(['SHORT_RATE_OLD_CARD', 'SHORT_UNEXPLAINED', 'UNPAID_NO_ADVICE', 'MISSING_FROM_STATEMENT']);
const owed = r => OWED.has(r.status) ? Math.max(0, r.gap) : 0;

module.exports = { reconcile, STATUS, norm, TOL, owed, OWED };
