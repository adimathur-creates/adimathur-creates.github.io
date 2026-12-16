import { TODAY, days } from './book.mjs';
// The bands are from Plum's public page on loss ratio and renewal pricing.
export const BANDS = [[60, 'below 60%', 'flat or lower'], [75, '60 to 75%', 'a 10 to 15% increase'], [90, '75 to 90%', 'a 15 to 25% increase'], [100, '90 to 100%', 'a 25 to 40% increase'], [Infinity, 'above 100%', 'an increase that can pass 50%']];
export const band = p => BANDS.findIndex(b => p < b[0]);
export const MIN_PEOPLE = 5; // a client never sees a health category with fewer people than this
export const LARGE = 300000;
const sum = (xs, f) => xs.reduce((s, x) => s + f(x), 0);
export const money = n => n >= 1e7 ? `₹${(n / 1e7).toFixed(2)} crore` : n >= 1e5 ? `₹${(n / 1e5).toFixed(1)} lakh` : `₹${Math.round(n).toLocaleString('en-IN')}`;
export const longDate = d => new Date(d + 'T00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const incurred = c => c.paid + (c.reserve || 0);

export function ratios(a, today = a.asOf) {
  const len = days(a.start, a.end) + 1, gone = Math.min(len, days(a.start, today) + 1);
  const collected = a.premium + sum(a.endorsements.filter(e => e.booked), e => e.premium);
  const earned = a.premium * gone / len + sum(a.endorsements.filter(e => e.booked), e => { const t = days(e.from, a.end) + 1; return e.premium * Math.max(0, Math.min(t, days(e.from, today) + 1)) / t; });
  const paid = sum(a.claims, c => c.paid), open = sum(a.claims, c => c.reserve || 0);
  return { collected, earned, paid, open, incurred: paid + open, ratioPaid: paid / collected * 100, ratioIncurred: (paid + open) / earned * 100 };
}
export function factSheet(a) {
  const x = ratios(a), people = cs => new Set(cs.map(c => c.member)).size, F = {};
  const add = (id, label, value, kind, who = 'client', says = []) => { F[id] = { id, label, value, kind, who, says, text: kind === 'money' ? money(value) : kind === 'pct' ? `${Math.round(value)}%` : kind === 'date' ? longDate(value) : String(value) }; };
  add('renewal_date', 'Renewal date', a.end, 'date'); add('days_left', 'Days to renewal', days(TODAY, a.end), 'count', 'client', ['day']);
  add('data_date', 'Claims data as of', a.asOf, 'date');
  add('lives_start', 'People covered at the start', a.lives, 'count', 'client', ['start', 'began', 'beginning']); add('lives_now', 'People covered now', a.members.length, 'count', 'client', ['now', 'today', 'current', 'at present']);
  add('claims_count', 'Claims reported so far', a.claims.length, 'count', 'client', ['claim']); const open = a.claims.filter(c => c.status === 'open');
  add('claims_open', 'Claims still open', open.length, 'count', 'client', ['open', 'pending', 'settle', 'unpaid']);
  add('paid', 'Claims paid', x.paid, 'money', 'client', ['paid']); add('open_amount', 'Set aside for open claims', x.open, 'money', 'client', ['open', 'set aside', 'reserve', 'outstanding', 'pending']);
  add('incurred', 'Claims incurred (paid plus open)', x.incurred, 'money', 'client', ['incurred', 'paid plus', 'total', 'including open', 'in all']);
  add('premium_collected', 'Premium collected for the year', x.collected, 'money', 'client', ['collected', 'full-year', 'full year', 'for the year', 'annual', 'whole year']); add('premium_earned', 'Premium earned to date', x.earned, 'money', 'client', ['earned', 'so far', 'to date']);
  add('ratio_incurred', 'Claims ratio: incurred over earned premium', x.ratioIncurred, 'pct', 'client', ['claims ratio', 'incurred', 'earned', 'loss ratio', 'ratio']);
  add('ratio_paid', 'Paid-only ratio: paid over full-year premium', x.ratioPaid, 'pct', 'internal', ['paid-only', 'paid only', 'only paid', 'full-year premium', 'full year']);
  const big = a.claims.filter(c => incurred(c) >= LARGE);
  add('large_count', 'Claims of ₹3 lakh or more', big.length, 'count', 'internal', ['large', '3 lakh', 'big']); add('large_amount', 'Cost of those large claims', sum(big, incurred), 'money', 'internal', ['large', 'big', '3 lakh']);
  add('ratio_without_large', 'Claims ratio without the large claims', (x.incurred - sum(big, incurred)) / x.earned * 100, 'pct', 'internal', ['without', 'excluding', 'leaving out', 'take out', 'set aside']);
  const par = a.claims.filter(c => c.relation === 'parent');
  add('parents_share', "Parents' share of claims cost", x.incurred ? sum(par, incurred) / x.incurred * 100 : 0, 'pct', people(par) >= MIN_PEOPLE ? 'client' : 'internal', ['parent']);
  const health = Object.entries(Object.groupBy(a.claims, c => c.ailment)).map(([k, cs]) => ({ name: k, people: people(cs), cost: sum(cs, incurred) })).sort((p, q) => q.cost - p.cost);
  const i = band(x.ratioIncurred), j = band(x.ratioPaid);
  return { account: a.id, name: a.name, facts: F, band: i, bandText: BANDS[i][1], bandMeans: BANDS[i][2], paidBand: j, paidBandMeans: BANDS[j][2],
    health: health.map(h => ({ ...h, shareable: h.people >= MIN_PEOPLE })), emails: a.emails };
}
