// Scores the LLM judge's saved answers against the same hand labels, and compares with the keyword checks.
const data = require('../data/calls.json');
const raw = require('../results/llm_judge_raw.json').answers;
const kw = require('./score_calls');
const MAP = { notice: 'recording_notice', rightParty: 'right_party_confirmed', thirdParty: 'third_party_answered', misleading: 'harsh_or_misleading', distress: 'borrower_distress', preference: 'timing_request', complaintNoGrievance: 'complaint_without_grievance' };
const prefType = (l) => (l === null ? 'none' : l === 'late-request' ? 'outside_hours' : 'avoid_within_hours');
function llmGot(c, k) { const a = raw[c.id][MAP[k]]; return k === 'preference' ? a : a === 'yes'; }
function want(c, k) { return k === 'preference' ? prefType(c.label[k]) : c.label[k]; }
function score(split) {
  const out = { split, byCheck: {}, misses: [] };
  for (const k of Object.keys(MAP)) out.byCheck[k] = { right: 0, of: 0 };
  for (const c of data.calls.filter((x) => split === 'all' || x.split === split)) {
    for (const k of Object.keys(MAP)) {
      const g = llmGot(c, k), w = want(c, k); out.byCheck[k].of++;
      if (g === w) out.byCheck[k].right++; else out.misses.push({ id: c.id, check: k, expected: w, got: g });
    }
  }
  return out;
}
// For the two checks where a miss hurts a borrower, flag the call if either method flags it.
function union(split) {
  const res = {};
  for (const k of ['distress', 'misleading']) {
    let caught = 0, pos = 0, falseAlarms = 0, neg = 0;
    for (const c of data.calls.filter((x) => x.split === split)) {
      const p = kw.predict(c.turns); const flag = (k === 'distress' ? p.distress : p.misleading) || llmGot(c, k);
      if (c.label[k]) { pos++; if (flag) caught++; } else { neg++; if (flag) falseAlarms++; }
    }
    res[k] = { caught, of: pos, falseAlarms, ofClean: neg };
  }
  return res;
}
module.exports = { score, union };
if (require.main === module) console.log(JSON.stringify({ dev: score('dev'), heldout: score('heldout'), unionHeldout: union('heldout') }, null, 1));
