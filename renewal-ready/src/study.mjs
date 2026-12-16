// How often does the choice of definition move an account to a different price range? And what does the data gate catch?
import fs from 'node:fs'; import { bigBook, ASSUME, summarise, rng, addDays, TODAY } from './book.mjs'; import { ratios, band } from './facts.mjs'; import { gate } from './gate.mjs';
const med = xs => [...xs].sort((a, b) => a - b)[xs.length >> 1];
export function bands(assume, seeds = [7, 8, 9, 10, 11]) {
  let n = 0, moved = 0, rosy = 0, hot = 0; const p = [], q = [];
  for (const s of seeds) for (const a of bigBook(300, s, assume)) { const x = ratios(a); n++; p.push(x.ratioPaid); q.push(x.ratioIncurred); if (band(x.ratioPaid) !== band(x.ratioIncurred)) moved++; if (x.ratioIncurred >= 75) { hot++; if (x.ratioPaid < 60) rosy++; } }
  return { n, moved, hot, rosy, medianPaid: med(p), medianIncurred: med(q) };
}
export const FAULTS = {
  'Old claims file': a => { a.asOf = addDays(TODAY, -30); },
  'Claims missing from our file': a => { a.claims.splice(2, 3); },
  'Same claim entered twice': a => { a.claims.push({ ...a.claims[1], id: 'DUP' }); a.insurerSummary = summarise(a); },
  "Another company's claim mixed in": a => { a.claims[0] = { ...a.claims[0], member: 'Z-M9' }; },
  'Last year\'s claim in this year': a => { a.claims[0] = { ...a.claims[0], admitted: addDays(a.start, -40) }; },
  'Extra zero in a paid amount': a => { const c = a.claims.find(c => c.paid); c.paid *= 10; a.insurerSummary = summarise(a); },
  'Open claim with no amount': a => { const c = a.claims.find(c => c.status === 'open'); c.reserve = 0; a.insurerSummary = summarise(a); },
  'New joiners, premium not booked': a => { a.endorsements.slice(-2).forEach(e => e.booked = false); },
  'Open claim set aside at a third of its cost': a => { const c = a.claims.find(c => c.status === 'open'); c.reserve = Math.round(c.reserve / 3); a.insurerSummary = summarise(a); },
  'Claims missing from our file and the insurer\'s': a => { a.claims.splice(2, 3); a.insurerSummary = summarise(a); },
};
export function faults() {
  const book = bigBook(300, 21).filter(a => a.claims.length >= 8 && a.claims.some(c => c.status === 'open') && a.endorsements.length > 2);
  const out = Object.entries(FAULTS).map(([name, f]) => { let caught = 0; for (const a of book) { const b = structuredClone(a); f(b); if (gate(b).length) caught++; } return { name, tried: book.length, caught }; });
  return { clean: { tried: book.length, held: book.filter(a => gate(a).length).length }, faults: out };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const k = f => ({ ...ASSUME, settleCashless: ASSUME.settleCashless * f, settleReimb: ASSUME.settleReimb * f, reportReimb: ASSUME.reportReimb * f });
  const out = { base: bands(ASSUME), 'claims settle twice as fast': bands(k(.5)), 'claims settle twice as slowly': bands(k(2)), 'claims cost 15% less': bands({ ...ASSUME, medianClaim: ASSUME.medianClaim * .85 }), gate: faults() };
  fs.writeFileSync(new URL('../results/study.json', import.meta.url), JSON.stringify(out, null, 1)); console.log(JSON.stringify(out, null, 1));
}
