const assert = require('assert');
const E = require('../src/engine'), { LENDERS } = require('../src/lenders'), P = require('../src/population'), V = require('../src/view'), A = require('../src/analyze');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS', name); };
const near = (x, y, tol) => Math.abs(x - y) <= tol;

ok('EMI matches the textbook value (₹5L, 12%, 36 months = ₹16,607.15)', () => assert(near(E.emi(500000, 12, 36), 16607.15, 0.01)));
ok('Present value is the inverse of EMI', () => { for (const [P0, r, t] of [[300000, 15.5, 48], [75000, 30, 12], [2e6, 10.5, 84]]) assert(near(E.pvFromEmi(E.emi(P0, r, t), r, t), P0, 0.01)); });
ok('APR equals the rate when there is no fee, and rises with a fee', () => {
  const m = E.emi(500000, 14, 36); assert(near(E.apr(500000, 0, m, 36), 14, 0.001));
  assert(E.apr(500000, 11800, m, 36) > 14.5);
});
ok('Price is the best rate at 800+, the worst at 650 or no history', () => { const l = LENDERS[0]; assert.equal(E.priceFor(l, 820), l.rate[0]); assert.equal(E.priceFor(l, 650), l.rate[1]); assert.equal(E.priceFor(l, null), l.rate[1]); });

const base = { score: 760, income: 60000, emp: 'salaried', workM: 36, age: 30, existingEmi: 0, amount: 300000, tenure: 36, city: 'metro' };
ok('Each gate fires at threshold minus one and clears at the threshold', () => {
  for (const l of LENDERS) {
    const a = Object.assign({}, base, { emp: l.emp[0] });
    const ms = (a.emp === 'self' && l.minScoreSE) || l.minScore, mi = (a.emp === 'self' && l.minIncomeSE) || l.minIncome;
    assert(E.gates(l, Object.assign({}, a, { score: ms - 1 })).some(g => g.code === 'score'));
    assert(!E.gates(l, Object.assign({}, a, { score: ms })).some(g => g.code === 'score'));
    assert(E.gates(l, Object.assign({}, a, { income: mi - 1 })).some(g => g.code === 'income'));
    assert(!E.gates(l, Object.assign({}, a, { income: mi })).some(g => g.code === 'income'));
    assert(E.gates(l, Object.assign({}, a, { workM: l.minWorkM - 1 })).some(g => g.code === 'work') === (l.minWorkM > 0));
  }
});
ok('Capacity never breaks the income multiple, the lender maximum or the EMI limit', () => {
  for (const a of P.make({ n: 3000, seed: 11 })) for (const l of LENDERS) {
    if (E.gates(l, a).length) continue;
    const T = Math.min(a.tenure, E.maxTenureFor(l, a)), c = E.capacity(l, a, T);
    assert(c <= l.maxAmt && c <= l.mult * a.income + 1);
    if (c > 0) assert(E.emi(c, E.priceFor(l, a.score), T) + a.existingEmi <= l.foir * a.income + 1);
  }
});

