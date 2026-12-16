// Blast radius: how much can go wrong, and for how many people, if nobody is answerable for this.
// Plain points a builder can read on the publish screen. No model involved.
(function (root) {
const RULES = [
  { key: 'users50', points: 2, test: a => a.users >= 50, text: 'used by 50+ people' },
  { key: 'users500', points: 1, test: a => a.users >= 500, text: 'used by 500+ people' },
  { key: 'unattended', points: 1, test: a => a.unattended, text: 'runs with nobody watching' },
  { key: 'writes', points: 1, test: a => a.writes, text: 'changes data, not just reads it' },
  { key: 'sor', points: 2, test: a => a.sor, text: 'touches finance, HR or customer records' },
  { key: 'external', points: 2, test: a => a.external, text: 'sends to customers or outside the company' },
  { key: 'money', points: 3, test: a => a.money, text: 'moves or approves money' },
  { key: 'spend', points: 1, test: a => a.spend >= 5000, text: 'spends ₹5,000+ a month on AI' },
];
function score(a) { const hits = RULES.filter(r => r.test(a)); return { points: hits.reduce((s, r) => s + r.points, 0), reasons: hits.map(r => r.text) }; }
function tier(a) { const s = score(a).points; return s >= 5 ? 'high' : s >= 3 ? 'medium' : 'low'; }
// What the publish screen asks for, by tier. Low asks nothing.
const ASK = {
  low: [],
  medium: ['Name a co-owner from your team (they get a notification, nothing to approve)'],
  high: ['Name a co-owner, who accepts before it goes live', 'Run it on your team\'s connection, not your personal one'],
};
const api = { RULES, score, tier, ASK };
if (typeof module !== 'undefined') module.exports = api; else root.Tier = api;
})(typeof window !== 'undefined' ? window : globalThis);
