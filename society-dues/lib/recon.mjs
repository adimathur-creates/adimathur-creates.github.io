// Reconciliation engine: bank statement + app transactions -> flat-wise ledger, interest, ageing.
// Simulated data only.
import { round2, iso, addDays } from './society.mjs';

const norm = (s) => s.toLowerCase().replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
const days = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);

export function parseFlatRef(narration, flatIds) {
  const up = narration.toUpperCase();
  // A-1204 or C 509: a tower letter separated from the flat number is always a flat reference
  const sep = [...up.matchAll(/\b([A-Z])[-\s](\d{3,4})\b/g)].map((m) => `${m[1]}-${m[2]}`);
  for (const id of sep) if (flatIds.has(id)) return { flatId: id, confidence: 'high' };
  if (sep.length) return { flatId: null, missing: sep[0], confidence: 'none' };
  // B702: only trusted when the flat exists, because NEFT references look the same
  const joined = [...up.matchAll(/\b([A-Z])(\d{3,4})\b/g)].map((m) => `${m[1]}-${m[2]}`);
  for (const id of joined) if (flatIds.has(id)) return { flatId: id, confidence: 'high' };
  return null;
}

export function matchNameCandidates(narration, flatsByName) {
  const n = norm(narration);
  const hits = [];
  for (const [name, ids] of flatsByName) {
    const parts = name.split(' ');
    const last = parts[parts.length - 1];
    const first = parts[0];
    if (n.includes(name) || (n.includes(last) && n.includes(first.slice(0, 3)))) hits.push(...ids);
  }
  return [...new Set(hits)];
}

export function interest(principal, dueDate, paidDate, asOf, cfg) {
  const start = iso(addDays(dueDate, cfg.graceDays));
  const end = paidDate && paidDate < asOf ? paidDate : asOf;
  const d = Math.max(0, days(start, end));
  return round2((principal * cfg.rate * d) / 365);
}

