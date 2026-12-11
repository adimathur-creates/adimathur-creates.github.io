// A month of recovery contact for borrowers in default, run two ways:
//   "separate": each channel (voicebot, human dialer, SMS, WhatsApp) follows the rules on its own,
//               with its own schedule and its own notes.
//   "shared":   every contact passes one gate (rules.js) that reads one shared borrower record.
// Every number below marked ASSUMPTION is mine, not KreditBee's. Change it and re-run.
const R = require('./rules');

function rng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const DEFAULTS = {
  borrowers: 4000,
  days: 30,
  bucketMix: [0.55, 0.28, 0.17],            // ASSUMPTION: share in 1-30, 31-60, 61-90 days past due
  payBase: [0.020, 0.010, 0.005],          // ASSUMPTION: daily chance of paying with no conversation
  payLiftConversation: [0.050, 0.030, 0.015], // ASSUMPTION: extra daily chance on a day with a right-party conversation
  payLiftMessage: 0.004,                   // ASSUMPTION: extra daily chance on a day a payment-link message lands
  secondConversationShare: 0,              // ASSUMPTION: a 2nd conversation the same day adds this share of the first's lift
  pickup: 0.30,                            // ASSUMPTION: chance a call is answered
  pickupInAvoidWindow: 0.15,               // ASSUMPTION: answered less often in a window the borrower said is bad
  sharedPhone: 0.10,                       // ASSUMPTION: borrowers whose phone is often answered by someone else
  otherAnswers: 0.35,                      // ASSUMPTION: on those phones, chance someone else picks up
  passNameCheck: 0.50,                     // ASSUMPTION: relative says "haan bolo" to "am I speaking with X?"
  passStrongCheck: 0.05,                   // ASSUMPTION: relative passes a date-of-birth / last-4-digits check
  humanCatchesOther: 0.85,                 // ASSUMPTION: a human agent notices it is not the borrower
  windows: [ // ASSUMPTION: no-contact windows borrowers state, and how often
    { share: 0.20, avoid: [600, 1080], label: 'office hours' },
    { share: 0.10, avoid: [480, 1080], label: 'after 6 pm only' },
    { share: 0.05, avoid: [660, 1140], label: 'before 11 am only' },
  ],
  statesWindowOnConversation: 0.6,         // ASSUMPTION: chance a borrower states their window in a conversation
  distress: 0.06,                          // ASSUMPTION: borrowers hit by job loss, illness or a death this month
  distressPayFactor: 0.3,                  // ASSUMPTION: distressed borrowers pay at 30% of the usual rate
  hardshipReviewDays: 1,                   // shared: days until the hardship team speaks to them
  policy: { dailyCallCap: 3, dailyMessageCap: 2, maxConversationsPerDay: 1 },
  reschedule: true, // shared arm: a call deferred by a stated window is moved to when the window ends
};

// Each channel's own schedule. Each one, on its own, stays within 08:00-19:00
// and makes at most 3 attempts a day, so each channel alone looks compliant.
function wishList(b) {
  const w = [
    { channel: 'voicebot', minute: 9 * 60 },
    { channel: 'sms', minute: 10 * 60 },
    { channel: 'voicebot', minute: 12 * 60 + 30 },
    { channel: 'whatsapp', minute: 15 * 60 },
    { channel: 'voicebot', minute: 17 * 60 + 30 },
  ];
  if (b.bucket >= 1) { w.push({ channel: 'human', minute: 11 * 60 }); w.push({ channel: 'human', minute: 16 * 60 }); }
  return w.sort((x, y) => x.minute - y.minute);
}

function makeBorrowers(n, P, r) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const u = r();
    const bucket = u < P.bucketMix[0] ? 0 : u < P.bucketMix[0] + P.bucketMix[1] ? 1 : 2;
    let win = null, v = r(), acc = 0;
    for (const wdef of P.windows) { acc += wdef.share; if (v < acc) { win = wdef; break; } }
    out.push({
      id: i, bucket, dpd: [15, 45, 75][bucket],
      win, shared: r() < P.sharedPhone,
      distressDay: r() < P.distress ? Math.floor(r() * P.days) : null,
      draws: Array.from({ length: P.days * 12 }, () => r()), // fixed random draws, so both arms see the same luck
    });
  }
  return out;
}

function inWin(win, m) { return win && m >= win[0] && m < win[1]; }

