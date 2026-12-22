// Who should get paid when the number moves? Used by the page, the tests and results.mjs.
export const DEFAULTS = { orders: 6000, holdout: 0.2, base: 0.0491, cut: 0.377, promise: 0.3 };
const Z95 = 1.645, Z80 = 0.842;

export function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// exact binomial draw, skipping from one success to the next
export function binom(n, p, r) {
  if (p <= 0) return 0; if (p > 0.5) return n - binom(n, 1 - p, r);
  const l = Math.log(1 - p); let i = 0, k = 0;
  for (;;) { i += Math.floor(Math.log(1 - r()) / l) + 1; if (i > n) return k; k++; }
}

// Four things that can happen after go-live. season moves everyone's returns, with or without the agent.
export const WORLDS = [
  { id: 'works', name: 'The agent works', agent: 'works', season: 1, fair: 1 },
  { id: 'sale', name: 'The agent works, but a sale pushes returns up by a third', agent: 'works', season: 4 / 3, fair: 1 },
  { id: 'calm', name: 'The agent does nothing, and returns drop by a third after a sale', agent: 'nothing', season: 2 / 3, fair: 0 },
  { id: 'cancels', name: 'The agent cancels anyone who doesn’t pick up', agent: 'cancels', season: 1, fair: 0 },
];
// Shares of orders PLACED that get cancelled, returned or delivered.
export function shares(agent, r, cut) {
  if (agent === 'nothing') return { returned: r, cancelled: 0 };
  if (agent === 'works') return { returned: r * (1 - cut), cancelled: r * cut / 2 + 0.003 * (1 - r) }; // half the saved returns become deliveries; 0.3% of good orders are lost
  const badNoAnswer = 0.45, goodNoAnswer = 0.12;
  return { returned: r * (1 - badNoAnswer), cancelled: r * badNoAnswer + goodNoAnswer * (1 - r) };
}
function group(n, s, r) {
  const cancelled = binom(n, s.cancelled, r), returned = binom(n - cancelled, s.returned / (1 - s.cancelled), r);
  return { n, cancelled, returned, shipped: n - cancelled, delivered: n - cancelled - returned };
}
export function clear(a, b) { // is group a's return rate below b's by more than luck? one-sided, 95%
  const pa = a.returned / a.n, pb = b.returned / b.n, p = (a.returned + b.returned) / (a.n + b.n);
  const se = Math.sqrt(p * (1 - p) * (1 / a.n + 1 / b.n)); return se > 0 && (pb - pa) / se > Z95;
}
export const RULES = [
  { id: 'before', name: 'Compare with last quarter', pay: (t, h, all, prev, p) => all.returned / all.shipped <= prev.returned / prev.shipped * (1 - p) ? 1 : 0 },
  { id: 'aside', name: 'Compare with orders the agent never touched', pay: (t, h, all, prev, p) => t.returned / t.shipped <= h.returned / h.shipped * (1 - p) ? 1 : 0 },
  { id: 'guard', name: 'Same, and deliveries mustn’t fall', pay: (t, h, all, prev, p) => t.returned / t.n <= h.returned / h.n * (1 - p) && t.delivered / t.n >= h.delivered / h.n - 0.01 ? 1 : 0 },
  { id: 'scale', name: 'Same, and pay in proportion', pay: (t, h, all, prev, p) => {
    if (t.delivered / t.n < h.delivered / h.n - 0.01 || !clear(t, h)) return 0;
    return Math.max(0, Math.min(1, (1 - (t.returned / t.n) / (h.returned / h.n)) / p)); } },
];
// average share of the outcome fee paid, for each world and rule
export function run(o = {}, runs = 4000, seed = 7) {
  const c = { ...DEFAULTS, ...o }, r = rng(seed), out = {};
  for (const w of WORLDS) {
    const base = c.base * (1 + (w.season - 1) * (c.swing ?? 1 / 3) * 3), sum = RULES.map(() => 0);
    for (let i = 0; i < runs; i++) {
      const prev = group(c.orders, shares('nothing', c.base), r);
      const nh = Math.round(c.orders * c.holdout), h = group(nh, shares('nothing', base), r), t = group(c.orders - nh, shares(w.agent, base, c.cut), r);
      const full = group(c.orders, shares(w.agent, base, c.cut), r); // with no one set aside, every order gets the agent
      RULES.forEach((R, j) => { sum[j] += R.pay(t, h, full, prev, c.promise); });
    }
    out[w.id] = Object.fromEntries(RULES.map((R, j) => [R.id, sum[j] / runs]));
  }
  return out;
}

// Can this promise be proved at all? base and change are fractions; dir -1 for a fall, +1 for a rise.
const phi = z => { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; };
export function chance({ base, change, dir, n, holdout }) { // chance of a clear result if the promise is exactly true
  const p2 = base * (1 + dir * change), nh = n * holdout, nt = n - nh; if (p2 <= 0 || p2 >= 1 || nh < 1 || nt < 1) return NaN;
  const pb = holdout * base + (1 - holdout) * p2, s0 = Math.sqrt(pb * (1 - pb) * (1 / nh + 1 / nt)), s1 = Math.sqrt(base * (1 - base) / nh + p2 * (1 - p2) / nt);
  return phi((Math.abs(base - p2) - Z95 * s0) / s1);
}
export function needed({ base, change, dir, holdout }) { // total n for an 80% chance
  let lo = 10, hi = 10; while (!(chance({ base, change, dir, holdout, n: hi }) >= 0.8)) { hi *= 2; if (hi > 1e9) return Infinity; }
  while (hi - lo > 1) { const m = (lo + hi) >> 1; chance({ base, change, dir, holdout, n: m }) >= 0.8 ? hi = m : lo = m; } return hi;
}
export function verdict(d) { const c = chance({ ...d, n: d.perWeek * d.weeks }); return !(c >= 0) ? 'bad' : c >= 0.8 ? 'yes' : c >= 0.5 ? 'close' : 'no'; }
