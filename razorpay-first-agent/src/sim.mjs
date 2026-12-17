// Checks the formula the long way: make up stores, flip a coin for every order, see how often the test finds the effect.
export function rng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** Share of runs where the difference is clear. Stores differ: base rates run evenly from base-0.10 to base+0.10. */
export function detect({ stores, perStore, base, drop, runs, seed }) {
  const r = rng(seed); let hit = 0;
  for (let k = 0; k < runs; k++) {
    let diff = 0, varSum = 0, weight = 0;
    for (let s = 0; s < stores; s++) {
      const p = stores === 1 ? base : base - 0.1 + 0.2 * s / (stores - 1), q = p * (1 - drop / base), n = perStore / 2;
      let a = 0, b = 0;
      for (let i = 0; i < n; i++) { if (r() < p) a++; if (r() < q) b++; }
      const x = a / n, y = b / n;                     // compare inside each store, then add stores together
      diff += n * (x - y); varSum += n * n * ((x * (1 - x) + y * (1 - y)) / n); weight += n;
    }
    if (varSum > 0 && diff / Math.sqrt(varSum) > 1.959964) hit++;
  }
  return hit / runs;
}
