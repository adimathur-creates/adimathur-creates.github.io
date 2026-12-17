// Can a trial show that an agent works? Half the orders get the agent, half don't, then compare return rates.
const Z = 1.959964 + 0.841621;                       // 95% confidence, 80% chance of seeing a real effect
const spread = (p1, p2) => p1 * (1 - p1) + p2 * (1 - p2);

/** Orders needed in total to see the return rate fall from `base` by `drop` (both as fractions). */
export function ordersNeeded(base, drop) {
  if (!(drop > 0 && drop <= base && base < 1)) throw Error('drop must be above 0 and no larger than base');
  return 2 * Math.ceil(Z * Z * spread(base, base - drop) / (drop * drop));
}
/** Smallest fall that `orders` can show. Null if even a fall to zero would not show. */
export function smallestDrop(base, orders) {
  if (ordersNeeded(base, base) > orders) return null;
  let lo = 1e-6, hi = base;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; ordersNeeded(base, m) <= orders ? hi = m : lo = m; }
  return hi;
}
export const storesNeeded = (base, drop, perStore) => Math.ceil(ordersNeeded(base, drop) / perStore);
