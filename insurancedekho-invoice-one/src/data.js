// Synthetic brokerage book for three made-up insurers, Oct 2024 to Dec 2025.
// Nothing here is InsuranceDekho data. Every rate, premium and volume is my assumption.
// Each injected problem carries a ground-truth label so the engine can be scored
// without seeing it.
'use strict';

function rng(seed) { // mulberry32
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

const MONTHS = [];
for (let y = 2024, m = 10; !(y === 2026 && m === 1); m++) {
  if (m === 13) { m = 1; y++; }
  if (y === 2026) break;
  MONTHS.push(`${y}-${String(m).padStart(2, '0')}`);
}

const GST = 0.18;      // on brokerage
const TDS = 0.10;      // deducted by the insurer on brokerage; my assumption, finance should confirm
const DUE_DAYS = 30;   // invoice to due date; my assumption

// Rate card: share of the premium base paid as brokerage. Motor pays on own-damage only.
const LOBS = {
  '2W':     { base: 'od', odRange: [600, 1400], tpRange: [700, 2900] },
  '4W':     { base: 'od', odRange: [6000, 22000], tpRange: [2100, 7900] },
  'HEALTH': { base: 'net', range: [9000, 38000] },
  'TERM':   { base: 'net', range: [8000, 30000] },
};

const INSURERS = {
  A: { name: 'Insurer A', volume: 150, mix: { '2W': .45, '4W': .30, 'HEALTH': .20, 'TERM': .05 },
       rates: [{ from: '2024-10', r: { '2W': .15, '4W': .17, 'HEALTH': .18, 'TERM': .30 } }] },
  B: { name: 'Insurer B', volume: 110, mix: { '2W': .35, '4W': .35, 'HEALTH': .25, 'TERM': .05 },
       rates: [{ from: '2024-10', r: { '2W': .14, '4W': .16, 'HEALTH': .17, 'TERM': .28 } },
               // Rate card revised upward from June 2025 after a volume agreement.
               { from: '2025-06', r: { '2W': .16, '4W': .19, 'HEALTH': .19, 'TERM': .30 } }] },
  C: { name: 'Insurer C', volume: 90, mix: { '2W': .30, '4W': .40, 'HEALTH': .25, 'TERM': .05 },
       rates: [{ from: '2024-10', r: { '2W': .15, '4W': .18, 'HEALTH': .18, 'TERM': .29 } }] },
};

function rateFor(ins, lob, month) {
  let r = null;
  for (const v of INSURERS[ins].rates) if (v.from <= month) r = v;
  return { rate: r.r[lob], version: r.from };
}
function staleRateFor(ins, lob, month) { // the version before the current one
  const vs = INSURERS[ins].rates.filter(v => v.from <= month);
  const v = vs.length > 1 ? vs[vs.length - 2] : vs[0];
  return { rate: v.r[lob], version: v.from };
}

const pick = (r, mix) => { let x = r(), acc = 0; for (const [k, p] of Object.entries(mix)) { acc += p; if (x < acc) return k; } return Object.keys(mix)[0]; };
const between = (r, [a, b]) => Math.round(a + r() * (b - a));
const round2 = x => Math.round(x * 100) / 100;

// Insurer statements write policy numbers their own way.
function insurerFormat(ins, pno) {
  if (ins === 'A') return pno;                                   // same as ours
  if (ins === 'B') return pno.replace(/-/g, '/');                // slashes
  return '00' + pno.replace(/-/g, '');                           // padded, no separators
}

function generate(seed = 20261213) {
  const r = rng(seed);
  const policies = [];      // our booking system
  const statements = [];    // insurer remittance advice, one line per policy paid or reversed
  const truth = {};         // policyId -> label (hidden from the engine)
  let n = 0;

  for (const [ins, cfg] of Object.entries(INSURERS)) {
    MONTHS.forEach((month, mi) => {
      const count = Math.round(cfg.volume * (0.9 + r() * 0.2) * (1 + mi * 0.02));
      for (let i = 0; i < count; i++) {
        const lob = pick(r, cfg.mix);
        const L = LOBS[lob];
        const day = 1 + Math.floor(r() * 28);
        const p = {
          id: `${ins}${String(++n).padStart(6, '0')}`,
          policyNo: `${ins === 'A' ? 3001 : ins === 'B' ? 4112 : 2208}-${String(10000000 + Math.floor(r() * 89999999))}-${lob === 'TERM' ? 'L' : 'G'}`,
          insurer: ins, lob, month, issueDate: `${month}-${String(day).padStart(2, '0')}`,
          kind: r() < 0.55 ? 'renewal' : 'new',
          code: 'GIRNAR',            // intermediary licence code on the policy
          cancelled: false,
        };
        if (L.base === 'od') { p.od = between(r, L.odRange); p.tp = between(r, L.tpRange); p.base = p.od; }
        else { p.net = between(r, L.range); p.base = p.net; }
        p.premium = (p.od || 0) + (p.tp || 0) + (p.net || 0);
        const { rate, version } = rateFor(ins, lob, month);
        p.rate = rate; p.rateVersion = version;
        p.expected = round2(p.base * rate);
        policies.push(p);

        // ---- what the insurer does with this policy ----
        let label = 'CLEAN';
        let paid = p.expected, paidRate = rate, payMonth = month, onStatement = true, stmtNo = insurerFormat(ins, p.policyNo);
        const x = r();

        // Insurer C stops paying everything from March 2025 (the silent pattern).
        if (ins === 'C' && month >= '2025-03') { label = 'UNPAID'; onStatement = false; }
        // Insurer B keeps paying the old rate card for 5 months after the June revision.
        else if (ins === 'B' && month >= '2025-06' && month <= '2025-10') {
          const s = staleRateFor(ins, lob, month); paidRate = s.rate; paid = round2(p.base * s.rate); label = 'SHORT_RATE';
        }
        // Policy cancelled in free-look; insurer reverses, our booking system never got the cancellation.
        else if (x < 0.018) { label = 'CANCELLED'; paid = 0; }
        // Endorsement cut the own-damage premium; insurer pays on the endorsed base.
        else if (x < 0.030 && L.base === 'od') { const cut = 0.2 + r() * 0.3; paid = round2(p.base * (1 - cut) * rate); p._endorsedOd = Math.round(p.base * (1 - cut)); label = 'SHORT_BASE'; }
        // Ex-RenewBuy partner: policy issued under the other licence code, so it never shows on our statement.
        else if (x < 0.042 && month >= '2025-08') { label = 'WRONG_CODE'; onStatement = false; }
        // Paid twice.
        else if (x < 0.048) { label = 'DUPLICATE'; }
        // Paid a cycle late.
        else if (x < 0.090 && mi < MONTHS.length - 1) { label = 'LATE'; payMonth = MONTHS[mi + 1]; }
        // Insurer typed the policy number wrong (one digit).
        else if (x < 0.096) {
          label = 'TYPO';
          const i2 = stmtNo.length - 3; const d = stmtNo[i2] === '9' ? '1' : String(+stmtNo[i2] + 1);
          stmtNo = stmtNo.slice(0, i2) + d + stmtNo.slice(i2 + 1);
        }
        // Rounding noise on otherwise clean lines.
        if (label === 'CLEAN' && r() < 0.15) paid = round2(paid + (r() < .5 ? -1 : 1) * (0.01 + r() * 0.9));

        truth[p.id] = label;
        if (label === 'CANCELLED') {
          p.cancelledAtInsurer = true;
          statements.push({ insurer: ins, month: payMonth, policyNo: stmtNo, premium: p.premium, issueDate: p.issueDate, rate: paidRate, brokerage: p.expected, kind: 'PAY' });
          statements.push({ insurer: ins, month: MONTHS[Math.min(mi + 1, MONTHS.length - 1)], policyNo: stmtNo, premium: p.premium, issueDate: p.issueDate, rate: paidRate, brokerage: -p.expected, kind: 'REVERSAL' });
        } else if (onStatement) {
          statements.push({ insurer: ins, month: payMonth, policyNo: stmtNo, premium: label === 'SHORT_BASE' ? p.premium - (p.od - p._endorsedOd) : p.premium, issueDate: p.issueDate, rate: paidRate, brokerage: paid, kind: 'PAY' });
          if (label === 'DUPLICATE') statements.push({ insurer: ins, month: payMonth, policyNo: stmtNo, premium: p.premium, issueDate: p.issueDate, rate: paidRate, brokerage: paid, kind: 'PAY' });
        }
      }
    });
  }

  // Our invoices: one per insurer per month, on our expected brokerage, plus GST.
  const invoices = [];
  let inv = 0;
  for (const ins of Object.keys(INSURERS)) for (const month of MONTHS) {
    const lines = policies.filter(p => p.insurer === ins && p.month === month);
    const brokerage = round2(lines.reduce((s, p) => s + p.expected, 0));
    const [y, m] = month.split('-').map(Number);
    const date = new Date(Date.UTC(y, m, 5)); // raised on the 5th of the next month
    const due = new Date(date.getTime() + DUE_DAYS * 864e5);
    invoices.push({ id: `INV-${ins}-${String(++inv).padStart(3, '0')}`, insurer: ins, month, brokerage, gst: round2(brokerage * GST), total: round2(brokerage * (1 + GST)), date: date.toISOString().slice(0, 10), due: due.toISOString().slice(0, 10), lines: lines.length });
  }

  // Bank receipts: one per insurer statement month = (brokerage + GST - TDS on brokerage).
  const receipts = [];
  for (const ins of Object.keys(INSURERS)) for (const month of MONTHS) {
    const s = statements.filter(l => l.insurer === ins && l.month === month);
    if (!s.length) continue;
    const b = round2(s.reduce((a, l) => a + l.brokerage, 0));
    const [y, m] = month.split('-').map(Number);
    receipts.push({ insurer: ins, month, utr: `UTR${ins}${month.replace('-', '')}`, amount: round2(b * (1 + GST) - b * TDS), date: new Date(Date.UTC(y, m, 20)).toISOString().slice(0, 10) });
  }

  return { MONTHS, INSURERS, policies, statements, invoices, receipts, truth, params: { GST, TDS, DUE_DAYS } };
}

module.exports = { generate, insurerFormat, rateFor, INSURERS, LOBS };
