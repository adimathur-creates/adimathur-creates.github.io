// A made-up applicant population. Every distribution here is my assumption and is
// exposed as a parameter so the page can move it. Seeded, so every run is identical.
(function (root) {
function rng(seed) { let t = seed >>> 0; return () => { t += 0x6D2B79F5; let x = Math.imul(t ^ (t >>> 15), 1 | t); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const DEFAULTS = {
  n: 20000, seed: 7,
  noHistoryShare: 0.10,      // no bureau record (new to credit)
  scoreMean: 715, scoreSd: 55, // among those with a score
  incomeMedian: 32000, incomeSpread: 0.55, // log-normal in-hand income, ₹/month
  selfEmployedShare: 0.25,
  emiShare: 0.45, emiMaxRatio: 0.45, // share with existing EMIs; their EMI as a share of income, up to this
  askMedianMultiple: 9, askSpread: 0.6, // requested amount as a multiple of monthly income
  metro: 0.45, tier1: 0.25,
};
function make(p) {
  p = Object.assign({}, DEFAULTS, p || {});
  const r = rng(p.seed);
  const norm = () => { let u = 0, v = 0; while (u === 0) u = r(); while (v === 0) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const out = [];
  for (let i = 0; i < p.n; i++) {
    const emp = r() < p.selfEmployedShare ? 'self' : 'salaried';
    const income = Math.round(Math.min(400000, Math.max(8000, p.incomeMedian * Math.exp(p.incomeSpread * norm()))) / 500) * 500;
    const score = r() < p.noHistoryShare ? null : Math.round(Math.min(900, Math.max(300, p.scoreMean + p.scoreSd * norm())));
    const existingEmi = r() < p.emiShare ? Math.round(income * (0.05 + (p.emiMaxRatio - 0.05) * r()) / 100) * 100 : 0;
    const amount = Math.round(Math.min(5000000, Math.max(20000, income * p.askMedianMultiple * Math.exp(p.askSpread * norm()))) / 10000) * 10000;
    const age = 21 + Math.floor(Math.pow(r(), 1.6) * 37);
    const workM = emp === 'self' ? 6 + Math.floor(r() * 120) : Math.floor(Math.pow(r(), 1.3) * 96);
    const u = r(); const city = u < p.metro ? 'metro' : u < p.metro + p.tier1 ? 'tier1' : 'tier2';
    const tenure = [24, 36, 48, 60][Math.floor(r() * 4)];
    out.push({ id: i, emp, income, score, existingEmi, amount, age, workM, city, tenure });
  }
  return out;
}
const api = { make, DEFAULTS };
if (typeof module !== 'undefined') module.exports = api; else root.Population = api;
})(typeof window !== 'undefined' ? window : globalThis);
