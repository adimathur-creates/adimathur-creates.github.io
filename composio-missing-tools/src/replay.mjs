// Replays the gate over every version change in Composio's committed catalogue history.
import { writeFileSync } from "node:fs"; import { load, moves } from "./history.mjs"; import { check } from "./gate.mjs";
const snaps = load(), all = [...moves(snaps)], flagged = [];
const versions = all.filter(m => m.from.v !== m.to.v).length;
for (const m of all) { const r = check(m.slug, m.from.tools, m.to.tools); if (r.verdict !== "SHIP") flagged.push({ ...m, from: m.from.v, to: m.to.v, ...r }); }
// Did a lost tool come back under the same name later?
const last = new Map(); for (const s of snaps) { for (const x of s.removed) last.delete(x); for (const [k,t] of Object.entries(s.changed)) last.set(k, new Set(t.tools)); }
for (const f of flagged) { const now = last.get(f.slug); f.backNow = now ? f.lost.filter(t => now.has(t)).length : 0; f.listedNow = !!now; }
const n = v => flagged.filter(f => f.verdict === v), sum = (a,k) => a.reduce((x,f) => x + f[k].length, 0);
const weeks = (new Date(snaps.at(-1).date) - new Date(snaps[0].date)) / 6048e5;
const out = { from: snaps[0].date, to: snaps.at(-1).date, weeks: +weeks.toFixed(1), snapshots: snaps.length, start: {toolkits:snaps[0].toolkits, tools:snaps[0].tools}, end: {toolkits:snaps.at(-1).toolkits, tools:snaps.at(-1).tools},
  versionChanges: versions, losing: flagged.length, toolkitsLosing: new Set(flagged.map(f=>f.slug)).size, toolsLost: sum(flagged,"lost"), renamed: sum(flagged,"renamed"), gone: sum(flagged,"gone"),
  hold: n("HOLD").length, notice: n("NOTICE").length, holdsPerWeek: +(n("HOLD").length/weeks).toFixed(2),
  events: flagged.map(({date,prevDate,commit,slug,from,to,before,after,verdict,renamed,gone,lost,backNow,listedNow}) => ({date,prevDate,commit,slug,from,to,before,after,verdict,lost:lost.length,renamed,gone,backNow,listedNow})) };
writeFileSync(new URL("../results/replay.json", import.meta.url), JSON.stringify(out, null, 1));
const { events, ...head } = out; console.log(head);
for (const e of events.filter(e=>e.verdict==="HOLD").sort((a,b)=>b.gone.length-a.gone.length)) console.log(e.date, e.slug.padEnd(26), `${e.before}->${e.after}`.padEnd(10), "gone", e.gone.length, "renamed", e.renamed.length, "back", e.backNow);
