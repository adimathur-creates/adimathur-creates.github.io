// Puts the code, the sample tickets and the measured numbers into one index.html.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { execSync } from 'node:child_process';
const at = (p) => new URL('../' + p, import.meta.url), read = (p) => readFileSync(at(p), 'utf8');
const code = ['src/replica.mjs', 'src/diagnose.mjs', 'src/write.mjs'].map((f) => read(f).replace(/^import .*$/gm, '').replace(/^export /gm, '')).join('\n');
const r = JSON.parse(read('results/experiment.json'));
const out = execSync('node --test test/*.test.mjs', { cwd: at('.'), encoding: 'utf8' });
const tests = +out.match(/(?:#|ℹ) pass (\d+)/)[1];
if (!/(?:#|ℹ) fail 0/.test(out)) throw new Error('Tests fail, not building');
const tickets = readdirSync(at('tickets')).sort().map((f) => JSON.parse(read('tickets/' + f)));
const vals = { SAME: r.resendSame.stored, NEW: r.resendNew.stored, RA: r.replayAll.stored, RAF: r.replayAll.falsePass, RL: r.replayLatest.stored, RLF: r.replayLatest.falsePass, CASES: r.random.cases.toLocaleString('en'), LOST: r.random.replayLost.toLocaleString('en'), TESTS: tests };
let html = read('src/page.html'); for (const [k, v] of Object.entries(vals)) html = html.replaceAll(`__${k}__`, () => v);
html = html.replace('__CODE__', () => code).replace('__TICKETS__', () => JSON.stringify(tickets).replaceAll('<', '\\u003c'));
if (/__[A-Z]+__/.test(html)) throw new Error('Unfilled placeholder');
writeFileSync(at('index.html'), html); console.log(`Built index.html, ${tests} tests pass, ${Math.round(html.length / 1024)} KB`);
