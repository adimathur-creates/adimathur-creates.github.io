// node build_page.js -> index.html. Every model number is read from results/results.json.
'use strict';
const fs = require('fs');
const R = JSON.parse(fs.readFileSync('results/results.json', 'utf8'));
const css = fs.readFileSync('style.css', 'utf8');
const B = R.base, P = R.baselineAtPublish;

const L = (v) => '₹' + (v / 1e5).toFixed(1) + 'L';
const n0 = (v) => Math.round(v).toLocaleString('en-IN');
const pct = (v) => Math.round(v * 100) + '%';
const x = (a, b) => (a / b).toFixed(1) + 'x';
const sweep = (d) => R.reviewSweep.find((r) => r.days === d);

const ratioProvable = B.prove3.provable / B.open.provable;
const bapLift = P.open.provable / B.open.provable;
const s7 = sweep(7), s14 = sweep(14), s28 = sweep(28);

// Chart: value a month at day 90 vs security review speed.
function chart() {
  const W = 760, H = 300, l = 70, r = 20, t = 20, b = 50;
  const rows = R.reviewSweep;
  const max = 40e5;
  const gx = (i) => l + (i + 0.5) * ((W - l - r) / rows.length);
  const gy = (v) => t + (H - t - b) * (1 - v / max);
  const bw = 26;
  let s = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Value a month at day 90 by security review speed, for two plans">`;
  for (let v = 0; v <= max; v += 10e5) s += `<line x1="${l}" x2="${W - r}" y1="${gy(v)}" y2="${gy(v)}" stroke="var(--grid)"/><text x="${l - 8}" y="${gy(v) + 4}" text-anchor="end">₹${v / 1e5}L</text>`;
  rows.forEach((row, i) => {
    const cx = gx(i);
    [['open', -bw - 2, 'var(--s2)'], ['prove3', 2, 'var(--accent)']].forEach(([k, dx, col]) => {
      const tv = row[k].trueValue, pv = row[k].provable;
      s += `<rect x="${cx + dx}" y="${gy(tv)}" width="${bw}" height="${gy(0) - gy(tv)}" fill="${col}" opacity=".35"/>`;
      s += `<rect x="${cx + dx}" y="${gy(pv)}" width="${bw}" height="${gy(0) - gy(pv)}" fill="${col}"/>`;
      s += `<text class="val" x="${cx + dx + bw / 2}" y="${gy(tv) - 5}" text-anchor="middle">${(tv / 1e5).toFixed(0)}</text>`;
    });
    s += `<text x="${cx}" y="${H - b + 18}" text-anchor="middle">${row.days} days</text>`;
  });
  s += `<text x="${(W + l) / 2}" y="${H - 8}" text-anchor="middle">Time for the customer's security team to clear one new core-system connection</text></svg>`;
  return s;
}

const caseRows = require('./data/ether_cases.json').map((c) => `<tr><td>${c.area}</td><td>${c.builder}</td><td>${c.before}</td><td>${c.value}</td><td>${c.baselineInPost ? 'Yes' : '<b>No</b>, described by reach'}</td></tr>`).join('');

const planRow = (k, name) => `<tr${k === 'prove3' ? ' class="top"' : ''}><td><b>${name}</b></td><td class="num">${n0(B[k].builders)}</td><td class="num">${n0(B[k].published)}</td><td class="num">${n0(B[k].alive)} (${pct(1 - B[k].deadShare)})</td><td class="num">${n0(B[k].blockedApps)}</td><td class="num">${L(B[k].trueValue)}</td><td class="num"><b>${L(B[k].provable)}</b></td><td class="num">${pct(B[k].provableShare)}</td></tr>`;

const sensRows = R.sensitivity.map((r) => `<tr><td>${r.label}</td><td class="num">${L(r.open.trueValue)}</td><td class="num">${L(r.prove3.trueValue)}</td><td class="num">${L(r.open.provable)}</td><td class="num">${L(r.prove3.provable)}</td></tr>`).join('');

const triage = R.triage.map((f, i) => `<tr${i < 3 ? ' class="top"' : ''}><td>${f.name}</td><td class="num">${f.score}</td></tr>`).join('');

