// One order in, one answer out. Days are counted from today: 0 is today, -1 yesterday, 3 is in three days.
export const LATE_AFTER = 48; // hours. A placeholder: the real one should come from each insurer's past orders.
export const VALUES = {
  paid: ['no', 'held', 'yes', 'refunded'],
  photos: ['notneeded', 'needed', 'sent'],
  ncd: ['ok', 'mismatch'],
  insurer: ['notsent', 'reviewing', 'issued', 'declined'],
  details: ['right', 'wrong'],
  roadtax: ['notordered', 'waiting', 'active', 'blocked'],
};
const day = n => n === 0 ? 'today' : n === 1 ? 'tomorrow' : n === -1 ? 'yesterday' : n > 0 ? `in ${n} days` : `${-n} days ago`;

export function answer(o) {
  const newCover = o.insurer === 'issued' && o.details === 'right' && o.newStart <= 0;
  const oldCover = o.oldEnd >= 0;
  const insured = newCover || oldCover, taxed = o.roadtax === 'active' || o.roadtaxEnd >= 0;
  const drive = insured && taxed;
  const issuedOk = o.insurer === 'issued' && o.details === 'right';
  const late = o.paid === 'yes' && !issuedOk && o.hours > LATE_AFTER;
  const taxLate = issuedOk && o.roadtax === 'waiting' && o.hours > LATE_AFTER;
  const gap = issuedOk ? Math.max(0, o.newStart - Math.max(o.oldEnd, -1) - 1) : null; // days still to come with no cover

  let why;
  if (newCover) why = 'Your new policy has started.';
  else if (oldCover) why = `Your old policy still covers you. It ends ${day(o.oldEnd)}.`;
  else if (o.insurer === 'issued' && o.details === 'wrong') why = 'Your policy came back with the wrong details. Don’t rely on it until it’s fixed.';
  else if (o.insurer === 'issued') why = `Your new policy starts ${day(o.newStart)}. You’re not insured before that.`;
  else if (o.paid === 'yes') why = 'You’ve paid, but the insurer hasn’t issued your policy. Until it does, you’re not insured.';
  else why = `Your old policy ended ${day(o.oldEnd)} and there’s no new one yet.`;
  if (insured && !taxed) why = 'You’re insured, but your road tax isn’t active.';

  let who, next, person = false;
  const set = (w, n, p = false) => { who = w; next = n; person = p; };
  if (o.paid === 'refunded') set('You', oldCover ? 'This order is closed and your money is on its way back. Start a new renewal before your old policy ends.' : 'This order is closed and your money is on its way back. Start a new renewal before you drive.');
  else if (o.paid === 'held') set('BJAK', 'Your payment is on hold. Don’t pay again. We’ll clear it or send it back.', true);
  else if (o.insurer === 'declined') set('You', o.paid === 'yes' ? 'This insurer said no. Pick another one with the money you’ve paid, or ask for it back.' : 'This insurer said no. Pick another one. You haven’t been charged.', true);
  else if (o.insurer === 'issued' && o.details === 'wrong') set('BJAK', 'Tell us what’s wrong and we’ll get the insurer to correct it. Don’t buy a second policy.', true);
  else if (o.insurer === 'issued') {
    if (o.roadtax === 'waiting') set('BJAK', 'Your road tax is being processed. There’s nothing you need to do.', taxLate);
    else if (o.roadtax === 'blocked') set('You', 'Your road tax is blocked. Check for unpaid summonses, clear them, then tell us.');
    else if (!taxed) set('You', 'Renew your road tax. Your insurance is ready for it.');
    else set('No one', 'You’re done. There’s nothing left to do.');
  }
  else if (o.photos === 'needed') set('You', o.paid === 'no' ? 'Send your car photos first, then pay. This insurer won’t issue a policy without them.' : 'Send your car photos. The insurer is waiting for them.');
  else if (o.ncd === 'mismatch') set('You', 'Your no-claim discount doesn’t match the records. Accept the new price or send proof.');
  else if (o.paid === 'no') set('You', o.oldEnd <= 0 ? 'Pay to start. The insurer may not issue it today, so plan not to drive until you see a Yes here.' : 'Pay to start.');
  else if (o.insurer === 'reviewing') set('The insurer', 'You’ve done your part. The insurer is checking your order. Don’t buy a second policy.');
  else set('BJAK', 'You’ve done your part. We’re sending your order to the insurer. Don’t buy a second policy.');

  if (late) person = true;
  if (o.paid === 'yes' && !issuedOk && o.oldEnd <= 0) person = true; // already uninsured, or will be tonight
  let warn = '';
  if (gap > 0 && oldCover) warn = `You’ll have no cover for ${gap} day${gap > 1 ? 's' : ''} between the two policies.`;
  else if (!issuedOk && o.oldEnd === 0) warn = 'Your old policy ends tonight. From tomorrow the answer is No unless the new one arrives.';
  const money = { no: 'You haven’t paid.', held: 'On hold while we check it.', yes: o.insurer === 'issued' ? 'Paid.' : 'Paid. If this can’t be completed, you get it back.', refunded: 'Being sent back to you.' }[o.paid];
  return { drive, insured, taxed, why, who, next, person, late: late || taxLate, warn, money, gap };
}

