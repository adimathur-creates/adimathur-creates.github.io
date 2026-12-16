// Builds index.html. Run: node test/run.js && node src/build_page.js
const fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const E = require('./estate'), S = require('./sim'), T = require('./tier');
const fmt = x => Math.round(x).toLocaleString('en-IN');
const w = E.make();
const [none, gate, tiered] = S.compare(w);
const hrs = m => m.builderHours + m.itHours + m.leadHours;
const unatt = w.artifacts.filter(a => a.unattended).length, exits = w.builders.filter(b => b.exit != null).length;
const tierCount = tiered.tiers;
const abl = [['Full proposal', {}], ['Without the handover on exit', { handover: false }], ['Without failure alerts', { alerts: false }], ['Without archiving unused ones', { archive: false }], ['Without the publish-screen asks', { publishAsks: false }]].map(([l, k]) => [l, S.run(w, 'tiered', k)]);
const noHand = abl[1][1], noAsk = abl[4][1];
const scen = [['My default', {}, {}], ['Slower claims (20% a week)', {}, { claimRate: 0.2, lateClaimRate: 0.1 }], ['Gate loses only 10%', {}, { gateAbandon: 0.1 }], ['Attrition 10%', { attrition: 0.1 }, {}], ['Attrition 25%', { attrition: 0.25 }, {}], ['80% on shared connections', { runAsBuilder: 0.2 }, {}], ['Connectors break twice a year', { connectorBreaksPerYear: 2 }, {}], ['Another random seed', { seed: 7 }, {}]]
  .map(([l, wp, k]) => { const ww = E.make(wp); const r = S.compare(ww, k); return [l, r]; });
const pctLess = (a, b) => Math.round(100 * (1 - a / b));
const scenRows = scen.map(([l, r]) => `<tr${l === 'My default' ? ' class="top"' : ''}><td>${l}</td>${r.map(m => `<td class="num">${fmt(m.zombieWeeks)}</td>`).join('')}<td class="num">${fmt(r[1].notBuilt)}</td><td class="num">${fmt(hrs(r[1]))} / ${fmt(hrs(r[2]))}</td></tr>`).join('');
const ablRows = abl.map(([l, m]) => `<tr${l === 'Full proposal' ? ' class="top"' : ''}><td>${l}</td><td class="num">${fmt(m.zombieWeeks)}</td><td class="num">${fmt(m.zombieHighWeeks)}</td><td class="num">${fmt(m.orphansEnd)}</td><td class="num">${fmt(m.brokenUserWeeks)}</td><td class="num">₹${(m.wasteSpend / 1e5).toFixed(1)} lakh</td></tr>`).join('') + `<tr><td>No ownership rules at all</td><td class="num">${fmt(none.zombieWeeks)}</td><td class="num">${fmt(none.zombieHighWeeks)}</td><td class="num">${fmt(none.orphansEnd)}</td><td class="num">${fmt(none.brokenUserWeeks)}</td><td class="num">₹${(none.wasteSpend / 1e5).toFixed(1)} lakh</td></tr>`;
const ruleRows = T.RULES.map(r => `<tr><td>${r.text}</td><td class="num">+${r.points}</td></tr>`).join('');
const inline = ['estate.js', 'tier.js', 'sim.js', 'card.js', 'ui.js'].map(R).join('\n');
const EXTRA = `#knobs{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:10px 0}#knobs label{font-size:12.5px;color:var(--muted);display:block}#knobs input{width:100%}#knobs b{color:var(--ink)}#tiers{display:flex;gap:6px;margin:8px 0}#tiers button{font:inherit;font-size:13px;border:1px solid var(--line);background:var(--bg);color:var(--ink-soft);border-radius:999px;padding:5px 12px;cursor:pointer}#tiers button.on{background:var(--accent);color:#fff;border-color:var(--accent)}#card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px}@media (max-width:760px){#knobs{grid-template-columns:1fr 1fr}}`;
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>When the builder leaves: ownership for Ether automations · Aditya Mathur</title>
<meta name="description" content="Ether's controls answer who can do what today. A customer's security review will also ask who answers for each automation next year. A model of one customer year, three ownership policies, and a design that asks most builders nothing.">
<style>${R('style.css')}${EXTRA}</style></head><body><div class="wrap">
<p class="kicker">Platform governance · ownership · written for Ether's product team</p>
<h1>When the builder leaves</h1>
<p class="lede">Ether's controls answer who can do what today: permissions, connectors, spend limits, audit logs, a pause switch, and published apps that run with each user's own permissions. A 1,000-person customer will ask a second question in its first security review: who answers for each of these a year from now, after the person who built it has left? Apps that run as their user are mostly safe. The exposure is in workflows and agents that run with nobody present. I modelled one customer year at Eternal's own published shape, ${fmt(w.p.artifacts)} apps, workflows and agents from ${fmt(w.p.builders)} builders in ${w.p.teams} teams, and compared three ways to handle ownership.</p>
<div class="byline"><span>Aditya Mathur</span><span>December 2026</span><span><a href="https://github.com/adimathur-creates/adimathur-creates.github.io/tree/main/ether-when-the-builder-leaves">Model, tests and code</a></span><span><a href="../ether-day-ninety/">Companion: day 90 at a new Ether customer</a></span></div>
<p class="disclaimer">Independent work, not affiliated with Eternal or Ether. I have not used Ether and don't know how it handles ownership today; the "no ownership rules" baseline is a reference point, not a description of Ether. The estate's size comes from Eternal's published numbers; every rate (attrition, connector changes, who gives up at a queue) is my assumption, has a slider below, and section 5 shows the results under eight other sets of assumptions.</p>