export function reconcile({ flats, invoices, appBatches, bankLines, cfg }) {
  const config = { rate: 0.21, graceDays: 10, asOf: '2026-12-15', ...cfg };
  const flatIds = new Set(flats.map((f) => f.id));
  const byId = new Map(flats.map((f) => [f.id, f]));
  const flatsByName = new Map();
  for (const f of flats) {
    const k = norm(f.resident);
    if (!flatsByName.has(k)) flatsByName.set(k, []);
    flatsByName.get(k).push(f.id);
  }
  const invById = new Map(invoices.map((i) => [i.id, i]));
  const invoicesByFlat = new Map(flats.map((f) => [f.id, invoices.filter((i) => i.flatId === f.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate))]));

  const receipts = [];
  const suspense = [];
  const settlementReport = [];
  const findings = [];
  const feeTotal = { fee: 0, feeGst: 0 };

  // --- settlements: split each aggregate credit across the batch's app transactions
  const batchById = new Map(appBatches.map((b) => [b.batchId, b]));
  for (const line of bankLines) {
    if (line.kind !== 'settlement') continue;
    const b = batchById.get(line.batchId);
    const expectedNet = round2(b.txns.filter((t) => t.status === 'success').reduce((a, t) => a + t.amount, 0));
    const expectedCredit = round2(expectedNet - b.fee - b.feeGst);
    const gap = round2(line.amount - expectedCredit);
    feeTotal.fee += b.fee;
    feeTotal.feeGst += b.feeGst;
    settlementReport.push({ batchId: b.batchId, posting: b.posting, txns: b.txns.length, appSays: b.gross, net: expectedNet, expectedCredit, bank: line.amount, gap });
    for (const t of b.txns) {
      if (t.status !== 'success') continue;
      receipts.push({ flatId: t.flatId, amount: t.amount, date: t.date, postingDate: b.posting, source: 'app settlement', lineId: line.id, batchId: b.batchId, confidence: 'high' });
    }
  }

  // --- direct credits: flat reference, then resident name, then a unique amount match
  const invoiceTotals = new Map();
  for (const inv of invoices) {
    if (!invoiceTotals.has(inv.total)) invoiceTotals.set(inv.total, []);
    invoiceTotals.get(inv.total).push(inv);
  }
  const direct = bankLines.filter((l) => l.direction === 'credit' && l.kind !== 'settlement');
  const matchStats = { high: 0, medium: 0, low: 0, suspense: 0 };
  for (const line of direct) {
    if (line.duplicateOf) continue; // handled as a duplicate below
    const ref = parseFlatRef(line.narration, flatIds);
    if (ref && ref.flatId) {
      matchStats.high++;
      receipts.push({ flatId: ref.flatId, amount: line.amount, date: line.date, postingDate: line.date, source: line.kind, lineId: line.id, confidence: 'high' });
      continue;
    }
    if (ref && ref.missing) {
      matchStats.suspense++;
      suspense.push({ lineId: line.id, date: line.date, narration: line.narration, amount: line.amount, reason: `flat ${ref.missing} is not in the society register` });
      continue;
    }
    const byName = matchNameCandidates(line.narration, flatsByName);
    if (byName.length === 1) {
      matchStats.medium++;
      receipts.push({ flatId: byName[0], amount: line.amount, date: line.date, postingDate: line.date, source: line.kind, lineId: line.id, confidence: 'medium' });
      continue;
    }
    if (byName.length > 1) {
      const narrowed = byName.filter((id) => (invoiceTotals.get(line.amount) || []).some((i) => i.flatId === id && i.dueDate.slice(0, 7) <= line.date.slice(0, 7)));
      if (narrowed.length === 1) {
        matchStats.medium++;
        receipts.push({ flatId: narrowed[0], amount: line.amount, date: line.date, postingDate: line.date, source: line.kind, lineId: line.id, confidence: 'medium' });
        continue;
      }
    }
    matchStats.suspense++;
    suspense.push({ lineId: line.id, date: line.date, narration: line.narration, amount: line.amount, reason: 'no flat reference and no resident name match' });
  }

  // --- bounces reverse the original cheque
  const bounces = bankLines.filter((l) => l.kind === 'bounce');
  for (const b of bounces) {
    const idx = receipts.findIndex((r) => r.lineId === b.reverses);
    if (idx >= 0) receipts.splice(idx, 1);
    findings.push({ type: 'bounce', lineId: b.id, amount: b.amount, detail: `cheque reversed on ${b.date}; the receipt stayed open in the app until it was matched back` });
  }

  // --- duplicate cheque line
  const dups = bankLines.filter((l) => l.duplicateOf);
  for (const d of dups) {
    const orig = bankLines.find((l) => l.id === d.duplicateOf);
    findings.push({ type: 'duplicate_cheque', lineId: d.id, amount: d.amount, detail: `cheque ${orig.narration.split('/')[1]} credited twice, ${d.date} and ${orig.date}` });
  }

  // --- overpayments: a flat pays the same invoice twice within a week
  const byFlat = new Map();
  for (const r of receipts) {
    if (!byFlat.has(r.flatId)) byFlat.set(r.flatId, []);
    byFlat.get(r.flatId).push(r);
  }
  const overpayments = [];
  for (const [flatId, rs] of byFlat) {
    rs.sort((a, b) => a.date.localeCompare(b.date));
    const billed = invoicesByFlat.get(flatId).reduce((a, i) => a + i.total, 0);
    const paid = round2(rs.reduce((a, r) => a + r.amount, 0));
    if (paid > billed + 1) {
      overpayments.push({ flatId, billed, paid, excess: round2(paid - billed), resident: byId.get(flatId).resident });
    }
  }

  // --- ledger: oldest invoice first, interest on the unpaid part, arrears aged by the oldest unpaid month
  const flatRows = [];
  const buckets = { current: 0, '1-30': 0, '31-60': 0, '61-90': 0, '90+': 0 };
  let billed = 0;
  let interestTotal = 0;
  let flatsWithInterest = 0;
  const interestRows = [];
  for (const flat of flats) {
    const invs = invoicesByFlat.get(flat.id);
    const pool = [...(byFlat.get(flat.id) || [])].sort((a, b) => a.date.localeCompare(b.date));
    let idx = 0;
    let billedFlat = 0;
    let paidTotal = 0;
    let flatInterest = 0;
    let outstandingFlat = 0;
    let oldestUnpaid = null;
    for (const inv of invs) {
      billedFlat += inv.total;
      let remaining = inv.total;
      let paidPart = 0;
      let lastPaidDate = null;
      while (remaining > 0.5 && idx < pool.length) {
        const r = pool[idx];
        const use = Math.min(remaining, r.amount);
        remaining = round2(remaining - use);
        r.amount = round2(r.amount - use);
        paidPart = round2(paidPart + use);
        paidTotal = round2(paidTotal + use);
        lastPaidDate = r.date;
        if (r.amount <= 0.5) idx++;
      }
      const start = iso(addDays(inv.dueDate, config.graceDays));
      const intPaid = paidPart > 0 && lastPaidDate ? round2((paidPart * config.rate * Math.max(0, days(start, lastPaidDate))) / 365) : 0;
      const intOpen = remaining > 0.5 ? round2((remaining * config.rate * Math.max(0, days(start, config.asOf))) / 365) : 0;
      const int = round2(intPaid + intOpen);
      flatInterest = round2(flatInterest + int);
      interestTotal = round2(interestTotal + int);
      if (remaining > 0.5) {
        outstandingFlat = round2(outstandingFlat + remaining);
        if (!oldestUnpaid) oldestUnpaid = inv.dueDate;
      }
      interestRows.push({ flatId: flat.id, dueDate: inv.dueDate, principal: inv.total, outstanding: remaining > 0.5 ? remaining : 0, paidDate: remaining <= 0.5 ? lastPaidDate : null, interest: int });
    }
    const creditBalance = round2(pool.slice(idx).reduce((a, r) => a + r.amount, 0));
    if (flatInterest > 0.5) flatsWithInterest++;
    const age = oldestUnpaid ? days(oldestUnpaid, config.asOf) : null;
    const bucket = age === null ? 'current' : age <= 1 ? 'current' : age <= 30 ? '1-30' : age <= 60 ? '31-60' : age <= 90 ? '61-90' : '90+';
    buckets[bucket] = round2(buckets[bucket] + outstandingFlat);
    flatRows.push({ flatId: flat.id, resident: flat.resident, areaSqft: flat.areaSqft, billed: round2(billedFlat), paid: round2(paidTotal), outstandingDue: outstandingFlat, creditBalance, interest: flatInterest, oldestUnpaid, ageDays: age, bucket });
  }
  billed = round2(flatRows.reduce((a, r) => a + r.billed, 0));

  const collected = round2(flatRows.reduce((a, r) => a + r.paid, 0));
  const outstandingDue = round2(flatRows.reduce((a, r) => a + r.outstandingDue, 0));
  const creditBalances = round2(flatRows.reduce((a, r) => a + r.creditBalance, 0));
  const suspenseTotal = round2(suspense.reduce((a, s) => a + s.amount, 0));
  const refundedInApp = round2(appBatches.reduce((a, b) => a + b.txns.filter((t) => t.status !== 'success').reduce((x, t) => x + t.amount, 0), 0));

  const defaulters = flatRows.filter((r) => r.outstandingDue > 0.5).sort((a, b) => b.outstandingDue - a.outstandingDue).slice(0, 10);
  const settlementGaps = settlementReport.filter((s) => Math.abs(s.gap) > 1);

  findings.push({
    type: 'aggregator_fee',
    detail: `the app shows collections gross; the bank credits are net of the aggregator's fee. ${round2(feeTotal.fee + feeTotal.feeGst)} of fee and GST over three months is nowhere in the society's expense book`,
  });
  findings.push({
    type: 'refunded_still_collected',
    detail: `${refundedInApp} of refunded app payments still count as collected in the app's own total`,
  });
  if (settlementGaps.length) findings.push({ type: 'settlement_gap', detail: `${settlementGaps.length} settlements do not tie to the app's transaction list by the exact fee`, batches: settlementGaps.map((s) => s.batchId) });

  return {
    config,
    totals: {
      flats: flats.length,
      invoices: invoices.length,
      bankLines: bankLines.length,
      billed: round2(billed),
      collected,
      outstandingDue,
      creditBalances,
      suspenseTotal,
      suspenseCount: suspense.length,
      feeUnbooked: round2(feeTotal.fee + feeTotal.feeGst),
      refundedInApp,
      interestTotal: round2(interestTotal),
      flatsWithInterest,
      collectionPct: round2((collected / billed) * 100),
    },
    matchStats,
    buckets: Object.fromEntries(Object.entries(buckets).map(([k, v]) => [k, round2(v)])),
    settlements: settlementReport,
    suspense,
    overpayments,
    defaulters,
    findings,
    flatRows,
    interestRows,
  };
}

export function whatIf(interestRows, { rate, graceDays, asOf = '2026-12-15' }) {
  let total = 0;
  let flats = new Set();
  for (const r of interestRows) {
    const v = interest(r.principal, r.dueDate, r.paidDate, asOf, { rate, graceDays });
    total += v;
    if (v > 0.5) flats.add(r.flatId);
  }
  return { total: round2(total), flats: flats.size };
}
