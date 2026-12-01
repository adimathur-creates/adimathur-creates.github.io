// Run: node --test tests/core.test.js
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const T = require('../src/core.js');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'samples', f), 'utf8');
const practice = () => T.analyze(read('practice-interview.txt'), { ledger: read('practice-ledger.txt') });

test('finds the interviewer from who asks the questions', () => {
  assert.strictEqual(practice().interviewer, 'Adi');
});

test('practice interview: 3 postable, 2 already told, short of the 5-post target', () => {
  const r = practice();
  assert.strictEqual(r.target, 5);
  assert.strictEqual(r.postable, 3);
  assert.strictEqual(r.told, 2);
  assert.match(r.verdict, /Short by 2/);
});

test('the near-churn story is postable and gets a story format', () => {
  const a = practice().answers[2];
  assert.strictEqual(a.result.grade, 'postable');
  assert.match(a.result.format, /^Story/);
  for (const k of ['moment', 'number', 'cost']) assert.ok(a.result.signals[k], k);
});

test('a buzzword pitch is thin and the follow-up quotes their own words back', () => {
  const a = practice().answers[0];
  assert.strictEqual(a.result.grade, 'thin');
  assert.match(a.result.followUp, /You said "really passionate"/);
});

test('"at the end of the day" is filler, not a moment', () => {
  const s = T.signalsOf('At the end of the day it is about empowering finance teams.');
  assert.ok(!s.moment);
});

test('a story already in the ledger is flagged as told', () => {
  const a = practice().answers[7];
  assert.strictEqual(a.result.grade, 'told');
  assert.strictEqual(a.result.repeat.title, 'Origin story');
});

test('without a ledger, the same answer is not called a repeat', () => {
  const r = T.analyze(read('practice-interview.txt'));
  assert.strictEqual(r.told, 0);
});

test('one-line answers get a "walk me through it" follow-up', () => {
  const a = practice().answers[4];
  assert.strictEqual(a.result.grade, 'thin');
  assert.match(a.result.followUp, /Walk me through the last time/);
});

test('weak questions are caught with a reason', () => {
  const qs = practice().weakQuestions.map((q) => q.question);
  assert.ok(qs.some((q) => /tell me about the company/i.test(q)));
  assert.ok(qs.some((q) => /Do you use AI/i.test(q)));
  assert.ok(qs.some((q) => /How do you hire/i.test(q)));
});

test('acronyms are not mistaken for names', () => {
  assert.ok(!T.signalsOf('We sold to CFOs and the ARR was fine and the CEO agreed.').named);
  assert.ok(T.signalsOf('That was our deal with Harbor Freight in spring.').named);
});

test('customer names and revenue get an approval note', () => {
  const card = practice().cards.find((c) => c.answer === 3);
  assert.ok(card.check.some((c) => /customer/i.test(c)));
  const r = T.analyze('Q: What happened?\nF: We hit $2M ARR in March after we signed Acme as a customer and almost lost them the same week.');
  assert.ok(r.cards[0].check.some((c) => /Revenue/.test(c)));
});

test('target follows the cadence', () => {
  const r = T.analyze(read('practice-interview.txt'), { postsPerWeek: 3, weeksBetween: 2 });
  assert.strictEqual(r.target, 6);
});

test('handles Q:/A: and timestamped transcripts', () => {
  const qa = T.analyze('Q: What went wrong last quarter?\nA: In March we lost our biggest customer, Northwind, because I ignored three warning emails. I now read every support escalation myself.');
  assert.strictEqual(qa.interviewer, 'Q');
  assert.strictEqual(qa.postable, 1);
  const ts = T.parseTranscript('[00:01:10] Sam: Why did you switch?\n[00:01:15] Lee: Because we were wrong about pricing.');
  assert.strictEqual(ts.turns.length, 2);
  assert.strictEqual(ts.interviewer, 'Sam');
});

test('follow-up call asks for the most useful unfinished answers first', () => {
  const f = practice().followUpCall;
  assert.ok(f.length >= 3);
  assert.ok(f.every((x) => x.ask));
});