<section class="tldr"><h2>What I found</h2><ul>
<li><b>Without ownership rules, 1 in 6 things built has no active owner by month 12.</b> ${fmt(none.orphansEnd)} of ${fmt(w.p.artifacts)}, ${fmt(none.orphansEndBig)} of them still used by 50+ people. Automations that change data or message customers ran for ${fmt(none.zombieWeeks)} weeks with nobody answerable for them.</li>
<li><b>Making IT approve every automation fixes that, at the price Ether exists to remove.</b> About ${fmt(hrs(gate))} hours of IT and builder time, and ${fmt(gate.notBuilt)} automations never built if a quarter of builders give up at a queue.</li>
<li><b>Owners by blast radius gets almost all of the safety for a fraction of the cost.</b> ${pctLess(tiered.zombieWeeks, none.zombieWeeks)}% fewer unowned weeks than no rules, ${pctLess(hrs(tiered), hrs(gate))}% fewer hours than gating everything, and ${fmt(tiered.notBuilt)} builds lost. For ${Math.round(100 * tierCount.low / w.p.artifacts)}% of things built, the builder is asked nothing extra at publish.</li>
<li><b>The exit matters more than the publish screen.</b> Take away the handover when a builder leaves and unowned weeks go from ${fmt(tiered.zombieWeeks)} to ${fmt(noHand.zombieWeeks)}. Take away the publish-screen questions and they only go to ${fmt(noAsk.zombieWeeks)}.</li>
<li><b>Shared connections without a handover make it worse, not better.</b> Moving high-risk automations off personal connections stops them breaking when the builder leaves, so they keep running unowned: ${fmt(noHand.zombieHighWeeks)} high-risk unowned weeks against ${fmt(none.zombieHighWeeks)} with no rules at all.</li>
</ul></section>
<div class="stats"><div class="stat"><b>${fmt(none.orphansEnd)}</b><span>things with no active owner at month 12, with no rules</span></div><div class="stat"><b>${pctLess(tiered.zombieWeeks, none.zombieWeeks)}%</b><span>fewer weeks of automations running unowned, with owners by blast radius</span></div><div class="stat"><b>${fmt(hrs(tiered))} vs ${fmt(hrs(gate))}</b><span>hours a year: owners by blast radius vs IT approving everything</span></div><div class="stat"><b>${Math.round(100 * tierCount.low / w.p.artifacts)}%</b><span>of things built ask their builder nothing extra at publish</span></div></div>

