import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { start } from '../src/server.mjs';
const post = async (port, body, headers) => { const r = await fetch(`http://localhost:${port}/ingestion-webhook/demo`, { method: 'POST', body, headers }); return [r.status, await r.json()]; };
test('over real HTTP: 202, then 202 but not stored, then duplicate', async () => {
  const s = await start({ port: 18787 }); const h = { 'x-api-key': 'test-key' };
  const a = '{"identifier":"a","name":"a"}', b = '{"identifier":"b","name":"b"}';
  assert.equal((await post(18787, a, h))[0], 202); assert.equal((await post(18787, b, h))[0], 202);
  assert.deepEqual(await post(18787, b, h), [200, { status: 'duplicate' }]);
  assert.equal((await post(18787, a, { 'x-api-key': 'wrong' }))[0], 401);
  const stored = await (await fetch('http://localhost:18787/entities')).json();
  assert.deepEqual(stored.map((r) => r.identifier), ['a']); s.close();
});
test('signature must be over the exact bytes sent', async () => {
  const s = await start({ port: 18788, hmacSecret: 'k' }); const raw = '{"identifier": "a", "name": "a"}';
  const sign = (x) => ({ 'x-hub-signature-256': 'sha256=' + createHmac('sha256', 'k').update(x).digest('hex') });
  assert.equal((await post(18788, raw, sign(JSON.stringify(JSON.parse(raw)))))[0], 401);
  assert.equal((await post(18788, raw, sign(raw)))[0], 202); s.close();
});
