// Matching, offer maths and the "nearest yes". Pure functions, no randomness.
// Runs the same in Node (tests, analysis) and in the browser (the page).
(function (root) {
const R = (x, step) => Math.floor(x / step) * step;

function emi(P, annualPct, n) {
  const r = annualPct / 1200;
  if (r === 0) return P / n;
  const f = Math.pow(1 + r, n);
  return P * r * f / (f - 1);
}
function pvFromEmi(E, annualPct, n) {
  const r = annualPct / 1200;
  if (E <= 0) return 0;
  if (r === 0) return E * n;
  const f = Math.pow(1 + r, n);
  return E * (f - 1) / (r * f);
}
// APR: the yearly rate at which the money actually received (loan minus fee and GST on it)
// equals the EMIs paid. Monthly IRR x 12, the form RBI's KFS illustration uses.
function apr(amount, feeTotal, monthlyEmi, n) {
  const net = amount - feeTotal;
  let lo = 0, hi = 0.2;
  for (let k = 0; k < 200; k++) {
    const mid = (lo + hi) / 2;
    const pv = mid === 0 ? monthlyEmi * n : monthlyEmi * (1 - Math.pow(1 + mid, -n)) / mid;
    if (pv > net) lo = mid; else hi = mid;
  }
  return ((lo + hi) / 2) * 1200;
}
// Risk-based price inside the lender's published range: best rate at 800+, worst at 650 or no history.
function priceFor(l, score) {
  if (score == null) return l.rate[1];
  const t = Math.min(1, Math.max(0, (800 - score) / 150));
  return Math.round((l.rate[0] + (l.rate[1] - l.rate[0]) * t) * 100) / 100;
}
const minScoreFor = (l, a) => (a.emp === 'self' && l.minScoreSE) ? l.minScoreSE : l.minScore;
const minIncomeFor = (l, a) => (a.emp === 'self' && l.minIncomeSE) ? l.minIncomeSE : l.minIncome;
const maxTenureFor = (l, a) => Math.min(l.maxTenure, Math.floor((l.ageMax - a.age) * 12));

// Largest amount this lender could lend at tenure T, given existing EMIs.
function capacity(l, a, T, existingEmi) {
  const rate = priceFor(l, a.score);
  const room = l.foir * a.income - (existingEmi == null ? a.existingEmi : existingEmi);
  const byEmi = room > 0 ? pvFromEmi(room, rate, T) : 0;
  return R(Math.min(l.maxAmt, l.mult * a.income, byEmi), 1000);
}

// Hard gates: things no amount or tenure change can fix in this session.
// horizon: months (score, time in job), build (no credit history), structural (the rest).
function gates(l, a) {
  const out = [];
  if (!l.emp.includes(a.emp)) out.push({ code: 'employment', horizon: 'structural', text: a.emp === 'self' ? 'Lends to salaried applicants only' : 'Lends to the self-employed only' });
  if (l.cities !== 'all' && !l.cities.includes(a.city)) out.push({ code: 'city', horizon: 'structural', text: 'Does not lend in your city yet' });
  if (a.age < l.ageMin) out.push({ code: 'age', horizon: 'structural', text: `Minimum age ${l.ageMin}` });
  else if (maxTenureFor(l, a) < 12) out.push({ code: 'age', horizon: 'structural', text: `Loan must end by age ${l.ageMax}` });
  const mi = minIncomeFor(l, a);
  if (a.income < mi) out.push({ code: 'income', horizon: 'structural', need: mi, text: `Needs ₹${mi.toLocaleString('en-IN')} a month in-hand` });
  const ms = minScoreFor(l, a);
  if (a.score == null) { if (!l.acceptsNoHistory) out.push({ code: 'no_history', horizon: 'build', text: 'Needs a credit history' }); }
  else if (a.score < ms) out.push({ code: 'score', horizon: 'months', need: ms, gap: ms - a.score, text: `Needs a score of ${ms}; yours is ${a.score}` });
  if (a.workM < l.minWorkM) out.push({ code: 'work', horizon: 'months', need: l.minWorkM, gap: l.minWorkM - a.workM, text: a.emp === 'self' ? `Needs ${l.minWorkM} months of business` : `Needs ${l.minWorkM} months in your current job` });
  return out;
}

function offer(l, a, amount, T) {
  const rate = priceFor(l, a.score);
  const m = emi(amount, rate, T);
  const fee = Math.round(amount * l.feePct / 100 * 1.18);
  return { lender: l.id, kind: l.kind, amount, tenure: T, rate, emi: Math.round(m), fee, apr: Math.round(apr(amount, fee, m, T) * 100) / 100, penal: l.penal };
}

// One lender, one applicant, at the applicant's own amount and tenure.
function evaluate(l, a) {
  const g = gates(l, a);
  if (g.length) return { lender: l.id, kind: l.kind, status: 'unmatched', reasons: g };
  const T = Math.min(a.tenure, maxTenureFor(l, a));
  const cap = capacity(l, a, T);
  if (a.amount < l.minAmt) return { lender: l.id, kind: l.kind, status: 'unmatched', reasons: [{ code: 'below_min', horizon: 'now', text: `Smallest loan is ₹${l.minAmt.toLocaleString('en-IN')}` }] };
  if (cap >= a.amount) return { lender: l.id, kind: l.kind, status: 'match', offer: offer(l, a, a.amount, T) };
  if (cap >= l.minAmt) return { lender: l.id, kind: l.kind, status: 'lower', cap, offer: offer(l, a, cap, T), reasons: [{ code: 'amount', horizon: 'now', text: `Can lend up to ₹${cap.toLocaleString('en-IN')} over ${T} months` }] };
  const room = l.foir * a.income - a.existingEmi;
  return { lender: l.id, kind: l.kind, status: 'unmatched', reasons: [{ code: 'obligations', horizon: 'weeks', text: room <= 0 ? 'Your current EMIs already use the room this lender allows' : 'Your current EMIs leave too little room for its smallest loan' }] };
}

const ORDER = { now: 0, weeks: 1, months: 2, build: 3, structural: 4 };

// The smallest change that gets at least one offer, at the earliest horizon.
// It names a change and how many lenders it unlocks, never a lender to pick.
function nearestYes(lenders, a) {
  const evals = lenders.map(l => evaluate(l, a));
  if (evals.some(e => e.status === 'match')) return { horizon: 'matched', evals };
  const open = lenders.filter(l => gates(l, a).length === 0);

  // Now: keep the amount with a longer tenure, else the most anyone can lend today.
  const longer = [];
  for (const l of open) {
    const Tmax = maxTenureFor(l, a);
    if (a.amount >= l.minAmt && capacity(l, a, Tmax) >= a.amount) {
      let T = Math.min(a.tenure, Tmax);
      while (T < Tmax && capacity(l, a, T) < a.amount) T += 6;
      T = Math.min(T, Tmax);
      longer.push({ l, T });
    }
  }
  // The most anyone lends today at the applicant's own tenure (no stretching).
  const ownT = open.map(l => ({ l, T: Math.min(a.tenure, maxTenureFor(l, a)) })).map(x => ({ l: x.l, T: x.T, cap: capacity(x.l, a, x.T) })).filter(x => x.cap >= x.l.minAmt);
  const lowerOwn = ownT.length ? { type: 'lower_amount', amount: Math.max(...ownT.map(x => x.cap)), tenure: a.tenure, unlocks: ownT.map(x => x.l.id) } : null;
  if (longer.length) {
    const T = Math.min(...longer.map(x => x.T));
    return { horizon: 'now', change: { type: 'longer_tenure', tenure: T }, alt: lowerOwn, unlocks: longer.filter(x => x.T <= T).map(x => x.l.id), evals };
  }
  const lower = open.map(l => ({ l, cap: capacity(l, a, maxTenureFor(l, a)) })).filter(x => x.cap >= x.l.minAmt);
  if (lower.length) {
    const best = Math.max(...lower.map(x => x.cap));
    return { horizon: 'now', change: { type: 'lower_amount', amount: best, stretched: !lowerOwn || best > lowerOwn.amount }, alt: lowerOwn, unlocks: lower.map(x => x.l.id), evals };
  }

  // Weeks: cut existing EMIs (close a small loan, clear a card) by the least amount that opens a lender.
  if (open.length && a.existingEmi > 0) {
    const cuts = [];
    for (const l of open) {
      const Tmax = maxTenureFor(l, a);
      if (capacity(l, a, Tmax, 0) < l.minAmt) continue;
      let lo = 0, hi = a.existingEmi;
      while (hi - lo > 100) { const mid = (lo + hi) / 2; if (capacity(l, a, Tmax, a.existingEmi - mid) >= l.minAmt) hi = mid; else lo = mid; }
      cuts.push({ l, cut: Math.ceil(hi / 100) * 100 });
    }
    if (cuts.length) {
      const cut = Math.min(...cuts.map(x => x.cut));
      return { horizon: 'weeks', change: { type: 'reduce_emi', by: cut }, unlocks: cuts.filter(x => x.cut <= cut).map(x => x.l.id), evals };
    }
  }

  // Months: lenders whose only gates are score and/or time in job, and which could lend once those clear.
  const monthsFix = [];
  for (const l of lenders) {
    const g = gates(l, a);
    if (!g.length || !g.every(x => x.horizon === 'months')) continue;
    const s = g.find(x => x.code === 'score'), w = g.find(x => x.code === 'work');
    const fixed = Object.assign({}, a, s ? { score: s.need } : {}, w ? { workM: w.need } : {});
    if (capacity(l, fixed, maxTenureFor(l, fixed)) < l.minAmt) continue;
    monthsFix.push({ l, points: s ? s.gap : 0, months: w ? w.gap : 0 });
  }
  if (monthsFix.length) {
    monthsFix.sort((x, y) => (x.points - y.points) || (x.months - y.months));
    const b = monthsFix[0];
    const same = monthsFix.filter(x => x.points <= b.points && x.months <= b.months);
    return { horizon: 'months', change: { type: b.points ? (b.months ? 'score_and_time' : 'raise_score') : 'wait_in_job', points: b.points, months: b.months }, unlocks: same.map(x => x.l.id), evals };
  }
  if (a.score == null) return { horizon: 'build', change: { type: 'build_history' }, unlocks: [], evals };
  return { horizon: 'structural', change: { type: 'not_soon', codes: [...new Set(evals.flatMap(e => (e.reasons || []).map(r => r.code)))] }, unlocks: [], evals };
}

const api = { emi, pvFromEmi, apr, priceFor, capacity, gates, evaluate, nearestYes, maxTenureFor, ORDER };
if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);