<h2><span class="n">1</span>What Ether already answers, and what it doesn't yet</h2>
<div class="tablewrap"><table><tr><th>The customer asks</th><th>What Ether has said publicly</th><th>Still open</th></tr>
<tr><td>Who can build, and with which systems?</td><td>Admins control which teams reach which systems, set permissions on apps and agents, and require approval for sensitive connections</td><td>Answered</td></tr>
<tr><td>Can an app see more than its user can?</td><td>Published apps run with the permissions of the people using them</td><td>Answered for apps</td></tr>
<tr><td>What did it do, and what did it cost?</td><td>Audit trails, usage and spending limits, and a switch to pause any app</td><td>Answered</td></tr>
<tr><td>Who answers for a workflow that runs at 3 a.m. with nobody present?</td><td>Not said publicly</td><td><b>Open.</b> Platforms that do say (Datadog, Coworker, Glean) run scheduled jobs as their owner or a service account, so the owner matters</td></tr>
<tr><td>What happens to it when that person leaves or changes teams?</td><td>Not said publicly</td><td><b>Open.</b> Outside commentary on the launch flagged sprawl and workflows tied to one person's key</td></tr>
</table></div>
<p>Ether's next step is selling to other organisations. Their CISOs will ask the last two questions first, and Ether's promise of no gatekeepers rules out the usual answer, which is to route everything through IT.</p>

<h2><span class="n">2</span>The design: owners by blast radius</h2>
<h3>a. At publish: ask only what the risk needs</h3>
<p>Every app, workflow or agent gets plain points a builder can read. Five or more is high, three or four is medium, the rest is low.</p>
<div class="grid2"><div class="tablewrap"><table><tr><th>If it…</th><th class="num">Points</th></tr>${ruleRows}</table></div>
<div><table><tr><th>Tier</th><th>The publish screen asks</th><th class="num">Share</th></tr>
<tr><td>Low</td><td>Nothing</td><td class="num">${Math.round(100 * tierCount.low / w.p.artifacts)}%</td></tr>
<tr><td>Medium</td><td>${T.ASK.medium.join('; ')}</td><td class="num">${Math.round(100 * tierCount.medium / w.p.artifacts)}%</td></tr>
<tr><td>High</td><td>${T.ASK.high.join('; ')}</td><td class="num">${Math.round(100 * tierCount.high / w.p.artifacts)}%</td></tr></table>
<p class="note">Low-tier things still get an owner of record, an audit trail and the exit handover. They just don't slow anyone down.</p></div></div>
<h3>b. When someone leaves: a handover, not a break</h3>
<div class="flow"><div class="card"><b>Identity provider says they left</b><small>The exit event from the company's directory</small></div><div class="card"><b>Co-owner takes it</b><small>Straight away, if there is one and they're still here</small></div><div class="card"><b>Otherwise the team lead gets a card</b><small>What it does, who uses it, what it touches, what it costs</small></div><div class="card"><b>14 days unclaimed</b><small>High, or medium that writes: paused, users told first. The rest: parked with the lead</small></div></div>
<h3>c. While it runs: tell the owner first</h3>
<ul><li>A failed run alerts its owner, so a broken connector gets fixed in a week instead of when someone complains.</li><li>A reminder before a personal connection needs signing in again.</li><li>Anything unused for 8 weeks is archived, so it stops running and stops spending.</li></ul>

