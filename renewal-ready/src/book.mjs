// A made-up book of group health accounts. Every rate here is my assumption, named in ASSUME.
export const TODAY = '2026-12-16';
export const ASSUME = {
  premiumPerLife: 7500,      // rupees a year, net of GST, collected up front
  claimsPerLife: 0.07,       // claims a year per covered person
  medianClaim: 52000, spread: 0.95, sumInsured: 500000,
  cashlessShare: 0.6,
  settleCashless: 25, reportReimb: 20, settleReimb: 30, // average days
};
export const DAY = 864e5;
export const iso = t => new Date(t).toISOString().slice(0, 10);
export const days = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / DAY);
export const addDays = (d, n) => iso(Date.parse(d) + n * DAY);
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const normal = r => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
const exp = (r, m) => -Math.log(1 - r()) * m;
const pick = (r, pairs) => { let x = r(); for (const [v, p] of pairs) { if ((x -= p) < 0) return v; } return pairs.at(-1)[0]; };
export const AILMENTS = [['infection', .24], ['maternity', .17], ['injury', .13], ['digestive', .13], ['heart', .09], ['cancer', .06], ['kidney', .06], ['eye', .07], ['other', .05]];

export function makeAccount({ id, name, lives, daysLeft, seed, heat = 1, insurer = 'Insurer A', am = 'Nisha', emails = [], parents = 0.18, assume = ASSUME, asOf = addDays(TODAY, -2) }) {
  const r = rng(seed), end = addDays(TODAY, daysLeft), start = addDays(end, -364), elapsed = days(start, TODAY);
  const members = Array.from({ length: lives }, (_, i) => ({ id: `${id}-M${i + 1}`, relation: pick(r, [['employee', .42], ['spouse', .2], ['child', .38 - parents], ['parent', parents]]), from: start }));
  const endorsements = [];
  const joins = Math.round(lives * .06);
  for (let i = 0; i < joins; i++) { const from = addDays(start, 10 + Math.floor(r() * (elapsed - 20))); const m = { id: `${id}-M${lives + i + 1}`, relation: r() < .7 ? 'employee' : 'spouse', from }; members.push(m); endorsements.push({ member: m.id, from, premium: Math.round(assume.premiumPerLife * days(from, end) / 365), booked: true }); }
  const n = Math.round(lives * assume.claimsPerLife * heat * (.85 + .3 * r()));
  const all = [];
  for (let i = 0; i < n; i++) {
    const m = members[Math.floor(Math.pow(r(), 1) * members.length)], older = m.relation === 'parent';
    if (!older && r() < .22) { i -= r() < .5 ? 1 : 0; continue; }
    const admitted = addDays(start, Math.floor(r() * 365));
    const claimed = Math.round(Math.min(assume.sumInsured, Math.exp(Math.log(assume.medianClaim * (older ? 1.5 : 1)) + assume.spread * normal(r))) / 100) * 100;
    const cashless = r() < assume.cashlessShare;
    const reported = addDays(admitted, cashless ? 0 : Math.ceil(exp(r, assume.reportReimb)));
    const settled = addDays(reported, Math.ceil(exp(r, cashless ? assume.settleCashless : assume.settleReimb)));
    const pays = Math.round(claimed * (.82 + .14 * r()));
    let ailment = pick(r, AILMENTS); if (ailment === 'maternity' && !['employee', 'spouse'].includes(m.relation)) ailment = older ? 'heart' : 'infection';
    all.push({ member: m.id, relation: m.relation, ailment, route: cashless ? 'cashless' : 'reimbursement', admitted, reported, settled, claimed, pays });
  }
  all.sort((a, b) => a.admitted < b.admitted ? -1 : 1);
  const seen = all.filter(c => c.admitted <= asOf && c.reported <= asOf);
  const claims = seen.map((c, i) => { const paid = c.settled <= asOf; return { id: `${id}-C${String(i + 1).padStart(3, '0')}`, member: c.member, relation: c.relation, ailment: c.ailment, route: c.route, admitted: c.admitted, reported: c.reported, claimed: c.claimed, status: paid ? 'paid' : 'open', paid: paid ? c.pays : 0, reserve: paid ? 0 : c.pays }; });
  const premium = lives * assume.premiumPerLife;
  const acc = { id, name, insurer, am, start, end, lives, premium, members, endorsements, claims, emails, asOf, sumInsured: assume.sumInsured,
    truth: { toDate: all.filter(c => c.admitted <= asOf).reduce((s, c) => s + c.pays, 0), year: all.reduce((s, c) => s + c.pays, 0) } };
  acc.insurerSummary = summarise(acc);
  return acc;
}
export const summarise = a => ({ asOf: a.asOf, claims: a.claims.length, paid: a.claims.reduce((s, c) => s + c.paid, 0), outstanding: a.claims.reduce((s, c) => s + (c.reserve || 0), 0) });
export function bigBook(n = 300, seed = 7, assume = ASSUME) {
  const r = rng(seed); return Array.from({ length: n }, (_, i) => makeAccount({ id: `B${i + 1}`, name: `Book ${i + 1}`, lives: Math.round(Math.exp(Math.log(90) + r() * Math.log(20))), daysLeft: 60 + Math.floor(r() * 31), seed: seed * 1000 + i, heat: .6 + r() * 1.1, parents: .08 + r() * .2, assume }));
}