const people = P.make({ n: 4000, seed: 3 });
ok('Nearest yes: "matched" always has an offer at the asked amount', () => { for (const a of people) { const r = E.nearestYes(LENDERS, a); if (r.horizon === 'matched') assert(r.evals.some(e => e.status === 'match')); } });
ok('Nearest yes, longer tenure: the suggested tenure works, and 6 months shorter would not', () => {
  for (const a of people) { const r = E.nearestYes(LENDERS, a); if (r.change && r.change.type === 'longer_tenure') {
    const T = r.change.tenure; const open = LENDERS.filter(l => !E.gates(l, a).length && a.amount >= l.minAmt);
    assert(r.unlocks.length && r.unlocks.every(id => { const l = LENDERS.find(x => x.id === id); return E.capacity(l, a, Math.min(T, E.maxTenureFor(l, a))) >= a.amount; }));
    if (T - 6 >= a.tenure) assert(open.every(l => E.capacity(l, a, Math.min(T - 6, E.maxTenureFor(l, a))) < a.amount));
  } }
});
ok('Nearest yes, lower amount: no lender can lend more than the suggested amount at any tenure', () => {
  for (const a of people) { const r = E.nearestYes(LENDERS, a); if (r.change && r.change.type === 'lower_amount') {
    const open = LENDERS.filter(l => !E.gates(l, a).length);
    for (const l of open) for (let T = 12; T <= E.maxTenureFor(l, a); T += 6) { const c = E.capacity(l, a, T); if (c >= l.minAmt) assert(c <= r.change.amount); }
    assert(r.change.amount < a.amount);
  } }
});
ok('Nearest yes, months: the named score gain opens a lender, one point less does not', () => {
  let seen = 0;
  for (const a of people) { const r = E.nearestYes(LENDERS, a); if (r.horizon === 'months' && r.change.points > 0) {
    seen++;
    const up = Object.assign({}, a, { score: a.score + r.change.points, workM: a.workM + r.change.months });
    assert(['matched', 'now'].includes(E.nearestYes(LENDERS, up).horizon));
    const less = Object.assign({}, a, { score: a.score + r.change.points - 1, workM: a.workM + r.change.months });
    assert(!['matched', 'now'].includes(E.nearestYes(LENDERS, less).horizon));
  } }
  assert(seen > 50);
});
ok('Nearest yes never names a lender to pick: it names a change and how many lenders it opens', () => {
  for (const a of people.slice(0, 1000)) { const r = E.nearestYes(LENDERS, a); if (r.change) { assert(!('lender' in r.change)); assert(Array.isArray(r.unlocks)); } }
});
ok('Offer screen meets para 6: every offer has lender, amount, tenor, APR, EMI, penal charges and a KFS link; every unmatched lender is named', () => {
  for (const a of people.slice(0, 1500)) {
    const s = V.screen(LENDERS, a);
    for (const o of s.matched.concat(s.lower)) for (const k of ['lender', 'amount', 'tenure', 'apr', 'emi', 'penal', 'kfs']) assert(o[k] != null && o[k] !== '');
    assert.equal(s.matched.length + s.lower.length + s.unmatched.length, LENDERS.length);
    for (let i = 1; i < s.matched.length; i++) assert(s.matched[i - 1].apr <= s.matched[i].apr);
    assert(s.sortRule.length > 10);
  }
});
ok('Same seed, same population, same summary', () => { assert.deepStrictEqual(A.summarise(LENDERS, P.make({ n: 2000 })), A.summarise(LENDERS, P.make({ n: 2000 }))); });
console.log(`\n${n} tests passed`);
const X = require('../src/explain');
ok('Every reason code and change type the engine can produce has an English and a Hinglish line', () => {
  const codes = new Set(); for (const a of P.make({ n: 4000, seed: 5 })) { const r = E.nearestYes(LENDERS, a); r.evals.forEach(e => (e.reasons || []).forEach(x => codes.add(x.code))); if (r.change) codes.add(r.change.type); }
  for (const c of codes) assert(X.T[c] && X.T[c].en && X.T[c].hi, 'missing ' + c);
});
ok('No line promises approval, pressures, or picks a lender', () => { for (const k in X.T) for (const lang of ['en', 'hi']) assert(!X.BANNED.test(X.T[k][lang]), k + ' ' + lang); });
ok('A line with a missing value throws instead of guessing', () => { assert.throws(() => X.say('score', 'en', { need: 720 })); assert.equal(X.say('score', 'en', { need: 720, have: 702 }), 'This lender needs a credit score of 720. Yours is 702.'); });
console.log(`${n} tests passed in total`);
ok('Whenever a longer tenure is offered today, a smaller loan at the person\'s own tenure is offered too', () => {
  for (const a of P.make({ n: 4000, seed: 9 })) { const r = E.nearestYes(LENDERS, a); if (r.horizon === 'now') assert(r.alt && r.alt.amount > 0, 'no own-tenure option'); }
});
console.log(`${n} tests passed in total`);
