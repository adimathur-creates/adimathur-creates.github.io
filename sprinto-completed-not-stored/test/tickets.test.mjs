import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { diagnose, recovery } from '../src/diagnose.mjs';
import { reply, note } from '../src/write.mjs';
const dir = new URL('../tickets/', import.meta.url);
const want = { 1: ['overlap', 36], 2: ['swallowed', 1], 3: ['filtered', 30], 4: ['changed', 3], 5: ['overlap_q', 5], 6: [undefined, 0] };
for (const f of readdirSync(dir)) test(`ticket ${f}`, () => {
  const t = JSON.parse(readFileSync(new URL(f, dir))); const d = diagnose(t), p = recovery(t, d);
  assert.deepEqual([d.groups[0]?.cause, d.bad], want[f[0]]);
  for (const x of [reply(t, d, p), note(t, d, p)]) assert.doesNotMatch(x, /undefined|NaN|null,/);
});
