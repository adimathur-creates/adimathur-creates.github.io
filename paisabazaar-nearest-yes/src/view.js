// The offer screen as data: what RBI's para 6 asks a marketplace to show, plus the nearest yes.
(function (root) {
const E = typeof module !== 'undefined' ? require('./engine') : root.Engine;
const SORT_RULE = 'Lowest APR first. The same rule for every lender, published on the page.';
function screen(lenders, a) {
  const r = E.nearestYes(lenders, a);
  const name = id => { const l = lenders.find(x => x.id === id); return `Lender ${l.id} (${l.kind})`; };
  const card = e => ({ lender: name(e.lender), amount: e.offer.amount, tenure: e.offer.tenure, apr: e.offer.apr, rate: e.offer.rate, emi: e.offer.emi, fee: e.offer.fee, penal: e.offer.penal, kfs: `#kfs-${e.lender}` });
  const byApr = (x, y) => x.apr - y.apr || x.lender.localeCompare(y.lender);
  const matched = r.evals.filter(e => e.status === 'match').map(card).sort(byApr);
  const lower = r.evals.filter(e => e.status === 'lower').map(card).sort(byApr);
  const unmatched = r.evals.filter(e => e.status === 'unmatched').map(e => {
    const rs = e.reasons.slice().sort((x, y) => E.ORDER[y.horizon] - E.ORDER[x.horizon]);
    return { lender: name(e.lender), reason: rs[0].text, horizon: rs[0].horizon, more: rs.slice(1).map(x => x.text) };
  }).sort((x, y) => x.lender.localeCompare(y.lender));
  return { sortRule: SORT_RULE, matched, lower, unmatched, nearest: r.horizon === 'matched' ? null : { horizon: r.horizon, change: r.change, alt: r.alt || null, unlocks: r.unlocks.map(name) } };
}
const api = { screen, SORT_RULE };
if (typeof module !== 'undefined') module.exports = api; else root.View = api;
})(typeof window !== 'undefined' ? window : globalThis);