// Illustrative value statement line, worked out in the open.
const vs = { before: 6, after: 2, perWeek: 1400, rate: R.assumptions.rupeesPerHour, spend: 38000 };
vs.hours = ((vs.before - vs.after) * vs.perWeek * 4.33) / 60;
vs.gross = vs.hours * vs.rate;
vs.net = vs.gross - vs.spend;

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Day 90 at a new Ether customer: what the sponsor renews on · Aditya Mathur</title>
<meta name="description" content="What I would own on Ether's deployment team: the first 90 days at a new enterprise customer. A simulation of three rollout plans for an illustrative 6,000-person lender, a reading of Ether's nine published wins, a week-0 checklist, a value statement and three product asks.">
${css}
</head><body><div class="wrap">

<p class="kicker">Deployment · Ether by Eternal · Independent work</p>
<h1>Day 90 at a new Ether customer</h1>
<p class="lede">The guided trial is over. Some apps are live, a lot of people have built something. What does the sponsor renew on? A plan for spending the first 90 days of deployment hours, tested on an illustrative 6,000-person lender.</p>
<div class="byline"><span>Aditya Mathur</span><span>December 2026</span><span>Simulation in Node, ${R.runs} runs per scenario, 10 tests</span><span>Ether's own published numbers</span></div>
<p class="disclaimer">Not affiliated with Eternal or Ether, and no customer data. Facts about Ether come from its launch post and press coverage, linked at the end. The lender is invented. Every rate in the model is my assumption, listed in section 4 and in <code>src/model.js</code>. Read the numbers as trade-offs, not forecasts.</p>

<section class="own"><h2>What I would own</h2>
<p style="margin:0 0 8px"><b>The first 90 days at one new customer, measured by the number its sponsor renews on.</b> Ether's engineers connect identity and core tools so the first teams are live in hours, then drive adoption through hackathons, learning sessions and workshops <a class="src" href="https://www.ether.dev/blogs/introducing-ether/">[source]</a>. The part I would own is what happens between those two steps:</p>
<ul style="margin:0"><li><b>Which teams go first,</b> picked by how much repetitive work they do and whether they already count it.</li>
<li><b>Which system connections get cleared first,</b> because the customer's security review is a queue and it decides more than the rollout plan does.</li>
<li><b>A monthly value statement</b> built from before-numbers written down when each app is published, so day 90 has a rupee figure and not only a count of apps.</li></ul></section>

<section class="tldr"><h2>What I found</h2><ul>
<li><b>On total value, two very different plans tie.</b> Opening Ether to everyone in week 2 and proving three teams first both reach about ${L(B.open.trueValue)} a month of time saved by day 90. But only ${L(B.open.provable)} of the open plan's value has a before-number behind it, against ${L(B.prove3.provable)} for prove-three: <b>${x(B.prove3.provable, B.open.provable)} the renewal case, from about half the builders</b> (${n0(B.prove3.builders)} vs ${n0(B.open.builders)}). Prove-three had more provable value in ${R.perRun.prove3BeatsOpenProvable} of ${R.runs} runs.</li>
<li><b>The customer's security team decides the plan, not us.</b> Any app that needs customer or credit data waits for its core-system connection. If a new connection clears in a week, opening up early wins on total value (${L(s7.open.trueValue)} vs ${L(s7.prove3.trueValue)}) and blocks no apps. At two weeks it is a tie. At four weeks, ${n0(s28.open.blockedApps)} apps sit blocked in the open plan. So my first question to a new customer is how long their security team takes to clear one connection.</li>
<li><b>The biggest lever is a product field, not a deployment plan.</b> If Ether asked for the before-number when an app is published, the open plan's provable value goes from ${L(B.open.provable)} to ${L(P.open.provable)} a month, ${x(P.open.provable, B.open.provable)}. That is more than any rollout choice buys.</li>
<li><b>Ether's own showcase has the same gap.</b> Of the nine wins in the launch post, the six with a rupee or hours figure all had a number the team already tracked. The other three are described by reach. Value gets written down where someone counted the work before.</li>
</ul></section>

<div class="stats">
<div class="stat"><b>${x(B.prove3.provable, B.open.provable)}</b><span>provable value a month, prove-three vs open-to-all, same deployment hours</span></div>
<div class="stat"><b>~2 weeks</b><span>security review time at which the two plans tie on total value</span></div>
<div class="stat"><b>${x(P.open.provable, B.open.provable)}</b><span>provable value if Ether asks for the before-number at publish</span></div>
<div class="stat"><b>${R.cases.withBeforeNumber} of ${R.cases.total}</b><span>of Ether's own published wins state a before-number</span></div>
</div>

