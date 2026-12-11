const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const R = require('../src/rules');
const S = require('../src/sim');
const score = require('../src/score_calls');

const ok = { recordingNotice: true, grievanceDetails: true };
const st = (o) => Object.assign({ dpd: 20, log: [] }, o);

test('no recovery calls before 08:00 or after 19:00', () => {
  assert.equal(R.gate({ channel: 'voicebot', minute: 7 * 60 + 50, day: 0, ...ok }, st()).rule, 'G5');
  assert.equal(R.gate({ channel: 'human', minute: 19 * 60, day: 0, ...ok }, st()).rule, 'G5');
  assert.equal(R.gate({ channel: 'human', minute: 18 * 60 + 59, day: 0, ...ok }, st()).decision, 'allow');
});
test('a time the borrower asked for is allowed even after 19:00', () => {
  assert.equal(R.gate({ channel: 'human', minute: 20 * 60 + 15, day: 0, ...ok }, st({ allowedOutside: [20 * 60, 21 * 60] })).decision, 'allow');
});
test('a stated no-call window stops every calling channel but not messages', () => {
  const s = st({ avoid: [600, 1080] });
  assert.equal(R.gate({ channel: 'voicebot', minute: 700, day: 0, ...ok }, s).rule, 'G6');
  assert.equal(R.gate({ channel: 'human', minute: 700, day: 0, ...ok }, s).rule, 'G6');
  assert.equal(R.gate({ channel: 'sms', minute: 700, day: 0, ...ok }, s).decision, 'allow');
  assert.equal(R.gate({ channel: 'voicebot', minute: 700, day: 0, ...ok }, s).retryAt, 1080);
});
test('the call cap counts calls from all channels together', () => {
  const log = [{ day: 0, channel: 'voicebot', decision: 'allow' }, { day: 0, channel: 'human', decision: 'allow' }, { day: 0, channel: 'voicebot', decision: 'allow' }];
  assert.equal(R.gate({ channel: 'human', minute: 900, day: 0, ...ok }, st({ log })).rule, 'G7');
  assert.equal(R.gate({ channel: 'human', minute: 900, day: 1, ...ok }, st({ log })).decision, 'allow');
});
test('only one conversation a day', () => {
  const log = [{ day: 0, channel: 'voicebot', decision: 'allow', conversation: true }];
  assert.equal(R.gate({ channel: 'human', minute: 900, day: 0, ...ok }, st({ log })).rule, 'G8');
});
test('stated distress blocks automated contact until the hardship team has spoken', () => {
  assert.equal(R.gate({ channel: 'voicebot', minute: 600, day: 0, ...ok }, st({ distress: 'job loss' })).rule, 'G2');
  assert.equal(R.gate({ channel: 'voicebot', minute: 600, day: 0, ...ok }, st({ distress: 'job loss', hardshipReviewed: true })).decision, 'allow');
});
test('scripts need a recording notice and grievance officer details', () => {
  assert.equal(R.gate({ channel: 'voicebot', minute: 600, day: 0, recordingNotice: false, grievanceDetails: true }, st()).rule, 'G3');
  assert.equal(R.gate({ channel: 'sms', minute: 600, day: 0, recordingNotice: false, grievanceDetails: false }, st()).rule, 'G4');
});
test('reminders before the due date are not recovery contacts', () => {
  assert.equal(R.gate({ channel: 'voicebot', minute: 21 * 60, day: 0, ...ok }, st({ dpd: 0 })).rule, 'G0');
});
test('conduct checks: relative on the phone, threats, preferences', () => {
  const f = R.check([{ who: 'agent', text: 'Aapka 5,000 due hai' }, { who: 'customer', text: 'Main unki wife bol rahi hoon' }]);
  assert.equal(f.thirdParty, true); assert.equal(f.rightParty, false); assert.equal(f.notice, false);
  assert.ok(R.check([{ who: 'agent', text: 'Kal police aa jayegi' }]).misleading.length > 0);
  assert.deepEqual(R.preference('6 baje ke baad call karna').avoid, [480, 1080]);
  assert.deepEqual(R.preference('please call before 11 am').avoid, [660, 1140]);
  assert.deepEqual(R.preference('office time mein phone mat karo').avoid, [600, 1080]);
});
test('every dev call is scored right', () => {
  const s = score.score('dev');
  for (const [k, v] of Object.entries(s.byCheck)) assert.equal(v.right, v.of, k);
});
test('held-out result is still the first run (rules were not tuned on it)', () => {
  const frozen = JSON.parse(fs.readFileSync(__dirname + '/../results/heldout_first_run.json', 'utf8'));
  assert.deepEqual(score.score('heldout').byCheck, frozen.byCheck);
});
test('simulation: shared rules never exceed the cap or call inside a stated window, and runs are repeatable', () => {
  const a = S.run({ seeds: 2, borrowers: 500 }); const b = S.run({ seeds: 2, borrowers: 500 });
  assert.deepEqual(a, b);
  assert.equal(a.arms.shared.overCapDays.mean, 0);
  assert.equal(a.arms.shared.inStatedWindow.mean, 0);
  assert.equal(a.arms.shared.distressContactsBeforePerson.mean, 0);
  assert.ok(a.arms.separate.overCapDays.mean > 0);
});

test('LLM judge scores match the saved answers', () => {
  const L = require('../src/score_llm');
  const h = L.score('heldout').byCheck;
  assert.equal(Object.values(h).reduce((a, c) => a + c.right, 0), 79);
  assert.equal(L.union('heldout').distress.caught, 3);
});
