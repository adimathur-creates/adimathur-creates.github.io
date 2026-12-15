// A small copy of how Sprinto's docs say an ingestion webhook behaves.
// Source: docs.sprinto.com/ingestion/webhooks/ingestion-webhooks-technical-guide (read 16 Dec 2026)
// This is NOT Sprinto's code. It only follows the rules written on that page.
// Time is passed in as `at` (seconds), so tests don't have to wait.

const bytes = (s) => new TextEncoder().encode(s).length;
const at_path = (o, path) => path.split('.').reduce((v, k) => (v == null ? undefined : v[k]), o);

// What counts as "the same event". Docs, section "Duplicate events".
export function eventKey(eventId, raw, headers = {}) {
  if (eventId?.source === 'header') {
    const v = headers[eventId.key.toLowerCase()];
    if (v) return 'id:' + v;
  }
  if (eventId?.source === 'body') {
    let v;
    try { v = at_path(JSON.parse(raw), eventId.path); } catch { /* not JSON */ }
    if (v !== undefined && v !== null) return 'id:' + v;
  }
  return 'body:' + raw; // no config, or the field is missing: compare the whole body
}

export class Replica {
  constructor({ runSeconds = 10, ratePerMinute = 60, maxBytes = 512000, active = true,
                eventId = null, filter = null, checkAuth = () => true, required = ['identifier', 'name'] } = {}) {
    Object.assign(this, { runSeconds, ratePerMinute, maxBytes, active, eventId, filter, checkAuth, required });
    this.seen = new Set();   // event keys already received
    this.recent = [];        // request times, for the rate limit
    this.busyUntil = -1;     // when the current plan run ends
    this.events = [];        // the "Recent Events" list
    this.stored = new Map(); // identifier -> record
  }

  receive({ raw, headers = {}, at }) {
    // Checks 1 to 6, in the order the docs list them.
    if (bytes(raw) > this.maxBytes) return { status: 413, body: {} };
    if (!this.active) return { status: 404, body: { error: 'Webhook not found' } };
    this.recent = this.recent.filter((t) => t > at - 60);
    if (this.recent.length >= this.ratePerMinute) return { status: 429, body: { error: 'Rate limit exceeded' } };
    this.recent.push(at);
    if (!this.checkAuth(headers, raw)) return { status: 401, body: { error: 'Authentication failed' } };
    const key = eventKey(this.eventId, raw, headers);
    if (this.seen.has(key)) return { status: 200, body: { status: 'duplicate' } };
    this.seen.add(key);
    const event = { eventPk: 'evt-' + (this.events.length + 1), at, status: 'completed', run: null };
    this.events.push(event);
    this.process(event, JSON.parse(raw), at);
    return { status: 202, body: { status: 'accepted', eventPk: event.eventPk } };
  }

  process(event, payload, at) {
    if (this.filter && !this.filter(payload)) { event.status = 'filtered'; return; }
    // Docs, "Known limitations": one run per plan. Others are declined, not queued,
    // and the event still says completed.
    if (at < this.busyUntil) { event.run = 'Waiting for live progress'; return; }
    this.busyUntil = at + this.runSeconds;
    const records = Array.isArray(payload) ? payload : [payload];
    if (records.some((r) => this.required.some((f) => r[f] === undefined))) { event.run = 'Failed'; return; }
    event.run = 'Completed';
    for (const r of records) this.stored.set(r.identifier, { ...r });
  }
}
