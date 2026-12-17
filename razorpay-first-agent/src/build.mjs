// Runs the tests and the simulation, then writes results and index.html. Stops on any failure.
import { execFileSync } from 'node:child_process'; import { readFileSync, writeFileSync } from 'node:fs';
import { storesNeeded } from './stats.mjs'; import { detect } from './sim.mjs';
const at = p => new URL('../' + p, import.meta.url), read = p => readFileSync(at(p), 'utf8');
const tests = execFileSync('node', ['--test', '--test-reporter=tap'], { cwd: at('.'), encoding: 'utf8' }).match(/^# pass (\d+)/m)[1];
const data = JSON.parse(read('data/evidence.json')), base = { perStore: 500, base: .25, runs: 4000, seed: 7 };
const sim = [1, 5, 10, 20, 30, 40].map(stores => ({ stores, seen: detect({ ...base, stores, drop: .02 }) }));
const extra = { oneStoreFivePointFall: detect({ ...base, stores: 1, drop: .05 }), fortyStoresNoEffect: detect({ ...base, stores: 40, drop: 0 }) };
writeFileSync(at('results/simulation.json'), JSON.stringify({ settings: { ...base, drop: .02 }, sim, extra }, null, 1));
const safe = o => JSON.stringify(o).replace(/</g, '\\u003c');
const fill = { ...data.urls, checked: data.checked, tests, need: storesNeeded(.25, .02, 500), data: safe(data), sim: safe(sim), stats: read('src/stats.mjs').replace(/^export /gm, '') };
let page = read('src/page.html');
for (const [k, v] of Object.entries(fill)) { if (!page.includes(`@@${k}@@`)) throw Error('unused ' + k); page = page.replaceAll(`@@${k}@@`, () => v); }
if (/@@\w+@@/.test(page)) throw Error('unfilled'); writeFileSync(at('index.html'), page); console.log({ tests, need: fill.need, sim, extra });
