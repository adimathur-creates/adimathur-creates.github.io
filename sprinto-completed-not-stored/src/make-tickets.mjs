// Makes the sample tickets by running each situation through the replica. Names and data are made up.
import { writeFileSync } from 'node:fs';
import { Replica } from './replica.mjs';
const srv = (n, on = true, x = {}) => ({ identifier: `srv-${String(n).padStart(3, '0')}`, name: `web-prod-${n}`, disk_encrypted: on, ...x });
const go = (rep, log, body, at) => { const raw = JSON.stringify(body); const r = rep.receive({ raw, at }); log.push({ at, raw, http: r.status, reply: r.body }); };
const make = (file, meta, rep, log, config = {}, over = {}) => writeFileSync(new URL(`../tickets/${file}.json`, import.meta.url),
  JSON.stringify({ ...meta, config, sent: log, events: rep.events, stored: [...rep.stored.values()], ...over }, null, 1));
{ const r = new Replica(), l = []; for (let i = 0; i < 40; i++) go(r, l, srv(i + 1), i); for (let i = 1; i < 10; i++) go(r, l, srv(i + 1), 600 + i);
  make('1-completed-but-missing', { customer: 'Priya', title: 'Every event says Completed, most servers are missing', asks: 'Our script sent 40 servers last night. Every call came back 202 and your log says Completed for all of them. I can only see 4. I tried sending a few again and nothing changed.' }, r, l); }
{ const r = new Replica(), l = []; go(r, l, srv(1), 0); go(r, l, srv(2), 60); go(r, l, srv(2, false), 3600); go(r, l, srv(2, true), 7200);
  make('2-fixed-but-still-failing', { customer: 'Daniel', title: 'Encryption is back on, the check still fails', asks: 'srv-002 had encryption turned off by mistake. We turned it back on and our system sent the update, but Sprinto still shows it as failing. Our audit is on Monday.' }, r, l); }
{ const f = (p) => !Array.isArray(p) || p.length < 2; const r = new Replica({ filter: f }), l = [];
  go(r, l, srv(1, true, { environment: 'production' }), 0); go(r, l, Array.from({ length: 30 }, (_, i) => srv(i + 2, true, { environment: 'production' })), 60);
  make('3-batched-and-filtered', { customer: 'Meera', title: 'Batching records stopped all of them', asks: 'Your guide said to send many records in one request, so we changed our script. The test with one server worked. The real one with 30 shows “filtered” and nothing came in.' }, r, l, { hasFilter: true }); }
{ const r = new Replica(), l = []; go(r, l, Array.from({ length: 12 }, (_, i) => srv(i + 1, i % 4 ? 'true' : 'false')), 0);
  make('4-passing-but-not-encrypted', { customer: 'Tom', title: 'Check passes for servers that aren’t encrypted', asks: 'Our auditor picked srv-001 at random. It isn’t encrypted, but Sprinto shows it as encrypted and the check is green. How many others are wrong?' }, r, l, {}, { stored: [...r.stored.values()].map((x) => ({ ...x, disk_encrypted: true })) }); }
{ const r = new Replica(), l = []; for (let i = 0; i < 8; i++) go(r, l, srv(i + 1), i * 4);
  make('5-no-event-log', { customer: 'Sara', title: 'Servers missing, no event log shared', asks: 'Some servers didn’t come through. Here’s the output of our script. I’m not an admin, so I can’t open the webhook page.' }, r, l, {}, { events: [] }); }
{ const r = new Replica(), l = []; for (let i = 0; i < 6; i++) go(r, l, srv(i + 1), i); for (let i = 0; i < 6; i++) go(r, l, srv(i + 1, false), 600 + i * 15);
  make('6-should-we-resend', { customer: 'Arjun', title: 'Can we resend last night’s failed events?', asks: 'Five of our events were dropped last night. We’ve saved them. Should we just send them again with new IDs?' }, r, l); }
