// node run.js  -> results/results.json (every number on the page comes from here)
'use strict';
const fs = require('fs');
const m = require('./src/model.js');
const cases = require('./data/ether_cases.json');
const RUNS = 300;
const S = ['open', 'prove3', 'templates'];
const pack = (o) => Object.fromEntries(S.map((s) => [s, m.average(s, RUNS, o)]));

const out = { runs: RUNS, assumptions: m.DEFAULTS, base: pack({}), baselineAtPublish: pack({ baselineAtPublish: true }) };
out.reviewSweep = [7, 10, 14, 21, 28].map((d) => ({ days: d, ...Object.fromEntries(['open', 'prove3'].map((s) => [s, m.average(s, RUNS, { securityReviewDays: d })])) }));
out.sensitivity = [
  ['Team apps survive no better than personal ones', { sharedLift: 0 }],
  ['Before-number adds nothing to survival', { baselineLift: 0 }],
  ['Half the deployment hours (300)', { teamHours: 300 }],
  ['Double the deployment hours (1,200)', { teamHours: 1200 }],
].map(([label, o]) => ({ label, open: m.average('open', RUNS, o), prove3: m.average('prove3', RUNS, o) }));
let win = 0, winTrue = 0;
for (let s = 1; s <= RUNS; s++) {
  const a = m.simulate('open', s * 7919), b = m.simulate('prove3', s * 7919);
  if (b.provable > a.provable) win++;
  if (b.trueValue > a.trueValue) winTrue++;
}
out.perRun = { prove3BeatsOpenProvable: win, prove3BeatsOpenTrue: winTrue };
out.triage = m.FUNCTIONS.map((f) => ({ id: f.id, name: f.name, score: +m.triageScore(f).toFixed(1) })).sort((a, b) => b.score - a.score);
out.cases = {
  total: cases.length,
  nonEngineerBuilders: cases.filter((c) => c.builderIsEngineer === false).length,
  withBeforeNumber: cases.filter((c) => c.baselineInPost).length,
  reachOnly: cases.filter((c) => !c.baselineInPost).map((c) => c.area),
};
fs.mkdirSync('results', { recursive: true });
fs.writeFileSync('results/results.json', JSON.stringify(out, null, 1));
const L = (v) => (v / 1e5).toFixed(1);
for (const s of S) console.log(s, 'true', L(out.base[s].trueValue), 'provable', L(out.base[s].provable), 'builders', out.base[s].builders.toFixed(0), 'apps', out.base[s].published.toFixed(0), 'alive', out.base[s].alive.toFixed(0), 'blocked', out.base[s].blockedApps.toFixed(0));
console.log('BAP open provable', L(out.baselineAtPublish.open.provable), 'prove3', L(out.baselineAtPublish.prove3.provable));
console.log(JSON.stringify(out.perRun), JSON.stringify(out.cases));
for (const r of out.reviewSweep) console.log('review', r.days, L(r.open.trueValue), L(r.prove3.trueValue), L(r.open.provable), L(r.prove3.provable), r.open.blockedApps.toFixed(0), r.prove3.blockedApps.toFixed(0));
for (const r of out.sensitivity) console.log(r.label, L(r.open.trueValue), L(r.prove3.trueValue), L(r.open.provable), L(r.prove3.provable));