const base = { paid: 'yes', photos: 'notneeded', ncd: 'ok', insurer: 'reviewing', details: 'right', newStart: 0, oldEnd: -1, roadtax: 'waiting', roadtaxEnd: -1, hours: 5 };
export const CASES = [
  { id: 'photos', name: 'Sent the photos, still waiting', from: 'review', note: 'Paid and sent car photos on 7 December. No policy by the 11th, and the chatbot asked for the photos again.', order: { ...base, photos: 'sent', hours: 96, oldEnd: -2 } },
  { id: 'wrong', name: 'Wrong cover note', from: 'review', note: 'The payment went through straight away. The right cover note didn’t.', order: { ...base, insurer: 'issued', details: 'wrong', hours: 20 } },
  { id: 'held', name: 'Payment on hold', from: 'review', note: 'The agent and the WhatsApp bot said different things while the payment was on hold.', order: { ...base, paid: 'held', insurer: 'notsent', oldEnd: 2, roadtaxEnd: 2, hours: 30 } },
  { id: 'tax', name: 'Insured, no road tax', from: 'review', note: 'Two days after the cover note came, the road tax still hadn’t been processed.', order: { ...base, insurer: 'issued', hours: 50 } },
  { id: 'early', name: 'Renewed early', from: 'mine', note: 'My own case. Everything is fine, and the app should say so.', order: { ...base, insurer: 'issued', newStart: 6, oldEnd: 5, roadtaxEnd: 5, hours: 3 } },
  { id: 'tonight', name: 'About to pay, old policy ends tonight', from: 'mine', note: 'My own case. It’s the cheapest moment to prevent all of the above.', order: { ...base, paid: 'no', photos: 'needed', insurer: 'notsent', oldEnd: 0, roadtaxEnd: 0, hours: 0 } },
];
export function* everyOrder() {
  for (const paid of VALUES.paid) for (const photos of VALUES.photos) for (const ncd of VALUES.ncd) for (const insurer of VALUES.insurer) for (const details of VALUES.details)
    for (const newStart of [-1, 0, 3]) for (const oldEnd of [-5, -1, 0, 4]) for (const roadtax of VALUES.roadtax) for (const roadtaxEnd of [-1, 0, 4]) for (const hours of [2, 72]) {
      if (insurer === 'issued' && paid !== 'yes') continue;               // no policy without payment
      if (insurer !== 'issued' && details === 'wrong') continue;         // nothing to be wrong yet
      if (insurer !== 'issued' && roadtax === 'active') continue;        // road tax needs insurance first
      yield { paid, photos, ncd, insurer, details, newStart, oldEnd, roadtax, roadtaxEnd, hours };
    }
}
