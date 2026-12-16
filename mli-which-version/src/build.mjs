// Runs the tests, then writes results and index.html. Stops on any failure.
import { execFileSync } from 'node:child_process'; import { readFileSync, writeFileSync } from 'node:fs';
import { typoTest } from './typos.mjs';
const at = p => new URL('../' + p, import.meta.url);
const log = execFileSync('node', ['--test', '--test-reporter=tap'], { cwd: at('.'), encoding: 'utf8' });
const tests = log.match(/^# pass (\d+)/m)[1], notes = JSON.parse(readFileSync(at('data/notes.json')));
const typos = typoTest(notes), sum = k => Object.values(typos).reduce((a, t) => a + t[k], 0);
writeFileSync(at('results/typos.json'), JSON.stringify({ tried: sum('tried'), caught: sum('caught'), fields: typos }, null, 1));
const safe = o => JSON.stringify(o).replace(/</g, '\\u003c');
const fill = { versions: notes.flatMap(n => n.versions).length, tried: sum('tried'), caught: sum('caught'), tests, notes: safe(notes), typos: safe(typos),
  record: readFileSync(at('src/record.mjs'), 'utf8').replace(/^export /gm, '') };
let page = readFileSync(at('src/page.html'), 'utf8');
for (const [k, v] of Object.entries(fill)) { if (!page.includes(`@@${k}@@`)) throw Error(k); page = page.replaceAll(`@@${k}@@`, () => v); }
if (/@@\w+@@/.test(page)) throw Error('unfilled'); writeFileSync(at('index.html'), page);
console.log({ tests, versions: fill.versions, tried: fill.tried, caught: fill.caught, weak: Object.fromEntries(Object.entries(typos).filter(([, t]) => t.caught < t.tried)) });
