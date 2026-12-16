// A made-up customer estate for Ether's first year at a new enterprise.
// Shape is calibrated to the numbers Eternal published (about 21,000 people, 92 teams,
// 3,363 builders, 5,000+ apps, workflows and agents); every rate is an assumption and a knob.
// All randomness is drawn once per artifact and builder, so every policy faces the same world.
(function (root) {
function rng(seed) { let t = seed >>> 0; return () => { t += 0x6D2B79F5; let x = Math.imul(t ^ (t >>> 15), 1 | t); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const DEFAULTS = {
  seed: 42, weeks: 52, teams: 92, builders: 3363, artifacts: 5000,
  mix: { app: 0.5, workflow: 0.35, agent: 0.15 },
  unattended: { app: 0, workflow: 0.9, agent: 0.7 },   // runs with no user present (schedule or trigger)
  runAsBuilder: 0.6,                                     // share of unattended ones on the builder's own connection (rest: a shared connection)
  attrition: 0.18, moves: 0.10,                          // per year
  connectors: 40, connectorBreaksPerYear: 0.5,           // breaking changes per connector per year
  tokenWeeks: 13,                                        // personal connections need re-auth this often
  abandonShare: 0.35,                                    // artifacts people stop using during the year
};
const CONNECTOR_KINDS = ['Slack', 'Gmail', 'Sheets', 'Salesforce', 'Freshdesk', 'Jira', 'Notion', 'HubSpot', 'Databricks', 'Workday', 'SAP', 'Zoho Books', 'WhatsApp Business', 'Teams', 'Linear', 'Asana', 'Google Drive', 'Outlook', 'BigQuery', 'Razorpay'];
function make(p) {
  p = Object.assign({}, DEFAULTS, p || {});
  const r = rng(p.seed);
  const norm = () => { let u = 0, v = 0; while (!u) u = r(); while (!v) v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  const weekOf = annual => { const w = Math.log(1 - r()) / Math.log(1 - annual) * 52; return w < p.weeks ? Math.floor(w) : null; };
  const teamW = Array.from({ length: p.teams }, () => Math.pow(r(), 2.2) + 0.02);
  const pick = w => { const s = w.reduce((a, b) => a + b, 0); let x = r() * s; for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return i; } return w.length - 1; };
  const builders = Array.from({ length: p.builders }, (_, id) => {
    const exit = weekOf(p.attrition), move = weekOf(p.moves);
    return { id, team: pick(teamW), weight: Math.exp(1.1 * norm()), exit, move: move != null && (exit == null || move < exit) ? move : null };
  });
  const bW = builders.map(b => b.weight);
  const connW = Array.from({ length: p.connectors }, (_, i) => 1 / Math.pow(i + 1, 0.9));
  const connBreaks = Array.from({ length: p.connectors }, () => { const out = []; let t = 0; while (true) { t += -Math.log(1 - r()) * 52 / p.connectorBreaksPerYear; if (t >= p.weeks) break; out.push(Math.floor(t)); } return out; });
  const artifacts = Array.from({ length: p.artifacts }, (_, id) => {
    const u = r(); const type = u < p.mix.app ? 'app' : u < p.mix.app + p.mix.workflow ? 'workflow' : 'agent';
    const b = builders[pick(bW)];
    const unattended = r() < p.unattended[type];
    const users = Math.max(1, Math.min(2000, Math.round(3 * Math.exp(1.5 * norm()))));
    const writes = r() < { app: 0.35, workflow: 0.6, agent: 0.5 }[type];
    const sor = r() < 0.25;
    const external = r() < { app: 0.05, workflow: 0.15, agent: 0.2 }[type];
    const money = writes && r() < 0.03;
    const spend = Math.round(({ app: 50, workflow: 150, agent: 800 }[type]) * Math.exp(1.0 * norm()));
    const nConn = 1 + Math.floor(r() * 3); const conns = new Set(); while (conns.size < nConn) conns.add(pick(connW));
    const created = Math.floor(r() * (b.exit != null ? Math.max(1, b.exit) : p.weeks)); // built while the builder is still here
    const abandon = r() < p.abandonShare ? created + 2 + Math.floor(r() * 30) : null;
    return { id, type, builder: b.id, team: b.team, unattended, runAs: unattended ? (r() < p.runAsBuilder ? 'builder' : 'shared') : 'user',
      users, writes, sor, external, money, spend, conns: [...conns], created, abandon,
      draws: { gate: r(), light: r(), claim: Array.from({ length: p.weeks }, () => r()) } };
  });
  // A co-owner candidate per artifact: someone else on the same team, if the team has anyone else.
  const byTeam = {}; builders.forEach(b => (byTeam[b.team] = byTeam[b.team] || []).push(b.id));
  artifacts.forEach(a => { const mates = byTeam[a.team].filter(x => x !== a.builder); a.mate = mates.length ? mates[Math.floor(a.draws.light * mates.length)] : null; });
  return { p, builders, artifacts, connBreaks, connectorNames: Array.from({ length: p.connectors }, (_, i) => CONNECTOR_KINDS[i % CONNECTOR_KINDS.length] + (i >= CONNECTOR_KINDS.length ? ' (' + (Math.floor(i / CONNECTOR_KINDS.length) + 1) + ')' : '')) };
}
const api = { make, DEFAULTS };
if (typeof module !== 'undefined') module.exports = api; else root.Estate = api;
})(typeof window !== 'undefined' ? window : globalThis);
