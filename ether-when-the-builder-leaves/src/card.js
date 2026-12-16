// The handover card a new owner gets when a builder leaves. Built only from the artifact's
// own definition and run history, so it can't invent what the automation does.
(function (root) {
const T = typeof module !== 'undefined' ? require('./tier') : root.Tier;
function card(a, world, leftWeek) {
  const conns = a.conns.map(c => world.connectorNames[c]);
  const s = T.score(a), tier = T.tier(a);
  const what = a.unattended ? `Runs on its own (${a.runAs === 'builder' ? 'on the builder\'s personal connection' : a.runAs === 'shared' ? 'on a shared connection' : 'on the team\'s connection'})` : 'Opens when someone uses it, with that person\'s own permissions';
  const lines = [
    ['What it is', `${a.type[0].toUpperCase() + a.type.slice(1)} #${a.id}. ${what}.`],
    ['Connected to', conns.join(', ')],
    ['Who depends on it', `${a.users} ${a.users === 1 ? 'person' : 'people'}`],
    ['Why it needs an owner', s.reasons.length ? s.reasons.join('; ') : 'low blast radius'],
    ['AI spend', `₹${a.spend.toLocaleString('en-IN')} a month`],
    ['Built by', `Builder #${a.builder}, left in week ${leftWeek}`],
    ['Tier', tier],
  ];
  for (const [k, v] of lines) if (v == null || v === '' || /undefined|NaN/.test(String(v))) throw new Error('Card field missing: ' + k);
  const choices = a.unattended && a.runAs === 'builder' ? ['Keep it: reconnect on your team\'s connection', 'Pause it', 'Retire it'] : ['Keep it', 'Pause it', 'Retire it'];
  return { tier, lines, choices, deadline: tier === 'high' || (tier === 'medium' && a.writes) ? 'Paused automatically if nobody claims it in 14 days' : 'Parked with the team lead if nobody claims it in 14 days' };
}
const api = { card };
if (typeof module !== 'undefined') module.exports = api; else root.Card = api;
})(typeof window !== 'undefined' ? window : globalThis);
