// Make every slip of two neighbouring digits in every field, one at a time. Which do the sums catch?
import { checks, flat } from './record.mjs';
const SKIP = ['couponsPerYear'];
export function swaps(value) {
  const s = [...String(value)], at = s.flatMap((c, i) => /[0-9A-Z]/.test(c) ? [i] : []), out = new Set();
  for (let k = 0; k < at.length - 1; k++) {            // neighbours, even across a decimal point: 8.9 and 9.8
    const c = [...s]; [c[at[k]], c[at[k + 1]]] = [c[at[k + 1]], c[at[k]]];
    const t = c.join('');
    if (typeof value === 'number') { if (Number(t) !== value) out.add(Number(t)); }
    else if (t !== String(value) && (!/^\d{4}-/.test(t) || !isNaN(Date.parse(t)))) out.add(t);
  }
  return [...out];
}
export function typoTest(notes) {
  const tally = {};
  for (const n of notes) {
    const v = n.versions.at(-1), earlier = n.versions.slice(0, -1);
    for (const [path, val] of Object.entries(flat(v.fields))) {
      const [f, u] = path.split('.');
      if (SKIP.includes(f)) continue;
      for (const wrong of swaps(val)) {
        const c = structuredClone(v);
        if (u) c.fields[f][u] = wrong; else c.fields[f] = wrong;
        const t = tally[f] ??= { tried: 0, caught: 0 };
        t.tried++; if (checks(c, earlier).length) t.caught++;
      }
    }
  }
  return tally;
}
