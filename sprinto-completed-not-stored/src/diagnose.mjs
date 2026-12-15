// Takes what a customer can give you and answers three questions:
// which records are missing or old, why, and what is safe to send again.
//
// ticket = {
//   config: { eventId, hasFilter },          how the webhook is set up
//   sent:   [{ at, raw, headers, http, reply }],   the sender's own log
//   events: [{ eventPk, status, run }],      optional: copied from Recent Events
//   stored: [{ identifier, ...fields }]      copied from the Entities tab
// }
import { eventKey } from './replica.mjs';

export const CAUSES = {
  overlap:   { title: 'Arrived while the plan was still running', sure: true,  owner: 'Known limitation' },
  overlap_q: { title: 'Accepted, but no record. Probably an overlap', sure: false, owner: 'Check the plan run' },
  swallowed: { title: 'Ignored as a duplicate of an earlier event', sure: true,  owner: 'Known limitation' },
  filtered:  { title: 'Stopped by the filter expression', sure: true,  owner: 'Customer setup' },
  run_failed:{ title: 'A step in the plan run failed', sure: true,  owner: 'Customer setup' },
  evt_failed:{ title: 'The event failed before the plan started', sure: true,  owner: 'Customer setup' },
  http_401:  { title: 'Rejected: authentication failed', sure: true,  owner: 'Customer setup' },
  http_404:  { title: 'Rejected: webhook not found', sure: true,  owner: 'Customer setup' },
  http_413:  { title: 'Rejected: body over the size limit', sure: true,  owner: 'Customer setup' },
  http_429:  { title: 'Rejected: rate limit', sure: true,  owner: 'Customer setup' },
  http_500:  { title: 'Rejected: error on Sprinto’s side', sure: true,  owner: 'Engineering' },
  changed:   { title: 'Stored with a different value than was sent', sure: false, owner: 'Customer setup' },
  no_reason: { title: 'Run finished, nothing failed, record still missing', sure: false, owner: 'Engineering' },
};
const FIX_FIRST = new Set(['filtered', 'run_failed', 'evt_failed', 'http_401', 'http_404', 'changed', 'no_reason']);

const recordsOf = (raw) => { const b = JSON.parse(raw); return Array.isArray(b) ? b : [b]; };
// Two copies match when every field they share matches. `skip` is the event ID field, which is about the delivery, not the record.
// Text "true" and a real true are the same answer, so only a real difference is reported.
const plain = (v) => JSON.stringify(v === 'true' ? true : v === 'false' ? false : v);
const matcher = (skip) => (a, b) => Object.keys(a).every((k) => k.startsWith('_') || k === skip || !(k in b) || plain(a[k]) === plain(b[k]));

