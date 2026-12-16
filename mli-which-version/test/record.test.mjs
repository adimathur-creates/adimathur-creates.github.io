import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { compare, decide, cusipOk, checks, explain, rounds, flat } from '../src/record.mjs';
import { swaps, typoTest } from '../src/typos.mjs';
const notes = JSON.parse(readFileSync(new URL('../data/notes.json', import.meta.url))), by = id => notes.find(n => n.id === id);
const steps = n => n.versions.slice(1).map((v, i) => decide(compare(n.versions[i], v)));
const kinds = (n, i) => Object.fromEntries(compare(n.versions[i], n.versions[i + 1]).map(r => [r.field, r.kind]));
test('every version read from a filing passes every sum', () => { for (const n of notes) n.versions.forEach((v, i) => assert.deepEqual(checks(v, n.versions.slice(0, i)), [], n.id + v.label)); });
test('CUSIP check digit agrees with well-known securities', () => {
  for (const c of ['037833100', '594918104', '17275R102', '38259P508']) assert.ok(cusipOk(c), c);
  for (const c of ['037833101', '95001HKX', 'O37833100']) assert.ok(!cusipOk(c), c);
});
test('both the old and the new CUSIP are valid, so the digit cannot catch this case', () => assert.ok(cusipOk('09711Y718') && cusipOk('09712GAP9')));
test('decisions for the four notes', () => {
  assert.deepEqual(steps(by('rty-sx5e-2030')), ['accept', 'review']);
  assert.deepEqual(steps(by('cusip-2029')), ['stop']);
  assert.deepEqual(steps(by('rty-spx-sx5e-2030')), ['log only']);
  assert.deepEqual(steps(by('dell-2029')), ['accept']);
});
test('a partial source never claims a change it cannot see', () => { const k = kinds(by('rty-sx5e-2030'), 1); assert.equal(k.couponRate, 'restated'); assert.equal(k.estimatedValue, 'unseen'); });
test('pricing below the promised minimum stops', () => { const n = structuredClone(by('dell-2029')); n.versions[1].fields.couponRate = 14.65; assert.equal(steps(n)[0], 'stop'); assert.ok(checks(n.versions[1], [n.versions[0]]).length); });
test('a final term that moves without a restatement goes to review', () => { const n = structuredClone(by('rty-spx-sx5e-2030')); n.versions[1].status = 'final'; n.versions[1].fields.couponRate = 10.5; assert.equal(steps(n)[0], 'review'); });
test('vendor mismatch reasons', () => {
  const n = by('rty-sx5e-2030'), e = (f, v) => explain(n, f, v).answer;
  assert.equal(e('couponRate', 8.9), 'match'); assert.equal(e('couponRate', 8.65), 'old version'); assert.equal(e('couponRate', 9.8), 'unexplained');
  assert.equal(e('couponThreshold.RTY', 1164.57), 'rounding'); assert.equal(e('couponThreshold.RTY', 1164.58), 'unexplained'); assert.equal(e('start.SPX', 1), 'no source');
  assert.equal(explain(by('cusip-2029'), 'cusip', '09711Y718').answer, 'old version');
});
test('rounding', () => { assert.ok(rounds(39.125, 39.13)); assert.ok(!rounds(39.125, 39.14)); });
test('wrong thresholds, coupon cash, proceeds and dates are caught', () => {
  for (const [f, v] of [['couponCash', 26], ['proceeds', 1032810], ['maturityDate', '2026-07-01'], ['couponThresholdPct', 70]]) { const x = structuredClone(by('rty-spx-sx5e-2030').versions[1]); x.fields[f] = v; assert.ok(checks(x).length, f); }
});
test('digit swaps', () => { assert.deepEqual(swaps(907.06).sort(), [97.06, 970.06, 900.76, 907.6].sort()); assert.deepEqual(swaps(100), [10]); assert.deepEqual(swaps(8.9), [9.8]); });
test('typo tally adds up and source data is untouched', () => { const before = JSON.stringify(notes), t = typoTest(notes); assert.equal(JSON.stringify(notes), before); for (const x of Object.values(t)) assert.ok(x.caught <= x.tried && x.tried); });
test('flat keeps ranges whole', () => assert.deepEqual(flat({ a: { min: 1 }, b: { X: 2 } }), { a: { min: 1 }, 'b.X': 2 }));
