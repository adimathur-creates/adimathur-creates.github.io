// Runs the tests, then writes results and index.html. Stops on any failure.
import { execFileSync } from 'node:child_process'; import { readFileSync, writeFileSync } from 'node:fs'; import { separable } from './checks.mjs';
const at = p => new URL('../' + p, import.meta.url), read = p => readFileSync(at(p), 'utf8'), safe = o => JSON.stringify(o).replace(/</g, '\\u003c');
const tests = execFileSync('node', ['--test', '--test-reporter=tap'], { cwd: at('.'), encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).match(/^# pass (\d+)/m)[1];
const d = JSON.parse(read('data/reasons.json')), count = k => d.reasons.filter(r => r.caught === k).length, s = separable();
const result = { reasons: d.reasons.length, form: count('form'), read: count('read'), person: count('person'), typePairs: s };
let page = read('src/page.html'); if (!page.includes(`${result.form + result.read} of ${result.reasons} reasons`)) throw Error('headline out of date');
writeFileSync(at('results/summary.json'), JSON.stringify(result, null, 1));
const fill = { source: d.source, yes: s.yes, all: s.all, names: JSON.parse(read('data/names.json')).length, tests, reasons: safe(d.reasons), sql: safe(read('src/funnel.sql')), checks: read('src/checks.mjs').replace(/^export /gm, '') };
for (const [k, v] of Object.entries(fill)) { if (!page.includes(`@@${k}@@`)) throw Error('unused ' + k); page = page.replaceAll(`@@${k}@@`, () => v); }
if (/@@\w+@@/.test(page)) throw Error('unfilled'); writeFileSync(at('index.html'), page); console.log(tests, result);