export function diagnose(ticket) {
  const { config = {}, sent, events = [], stored } = ticket;
  const same = matcher(config.eventId?.source === 'body' ? config.eventId.path.split('.')[0] : null);
  const eventBy = new Map(events.map((e) => [e.eventPk, e]));
  const storedBy = new Map(stored.map((r) => [r.identifier, r]));
  const requests = sent.map((s, i) => ({ ...s, i, key: eventKey(config.eventId, s.raw, s.headers) })).sort((a, b) => a.at - b.at || a.i - b.i);

  const why = (req) => {
    if (req.http >= 400) return 'http_' + (req.http >= 500 ? 500 : req.http);
    if (req.reply?.status === 'duplicate') {
      const original = requests.find((q) => q.key === req.key && q.reply?.eventPk);
      return original && why(original) === 'filtered' ? 'filtered' : 'swallowed';
    }
    const e = eventBy.get(req.reply?.eventPk);
    if (!e) return 'overlap_q';
    if (e.status === 'filtered') return 'filtered';
    if (e.status === 'failed') return 'evt_failed';
    if (/waiting/i.test(e.run ?? '')) return 'overlap';
    if (/fail/i.test(e.run ?? '')) return 'run_failed';
    return 'no_reason';
  };

  // Every version of every record, oldest first.
  const versions = new Map();
  for (const req of requests) for (const rec of recordsOf(req.raw)) {
    if (rec.identifier === undefined) continue;
    if (!versions.has(rec.identifier)) versions.set(rec.identifier, []);
    versions.get(rec.identifier).push({ rec, req });
  }

  const rows = [];
  for (const [id, list] of versions) {
    const latest = list.at(-1);
    const now = storedBy.get(id);
    if (now && same(latest.rec, now)) {
      // Fine today. But were older versions lost? Those must not be replayed.
      const older = list.filter((v) => !same(v.rec, latest.rec) && ['overlap', 'overlap_q'].includes(why(v.req)));
      rows.push({ id, state: 'ok', doNotReplay: older.length });
      continue;
    }
    // Find the request that first carried this version. A resend isn't the reason.
    // Walk back only while the value is unchanged, because a setting can go on, off and on again.
    let k = list.length - 1;
    while (k > 0 && same(list[k - 1].rec, latest.rec)) k--;
    const first = list[k];
    const resent = list.slice(k + 1).some((v) => v.req.reply?.status === 'duplicate');
    let cause = why(first.req);
    if (cause === 'no_reason' && now) cause = 'changed';
    const state = !now ? 'missing' : list.some((v) => v !== latest && same(v.rec, now)) ? 'old value' : 'wrong value';
    rows.push({ id, state, cause, resent, latest: latest.rec, now, at: first.req.at, eventPk: first.req.reply?.eventPk ?? null });
  }

  const bad = rows.filter((r) => r.state !== 'ok');
  const groups = Object.entries(Object.groupBy(bad, (r) => r.cause))
    .map(([cause, items]) => ({ cause, ...CAUSES[cause], count: items.length, ids: items.map((r) => r.id), fixFirst: FIX_FIRST.has(cause) }))
    .sort((a, b) => b.count - a.count);
  return {
    sent: versions.size, ok: rows.length - bad.length, bad: bad.length,
    missing: bad.filter((r) => r.state === 'missing').length,
    old: bad.filter((r) => r.state === 'old value').length,
    wrong: bad.filter((r) => r.state === 'wrong value').length,
    swallowed: bad.filter((r) => r.resent).length,
    doNotReplay: rows.reduce((n, r) => n + (r.doNotReplay ?? 0), 0),
    rows, groups,
  };
}

// Builds requests that are safe to send. Three rules:
//  1. Only the latest version of each record, so old data never overwrites new.
//  2. A new event ID and a changed body, so it isn't ignored as a duplicate.
//  3. One batch. If the webhook has a filter, one record at a time, because a filter
//     written for one record turns false when it meets a list (see test/jsonata.test.mjs).
export function recovery(ticket, report, { tag = 'resend-1', maxBytes = 450000 } = {}) {
  const { eventId, hasFilter } = ticket.config ?? {};
  const bad = report.rows.filter((r) => r.state !== 'ok');
  const now = bad.filter((r) => !FIX_FIRST.has(r.cause));
  const later = bad.filter((r) => FIX_FIRST.has(r.cause) && r.cause !== 'no_reason');
  let n = 0;
  const stamp = (rec, single) => {
    const out = structuredClone(rec), id = `${tag}-${++n}`;
    out._resend = id; // the plan maps named fields only, so this is ignored
    if (single && eventId?.source === 'body') {
      const keys = eventId.path.split('.'), last = keys.pop();
      let o = out; for (const k of keys) o = o[k] ??= {};
      o[last] = id;
    }
    return out;
  };
  const build = (rows, single) => {
    if (single) return rows.map((r) => JSON.stringify(stamp(r.latest, true)));
    const bodies = []; let batch = [], size = 2;
    for (const r of rows) {
      const rec = stamp(r.latest, false), len = new TextEncoder().encode(JSON.stringify(rec)).length + 1;
      if (batch.length && size + len > maxBytes) { bodies.push(JSON.stringify(batch)); batch = []; size = 2; }
      batch.push(rec); size += len;
    }
    if (batch.length) bodies.push(JSON.stringify(batch));
    return bodies;
  };
  let h = 0;
  const wrap = (raw) => ({ raw, headers: eventId?.source === 'header' ? { [eventId.key.toLowerCase()]: `${tag}-req-${++h}` } : {} });
  return {
    requests: build(now, hasFilter).map(wrap), records: now.length, oneAtATime: !!hasFilter,
    afterFix: build(later, hasFilter && !listHit(ticket)).map(wrap), laterRecords: later.length, waiting: later.map((r) => r.id),
  };
}

// True when a webhook with a filter was sent a list of two or more.
export const listHit = (t) => !!t.config?.hasFilter && t.sent.some((q) => { const b = JSON.parse(q.raw); return Array.isArray(b) && b.length > 1; });
