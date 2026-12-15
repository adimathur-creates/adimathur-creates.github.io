// Turns a set of simulated payments into what a society actually sees: a bank statement
// with aggregate aggregator settlements, direct UPI/NEFT credits, cheque lines and cash deposits,
// plus the exceptions that make reconciliation hard. Simulated data only.
import { CHARGES, round2, iso, addDays } from './society.mjs';

const pad = (n, w = 6) => String(n).padStart(w, '0');

export function buildBank(society, rndSeed = 77) {
  let s = rndSeed >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  const { payments, flats, invoices } = society;
  const byFlat = new Map(flats.map((f) => [f.id, f]));
  const invByFlatMonth = new Map(invoices.map((i) => [`${i.flatId}|${i.month}`, i]));

  const lines = [];
  let lineNo = 0;
  const push = (l) => lines.push({ id: `BL${pad(++lineNo, 5)}`, ...l });

  const appPays = payments.filter((p) => p.mode === 'app');
  const direct = payments.filter((p) => p.mode !== 'app');

  // ---- 1. Aggregator settlements: batches of app payments, net of fee, posted T+2..T+4
  const sorted = [...appPays].sort((a, b) => a.date.localeCompare(b.date));
  const batches = [];
  let cur = [];
  let curEnd = null;
  for (const p of sorted) {
    if (!curEnd) curEnd = p.date;
    if (p.date > iso(addDays(curEnd, 2))) {
      batches.push(cur);
      cur = [];
      curEnd = p.date;
    }
    cur.push(p);
  }
  if (cur.length) batches.push(cur);

  // two app payments are refunded by the aggregator but the app still shows them collected
  const refunded = [sorted[Math.floor(sorted.length * 0.23)], sorted[Math.floor(sorted.length * 0.61)]];
  for (const r of refunded) r.status = 'refunded';

  const appBatches = [];
  batches.forEach((batch, i) => {
    const gross = round2(batch.reduce((a, p) => a + p.amount, 0));
    const net = round2(batch.reduce((a, p) => a + (p.status === 'success' ? p.amount : 0), 0));
    const fee = round2(net * CHARGES.aggregatorFeeRate);
    const feeGst = round2(fee * CHARGES.gstOnFee);
    const credit = round2(net - fee - feeGst);
    const batchId = `STL-${pad(i + 1, 4)}`;
    const posting = iso(addDays(batch[batch.length - 1].date, 3));
    appBatches.push({ batchId, posting, txns: batch.map((p) => ({ id: p.id, flatId: p.flatId, date: p.date, amount: p.amount, status: p.status })), gross, net, fee, feeGst, credit });
    push({ date: posting, narration: `NEFT CR/HDFC0000123/PAYTM PAYMENTS PVT LTD/${batchId}`, amount: credit, direction: 'credit', kind: 'settlement', batchId });
  });

  // ---- 2. Direct credits
  for (const p of direct) {
    const flat = byFlat.get(p.flatId);
    const inv = invByFlatMonth.get(`${p.flatId}|${p.date.slice(0, 7)}`) || null;
    const monthTag = inv ? inv.month.slice(5) : '';
    if (p.mode === 'upi') {
      const withRef = rnd() < 0.8;
      const narration = withRef
        ? `UPI/YESB/${pad(Math.floor(rnd() * 999999))}/${p.flatId}/MAINT${monthTag ? ' ' + monthTag : ''}`
        : `UPI/HDFC/${pad(Math.floor(rnd() * 999999))}/${flat.resident.toUpperCase()}/MAINT`;
      push({ date: p.date, narration, amount: p.amount, direction: 'credit', kind: 'upi', payId: p.id });
    } else if (p.mode === 'neft') {
      const withRef = rnd() < 0.35;
      const narration = withRef
        ? `NEFT/N${pad(Math.floor(rnd() * 99999999), 8)}/AXISBK/${p.flatId}/MAINT`
        : `NEFT/N${pad(Math.floor(rnd() * 99999999), 8)}/AXISBK/${flat.resident.toUpperCase()}/MAINT`;
      push({ date: p.date, narration, amount: p.amount, direction: 'credit', kind: 'neft', payId: p.id });
    } else if (p.mode === 'cheque') {
      push({ date: p.date, narration: `CHQ/${pad(400000 + Math.floor(rnd() * 99999))}/${p.flatId}`, amount: p.amount, direction: 'credit', kind: 'cheque', payId: p.id });
    } else {
      push({ date: p.date, narration: `CASH DEP/${p.flatId}`, amount: p.amount, direction: 'credit', kind: 'cash', payId: p.id });
    }
  }

  // ---- 3. Injected exceptions
  const chequeLines = lines.filter((l) => l.kind === 'cheque');
  // (a) one cheque credited twice
  const dup = chequeLines[Math.floor(chequeLines.length * 0.4)];
  push({ date: iso(addDays(dup.date, 5)), narration: dup.narration, amount: dup.amount, direction: 'credit', kind: 'cheque', duplicateOf: dup.id });

  // (b) three flats pay twice: once in the app, once by NEFT for the same invoice
  const doubleFlats = [appPays[3], appPays[Math.floor(appPays.length / 2)], appPays[appPays.length - 4]];
  for (const p of doubleFlats) {
    const flat = byFlat.get(p.flatId);
    push({ date: iso(addDays(p.date, 2)), narration: `NEFT/N${pad(Math.floor(rnd() * 99999999), 8)}/ICICBK/${flat.resident.toUpperCase()}/MAINT`, amount: p.amount, direction: 'credit', kind: 'neft', doublePayOf: p.id });
  }

  // (c) a cheque that bounces four days later
  const bounce = chequeLines[Math.floor(chequeLines.length * 0.72)];
  push({ date: iso(addDays(bounce.date, 4)), narration: `CHQ RETURN/${bounce.narration.split('/')[1]}/INSUFFICIENT FUNDS`, amount: bounce.amount, direction: 'debit', kind: 'bounce', reverses: bounce.id });

  // (d) credits nobody can place: name only (not a resident), and a flat in a tower that does not exist
  const unknown = [
    { date: '2026-11-06', narration: 'UPI/YESB/778812/MAHESH KULKARNI/MAINT', amount: 7420.5, kind: 'upi' },
    { date: '2026-11-19', narration: 'NEFT/N77441120/AXISBK/S RAO/MAINT NOV', amount: 9315.0, kind: 'neft' },
    { date: '2026-12-03', narration: 'UPI/HDFC/991120/FLAT D-402/MAINT', amount: 6180.75, kind: 'upi' },
    { date: '2026-12-09', narration: 'NEFT/N90021145/AXISBK/ANONYMOUS/MAINT', amount: 5420.0, kind: 'neft' },
  ];
  for (const u of unknown) push({ ...u, direction: 'credit', amount: u.amount });

  // (e) the bank's own charge, easy to miss
  push({ date: '2026-11-30', narration: 'CHARGES/SMS ALERT NOV', amount: 177.0, direction: 'debit', kind: 'bank_charge' });

  return { lines: lines.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)), appBatches };
}
