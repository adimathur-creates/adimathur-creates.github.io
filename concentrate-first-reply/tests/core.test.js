// Run: node --test tests/
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const T = require('../src/core.js');

const dir = path.join(__dirname, '..', 'cases');
const cases = fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort();

for (const f of cases) {
  const text = fs.readFileSync(path.join(dir, f), 'utf8');
  const expected = text.match(/# expect: (\S+)/)[1];
  test(`case ${f} -> ${expected}`, () => {
    const r = T.analyze(text);
    assert.ok(r.findings.length > 0, 'no findings');
    assert.strictEqual(r.findings[0].id, expected);
    assert.ok(r.reply.length > 40);
  });
}

test('keys never appear in the reply, ticket or redacted paste', () => {
  const key = 'sk-cn-v1-9f8a7b6c5d4e3f2a1b0c';
  const paste = `curl https://api.concentrate.ai/v1/responses -H "Authorization: Bearer: ${key}" -d '{"model":"gpt-6.1-terra","input":"hi"}'\nstatus 424`;
  const r = T.analyze(paste);
  const all = r.reply + JSON.stringify(r.ticket) + r.redacted + JSON.stringify(r.parsed);
  assert.ok(!all.includes(key));
  assert.ok(r.redacted.includes('sk-cn-v1-****1b0c'));
});

test('other gateways\' keys are redacted too', () => {
  for (const k of ['sk-or-v1-abcdef1234567890', 'vck_abcdef1234567890', 'sk-ant-api03-abcdef1234567890', 'sk-proj-abcdef1234567890']) {
    assert.ok(!T.redact(`key=${k}`).includes(k), k);
  }
});

test('a healthy request or a how-to question raises nothing', () => {
  assert.deepStrictEqual(T.analyze('{"model":"claude-sonnet-5","input":"hi"} worked fine, thanks!').findings, []);
  assert.deepStrictEqual(T.analyze('how do I see spend by team?').findings, []);
  assert.deepStrictEqual(T.analyze('HTTP/1.1 200 OK').findings, []);
});

test('bare slug is not treated as pinned', () => {
  const r = T.analyze('{"model":"claude-opus-4-6","input":"x"}\nHTTP/1.1 424 Failed Dependency');
  assert.ok(!r.findings.some((f) => f.id === 'pinned-no-failover'));
  assert.strictEqual(r.findings[0].id, 'all-providers-failed');
});

test('a pin with provider fallbacks is fine', () => {
  const r = T.analyze('{"model":"anthropic/claude-opus-4-6","input":"x","routing":{"provider":{"fallbacks":["bedrock"]}}}\nstatus 424');
  assert.ok(!r.findings.some((f) => f.id === 'pinned-no-failover'));
});

test('status is read from SDK exceptions, HTTP lines and error codes alone', () => {
  assert.strictEqual(T.parse("openai.NotFoundError: Error code: 404 - {'error': 'x'}").status, 404);
  assert.strictEqual(T.parse('HTTP/2 503').status, 503);
  assert.strictEqual(T.parse('{"error":{"code":"organization_total_limit_exceeded"}}').status, 402);
  assert.strictEqual(T.parse('{"error":{"code":"provider_not_allowed"}}').status, 403);
});

test('python dict repr is parsed as a request', () => {
  const p = T.parse("client.responses.create(**{'model': 'auto', 'input': 'x', 'stream': True})");
  assert.strictEqual(p.model, 'auto');
  assert.strictEqual(p.request.stream, true);
});

test('every 402 limit code names the right limit', () => {
  const r = T.analyze('{"error":{"code":"key_total_limit_exceeded"}}');
  assert.strictEqual(r.findings[0].id, 'spend-limit');
  assert.match(r.findings[0].detail, /API key's lifetime limit/);
  const r2 = T.analyze('{"error":{"code":"organization_membership_period_limit_exceeded"}}');
  assert.match(r2.findings[0].detail, /recurring limit/);
});

test('the specific check wins over the generic one', () => {
  const r = T.analyze('{"error":{"code":"team_period_limit_exceeded"}} 402');
  assert.ok(!r.findings.some((f) => f.id === 'insufficient-credits'));
  const r2 = T.analyze("base_url='https://api.concentrate.ai/v1' anthropic.Anthropic( ... Error code: 404");
  assert.ok(!r2.findings.some((f) => f.id === 'model-not-found'));
});

test('tickets only when it looks like ours', () => {
  const read = (f) => fs.readFileSync(path.join(dir, f), 'utf8');
  assert.ok(T.analyze(read('09-424-with-fallbacks.txt')).ticket);
  assert.ok(T.analyze(read('15-unknown-500.txt')).ticket);
  assert.strictEqual(T.analyze(read('01-anthropic-v1.txt')).ticket, null);
  assert.strictEqual(T.analyze(read('03-team-limit.txt')).ticket, null);
});

test('ticket carries a runnable repro with the key as an env var', () => {
  const r = T.analyze(fs.readFileSync(path.join(dir, '09-424-with-fallbacks.txt'), 'utf8'));
  assert.match(r.ticket.body, /curl -i https:\/\/api\.concentrate\.ai\/v1\/responses/);
  assert.match(r.ticket.body, /\$CONCENTRATE_API_KEY/);
  assert.match(r.ticket.body, /5c1d2e3f-4a5b-6c7d-8e9f-0a1b2c3d4e5f/);
  assert.ok(!/- base URL and key\n[\s\S]*- base URL and key/.test(r.ticket.body));
});

test('an unexplained 5xx still gets a ticket and a request for details', () => {
  const r = T.analyze('getting 502s sometimes?? HTTP/1.1 502 Bad Gateway');
  assert.strictEqual(r.findings.length, 0);
  assert.ok(r.ticket);
  assert.match(r.reply, /x-request-id/);
});

test('every check links to at least one docs page and has customer wording', () => {
  for (const c of T.CHECKS) {
    assert.ok(c.docs && c.docs.length, c.id);
    assert.ok(c.say && c.tell, c.id);
    assert.ok(!/\btheir\b/i.test(c.say + ' ' + c.tell), `${c.id} customer text talks about "their"`);
  }
});
