// Every number on the page comes from here. All of it runs on the replica, not on Sprinto.
import { writeFileSync } from 'node:fs';
import { Replica } from './replica.mjs';
import { diagnose, recovery } from './diagnose.mjs';

const srv = (n, encrypted = true) => ({ identifier: `srv-${String(n).padStart(3, '0')}`, name: `web-prod-${n}`, disk_encrypted: encrypted });
const post = (rep, log, body, at, headers = {}) => {
  const raw = JSON.stringify(body); const r = rep.receive({ raw, headers, at });
  log.push({ at, raw, headers, http: r.status, reply: r.body }); return r;
};
const tick = (rep, log, config = {}) => ({ config, sent: log, events: rep.events, stored: [...rep.stored.values()] });

// 1. 100 servers, one request each, one a second (the default limit is 60 a minute), 10 s plan run.
function firstPush(gap = 1, run = 10, n = 100) {
  const rep = new Replica({ runSeconds: run }); const log = [];
  for (let i = 0; i < n; i++) post(rep, log, srv(i + 1), i * gap);
  return { rep, log };
}
const A = firstPush();
const one = { requests: 100, http202: A.log.filter((l) => l.http === 202).length, completed: A.rep.events.filter((e) => e.status === 'completed').length, stored: A.rep.stored.size };

// 2. What each recovery gets you, starting from that push.
const resendSame = (() => { const { rep, log } = firstPush(); let dup = 0; for (let i = 0; i < 100; i++) if (post(rep, log, srv(i + 1), 1000 + i).body.status === 'duplicate') dup++; return { stored: rep.stored.size, duplicates: dup }; })();
const resendNew = (() => { const { rep, log } = firstPush(); for (let i = 0; i < 100; i++) post(rep, log, { ...srv(i + 1), _resend: i }, 1000 + i); return { stored: rep.stored.size }; })();
const ours = (() => { const { rep, log } = firstPush(); const t = tick(rep, log); const p = recovery(t, diagnose(t)); p.requests.forEach((q, k) => rep.receive({ ...q, at: 1000 + k * 60 })); return { stored: rep.stored.size, requests: p.requests.length }; })();

// 3. How much is lost at other speeds.
const gaps = [1, 2, 5, 10, 30], runs = [2, 5, 10, 30, 60];
const grid = runs.map((run) => gaps.map((gap) => firstPush(gap, run).rep.stored.size));

// 4. Replaying lost events after things have changed. 20 servers turn encryption off later, sent 15 s apart.
function changed() {
  const { rep, log } = firstPush();
  for (let i = 0; i < 20; i++) post(rep, log, srv(i * 5 + 1 + (i % 5), false), 1000 + i * 15);
  return { rep, log };
}
const falsePass = (rep) => { let n = 0; for (let i = 0; i < 20; i++) if (rep.stored.get(srv(i * 5 + 1 + (i % 5)).identifier)?.disk_encrypted === true) n++; return n; };
const replayAll = (() => { const { rep, log } = changed(); const lost = log.filter((l) => rep.events.find((e) => e.eventPk === l.reply.eventPk)?.run === 'Waiting for live progress');
  lost.forEach((l, k) => rep.receive({ raw: JSON.stringify({ ...JSON.parse(l.raw), _resend: k }), at: 5000 + k * 15 })); return { stored: rep.stored.size, falsePass: falsePass(rep), replayed: lost.length }; })();
const replayLatest = (() => { const { rep, log } = changed(); const t = tick(rep, log); const d = diagnose(t); recovery(t, d).requests.forEach((q, k) => rep.receive({ ...q, at: 5000 + k * 60 })); return { stored: rep.stored.size, falsePass: falsePass(rep), heldBack: d.doNotReplay }; })();

