import { TODAY, days, summarise } from './book.mjs';
// If any check fails there is no draft, only a fix list with someone to do it.
export function gate(a, today = TODAY) {
  const out = [], s = a.insurerSummary, t = summarise(a), say = (code, what, fix, who) => out.push({ code, what, fix, who });
  const old = days(a.asOf, today); if (old > 7) say('stale', `The claims file is ${old} days old.`, 'Ask for a fresh claims file.', 'Insurer desk');
  if (s.claims !== t.claims || Math.abs(s.paid - t.paid) > Math.max(1000, s.paid * .002)) say('mismatch', `Our file shows ${t.claims} claims and ₹${t.paid.toLocaleString('en-IN')} paid. The insurer's summary shows ${s.claims} and ₹${s.paid.toLocaleString('en-IN')}.`, 'Find the missing or extra claims before using either total.', 'Claims ops');
  const key = c => [c.member, c.admitted, c.claimed].join('|'), seen = new Map(), dup = []; for (const c of a.claims) { if (seen.has(key(c))) dup.push([seen.get(key(c)), c.id]); else seen.set(key(c), c.id); }
  if (dup.length) say('duplicate', `Same person, date and amount twice: ${dup.slice(0, 3).map(d => d.join(' and ')).join('; ')}.`, 'Confirm which one is real.', 'Claims ops');
  const ids = new Set(a.members.map(m => m.id)), ghost = a.claims.filter(c => !ids.has(c.member)); if (ghost.length) say('not on roster', `${ghost.length} ${ghost.length === 1 ? 'claim belongs' : 'claims belong'} to someone who isn't on the member list (${ghost.slice(0, 3).map(c => c.id).join(', ')}).`, 'Check for a missed addition, or a claim filed under the wrong company.', 'Endorsements');
  const off = a.claims.filter(c => c.admitted < a.start || c.admitted > a.end); if (off.length) say('outside policy', `${off.length} with an admission date outside this policy year (${off.slice(0, 3).map(c => c.id).join(', ')}).`, "Move them to the right year.", 'Claims ops');
  const bad = a.claims.filter(c => c.paid > c.claimed || c.paid > a.sumInsured || c.paid < 0); if (bad.length) say('impossible amount', `${bad.slice(0, 3).map(c => c.id).join(', ')} paid more than was claimed.`, 'Likely a typing error. Check the settlement letter.', 'Claims ops');
  const blank = a.claims.filter(c => c.status === 'open' && !c.reserve); if (blank.length) say('no reserve', `${blank.length} open ${blank.length === 1 ? 'claim has' : 'claims have'} no amount set aside, so the ratio would look better than it is.`, 'Get an estimate for each open claim.', 'Insurer desk');
  const late = a.endorsements.filter(e => !e.booked); if (late.length) say('unbooked additions', `${late.length} people were added but their premium isn't booked, so the ratio would look worse than it is.`, 'Book the premium, then rerun.', 'Endorsements');
  return out;
}
