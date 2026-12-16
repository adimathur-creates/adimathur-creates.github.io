// One year at a new customer, week by week, under three ownership policies.
// Every policy sees the same builders, the same exits and the same connector breaks.
(function (root) {
const T = typeof module !== 'undefined' ? require('./tier') : root.Tier;
const POLICIES = {
  none:   { label: 'No ownership rules', short: 'None' },
  gate:   { label: 'IT approves every automation', short: 'Gate all' },
  tiered: { label: 'Owners by blast radius (proposed)', short: 'Tiered' },
};
const DEF = { alerts: true, archive: true, handover: true, publishAsks: true, leadMinutes: 20, gateAbandon: 0.25, gateDelayWeeks: 1, gateItHours: 1.5, gateBuilderHours: 0.5, claimRate: 0.5, lateClaimRate: 0.2, archiveAfter: 8 };

function run(world, policy, knobs) {
  const k = Object.assign({}, DEF, knobs || {});
  const { p, builders, artifacts, connBreaks } = world;
  const W = p.weeks;
  const active = (id, w) => id === 'team' || builders[id].exit == null || w < builders[id].exit;
  const m = { policy, built: 0, notBuilt: 0, lostUsers: 0, valueUserWeeks: 0, brokenUserWeeks: 0, pausedUserWeeks: 0, zombieWeeks: 0, zombieHighWeeks: 0, wasteSpend: 0,
    builderHours: 0, itHours: 0, leadHours: 0, handovers: 0, autoHandovers: 0, pauses: 0, archived: 0, orphansEnd: 0, orphansEndBig: 0, maxZombieSpell: 0, brokenSpellWeeks: [], tiers: { low: 0, medium: 0, high: 0 } };
  for (const a of artifacts) {
    const tier = T.tier(a); m.tiers[tier]++;
    let start = a.created, identity = a.runAs, owner = a.builder, co = null;
    // Publish
    if (policy === 'gate' && a.unattended) {
      m.itHours += k.gateItHours; m.builderHours += k.gateBuilderHours;
      if (a.draws.gate < k.gateAbandon) { m.notBuilt++; m.lostUsers += a.users; continue; }
      start += k.gateDelayWeeks; identity = 'team'; owner = 'team';
    }
    if (policy === 'tiered' && k.publishAsks) {
      if (tier === 'high') { m.builderHours += 10 / 60; if (a.draws.gate < 0.03) { m.notBuilt++; m.lostUsers += a.users; continue; } co = a.mate; if (a.unattended) identity = 'team'; }
      else if (tier === 'medium') { m.builderHours += 2 / 60; if (a.draws.gate < 0.01) { m.notBuilt++; m.lostUsers += a.users; continue; } co = a.mate; }
    }
    if (start >= W) { m.notBuilt++; continue; }
    m.built++;
    let spell = 0;
    let status = 'ok', fixAt = null, pendingSince = null, nominal = false, brokeAt = null, archived = false;
    const breaks = new Set(); a.conns.forEach(c => connBreaks[c].forEach(w => breaks.add(w)));
    const breakNow = w => { if (status === 'ok') { status = 'broken'; brokeAt = w; } };
    const fixNow = w => { if (status === 'broken') { m.brokenSpellWeeks.push(w - brokeAt); status = 'ok'; brokeAt = null; } fixAt = null; };
    for (let w = start; w < W; w++) {
      const inUse = a.abandon == null || w < a.abandon;
      const ownerOk = active(owner, w) && pendingSince == null;
      // Owner leaves this week
      if (owner !== 'team' && builders[owner].exit === w) {
        if (policy === 'tiered' && k.handover) {
          m.handovers++;
          if (co != null && active(co, w)) { owner = co; co = null; m.autoHandovers++; if (identity === 'builder') { breakNow(w); fixAt = w + 1; } }
          else { pendingSince = w; m.leadHours += k.leadMinutes / 60; if (identity === 'builder') breakNow(w); }
        } else if (identity === 'builder') breakNow(w); // identity revoked; nobody to reconnect it
      }
      // Handover queue (tiered only): the team lead claims, or it is paused or parked
      if (pendingSince != null) {
        const waited = w - pendingSince;
        const rate = status === 'paused' ? k.lateClaimRate : k.claimRate;
        if (a.draws.claim[w] < rate) { owner = 'team'; pendingSince = null; nominal = false; if (status === 'paused') status = 'ok'; if (status === 'broken') fixAt = w + 1; }
        else if (waited >= 2 && status !== 'paused' && !nominal) {
          if (tier === 'high' || (tier === 'medium' && a.writes)) { if (status === 'broken') { m.brokenSpellWeeks.push(w - brokeAt); brokeAt = null; } status = 'paused'; m.pauses++; }
          else { owner = 'team'; pendingSince = null; nominal = true; }
        }
      }
      const accountable = active(owner, w) && pendingSince == null;
      // Connector breaking change
      if (breaks.has(w) && status === 'ok') {
        breakNow(w);
        if (accountable && !nominal) fixAt = w + (policy === 'tiered' && k.alerts ? 1 : policy === 'gate' && owner === 'team' ? 2 : (inUse ? 3 : 99));
      }
      // Personal token expiry
      if (identity === 'builder' && status === 'ok' && (w - a.created) > 0 && (w - a.created) % world.p.tokenWeeks === 0) {
        if (!(policy === 'tiered' && k.alerts && accountable)) { breakNow(w); if (accountable) fixAt = w + 1; }
      }
      if (fixAt != null && w >= fixAt && accountable) fixNow(w);
      // Archive unused things (tiered only)
      if (policy === 'tiered' && k.archive && !inUse && w - a.abandon >= k.archiveAfter) { archived = true; m.archived++; break; }
      // Count the week
      if (inUse) { if (status === 'ok') m.valueUserWeeks += a.users; else if (status === 'broken') m.brokenUserWeeks += a.users; else m.pausedUserWeeks += a.users; }
      if (a.unattended && status === 'ok' && (a.writes || a.external || a.money) && !accountable) { m.zombieWeeks++; spell++; if (spell > m.maxZombieSpell) m.maxZombieSpell = spell; if (tier === 'high') m.zombieHighWeeks++; } else spell = 0;
      if (!inUse && a.unattended && status === 'ok') m.wasteSpend += a.spend / 4.33;
      if (w === W - 1 && !accountable) { m.orphansEnd++; if (a.users >= 50 && inUse) m.orphansEndBig++; }
    }
  }
  const s = m.brokenSpellWeeks.slice().sort((x, y) => x - y);
  m.medianFixWeeks = s.length ? s[Math.floor(s.length / 2)] : null;
  delete m.brokenSpellWeeks;
  return m;
}
function compare(world, knobs) { return Object.keys(POLICIES).map(pk => run(world, pk, knobs)); }
const api = { run, compare, POLICIES, DEF };
if (typeof module !== 'undefined') module.exports = api; else root.Sim = api;
})(typeof window !== 'undefined' ? window : globalThis);