<h2><span class="n">3</span>Try the model</h2>
<p>Change an assumption and the year re-runs in your browser: the same ${fmt(w.p.artifacts)} things, the same people leaving, under all three policies.</p>
<div id="knobs">
<label>Builders who leave in a year: <b id="v-attr"></b><input id="k-attr" type="range" min="5" max="35" value="18"></label>
<label>Unattended ones on a personal connection: <b id="v-personal"></b><input id="k-personal" type="range" min="0" max="100" value="60"></label>
<label>Builders who give up at an IT queue: <b id="v-giveup"></b><input id="k-giveup" type="range" min="0" max="50" value="25"></label>
<label>Chance a team lead claims a handover each week: <b id="v-claim"></b><input id="k-claim" type="range" min="10" max="90" value="50"></label>
</div>
<div class="tablewrap" id="out"></div>
<h3>The handover card</h3>
<p>What a team lead sees when a builder leaves. It is built only from the thing's own definition and run history, so it can't make up what the automation does. Pick a tier:</p>
<div id="tiers"><button data-t="high" class="on">High</button><button data-t="medium">Medium</button><button data-t="low">Low</button></div>
<div id="card"></div>

<h2><span class="n">4</span>Which part does the work</h2>
<p>I switched off one piece of the design at a time:</p>
<div class="tablewrap"><table><tr><th>Variant</th><th class="num">Unowned weeks</th><th class="num">…high risk</th><th class="num">No owner at month 12</th><th class="num">People-weeks broken</th><th class="num">AI spend on unused automations</th></tr>${ablRows}</table></div>
<ul><li><b>The handover does most of the work.</b> Without it, the design is barely better than nothing.</li><li><b>Failure alerts are what keep tools working.</b> They cut people-weeks lost to broken tools by about two thirds.</li><li><b>Archiving is where the money is.</b> It cuts AI spend on things nobody uses by more than half.</li><li><b>The publish questions matter least.</b> That is good news: the part that adds friction is the part that can stay light.</li></ul>

<h2><span class="n">5</span>Does it hold if my assumptions are wrong?</h2>
<div class="tablewrap"><table><tr><th>Assumptions</th><th class="num">Unowned weeks: no rules</th><th class="num">Gate all</th><th class="num">Tiered</th><th class="num">Never built under gate</th><th class="num">Hours: gate / tiered</th></tr>${scenRows}</table></div>
<p>In every case, tiered cuts unowned weeks by more than 90% against no rules, loses far fewer builds than gating, and costs a small fraction of its hours. The size of each number moves; the ranking doesn't.</p>

<h2><span class="n">6</span>As a spec</h2>
<h3>Who it's for</h3>
<ul><li><b>The CISO or IT head at a new customer</b>, who needs one answer for the security review: every automation has a named, active owner, and leaving the company doesn't change that.</li><li><b>The team lead</b>, who inherits things and needs to decide in a minute: keep, pause or retire.</li><li><b>The builder</b>, who should notice almost none of this.</li></ul>
<h3>What has to be true</h3>
<ul><li><b>Must:</b> owner of record on everything; exit and team-change events from the identity provider; handover queue with the card; 14-day pause rule for high and medium-write; users told before any pause.</li><li><b>Must:</b> tier points visible to the builder, with the reason for every question asked.</li><li><b>Should:</b> failed-run alerts to the owner; sign-in reminders; archive after 8 weeks unused, reversible for 30 days.</li><li><b>Later:</b> an "ownership health" page for the customer's admin, the slide for their quarterly review.</li></ul>
<h3>How we'd know it works</h3>
<ul><li><b>North star:</b> share of unattended automations with an active, named owner. Target: above 99% at all times.</li><li><b>Speed:</b> median days from a builder's exit to a claim.</li><li><b>Friction:</b> seconds added to publish, by tier. Low must stay at zero.</li><li><b>Mistakes:</b> pauses that a user reversed within a day, which means we paused something people needed.</li></ul>
<h3>How I'd roll it out</h3>
<ol><li><b>Month 1, at Eternal:</b> tier the existing 5,000+ things after the fact, and count how many have a builder who has already left. That one number tells us whether this is urgent.</li><li><b>Month 2:</b> turn on the exit handover for Eternal, alerts only, no pauses. Measure claim time.</li><li><b>Month 3:</b> turn on pauses for high tier, then publish questions. Ship it as part of the enterprise setup for the first external customers.</li></ol>
<h3>What could go wrong</h3>
<ul><li><b>Team leads ignore the cards.</b> Then high-risk things pause. That's the right failure, but it will be loud; the users-are-told-first rule is there for this.</li><li><b>Co-owner becomes a rubber stamp.</b> Measure how often co-owners open the thing before accepting.</li><li><b>No exit feed.</b> Some customers won't connect their HR system on day one. Fall back to "owner hasn't signed in for 30 days".</li></ul>

