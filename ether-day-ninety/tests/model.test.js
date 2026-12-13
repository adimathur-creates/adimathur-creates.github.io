'use strict';
const assert = require('assert');
const m = require('../src/model.js');
const cases = require('../data/ether_cases.json');
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok', n, name); };

t('same seed gives the same result', () => {
  assert.deepStrictEqual(m.simulate('open', 42), m.simulate('open', 42));
});
t('triage starts with collections, credit operations and support', () => {
  const top = [...m.FUNCTIONS].sort((a, b) => m.triageScore(b) - m.triageScore(a)).slice(0, 3).map((f) => f.id);
  assert.deepStrictEqual(top, ['collections', 'creditops', 'support']);
});
t('accounting holds: alive <= published, provable <= true value', () => {
  for (const s of ['open', 'prove3', 'templates']) for (let i = 1; i < 40; i++) {
    const r = m.simulate(s, i);
    assert(r.alive <= r.published && r.provable <= r.trueValue + 1e-6 && r.connectionsLive <= r.connectionsRequested);
  }
});
t('clearing three connections in week 0 blocks fewer apps than opening up', () => {
  assert(m.average('prove3', 100).blockedApps < m.average('open', 100).blockedApps / 2);
});
t('prove-three gives at least 1.8x the provable value at base assumptions', () => {
  assert(m.average('prove3', 200).provable > 1.8 * m.average('open', 200).provable);
});
t('the answer flips: with 7-day security reviews, opening up gives more total value', () => {
  assert(m.average('open', 200, { securityReviewDays: 7 }).trueValue > m.average('prove3', 200, { securityReviewDays: 7 }).trueValue);
});
t('asking for the before-number at publish at least triples provable value when open', () => {
  assert(m.average('open', 200, { baselineAtPublish: true }).provable > 2.9 * m.average('open', 200).provable);
});
t('prove-three still leads on provable value if team apps survive no better', () => {
  assert(m.average('prove3', 200, { sharedLift: 0 }).provable > m.average('open', 200, { sharedLift: 0 }).provable);
});
t('Ether case data: 9 wins, 7 non-engineer builders, 6 state a before-number', () => {
  assert.strictEqual(cases.length, 9);
  assert.strictEqual(cases.filter((c) => c.builderIsEngineer === false).length, 7);
  assert.strictEqual(cases.filter((c) => c.baselineInPost).length, 6);
});
t('page numbers match results.json (run build_page.js first)', () => {
  const fs = require('fs');
  const path = require('path');
  const R = JSON.parse(fs.readFileSync(path.join(__dirname, '../results/results.json'), 'utf8'));
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const L = (v) => '₹' + (v / 1e5).toFixed(1) + 'L';
  for (const v of [R.base.open.provable, R.base.prove3.provable, R.baselineAtPublish.open.provable, R.base.open.trueValue]) assert(html.includes(L(v)), 'missing ' + L(v));
});
console.log(n + ' tests passed');
