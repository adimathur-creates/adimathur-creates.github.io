// Day 90 at a new Ether customer: three ways to spend the same deployment hours.
// Illustrative 6,000-person Indian consumer lender. Every number below is an assumption
// I chose, not Ether or customer data. The point is the shape of the trade-offs.

'use strict';

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// hc: headcount. rep: how much of the work is repetitive and countable.
// tracks: chance the person who owns a problem already reports a before-number for it.
// sens: chance an app in this function needs customer or credit data (needs the core-system connection).
const FUNCTIONS = [
  { id: 'collections', name: 'Collections',            hc: 1800, rep: 0.80, tracks: 0.80, sens: 0.90, system: 'Collections system' },
  { id: 'sales',       name: 'Branch sales',           hc: 1500, rep: 0.50, tracks: 0.60, sens: 0.60, system: 'Loan origination system' },
  { id: 'support',     name: 'Customer support',       hc: 800,  rep: 0.80, tracks: 0.80, sens: 0.70, system: 'Ticketing and CRM' },
  { id: 'creditops',   name: 'Credit operations',      hc: 700,  rep: 0.85, tracks: 0.85, sens: 0.90, system: 'Loan management system' },
  { id: 'tech',        name: 'Technology',             hc: 400,  rep: 0.40, tracks: 0.50, sens: 0.40, system: 'Data warehouse' },
  { id: 'risk',        name: 'Risk and compliance',    hc: 250,  rep: 0.55, tracks: 0.50, sens: 0.80, system: 'Case management' },
  { id: 'finance',     name: 'Finance and treasury',   hc: 200,  rep: 0.60, tracks: 0.70, sens: 0.30, system: 'ERP' },
  { id: 'admin',       name: 'Procurement and admin',  hc: 200,  rep: 0.60, tracks: 0.40, sens: 0.10, system: 'Procurement system' },
  { id: 'hr',          name: 'People',                 hc: 150,  rep: 0.50, tracks: 0.40, sens: 0.40, system: 'HRMS' },
];

const DEFAULTS = {
  days: 90,
  teamHours: 600,           // Ether deployment hours available for this customer in 90 days
  rupeesPerHour: 450,       // loaded cost of an hour of operations staff time
  securityReviewDays: 14,   // the customer's security team clears one new core-system connection every N days
  sharedLift: 0.30,         // extra chance a team-wide app is still used at day 90, vs a personal one
  baselineLift: 0.12,       // extra survival when the builder wrote down a before-number
  baselineAtPublish: false, // product change: Ether asks for the before-number when an app is published
};

// Score a function for "where do we start": volume of repetitive work whose owners already count it.
// Sensitivity is not a penalty, because the plan clears those connections in week 0.
function triageScore(f) {
  return f.rep * f.tracks * Math.sqrt(f.hc);
}

function pickFunction(r, pool) {
  const total = pool.reduce((s, f) => s + f.hc, 0);
  let x = r() * total;
  for (const f of pool) { x -= f.hc; if (x <= 0) return f; }
  return pool[pool.length - 1];
}

// One app idea, as the builder would pick it.
function makeApp(r, f, { shared, baseline, day, paired, template }) {
  let users;
  if (shared) {
    // team-wide reach is heavy-tailed: most team apps serve a desk, a few serve a whole function
    const pareto = Math.pow(1 - r(), -1 / 1.15);
    users = Math.min(Math.round(f.hc * 0.7), Math.round(4 * pareto));
    if (template) users = Math.max(users, Math.round(f.hc * (0.05 + 0.25 * r())));
  } else {
    users = 1 + Math.floor(r() * 3);
  }
  const minsPerUserWeek = template
    ? 10 + 25 * r()                                // generic app, less fitted to the work
    : (shared ? 20 + 100 * r() : 15 + 75 * r()) * (0.5 + f.rep * 0.6);
  return {
    fn: f.id, day, shared, users, minsPerUserWeek,
    baseline, paired: !!paired, template: !!template,
    sensitive: r() < f.sens * (shared ? 1 : 0.6),
    supportHours: 0,
  };
}

