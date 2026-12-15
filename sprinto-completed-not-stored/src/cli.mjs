// node src/cli.mjs tickets/1-completed-but-missing.json
import { readFileSync } from 'node:fs';
import { diagnose, recovery } from './diagnose.mjs';
import { reply, note } from './write.mjs';
const file = process.argv[2];
if (!file) { console.log('Usage: npm run diagnose -- tickets/<file>.json'); process.exit(1); }
const t = JSON.parse(readFileSync(file)); const d = diagnose(t), p = recovery(t, d);
console.log('--- Reply to the customer ---\n' + reply(t, d, p) + '\n\n--- Internal note ---\n' + note(t, d, p) + '\n\n--- Resend ---');
p.requests.forEach((q, i) => console.log(`${i + 1}. ${q.raw.slice(0, 160)}${q.raw.length > 160 ? '...' : ''}`));
