import test from 'node:test';
import assert from 'node:assert/strict';
import { Replica } from '../src/replica.mjs';
import { diagnose, recovery } from '../src/diagnose.mjs';

const srv = (n, extra = {}) => ({ identifier: `srv-${n}`, name: `web-${n}`, disk_encrypted: true, ...extra });
export function send(rep, log, body, at, headers = {}) {
  const raw = typeof body === 'string' ? body : JSON.stringify(body);
  const r = rep.receive({ raw, headers, at });
  log.push({ at, raw, headers, http: r.status, reply: r.body });
  return r;
}
const ticket = (rep, log, config = {}, withEvents = true) => ({ config, sent: log, events: withEvents ? rep.events : [], stored: [...rep.stored.values()] });

test('checks run in the documented order: size before lookup, rate before auth', () => {
  assert.equal(new Replica({ maxBytes: 10, active: false }).receive({ raw: 'x'.repeat(11), at: 0 }).status, 413);
  const r = new Replica({ ratePerMinute: 1, checkAuth: () => false });
  assert.equal(r.receive({ raw: '{}', at: 0 }).status, 401);
  assert.equal(r.receive({ raw: '{}', at: 1 }).status, 429);
});
test('overlapping event returns 202, says completed, stores nothing', () => {
  const r = new Replica(); const log = [];
  send(r, log, srv(1), 0); const second = send(r, log, srv(2), 1);
  assert.equal(second.status, 202);
  assert.equal(r.events[1].status, 'completed');
  assert.equal(r.stored.has('srv-2'), false);
});
test('sending the same bytes again is ignored as a duplicate', () => {
  const r = new Replica(); const log = [];
  send(r, log, srv(1), 0); send(r, log, srv(2), 1);
  const again = send(r, log, srv(2), 100);
  assert.deepEqual([again.status, again.body.status], [200, 'duplicate']);
  assert.equal(r.stored.has('srv-2'), false);
  const d = diagnose(ticket(r, log));
  assert.equal(d.groups[0].cause, 'overlap');
  assert.equal(d.swallowed, 1);
});
test('same event ID header is a duplicate even when the body changed', () => {
  const r = new Replica({ eventId: { source: 'header', key: 'X-Event-Id' } });
  r.receive({ raw: JSON.stringify(srv(1)), headers: { 'x-event-id': 'a' }, at: 0 });
  assert.equal(r.receive({ raw: JSON.stringify(srv(2)), headers: { 'x-event-id': 'a' }, at: 50 }).body.status, 'duplicate');
});
test('missing event ID field falls back to the whole body', () => {
  const r = new Replica({ eventId: { source: 'body', path: 'event.id' } });
  assert.equal(r.receive({ raw: JSON.stringify(srv(1)), at: 0 }).status, 202);
  assert.equal(r.receive({ raw: JSON.stringify(srv(2)), at: 50 }).status, 202);
});
test('without the event log, the cause is marked as not confirmed', () => {
  const r = new Replica(); const log = [];
  send(r, log, srv(1), 0); send(r, log, srv(2), 1);
  const d = diagnose(ticket(r, log, {}, false));
  assert.equal(d.groups[0].cause, 'overlap_q');
  assert.equal(d.groups[0].sure, false);
});
test('a lost old event is not replayed over a newer stored one', () => {
  const r = new Replica(); const log = [];
  send(r, log, srv(1), 0);
  send(r, log, srv(2, { disk_encrypted: true }), 1);    // lost
  send(r, log, srv(2, { disk_encrypted: false }), 60);  // stored
  const t = ticket(r, log); const d = diagnose(t);
  assert.equal(d.bad, 0); assert.equal(d.doNotReplay, 1);
  assert.equal(recovery(t, d).requests.length, 0);
});
test('a lost newer event is reported as an old value, not as fine', () => {
  const r = new Replica(); const log = [];
  send(r, log, srv(2), 0);
  send(r, log, srv(1), 60);
  send(r, log, srv(2, { disk_encrypted: false }), 61);  // lost: Sprinto still says encrypted
  const d = diagnose(ticket(r, log));
  assert.equal(d.old, 1); assert.equal(d.missing, 0);
});
test('text "false" stored as true is caught as a wrong value', () => {
  const d = diagnose({ config: {}, sent: [{ at: 0, raw: JSON.stringify(srv(1, { disk_encrypted: 'false' })), http: 202, reply: { eventPk: 'e1' } }],
    events: [{ eventPk: 'e1', status: 'completed', run: 'Completed' }], stored: [srv(1, { disk_encrypted: true })] });
  assert.equal(d.wrong, 1); assert.equal(d.groups[0].cause, 'changed');
});
test('setup problems wait for a fix and are not put in the send-now file', () => {
  const t = { config: {}, sent: [{ at: 0, raw: JSON.stringify(srv(1)), http: 401, reply: {} }], events: [], stored: [] };
  const p = recovery(t, diagnose(t));
  assert.equal(p.requests.length, 0); assert.deepEqual(p.waiting, ['srv-1']); assert.equal(p.afterFix.length, 1);
});
test('run finished but record missing goes to engineering', () => {
  const d = diagnose({ config: {}, sent: [{ at: 0, raw: JSON.stringify(srv(1)), http: 202, reply: { eventPk: 'e1' } }], events: [{ eventPk: 'e1', status: 'completed', run: 'Completed' }], stored: [] });
  assert.equal(d.groups[0].owner, 'Engineering');
});
test('resend batches stay under the size limit', () => {
  const sent = [], big = 'x'.repeat(3000);
  for (let i = 0; i < 400; i++) sent.push({ at: i, raw: JSON.stringify(srv(i, { notes: big })), http: 429, reply: {} });
  const t = { config: {}, sent, events: [], stored: [] };
  const p = recovery(t, diagnose(t));
  assert.ok(p.requests.length > 1);
  assert.ok(p.requests.every((q) => Buffer.byteLength(q.raw) <= 500000));
  assert.equal(p.requests.flatMap((q) => JSON.parse(q.raw)).length, 400);
});

test('a setting that goes on, off, on: the fix is ignored as a duplicate', () => {
  const r = new Replica(); const log = [];
  send(r, log, srv(1, { disk_encrypted: true }), 0);
  send(r, log, srv(1, { disk_encrypted: false }), 60);
  assert.equal(send(r, log, srv(1, { disk_encrypted: true }), 120).body.status, 'duplicate');
  assert.equal(r.stored.get('srv-1').disk_encrypted, false);
  const t = ticket(r, log); const d = diagnose(t);
  assert.equal(d.old, 1); assert.equal(d.groups[0].cause, 'swallowed');
  for (const q of recovery(t, d).requests) r.receive({ ...q, at: 300 });
  assert.equal(r.stored.get('srv-1').disk_encrypted, true);
});

test('after a filter fix, the resend is not skipped as a repeat', () => {
  const fixed = (p) => [p].flat().some((x) => x.environment === 'production');
  const r = new Replica({ filter: (p) => !Array.isArray(p) || p.length < 2 }); const log = [];
  send(r, log, [1, 2, 3].map((n) => srv(n, { environment: 'production' })), 0);
  const t = ticket(r, log, { hasFilter: true }); const p = recovery(t, diagnose(t));
  r.filter = fixed;
  assert.equal(r.receive({ raw: log[0].raw, at: 50 }).body.status, 'duplicate'); // the original is skipped
  assert.equal(r.receive({ ...p.afterFix[0], at: 100 }).status, 202);
  assert.equal(r.stored.size, 3);
});
