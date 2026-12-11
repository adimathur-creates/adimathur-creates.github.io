// Runs the main comparison and the sensitivity checks. Writes results/results.json.
const fs = require('fs');
const S = require('./src/sim');
const score = require('./src/score_calls');
const scen = [
  ['main', 'Main: shared rules, deferred calls moved to after the stated window', {}],
  ['cap_only', 'Shared rules, deferred calls dropped (no rescheduling)', { reschedule: false }],
  ['no_window_penalty', 'People answer as often in their bad window as outside it', { pickupInAvoidWindow: 0.30 }],
  ['second_conv_half', 'A 2nd conversation the same day is worth half the first', { secondConversationShare: 0.5 }],
  ['call_cap_2', 'Call cap 2 a day instead of 3', { policy: { dailyCallCap: 2 } }],
  ['call_cap_4', 'Call cap 4 a day instead of 3', { policy: { dailyCallCap: 4 } }],
  ['more_windows', 'Twice as many borrowers have a no-call window', { windows: S.DEFAULTS.windows.map((w) => Object.assign({}, w, { share: w.share * 2 })) }],
  ['weak_bot_check', 'Relatives pass the bot\'s name check only 25% of the time', { passNameCheck: 0.25 }],
];
const assumptions = JSON.parse(JSON.stringify(S.DEFAULTS));
const out = { generated: new Date().toISOString().slice(0, 10), assumptions, scenarios: {} };
for (const [key, label, opts] of scen) {
  const r = S.run(Object.assign({ seeds: 20 }, opts));
  out.scenarios[key] = { label, ...r };
  const a = r.arms.separate, b = r.arms.shared;
  console.log(key.padEnd(18), 'paid', a.paid.mean, '->', b.paid.mean, '| calls', a.calls.mean, '->', b.calls.mean, '| wrongParty', a.wrongPartyDisclosures.mean, '->', b.wrongPartyDisclosures.mean, '| window', a.inStatedWindow.mean, '->', b.inStatedWindow.mean, '| overcap', a.overCapDays.mean, '->', b.overCapDays.mean, '| distress', a.distressContactsBeforePerson.mean, '/', a.distressStated.mean, '->', b.distressContactsBeforePerson.mean);
}
out.calls = { dev: score.score('dev'), heldout: JSON.parse(fs.readFileSync('results/heldout_first_run.json', 'utf8')) };
fs.writeFileSync('results/results.json', JSON.stringify(out, null, 1));
