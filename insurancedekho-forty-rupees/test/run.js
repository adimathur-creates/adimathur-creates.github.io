const assert = require('assert');
const m = require('../src/model');
const s = require('../src/suitability');
const cases = require('../src/cases');
const P = id => m.PRODUCTS.find(p => p.id === id);
// caps reproduce InsuranceDekho's own example: Rs 800 at 5% = Rs 40
assert.strictEqual(m.commission(P('new2w'), 'city'), 40);
// uplift adds 10% / 20% of the cap
assert.ok(Math.abs(m.commission(P('new2w'), 'town') - 44) < 1e-9);
assert.ok(Math.abs(m.commission(P('new2w'), 'rural') - 48) < 1e-9);
// renewal health gets no uplift
assert.strictEqual(m.commission(P('healthRenew'), 'rural'), 750);
// old 2W: 10% of 800 + 2.5% of 714
assert.ok(Math.abs(m.commission(P('old2w'), 'city') - 97.85) < 1e-9);
// unit economics identity
const u = m.unit(P('oldcar'));
assert.ok(Math.abs(u.commission * 0.98 - u.toPartner - u.keep) < 1e-9);
// maxPartnerShare is consistent with unit()
const ms = m.maxPartnerShare(P('healthNew'), 10);
const back = m.unit(P('healthNew'), { partnerShare: ms });
assert.ok(Math.abs(back.minutes - 10) < 1e-6);
// suitability cases
let pass = 0;
for (const t of cases) {
  const got = s.check(t.c).flags.map(f => f.rule).sort();
  assert.deepStrictEqual(got, [...t.expect].sort(), `case ${t.id}: ${t.who} -> ${got}`);
  pass++;
}
console.log(`model checks ok; suitability ${pass}/${cases.length} cases match`);
