// Scores the conduct checks against hand labels. Usage: node src/score_calls.js [dev|heldout|all]
const R = require('./rules');
const data = require('../data/calls.json');
const KEYS = ['notice', 'rightParty', 'thirdParty', 'misleading', 'distress', 'preference', 'complaintNoGrievance'];
function predict(turns) {
  const f = R.check(turns);
  return {
    notice: f.notice, rightParty: f.rightParty, thirdParty: f.thirdParty,
    misleading: f.misleading.length > 0, distress: !!f.distress,
    preference: f.preference ? f.preference.avoid : null,
    complaintNoGrievance: f.complaint && !f.grievanceGiven,
  };
}
function same(k, p, l) {
  if (k === 'preference') {
    if (l === 'late-request') return false; // checker cannot handle requests to call after 19:00
    if (l === null || p === null) return l === p;
    return p[0] === l[0] && p[1] === l[1];
  }
  return p === l;
}
function score(split) {
  const calls = data.calls.filter((c) => split === 'all' || c.split === split);
  const out = { split, calls: calls.length, byCheck: {}, misses: [] };
  for (const k of KEYS) out.byCheck[k] = { right: 0, of: 0, missed: 0, falseAlarm: 0 };
  for (const c of calls) {
    const p = predict(c.turns);
    for (const k of KEYS) {
      const ok = same(k, p[k], c.label[k]);
      const b = out.byCheck[k]; b.of++; if (ok) b.right++;
      if (!ok) {
        const labelOn = k === 'preference' ? c.label[k] !== null : (k === 'notice' || k === 'rightParty') ? c.label[k] === false : c.label[k] === true;
        if (labelOn) b.missed++; else b.falseAlarm++;
        out.misses.push({ id: c.id, check: k, expected: c.label[k], got: p[k] });
      }
    }
  }
  return out;
}
module.exports = { score, predict };
if (require.main === module) console.log(JSON.stringify(score(process.argv[2] || 'dev'), null, 1));