// 5. Random cases: does the resend file always end with the latest value stored?
export function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function randomCase(seed) {
  const r = rng(seed), pick = (a) => a[Math.floor(r() * a.length)];
  const eventId = pick([null, { source: 'header', key: 'X-Event-Id' }, { source: 'body', path: 'event_id' }]);
  const hasFilter = r() < 0.3;
  // Acts like the docs' filter: passes one production record, false on a list of two or more.
  const filter = hasFilter ? (p) => (Array.isArray(p) ? p.length === 1 && p[0].env === 'production' : p.env === 'production') : null;
  const runSeconds = 2 + Math.floor(r() * 29);
  const rep = new Replica({ runSeconds, eventId, filter }); const log = [];
  const n = 5 + Math.floor(r() * 36); let at = 0, id = 0;
  const env = Array.from({ length: n }, () => (r() < 0.8 ? 'production' : 'staging'));
  const on = Array.from({ length: n }, () => r() < 0.8);
  const total = n + Math.floor(r() * n * 2);
  for (let k = 0; k < total; k++) {
    const s = k < n ? k : Math.floor(r() * n); if (k >= n && r() < 0.6) on[s] = !on[s];
    const body = { ...srv(s + 1, on[s]), env: env[s] }; id++;
    if (eventId?.source === 'body') body.event_id = 'e' + id;
    post(rep, log, body, at, eventId?.source === 'header' ? { 'x-event-id': 'e' + id } : {});
    at += 0.5 + r() * 12;
  }
  if (r() < 0.4) for (const l of log.slice()) { at += 1; const x = rep.receive({ raw: l.raw, headers: l.headers, at }); log.push({ ...l, at, http: x.status, reply: x.body }); } // customer hits resend
  const want = new Map(); for (let s = 0; s < n; s++) if (!hasFilter || env[s] === 'production') want.set(srv(s + 1).identifier, on[s]);
  // A full resend pushes old values through again, so "latest" is the last thing sent.
  for (const l of log) { const b = JSON.parse(l.raw); if (want.has(b.identifier)) want.set(b.identifier, b.disk_encrypted); }
  return { rep, t: tick(rep, log, { eventId, hasFilter }), want, at, runSeconds };
}
const right = (rep, want) => [...want].every(([k, v]) => rep.stored.get(k)?.disk_encrypted === v);
export function runRandom(count = 2000) {
  const out = { cases: count, before: 0, resendSame: 0, replayLost: 0, ours: 0 };
  for (let s = 1; s <= count; s++) {
    { const c = randomCase(s); if (right(c.rep, c.want)) out.before++; }
    { const c = randomCase(s); let at = c.at + 100; for (const l of c.t.sent) { c.rep.receive({ raw: l.raw, headers: l.headers, at }); at += 61; } if (right(c.rep, c.want)) out.resendSame++; }
    { const c = randomCase(s); let at = c.at + 100, k = 0; const ev = new Map(c.rep.events.map((e) => [e.eventPk, e.run]));
      for (const l of c.t.sent) if (ev.get(l.reply.eventPk)?.startsWith('Waiting')) { const b = { ...JSON.parse(l.raw), _resend: k, event_id: 'again' + k }; c.rep.receive({ raw: JSON.stringify(b), headers: { 'x-event-id': 'again' + k }, at }); at += 61; k++; }
      if (right(c.rep, c.want)) out.replayLost++; }
    { const c = randomCase(s); const d = diagnose(c.t); const p = recovery(c.t, d); let at = c.at + 100; for (const q of p.requests) { c.rep.receive({ ...q, at }); at += 61; } if (right(c.rep, c.want)) out.ours++; }
  }
  return out;
}
if (process.argv[1]?.endsWith('experiment.mjs')) {
  const random = runRandom();
  const res = { note: 'Simulated on a replica of the documented rules. Not measured on Sprinto.', one, resendSame, resendNew, ours, gaps, runs, grid, replayAll, replayLatest, random };
  writeFileSync(new URL('../results/experiment.json', import.meta.url), JSON.stringify(res, null, 1));
  console.log(JSON.stringify(res, null, 1));
}
