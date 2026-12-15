// Runs the real JSONata library (the language Sprinto's docs name) instead of my own copy.
import test from 'node:test';
import assert from 'node:assert/strict';
import jsonata from 'jsonata';
const run = (x, i) => jsonata(x).evaluate(i);
const filter = 'event_type = "server.updated" and environment = "production"'; // the example in the docs
const rec = { event_type: 'server.updated', environment: 'production' };

test('$boolean("false") is true, as the docs warn', async () => assert.equal(await run('$boolean("false")', {}), true));
test('the docs filter passes one record and a list of one', async () => {
  assert.equal(await run(filter, rec), true);
  assert.equal(await run(filter, [rec]), true);
});
test('the same filter turns false on a list of two or more', async () => {
  assert.equal(await run(filter, [rec, rec]), false);
  assert.equal(await run(filter, [rec, rec, rec]), false);
});
test('a filter that works for both one record and a list', async () => {
  const f = '$count($[event_type = "server.updated" and environment = "production"]) > 0';
  assert.equal(await run(f, rec), true);
  assert.equal(await run(f, [rec, rec]), true);
  assert.equal(await run(f, [{ ...rec, environment: 'staging' }]), false);
});
test('the documented extract step accepts one record or a list', async () => {
  for (const p of [rec, [rec], [rec, rec]]) assert.ok(Array.isArray(await run('[$$.params.webhookPayload]', { params: { webhookPayload: p } })));
});
test('the exact fixes given to customers work', async () => {
  const f = '$count($[environment = "production"]) > 0';
  assert.equal(await run(f, rec), true); assert.equal(await run(f, [rec, rec]), true); assert.equal(await run(f, { environment: 'staging' }), false);
  const map = '$map($, function($d) {{ "disk_encrypted": $d.disk_encrypted = "true" }})';
  const out = await run(map, [{ disk_encrypted: 'true' }, { disk_encrypted: 'false' }]);
  assert.deepEqual(out.map((x) => x.disk_encrypted), [true, false]);
});
