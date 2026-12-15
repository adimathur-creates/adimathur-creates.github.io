import test from 'node:test';
import assert from 'node:assert/strict';
import { randomCase, runRandom } from '../src/experiment.mjs';
import { diagnose, recovery } from '../src/diagnose.mjs';
test('500 random cases: after the resend, every record holds the latest value sent', () => {
  const r = runRandom(500);
  assert.equal(r.ours, 500);
  assert.ok(r.before < 500 && r.resendSame < 500);
});
test('500 random cases: every record that is wrong is reported, and nothing that is right', () => {
  for (let s = 1; s <= 500; s++) {
    const c = randomCase(s); const d = diagnose(c.t);
    const flagged = new Set(d.rows.filter((x) => x.state !== 'ok').map((x) => x.id));
    for (const [id, v] of c.want) assert.equal(flagged.has(id), c.rep.stored.get(id)?.disk_encrypted !== v, `case ${s} ${id}`);
  }
});
test('a resend never contains a record the filter was meant to stop', () => {
  for (let s = 1; s <= 500; s++) { const c = randomCase(s); if (!c.t.config.hasFilter) continue;
    for (const q of recovery(c.t, diagnose(c.t)).requests) assert.equal(JSON.parse(q.raw).env, 'production'); }
});
