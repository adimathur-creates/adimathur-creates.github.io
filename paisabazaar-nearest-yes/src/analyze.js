// Runs the population through the engine and summarises it.
(function (root) {
const E = typeof module !== 'undefined' ? require('./engine') : root.Engine;
function summarise(lenders, people) {
  const s = { n: people.length, matched: 0, now_tenure: 0, now_lower: 0, now_lower_stretched: 0, weeks: 0, months: 0, build: 0, structural: 0,
    unmatchedShown: 0, zeroAtAsk: 0, nowAmounts: [], stretchExtra: [], ntc: 0, ntcOnlyHighApr: 0, lowerOnlyCut: [], blindPulls: 0, blindPullsWasted: 0, monthsPoints: [], codes: {} };
  for (const a of people) {
    const r = E.nearestYes(lenders, a);
    const unmatched = r.evals.filter(e => e.status !== 'match').length;
    s.unmatchedShown += unmatched;
    // What a user picking the three lowest advertised rates would do without the screen.
    const byRate = lenders.slice().sort((x, y) => x.rate[0] - y.rate[0]).slice(0, 3);
    for (const l of byRate) { s.blindPulls++; const e = r.evals.find(x => x.lender === l.id); if (e.status !== 'match') s.blindPullsWasted++; }
    if (a.score == null) {
      s.ntc++;
      const offers = r.evals.filter(e => e.offer).map(e => e.offer.apr);
      if (offers.length && Math.min(...offers) >= 30) s.ntcOnlyHighApr++;
    }
    if (r.horizon === 'matched') { s.matched++; continue; }
    s.zeroAtAsk++;
    for (const e of r.evals) for (const x of (e.reasons || [])) s.codes[x.code] = (s.codes[x.code] || 0) + 1;
    if (r.horizon === 'now') {
      s.nowAmounts.push(r.change.type === 'longer_tenure' ? a.amount : r.change.amount);
      if (r.change.type === 'longer_tenure') {
        s.now_tenure++;
        const l = lenders.filter(x => r.unlocks.includes(x.id)).sort((x, y) => E.priceFor(x, a.score) - E.priceFor(y, a.score))[0];
        const rate = E.priceFor(l, a.score), T = r.change.tenure, t0 = a.tenure;
        const interest = n => E.emi(a.amount, rate, n) * n - a.amount;
        s.stretchExtra.push(interest(T) / interest(t0) - 1);
      }
      else { s.now_lower++; if (r.change.stretched) s.now_lower_stretched++; s.lowerOnlyCut.push(1 - r.change.amount / a.amount); }
    } else s[r.horizon]++;
    if (r.horizon === 'months') s.monthsPoints.push(r.change.points);
  }
  const med = v => { if (!v.length) return null; const w = v.slice().sort((x, y) => x - y); return w[Math.floor(w.length / 2)]; };
  const mean = v => v.length ? v.reduce((x, y) => x + y, 0) / v.length : null;
  return Object.assign(s, { avgUnmatchedShown: s.unmatchedShown / s.n, medianCut: med(s.lowerOnlyCut), medianPoints: med(s.monthsPoints), meanNowAmount: mean(s.nowAmounts), medianStretchExtra: med(s.stretchExtra), monthsScoreShare: s.monthsPoints.length ? s.monthsPoints.filter(x => x > 0).length / s.monthsPoints.length : null });
}
const api = { summarise };
if (typeof module !== 'undefined') module.exports = api; else root.Analyze = api;
})(typeof window !== 'undefined' ? window : globalThis);
