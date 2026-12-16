const assert = require('assert');
const E = require('../src/estate'), S = require('../src/sim'), T = require('../src/tier'), C = require('../src/card');
let n = 0; const ok = (name, fn) => { fn(); n++; console.log('PASS', name); };
const base = { users: 10, unattended: false, writes: false, sor: false, external: false, money: false, spend: 100 };
const w = E.make();

ok('Tier: a small read-only app is low; points add up exactly as the rules say', () => {
  assert.equal(T.tier(base), 'low');
  assert.equal(T.score(Object.assign({}, base, { users: 50 })).points, 2);
  assert.equal(T.tier(Object.assign({}, base, { users: 50, writes: true })), 'medium');
  assert.equal(T.tier(Object.assign({}, base, { unattended: true, writes: true, external: true, users: 1 })), 'medium');
  assert.equal(T.tier(Object.assign({}, base, { unattended: true, writes: true, external: true, sor: true })), 'high');
  assert.equal(T.score(Object.assign({}, base, { users: 500 })).points, 3);
});
ok('Tier: each rule fires at its threshold and not one below', () => {
  assert(!T.RULES.find(r => r.key === 'users50').test(Object.assign({}, base, { users: 49 })));
  assert(T.RULES.find(r => r.key === 'spend').test(Object.assign({}, base, { spend: 5000 })));
  assert(!T.RULES.find(r => r.key === 'spend').test(Object.assign({}, base, { spend: 4999 })));
});
ok('The publish screen asks a low-tier builder nothing', () => assert.equal(T.ASK.low.length, 0));
ok('Same seed, same world, same results', () => assert.deepStrictEqual(S.compare(E.make()), S.compare(E.make())));
ok('Nothing is built after its builder has left', () => { for (const a of w.artifacts) { const b = w.builders[a.builder]; if (b.exit != null) assert(a.created < Math.max(1, b.exit)); } });
ok('Every policy faces the same estate: with no rules, everything gets built', () => assert.equal(S.run(w, 'none').built, w.artifacts.length));
ok('Gate-all: no unowned automation ever runs, and IT reviews every unattended one', () => {
  const g = S.run(w, 'gate'); assert.equal(g.zombieWeeks, 0);
  assert.equal(g.itHours, w.artifacts.filter(a => a.unattended).length * S.DEF.gateItHours);
});
ok('Tiered: no automation that changes data runs unowned for more than 2 weeks in a row', () => assert(S.run(w, 'tiered').maxZombieSpell <= 2));
ok('Without the handover on exit, unowned weeks come back (the handover is doing the work)', () => {
  const full = S.run(w, 'tiered'), noHand = S.run(w, 'tiered', { handover: false });
  assert(noHand.zombieWeeks > 10 * full.zombieWeeks);
});
ok('Moving high-tier automations to team connections without a handover is worse than doing nothing for them', () => {
  assert(S.run(w, 'tiered', { handover: false }).zombieHighWeeks > S.run(w, 'none').zombieHighWeeks);
});
ok('Results hold on 3 other seeds: tiered has fewer unowned weeks than none and fewer hours and lost builds than gate', () => {
  for (const seed of [1, 7, 99]) { const ww = E.make({ seed }); const [none, gate, tiered] = S.compare(ww);
    assert(tiered.zombieWeeks < none.zombieWeeks / 10); assert(tiered.notBuilt < gate.notBuilt / 10);
    assert(tiered.builderHours + tiered.leadHours < (gate.builderHours + gate.itHours) / 5); }
});
ok('Handover cards have every field filled, for every artifact whose builder leaves', () => {
  let c = 0; for (const a of w.artifacts) { const b = w.builders[a.builder]; if (b.exit != null) { const k = C.card(a, w, b.exit); assert(k.lines.length === 7 && k.choices.length === 3); c++; } }
  assert(c > 100);
});
ok('A card refuses to render with a missing field instead of guessing', () => {
  const a = Object.assign({}, w.artifacts[0], { conns: [999] }); assert.throws(() => C.card(a, w, 3));
});
console.log(`\n${n} tests passed`);