<h2><span class="n">1</span>What Ether's own nine wins say</h2>
<p>The launch post lists nine things people at Eternal built <a class="src" href="https://www.ether.dev/blogs/introducing-ether/">[source]</a>. I read them as deployment data: who built it, what the job was, and whether a before-number exists.</p>
<div class="tablewrap"><table><thead><tr><th>Where</th><th>Who built it</th><th>Before</th><th>Result</th><th>Before-number in the post?</th></tr></thead><tbody>${caseRows}</tbody></table></div>
<ul>
<li><b>${R.cases.nonEngineerBuilders} of 9 were built by people who are not engineers,</b> from an intern to a deputy manager in finance. One was a senior engineer, and one builder isn't named. The claim that the people closest to the problem build it holds up in their own examples.</li>
<li><b>Every one is a job that repeats</b> (daily pricing, every support call, every month-end close) and most were built by someone who does that job every day.</li>
<li><b>The three without a before-number are the ones a sponsor would struggle to price:</b> ${R.cases.reachOnly.join(', ')}. "1,239 daily users" is a strong adoption number. It is not yet a value number.</li>
</ul>
<p>That gives me the rule for choosing first teams: <b>volume of repetitive work, times the chance its owner already counts it, times team size (square root, so one huge team doesn't swamp everything).</b> Applied to the lender below, it picks collections, credit operations and customer support.</p>
<div class="grid2"><div class="tablewrap"><table><thead><tr><th>Function (illustrative lender)</th><th class="num">Score</th></tr></thead><tbody>${triage}</tbody></table></div>
<div class="callout"><b>Why not just ask people what they want to build?</b> People build for themselves first: a tracker, a summary, a personal reminder. Those are real wins, but they rarely reach anyone else, and in the model they are the apps that die first. The teams that already run on a weekly number are where a tool becomes the way the team works.</div></div>

<h2><span class="n">2</span>Three plans for the same 600 hours</h2>
<p>An illustrative 6,000-person Indian consumer lender, nine functions, one core system each (collections system, loan origination, CRM and so on). Ether's deployment team has ${R.assumptions.teamHours} hours for this customer over 90 days. Three ways to spend them:</p>
<div class="grid3">
<div class="card"><h3>Open to all</h3><p>Hackathon for 400 people in week 2, then a learning session every week. Remaining hours go to office hours, spread over every app. Connections get requested as apps need them.</p></div>
<div class="card"><h3>Prove three, then open</h3><p>Week 0: request the three core connections for the top-scoring functions. Weeks 1 to 6: pair with 30 people there, 10 hours each, one team app each, with a before-number. Week 7: open hackathon, with their apps as the demos.</p></div>
<div class="card"><h3>Templates first</h3><p>Roll out five ready-made apps (approvals, invoicing, hiring, support, sales pipeline) to the functions they fit, then a hackathon in week 6.</p></div>
</div>

<div class="tablewrap"><table><thead><tr><th>Plan</th><th class="num">Builders</th><th class="num">Apps</th><th class="num">Still used, day 90</th><th class="num">Blocked</th><th class="num">Value a month</th><th class="num">Provable</th><th class="num">Share</th></tr></thead>
<tbody>${planRow('open', 'Open to all')}${planRow('prove3', 'Prove three, then open')}${planRow('templates', 'Templates first')}</tbody></table></div>
<p class="note">Averages of ${R.runs} runs. "Blocked" means waiting on a core-system connection at day 76 or later. "Provable" means the app is still used weekly at day 90 and its builder wrote down a before-number. Value is staff time saved at ₹${R.assumptions.rupeesPerHour} an hour. Templates-first comes last only because I assumed a generic app saves less time per user than one built for the job. I have the least confidence in that result.</p>

<h2><span class="n">3</span>Where the answer flips</h2>
<p>The plan that wins depends mostly on one thing outside our control: how long the customer's security team takes to clear one new core-system connection. Ether lets a connection be set up once and reused by every authorised app <a class="src" href="https://www.ether.dev/blogs/introducing-ether/">[source]</a>, so the queue is per system, not per app. Pale bars are total value, solid bars the provable part.</p>
<figure class="chart">${chart()}
<div class="legend"><span><i style="background:var(--s2)"></i>Open to all</span><span><i style="background:var(--accent)"></i>Prove three, then open</span><span>Labels: total value, ₹ lakh a month</span></div></figure>
<ul>
<li><b>Fast security team (a week or less):</b> open early. More people build, all their connections clear in time, and total value is ${x(s7.open.trueValue, s7.prove3.trueValue)} higher. Capture before-numbers some other way.</li>
<li><b>Two weeks or slower:</b> prove three first. Choosing which connections go first matters more than how many people come to the hackathon. A regulated lender is where I'd expect it to be slow. I haven't checked that, and it's the first thing I would ask.</li>
<li><b>On provable value, prove-three leads at every review speed I tried.</b></li>
</ul>
<div class="tablewrap"><table><thead><tr><th>If my assumption is wrong…</th><th class="num">Open: total</th><th class="num">Prove-three: total</th><th class="num">Open: provable</th><th class="num">Prove-three: provable</th></tr></thead><tbody>${sensRows}</tbody></table></div>
<p class="note">The provable-value lead survives every case above. The total-value result moves around. If team apps survive no better than personal ones, everything shrinks and prove-three edges ahead. Doubling deployment hours helps both plans about equally.</p>

<h2><span class="n">4</span>Assumptions, in one place</h2>
<div class="tablewrap"><table><thead><tr><th>Assumption</th><th>Value</th><th>Why</th></tr></thead><tbody>
<tr><td>Deployment hours for one customer, 90 days</td><td>${R.assumptions.teamHours}</td><td>About two people part-time. Halving or doubling it doesn't change the ranking (section 3).</td></tr>
<tr><td>Security review per new core-system connection</td><td>${R.assumptions.securityReviewDays} days, one at a time</td><td>The assumption that matters most, so section 3 sweeps it from 7 to 28 days.</td></tr>
<tr><td>Extra survival for a team-wide app vs a personal one</td><td>+${R.assumptions.sharedLift * 100} points</td><td>A team app has more users and an owner who needs it. Tested at zero.</td></tr>
<tr><td>Extra survival when a before-number exists</td><td>+${R.assumptions.baselineLift * 100} points</td><td>Someone is watching whether it works. Tested at zero.</td></tr>
<tr><td>Chance a builder writes down a before-number</td><td>90% paired, 50% after a demo, about a third alone</td><td>Even teams that already report a number rarely write it down while building on their own.</td></tr>
<tr><td>Reach of a team app</td><td>Heavy-tailed: most serve a desk, a few a whole function</td><td>Ether's own list has one app used daily by 1,239 account managers, next to tools built for a single team.</td></tr>
<tr><td>Value of time saved</td><td>₹${R.assumptions.rupeesPerHour} an hour</td><td>Loaded cost of operations staff. It scales every rupee figure equally, so it changes no ranking.</td></tr>
</tbody></table></div>

<h2><span class="n">5</span>Week 0 at a regulated customer</h2>
<p>Ether already has the controls a lender's security team will ask about: single sign-on and roles, shared connections, scoped permissions, a full audit trail that exports to security tools, spend limits and a pause switch per app <a class="src" href="https://www.ether.dev/blogs/introducing-ether/">[source]</a>. SOC 2 Type 2 and the ISO certifications are still under way <a class="src" href="https://www.eweek.com/news/eternal-ether-ai-app-builder/">[source]</a>. Week 0 is about using those controls on purpose, not just switching them on.</p>
<div class="grid2">
<div class="card"><h3>Before anyone builds</h3><ul>
<li>Identity provider connected. Who can build is a named list, not everyone on day one.</li>
<li>The three core connections for the first teams requested on day 0, read-only where possible, each with a named approver on the customer side.</li>
<li>Approval required on any connection that touches customer or credit data.</li>
<li>Spend limit per team. One named person on the customer side holds the pause switch.</li>
<li>Audit export pointed at their security tools before the first app goes live.</li></ul></div>
<div class="card"><h3>Rules we agree up front</h3><ul>
<li><b>Anything that replaces a system of record runs in parallel first.</b> Ether's own treasury app is doing exactly this, with live data loaded alongside the old system.</li>
<li><b>Test permissions with a restricted account</b> before go-live: log in as someone who shouldn't see collections data and confirm they can't.</li>
<li><b>When a builder leaves,</b> their apps pass to their manager, which Ether supports. We agree who that is per team.</li>
<li><b>Data residency is decided per model,</b> because an app on the customer's own servers that calls a hosted model still sends data out.</li></ul></div>
</div>

<h2><span class="n">6</span>The monthly value statement</h2>
<p>This is what the sponsor gets each month, one line per app that matters. Illustrative numbers, worked out in the open:</p>
<div class="stmt">
<div class="row"><span><b>Collections: promise-to-pay follow-up tracker</b><br><span class="note">Before-number written down at publish</span></span><span><b class="big">${vs.before} → ${vs.after} min</b><br><span class="note">per case, ${n0(vs.perWeek)} cases a week</span></span><span class="note">${n0(vs.hours)} staff hours a month at ₹${vs.rate} = ${L(vs.gross)}. Ether spend ₹${n0(vs.spend)}. <b>Net ${L(vs.net)} a month.</b> Measured by a 30-case time study before and after.</span></div>
<div class="row"><span><b>Adoption</b></span><span><b class="big">Used weekly</b><br><span class="note">by the team it was built for</span></span><span class="note">From Ether's usage data, per app and team.</span></div>
<div class="row"><span><b>Not yet provable</b></span><span><b class="big">Listed, not counted</b></span><span class="note">Apps with users but no before-number. Each gets a one-week time study or stays out of the total.</span></div>
<div class="row"><span><b>Next month</b></span><span><b class="big">One decision</b></span><span class="note">For example: open the hackathon to branch sales once its connection clears.</span></div>
</div>

<h2><span class="n">7</span>Three things I'd take back to the product team</h2>
<ol>
<li><b>Ask for the before-number at publish.</b> One optional field: how long this took, or what it cost, before. Ether already shows usage and spend per app <a class="src" href="https://www.ether.dev/blogs/introducing-ether/">[source]</a>. With a before-number it can show value per app too. In the model this lifts provable value ${x(P.open.provable, B.open.provable)}, more than any deployment plan.</li>
<li><b>Show deployment the connection queue.</b> Time-in-review for every pending connection, per customer. Since review speed decides the plan, it should be a number we watch from day 0, not something we find out in week 5.</li>
<li><b>Help a personal app become a team app.</b> When an app built for one person picks up five regular users, prompt the builder to name an owner, add a before-number and get a review. That is how the 1,239-user portfolio app happens on purpose instead of by luck.</li>
</ol>

<h2><span class="n">8</span>What would prove me wrong</h2>
<ul>
<li><b>Personal apps often grow into team apps at Eternal.</b> If Ether's own data shows that, opening up early is right and value can be captured later.</li>
<li><b>Large Indian customers clear connections fast</b> because Ether's controls pass first time. Then the open plan wins on total value, as section 3 shows.</li>
<li><b>Sponsors renew on adoption, not rupees.</b> If the person who signs cares about how many people built something, I'm optimising the wrong number.</li>
</ul>
<p>Eternal ran Ether for nine months across 92 teams, so most of this is already known inside. My first week would be learning which teams reached ten or more builders and why, then re-running this model with real numbers instead of mine.</p>

<h2><span class="n">9</span>How it's built</h2>
<p><code>src/model.js</code> simulates one 90-day rollout per seed: who builds, whether the app is team-wide, whether a before-number is written down, when its connection clears, and whether it is still used at day 90. <code>run.js</code> averages ${R.runs} fixed seeds per scenario into <code>results/results.json</code>, and this page is generated from that file. <code>tests/model.test.js</code> has 10 tests, including that the plan choice flips at 7-day reviews and that the case counts match the launch post. Built with Claude Code.</p>

<h2>Sources</h2>
<ul class="sources">
<li><a href="https://www.ether.dev/blogs/introducing-ether/">Introducing Ether</a>, Team Ether, 2 Dec 2026: the nine internal wins, 3,363 builders across 92 teams, controls, FAQ, guided trials.</li>
<li><a href="https://www.eweek.com/news/eternal-ether-ai-app-builder/">eWeek</a>: deployment options, certifications under way, advice to test permissions with a restricted account and run old and new systems in parallel.</li>
<li><a href="https://inc42.com/buzz/eternal-launches-enterprise-ai-platform-ether/">Inc42</a>: 1,100+ integrations, VPC and own-infrastructure deployment, bring-your-own model keys.</li>
<li><a href="https://magica.com/news/eternal-opens-ether-enterprise-ai-platform">Magica</a>: Ether in the context of Nugget, and which claims are still company-reported.</li>
</ul>
<p class="note">Independent work by Aditya Mathur. Not affiliated with Eternal, Zomato or Ether. adityamathur2004@gmail.com · <a href="https://linkedin.com/in/adityaamathur">linkedin.com/in/adityaamathur</a></p>
</div></body></html>`;

fs.writeFileSync('index.html', html);
console.log('wrote index.html', html.length, 'bytes');
