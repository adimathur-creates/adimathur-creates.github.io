#!/usr/bin/env node
// Usage:
//   node cli.js cases/02-openrouter-pinned.txt
//   pbpaste | node cli.js
//   node cli.js thread.txt --name Priya --json
const fs = require('fs');
const T = require('./src/core.js');

const args = process.argv.slice(2);
const json = args.includes('--json');
const nameAt = args.indexOf('--name');
const name = nameAt >= 0 ? args[nameAt + 1] : '';
const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--name');

const input = file ? fs.readFileSync(file, 'utf8') : fs.readFileSync(0, 'utf8');
const r = T.analyze(input, { customerName: name });

if (json) {
  console.log(JSON.stringify(r, null, 2));
  process.exit(0);
}

const p = r.parsed;
console.log(`Read: status ${p.status ?? '?'}${p.code ? ', code ' + p.code : ''}${p.model ? ', model ' + p.model : ''}${p.sdk.length ? ', ' + p.sdk.join('/') : ''}`);
console.log('');
if (!r.findings.length) console.log('No check matched.');
r.findings.forEach((f, i) => {
  console.log(`${i === 0 ? 'Most likely' : 'Also'}: ${f.title}  [${f.kindLabel}]`);
  console.log(`  because ${f.evidence}${f.detail ? ' ' + f.detail : ''}`);
});
console.log('\n--- Reply to send ---\n' + r.reply);
if (r.ticket) console.log('\n--- Linear ticket ---\n' + r.ticket.title + '\n\n' + r.ticket.body);
if (r.internal.length) {
  console.log('\n--- For the team ---');
  r.internal.forEach((n) => console.log(`${n.type}: ${n.text}`));
}