function simulate(strategy, seed, overrides = {}) {
  const p = { ...DEFAULTS, ...overrides };
  const r = mulberry32(seed);
  const apps = [];
  let hours = p.teamHours;
  const connRequested = new Map(); // system -> day requested
  const builders = { count: 0 };

  // Chance the builder writes down a before-number: paired with us 90%; after seeing worked
  // examples that show one, 50%; on their own, only a third of the time even where the team already counts it.
  const baselineFor = (f, mode) => {
    const base = mode === 'paired' ? 0.9 : mode === 'demoed' ? 0.5 : f.tracks * 0.35;
    return r() < (p.baselineAtPublish ? Math.min(0.95, base + 0.5) : base);
  };
  const request = (f, day) => { if (!connRequested.has(f.id)) connRequested.set(f.id, day); };

  const wave = (n, day, pool, { buildP, sharedP, guided, demoed }) => {
    for (let i = 0; i < n; i++) {
      const f = pickFunction(r, pool);
      if (r() >= buildP) continue;
      builders.count++;
      const shared = r() < sharedP;
      const app = makeApp(r, f, { shared, baseline: baselineFor(f, guided ? 'paired' : demoed ? 'demoed' : 'alone'), day: day + Math.floor(r() * 7) });
      if (app.sensitive) request(f, app.day);
      apps.push(app);
    }
  };

  const ranked = [...FUNCTIONS].sort((a, b) => triageScore(b) - triageScore(a));

  if (strategy === 'open') {
    // Open to everyone early: a big hackathon in week 2, then weekly sessions.
    hours -= 60 + 10 * 4;
    wave(400, 10, FUNCTIONS, { buildP: 0.7, sharedP: 0.3 });
    for (let w = 3; w <= 12; w++) wave(60, w * 7, FUNCTIONS, { buildP: 0.5, sharedP: 0.3 });
  } else if (strategy === 'prove3') {
    // Prove three, then open: clear three core connections in week 0, pair 30 people
    // in the top-scoring functions on one team-wide app each, then open up with their apps as the demo.
    const top = ranked.slice(0, 3);
    top.forEach((f) => request(f, 0));
    for (const f of top) {
      for (let i = 0; i < 10; i++) {
        builders.count++;
        const app = makeApp(r, f, { shared: r() < 0.75, baseline: baselineFor(f, 'paired'), day: 7 + Math.floor(r() * 35), paired: true });
        app.supportHours = 10;
        hours -= 10;
        apps.push(app);
      }
    }
    hours -= 40 + 6 * 4;
    wave(250, 49, FUNCTIONS, { buildP: 0.7, sharedP: 0.4, demoed: true });
    for (let w = 8; w <= 12; w++) wave(40, w * 7, FUNCTIONS, { buildP: 0.5, sharedP: 0.35, demoed: true });
  } else if (strategy === 'templates') {
    // Templates first: roll out ready-made apps (approvals, invoicing, hiring, support, pipeline), then a hackathon.
    const fits = ['admin', 'finance', 'hr', 'support', 'sales'];
    hours -= 200;
    for (const id of fits) {
      const f = FUNCTIONS.find((x) => x.id === id);
      const app = makeApp(r, f, { shared: true, baseline: r() < 0.5, day: 7 + Math.floor(r() * 21), template: true });
      if (app.sensitive) request(f, app.day);
      apps.push(app);
    }
    hours -= 60;
    wave(300, 42, FUNCTIONS, { buildP: 0.7, sharedP: 0.3 });
    for (let w = 8; w <= 12; w++) wave(40, w * 7, FUNCTIONS, { buildP: 0.5, sharedP: 0.3 });
  } else {
    throw new Error('unknown strategy ' + strategy);
  }

  // Security reviews: one new core-system connection cleared every securityReviewDays, first come first served.
  // A shared connection is set up once and every authorised app reuses it.
  const queue = [...connRequested.entries()].sort((a, b) => a[1] - b[1]);
  const liveOn = new Map();
  let free = 0;
  for (const [fn, day] of queue) {
    const start = Math.max(day, free);
    const done = start + p.securityReviewDays;
    liveOn.set(fn, done);
    free = done;
  }

  // Spread the remaining deployment hours over unpaired apps, team-wide first.
  const unpaired = apps.filter((a) => !a.paired);
  if (hours > 0 && unpaired.length) {
    const weight = (a) => (a.shared ? 3 : 1);
    const W = unpaired.reduce((s, a) => s + weight(a), 0);
    for (const a of unpaired) a.supportHours += (hours * weight(a)) / W;
  }

  // Is the app still used weekly at day 90?
  for (const a of apps) {
    const dataLive = !a.sensitive || (liveOn.get(a.fn) ?? Infinity) <= p.days - 14;
    let s = 0.15 + (a.shared ? p.sharedLift : 0) + (a.baseline ? p.baselineLift : 0)
      + Math.min(0.25, a.supportHours / 40) + (a.template ? 0.1 : 0);
    a.blocked = !dataLive;
    if (!dataLive) s -= 0.35;
    a.alive = r() < Math.max(0.02, Math.min(0.95, s));
    a.valueMonth = a.alive ? (a.users * a.minsPerUserWeek * 4.33 / 60) * p.rupeesPerHour : 0;
  }

  const alive = apps.filter((a) => a.alive);
  const trueValue = alive.reduce((s, a) => s + a.valueMonth, 0);
  const provable = alive.filter((a) => a.baseline).reduce((s, a) => s + a.valueMonth, 0);
  const sortedV = alive.map((a) => a.valueMonth).sort((x, y) => y - x);
  const top10 = sortedV.slice(0, 10).reduce((s, v) => s + v, 0);
  const connectionsLive = [...liveOn.values()].filter((d) => d <= p.days - 14).length;

  return {
    builders: builders.count,
    published: apps.length,
    alive: alive.length,
    deadShare: apps.length ? 1 - alive.length / apps.length : 0,
    usersServed: alive.reduce((s, a) => s + a.users, 0),
    trueValue, provable,
    provableShare: trueValue ? provable / trueValue : 0,
    top10Share: trueValue ? top10 / trueValue : 0,
    connectionsRequested: connRequested.size,
    connectionsLive,
    blockedApps: apps.filter((a) => a.blocked).length,
  };
}

function average(strategy, runs = 300, overrides = {}) {
  const acc = {};
  for (let s = 1; s <= runs; s++) {
    const res = simulate(strategy, s * 7919, overrides);
    for (const [k, v] of Object.entries(res)) acc[k] = (acc[k] || 0) + v / runs;
  }
  return acc;
}

module.exports = { FUNCTIONS, DEFAULTS, triageScore, simulate, average, mulberry32 };
