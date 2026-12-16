import fs from 'node:fs'; import { demoBook } from './demo.mjs'; import { factSheet } from './facts.mjs'; import { check, fill } from './check.mjs';
export function heldout(file = new URL('../data/heldout.json', import.meta.url)) {
  const D = JSON.parse(fs.readFileSync(new URL('../data/drafts.json', import.meta.url))), B = demoBook();
  return JSON.parse(fs.readFileSync(file)).lines.map(([id, want, line, what]) => { const a = B.find(x => x.id === id), s = factSheet(a); const o = { audience: 'client', requests: D[id].requests, others: B.filter(b => b !== a).map(b => b.name) };
    const r = check(fill(D[id].client_email, s) + '\n\n' + line, s, o); return { id, want, line, what, flagged: !r.ok, shown: r.confirm.some(c => c.text.includes(line.slice(0, 30))), why: r.flags.map(f => `${f.type}: ${f.span}`) }; });
}