function runArm(borrowers, P, arm) {
  const m = { contacts: 0, calls: 0, messages: 0, overCapDays: 0, maxInDay: 0, inStatedWindow: 0, wrongPartyDisclosures: 0,
    distressContactsBeforePerson: 0, distressStated: 0, conversations: 0, paid: 0, paidDistressed: 0, borrowerDays: 0 };
  for (const b of borrowers) {
    let k = 0; const d = () => b.draws[k++ % b.draws.length];
    const known = { voicebot: null, human: null, sms: null, whatsapp: null, shared: null }; // stated windows, per channel or shared
    let distressKnownBy = null; let hardshipDoneDay = null; let paid = false;
    const state = { dpd: b.dpd, log: [] };
    for (let day = 0; day < P.days && !paid; day++) {
      m.borrowerDays++;
      const distressed = b.distressDay !== null && day >= b.distressDay;
      let todayContacts = 0, todayConvs = 0, todayMsg = false;
      const queue = wishList(b); let todayCalls = 0;
      for (let qi = 0; qi < queue.length; qi++) {
        const w = queue[qi];
        const isCall = w.channel === 'voicebot' || w.channel === 'human';
        // Does this channel even try?
        if (arm === 'separate') {
          const myWin = known[w.channel];
          if (inWin(myWin, w.minute)) continue;                       // a channel honours what it heard itself
          if (w.channel === 'human' && distressKnownBy === 'human' && day < hardshipDoneDay) continue; // the human desk routes to hardship and waits
          if (isCall && todayConvs > 0 && known.__spokeBy === w.channel + day) continue; // a channel stops after its own conversation
        } else {
          state.avoid = known.shared; state.avoidSource = null;
          state.distress = distressKnownBy ? 'stated' : null; state.hardshipReviewed = hardshipDoneDay !== null && day >= hardshipDoneDay;
          const g = R.gate({ channel: w.channel, minute: w.minute, day, recordingNotice: true, grievanceDetails: true }, state, P.policy);
          if (g.decision !== 'allow') {
            if (P.reschedule && g.rule === 'G6' && g.retryAt && !w.moved) {
              queue.push({ channel: w.channel, minute: g.retryAt, moved: true });
              queue.sort((x, y) => x.minute - y.minute);
            }
            continue;
          }
        }
        // The contact goes out.
        m.contacts++; todayContacts++; if (isCall) { m.calls++; todayCalls++; } else m.messages++;
        if (isCall && inWin(arm === 'shared' ? known.shared : (known.voicebot || known.human), w.minute)) m.inStatedWindow++;
        if (distressed && distressKnownBy && !(hardshipDoneDay !== null && day >= hardshipDoneDay)) m.distressContactsBeforePerson++;
        const entry = { day, minute: w.minute, channel: w.channel, decision: 'allow', conversation: false };
        if (!isCall) { todayMsg = true; state.log.push(entry); continue; }
        const pick = inWin(b.win && b.win.avoid, w.minute) ? P.pickupInAvoidWindow : P.pickup;
        if (d() >= pick) { state.log.push(entry); continue; }
        const other = b.shared && d() < P.otherAnswers;
        if (other) {
          const strong = arm === 'shared';
          const passes = w.channel === 'human' ? d() >= P.humanCatchesOther : d() < (strong ? P.passStrongCheck : P.passNameCheck);
          if (passes) m.wrongPartyDisclosures++;
          state.log.push(entry); continue;
        }
        // Right-party conversation.
        entry.conversation = true; state.log.push(entry);
        m.conversations++; todayConvs++; known.__spokeBy = w.channel + day;
        if (b.win && d() < P.statesWindowOnConversation) {
          if (arm === 'shared') known.shared = b.win.avoid; else known[w.channel] = b.win.avoid;
        }
        if (distressed && !distressKnownBy) {
          distressKnownBy = w.channel; m.distressStated++;
          if (arm === 'shared') hardshipDoneDay = day + P.hardshipReviewDays;
          else if (w.channel === 'human') hardshipDoneDay = day + P.hardshipReviewDays + 2; // human desk routes it, bot never hears
        }
      }
      if (todayCalls > P.policy.dailyCallCap) m.overCapDays++;
      if (todayContacts > m.maxInDay) m.maxInDay = todayContacts;
      // Did they pay today?
      const bi = b.bucket;
      let p = P.payBase[bi];
      if (todayConvs > 0) p += P.payLiftConversation[bi] * (1 + P.secondConversationShare * (todayConvs - 1));
      if (todayMsg) p += P.payLiftMessage;
      if (distressed) p *= P.distressPayFactor;
      if (d() < p) { paid = true; m.paid++; if (distressed) m.paidDistressed++; }
    }
  }
  return m;
}

function run(opts) {
  const P = Object.assign({}, DEFAULTS, opts || {});
  P.policy = Object.assign({}, DEFAULTS.policy, (opts && opts.policy) || {});
  const seeds = P.seeds || 20;
  const sum = { separate: {}, shared: {} };
  for (let s = 0; s < seeds; s++) {
    const bs = makeBorrowers(P.borrowers, P, rng(1000 + s));
    for (const arm of ['separate', 'shared']) {
      const m = runArm(bs, P, arm);
      for (const [key, v] of Object.entries(m)) {
        sum[arm][key] = sum[arm][key] || [];
        sum[arm][key].push(key === 'maxInDay' ? v : (v / P.borrowers) * 1000);
      }
    }
  }
  const out = { per: 'per 1,000 borrowers in default, over 30 days', seeds, borrowers: P.borrowers, arms: {} };
  for (const arm of ['separate', 'shared']) {
    out.arms[arm] = {};
    for (const [key, arr] of Object.entries(sum[arm])) {
      const mean = arr.reduce((a, c) => a + c, 0) / arr.length;
      const sorted = arr.slice().sort((a, c) => a - c);
      out.arms[arm][key] = { mean: +mean.toFixed(1), lo: +sorted[Math.floor(arr.length * 0.05)].toFixed(1), hi: +sorted[Math.ceil(arr.length * 0.95) - 1].toFixed(1) };
    }
  }
  return out;
}

module.exports = { run, DEFAULTS, runArm, makeBorrowers, rng, wishList };