<h2><span class="n">7</span>What I don't know</h2>
<ul><li>How Ether runs scheduled workflows and agents today, and whose identity they use.</li><li>Whether shared connections already have owners, and what happens to them on exit.</li><li>Real attrition among builders, and how often connectors change under live automations.</li><li>Whether Eternal already sees orphaned automations. Month 1 of the rollout answers that.</li><li>Team changes. The spec includes them, but the model only simulates people leaving; someone who moves teams is still reachable, so I left them out rather than guess.</li></ul>

<h2>Sources</h2><ul class="sources">
<li>Eternal's numbers: the Ether team's own launch posts (3,363 builders across 92 teams since March; 15,000+ people using apps built on Ether; 80%+ of builders non-technical); <a href="https://www.business-standard.com/technology/artificial-intelligence/deepinder-goyal-opens-ether-ai-platform-built-by-rogue-zomato-engineers-126120201468_1.html">Business Standard</a> (5,000+ apps, workflows and agents; access, roles, teams, connectors, usage and spending limits, audit trail; VPC and on-premises); <a href="https://yourstory.com/ai-story/deepinder-goyal-unveils-ether-after-zomato-engineers-build-it-in-secret">YourStory</a>.</li>
<li>Controls: <a href="https://www.businesstoday.in/technology/news/story/deepinder-goyal-brings-ether-beyond-zomato-what-is-this-new-ai-platform-all-about-571059-2026-12-03">Business Today</a> (team access to systems, permissions on apps and agents, approval for sensitive connections, audit); <a href="https://magica.com/news/eternal-opens-ether-enterprise-ai-platform">Magica</a> (published apps run with their users' permissions; pause switch); <a href="https://startupcrunch.in/ether-ai-platform-eternal-deepinder-goyal/">StartupCrunch</a> (for organisations with 1,000+ employees).</li>
<li>Outside commentary on risks: <a href="https://dev.to/paullovelace/eternal-just-opened-ether-the-enterprise-ai-platform-that-lets-anyone-build-apps-with-plain-words-4o2j">DEV Community</a> (sprawl, workflows tied to one person's key, agents with excess access).</li>
<li>How other platforms run scheduled work: <a href="https://docs.datadoghq.com/fr/workflows/access">Datadog Workflows</a> (owner, initiator or service account), <a href="https://intercom.help/coworker-ai/en/articles/18247194-agent-ownership-and-sharing">Coworker</a> (scheduled runs run as the owner), <a href="https://docs.glean.com/security/agents/background-agents">Glean</a> (scheduled agents shift control to governance).</li>
</ul>
<p class="note">Run it: <code>node test/run.js && node src/build_page.js</code></p>
</div><script>${inline}</script></body></html>`;
fs.writeFileSync(path.join(__dirname, '..', 'index.html'), html);
fs.writeFileSync(path.join(__dirname, '..', 'results', 'summary.json'), JSON.stringify({ default: { none, gate, tiered }, ablation: abl.map(([l, m]) => ({ variant: l, zombieWeeks: m.zombieWeeks, zombieHighWeeks: m.zombieHighWeeks })), scenarios: scen.map(([l, r]) => ({ label: l, zombieWeeks: r.map(m => m.zombieWeeks), gateNotBuilt: r[1].notBuilt })) }, null, 2));
console.log('built', (html.length / 1024).toFixed(0) + ' KB');
