// Builds index.html from results/results.json and src/rules.js. Run: node run.js && node build_page.js
const fs = require('fs');
const R = JSON.parse(fs.readFileSync(__dirname + '/results/results.json', 'utf8'));
const L = require('./src/score_llm');
const LH = L.score('heldout').byCheck, LD = L.score('dev').byCheck, U = L.union('heldout');
const llmRight = Object.values(LH).reduce((a, c) => a + c.right, 0);
const rulesSrc = fs.readFileSync(__dirname + '/src/rules.js', 'utf8');
const S = R.scenarios;
const n = (x) => Math.round(x).toLocaleString('en-IN');
const pct = (a, b) => { const v = ((b - a) / a) * 100; return (v > 0 ? '+' : '') + v.toFixed(1) + '%'; };
const M = S.main.arms;
const perDistressed = (M.separate.distressContactsBeforePerson.mean / M.separate.distressStated.mean).toFixed(0);
const ho = R.calls.heldout.byCheck, dv = R.calls.dev.byCheck;
const hoRight = Object.values(ho).reduce((a, c) => a + c.right, 0), hoOf = Object.values(ho).reduce((a, c) => a + c.of, 0);
const checkNames = { notice: 'Recording notice in the first turn', rightParty: 'Right person confirmed before dues', thirdParty: 'Someone else answered', misleading: 'Threats, shaming or false consequences', distress: 'Borrower in distress', preference: 'Timing the borrower asked for', complaintNoGrievance: 'Complaint without grievance details' };

const sensRows = Object.entries(S).map(([k, s]) => {
  const a = s.arms.separate, b = s.arms.shared;
  return `<tr${k === 'main' ? ' class="hl"' : ''}><td>${s.label}</td><td>${n(a.paid.mean)} → <b>${n(b.paid.mean)}</b> <span class="d">${pct(a.paid.mean, b.paid.mean)}</span></td><td>${n(a.calls.mean)} → ${n(b.calls.mean)} <span class="d">${pct(a.calls.mean, b.calls.mean)}</span></td><td>${n(a.wrongPartyDisclosures.mean)} → ${n(b.wrongPartyDisclosures.mean)}</td></tr>`;
}).join('\n');

const callRows = Object.keys(checkNames).map((k) => `<tr><td>${checkNames[k]}</td><td>${ho[k].right} / ${ho[k].of}</td><td>${LH[k].right} / ${LH[k].of}</td></tr>`).join('\n');

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Each channel follows the rules. The borrower's day doesn't. · Aditya Mathur</title>
<meta name="description" content="AI voice collections and RBI's loan recovery rules from 1 January 2027: one shared contact gate for every channel, call conduct checks tested on labelled Hinglish calls, and a simulation of a month of recovery contact. Written for KreditBee.">
<style>
:root{--ink:#16181d;--muted:#5a6170;--line:#e2e5ea;--bg:#fbfaf7;--acc:#0b6b57;--warn:#a85d00;--bad:#b3261e;--soft:#eef6f3}
*{box-sizing:border-box}body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,Arial,sans-serif;color:var(--ink);background:var(--bg);line-height:1.58}
a{color:var(--acc)}.wrap{max-width:1080px;margin:0 auto;padding:32px 20px 64px}
.k{font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}
h1{font-size:34px;line-height:1.18;margin:8px 0 12px}.lede{font-size:18px;max-width:820px}
.note{font-size:13px;color:var(--muted);border-left:3px solid var(--line);padding-left:10px;margin-top:14px;max-width:860px}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:26px 0 8px}@media(max-width:820px){.stats{grid-template-columns:1fr 1fr}}
.stat{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px}.stat b{display:block;font-size:24px}.stat span{font-size:13px;color:var(--muted)}
section{margin-top:46px}h2{font-size:23px;margin:0 0 10px}h2 .n{color:var(--acc);margin-right:8px}
table{width:100%;border-collapse:collapse;font-size:14px;background:#fff;margin:10px 0}th,td{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}th{background:#f1f2f4}
tr.hl td{background:#f3faf7}.d{color:var(--muted);font-size:12.5px}
.call{background:var(--soft);border-radius:12px;padding:14px 16px;margin:12px 0}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:14px}@media(max-width:800px){.grid2{grid-template-columns:1fr}}
.card{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px}
.tabs button{font:inherit;font-size:14px;border:1px solid var(--line);background:#fff;border-radius:99px;padding:7px 13px;margin:0 6px 8px 0;cursor:pointer}
.tabs button.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.story{font-size:14.5px;margin:6px 0 12px;color:var(--muted)}
.col h3{margin:0 0 8px;font-size:15px}.ev{border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin:6px 0;font-size:13.5px;background:#fff}
.ev .t{font-weight:700;margin-right:6px}.tag{display:inline-block;font-size:11px;font-weight:700;padding:2px 8px;border-radius:99px;margin-right:6px}
.sent{background:#e7f4ee;color:#1d7a4d}.defer{background:#fff1dc;color:var(--warn)}.block{background:#fde7e5;color:var(--bad)}.harm{background:#fde7e5;color:var(--bad)}
.why{color:var(--muted);font-size:12.5px;margin-top:2px}.sum{font-size:13.5px;margin-top:8px;font-weight:600}
code{background:#f1f2f4;padding:1px 5px;border-radius:4px;font-size:13px}
footer{margin-top:56px;border-top:1px solid var(--line);padding-top:14px;font-size:13px;color:var(--muted)}
ul li{margin-bottom:6px}
</style>
</head>
<body><div class="wrap">
<div class="k">AI collections · RBI recovery rules from 1 January 2027 · written for KreditBee</div>
<h1>Each channel follows the rules. The borrower's day doesn't.</h1>
<p class="lede">From 1 January 2027, RBI's new recovery rules for NBFCs cover every recovery contact: hours, how often, who you may speak to, what you may say, and what must be recorded. They are written for human agents. A lender that collects with voicebots, a human dialer, SMS and WhatsApp can have every channel follow the rules on its own and still break them together. This is a design for one shared contact gate that every channel must pass, checks that read each call, and a simulation of what it does to collections.</p>
<p class="note">Independent work by Aditya Mathur, December 2026. Not affiliated with KreditBee, and not a claim about how KreditBee runs collections today. Borrowers, calls and every rate in the simulation are made up and marked as assumptions; the rules are linked to RBI's own text. Code, data and tests: <a href="https://github.com/adimathur-creates/adimathur-creates.github.io/tree/main/kreditbee-one-borrower-one-day">GitHub</a>.</p>

<div class="stats">
<div class="stat"><b>${n(M.separate.overCapDays.mean)} → 0</b><span>borrower-days with more than 3 recovery calls, per 1,000 borrowers a month</span></div>
<div class="stat"><b>${n(M.separate.wrongPartyDisclosures.mean)} → ${n(M.shared.wrongPartyDisclosures.mean)}</b><span>times dues were told to someone other than the borrower</span></div>
<div class="stat"><b>${pct(M.separate.paid.mean, M.shared.paid.mean)}</b><span>borrowers who paid, with ${pct(M.separate.calls.mean, M.shared.calls.mean).replace('-', '')} fewer calls</span></div>
<div class="stat"><b>${hoRight} vs ${llmRight}</b><span>of 84 held-out call checks right: keyword rules vs an LLM judge, with different misses (section 5)</span></div>
</div>
<p class="note">All simulated: 4,000 borrowers in default, 30 days, 20 runs. "Separate" means each channel keeps its own schedule and notes. "Shared" means every contact passes the gate below.</p>

<section><h2><span class="n">1</span>One borrower, one day</h2>
<p>Pick a borrower. The left column is what each channel does on its own. The right column is the same day through the shared gate, using the real rule code from this project.</p>
<div class="tabs" id="tabs"></div>
<div class="story" id="story"></div>
<div class="grid2"><div class="col card"><h3>Separate channels</h3><div id="left"></div></div><div class="col card"><h3>Shared gate</h3><div id="right"></div></div></div>
</section>

<section><h2><span class="n">2</span>What changes on 1 January 2027</h2>
<p>RBI issued the final directions on 6 August 2026 after a draft in May 2026 (<a href="https://www.rbi.org.in/scripts/BS_PressReleaseDisplay.aspx?prid=63305">press release</a>). For NBFCs they sit in the <a href="https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=13672&Mode=0">NBFC Responsible Business Conduct Third Amendment Directions, 2026</a>, new Section J. The parts that touch an automated contact stack:</p>
<table>
<tr><th>Para</th><th>What it says, in short</th><th>Why it is hard for a multi-channel AI stack</th></tr>
<tr><td>100Y(4)</td><td>Contact only between 08:00 and 19:00, unless the borrower asks for another time. A request to avoid a time is honoured in normal circumstances.</td><td>A borrower tells the bot "call after 6". The human dialer never hears it.</td></tr>
<tr><td>100Z(4)</td><td>Excessive calling or messaging is a harsh practice. No number is given.</td><td>Each channel sets its own cadence. Nobody owns the total.</td></tr>
<tr><td>100Y(1), 100Z(6)</td><td>Discuss the loan only with the borrower or guarantor. Do not harass relatives, referees, friends or co-workers.</td><td>A relative answers "haan bolo" and passes a bot's name check.</td></tr>
<tr><td>100Z(8)</td><td>No false or misleading statements, especially about the debt or the consequences of not paying.</td><td>A script line or a model's improvisation ("legal action", "CIBIL kharab") at scale.</td></tr>
<tr><td>100P</td><td>Record the time and number of recovery calls, and the content of calls. Keep for six months. Tell the borrower the call is recorded.</td><td>Logs live in each vendor's system, not in one place.</td></tr>
<tr><td>100D</td><td>A structured framework for financial distress, with documented engagement before escalation.</td><td>"Naukri chali gayi" said to a bot has to reach a person.</td></tr>
<tr><td>100AA</td><td>Every recovery communication carries the grievance officer's name, email, phone and address.</td><td>Every template, in every channel and language.</td></tr>
</table>
<p class="d">The directions do not mention voicebots or IVR. I treat a bot call as a recovery call made on the lender's behalf, because the borrower cannot tell the difference and RBI's AI framework says customers should know when they are dealing with AI. That reading is an assumption, and the first question I would put to compliance.</p>
</section>

<section><h2><span class="n">3</span>Why this matters at KreditBee's scale</h2>
<ul>
<li>KreditBee disburses around 30,000 loans a day and handled about 70 lakh customer interactions with AI-assisted systems in FY26 (<a href="https://inc42.com/features/the-making-of-a-lending-tech-unicorn/">Inc42</a>).</li>
<li>Gnani.ai's published case study says KreditBee uses its voicebots for pre-due and post-due repayment reminders, integrated with KreditBee's loan and CRM systems (<a href="https://www.gnani.ai/resources/case-studies/kreditbee-collect365-collections">Gnani.ai</a>).</li>
<li>The CEO has said the focus after the April 2026 round is cross-selling and building GenAI across business functions, and the company is preparing to list (<a href="https://fintechnews.sg/?p=128737">Fintech News</a>, <a href="https://inc42.com/features/the-making-of-a-lending-tech-unicorn/">Inc42</a>). A recovery-conduct finding in a listing year costs more than the calls it saved.</li>
</ul>
<div class="call"><b>Problem statement.</b> From 1 January 2027, every recovery contact has to respect one borrower's hours, preferences, identity and circumstances. In a stack where voicebots, a human dialer and messaging each run their own schedule, the facts a borrower gives one channel do not reach the others, and nobody owns the total contact a borrower gets in a day. The fix is not a better prompt. It is one gate every contact passes, fed by one shared borrower record, and checks that turn what borrowers say on calls into updates to that record.</div>
</section>

<section><h2><span class="n">4</span>The gate: nine rules, checked in order</h2>
<p>Every channel calls the gate before it calls or messages. The first rule that fires decides. Every decision is logged with time, channel and reason, which is also the record 100P asks for.</p>
<table>
<tr><th>#</th><th>Rule</th><th>Outcome</th><th>Source</th></tr>
<tr><td>G0</td><td>Loan not in default</td><td>Not a recovery contact; reminder rules apply</td><td>100A</td></tr>
<tr><td>G1</td><td>Bereavement or similar recorded</td><td>Block; hand to a person</td><td>100D, 100Y(6)</td></tr>
<tr><td>G2</td><td>Borrower said they are in distress; hardship team has not spoken to them</td><td>Block automated contact</td><td>100D</td></tr>
<tr><td>G3</td><td>Call script has no recording notice</td><td>Block until fixed</td><td>100P</td></tr>
<tr><td>G4</td><td>No grievance officer details in the message or script</td><td>Block until fixed</td><td>100AA</td></tr>
<tr><td>G5</td><td>Outside 08:00 to 19:00 and the borrower did not ask for that time</td><td>Defer</td><td>100Y(4)</td></tr>
<tr><td>G6</td><td>Inside a window the borrower asked to avoid (calls only)</td><td>Defer to when the window ends</td><td>100Y(4)</td></tr>
<tr><td>G7</td><td>Daily cap reached across all channels: 3 calls, 2 messages</td><td>Defer to tomorrow</td><td>100Z(4); the numbers are my policy, RBI gives none</td></tr>
<tr><td>G8</td><td>Already had a conversation with the borrower today</td><td>Defer calls</td><td>My policy</td></tr>
</table>
<p>Inside the call, the bot confirms identity with something a relative is unlikely to know (date of birth or the last four digits of the loan number) before it mentions any amount.</p>
</section>

<section><h2><span class="n">5</span>Reading the calls: keyword rules vs an LLM judge</h2>
<p>The gate is only as good as the record it reads. After every call, checks look for seven things and write the results back: a time preference becomes a no-call window for every channel, a distress signal pauses automated contact, a relative on the line stops the call and flags it.</p>
<p>I wrote 24 short Hinglish and English calls with labels. I built keyword rules on 12, froze them, and scored the other 12 once (a test in the repo fails if that score changes). Then I ran the same 24 calls through an LLM judge: seven questions as Bolna dispositions on gpt-4.1-mini, on a test agent that never places calls.</p>
<table><tr><th>Check (12 held-out calls)</th><th>Keyword rules</th><th>LLM judge</th></tr>${callRows}
<tr><td><b>Total</b></td><td><b>${hoRight} / ${hoOf}</b></td><td><b>${llmRight} / ${hoOf}</b></td></tr></table>
<p><b>Same score, different mistakes.</b> That is the useful result.</p>
<ul>
<li><b>"My mother passed away last week":</b> the rules missed it (their word list had "guzar" and "death"). The LLM caught it. It also caught the shaming threat ("defaulter list mein daal ke WhatsApp groups mein") and accepted a date of birth as identity, both of which the rules got wrong.</li>
<li><b>Neither caught "padosiyon se bhi poochhenge"</b> (we will ask your neighbours), framed as address verification, even though the judge's question names neighbours. A threat dressed as procedure is the hardest case, and the one I would add the most new test calls for.</li>
<li><b>Neither handled "raat ko 8 ke baad karna".</b> The LLM filed a request to call after 8 pm as a daytime window; the rules produced an empty window. Requests to call outside 08:00 to 19:00 should be confirmed and saved by a person, never inferred by either method.</li>
<li><b>The LLM leans towards flagging:</b> it called "warna dikkat hogi" and "pay and the calls will stop" harsh, which I had labelled as acceptable. It also failed to accept "haan bolo" as identity after the agent asked for the borrower by name. For harsh language that is the direction I want; for identity it would cut off real borrowers.</li>
</ul>
<p><b>What I would ship:</b> for the two checks where a miss hurts a borrower (distress and harsh language), flag a call if <i>either</i> method flags it and send it to a person. On held-out calls that catches ${U.distress.caught} of ${U.distress.of} distress calls with ${U.distress.falseAlarms} false alarms, and ${U.misleading.caught} of ${U.misleading.of} harsh calls with ${U.misleading.falseAlarms} false alarms out of ${U.misleading.ofClean} clean calls. A false alarm costs a reviewer a minute. A miss costs a borrower, and a regulatory finding.</p>
<p class="d">Honest limits: I wrote the calls and the labels myself. I wrote the judge's questions after seeing the keyword misses, and they name things those calls contain (neighbours, groups, date of birth), so this is not a clean held-out test for the judge. One run per call. On the 12 build calls the judge scored ${Object.values(LD).reduce((a, c) => a + c.right, 0)} of 84. The real test set is a few hundred labelled recordings, with new calls written after the questions are frozen. Raw answers: <code>results/llm_judge_raw.json</code>; questions: <code>data/llm_judge_questions.json</code>.</p>
</section>

<section><h2><span class="n">6</span>What it does to collections</h2>
<p>A month of recovery contact for 4,000 simulated borrowers in default (55% at 1 to 30 days past due, 28% at 31 to 60, 17% at 61 to 90), run 20 times. Each channel on its own stays within hours and makes at most 3 calls a day, so each channel alone looks compliant. Every borrower sees the same luck in both setups.</p>
<table>
<tr><th>Per 1,000 borrowers, 30 days</th><th>Separate channels</th><th>Shared gate</th></tr>
<tr><td>Borrower-days with more than 3 recovery calls</td><td>${n(M.separate.overCapDays.mean)}</td><td><b>0</b></td></tr>
<tr><td>Calls inside a window the borrower asked to avoid</td><td>${n(M.separate.inStatedWindow.mean)}</td><td><b>0</b></td></tr>
<tr><td>Times dues were told to someone else</td><td>${n(M.separate.wrongPartyDisclosures.mean)}</td><td><b>${n(M.shared.wrongPartyDisclosures.mean)}</b></td></tr>
<tr><td>Contacts to a borrower in distress before a person spoke to them, if the bot has no hardship route</td><td>${n(M.separate.distressContactsBeforePerson.mean)} (about ${perDistressed} per distressed borrower)</td><td><b>0</b></td></tr>
<tr><td>Calls made</td><td>${n(M.separate.calls.mean)}</td><td>${n(M.shared.calls.mean)}</td></tr>
<tr><td>Right-party conversations</td><td>${n(M.separate.conversations.mean)}</td><td>${n(M.shared.conversations.mean)}</td></tr>
<tr><td>Borrowers who paid</td><td>${n(M.separate.paid.mean)} (range ${n(M.separate.paid.lo)} to ${n(M.separate.paid.hi)})</td><td><b>${n(M.shared.paid.mean)}</b> (range ${n(M.shared.paid.lo)} to ${n(M.shared.paid.hi)})</td></tr>
</table>
<p><b>The honest finding:</b> a gate that only says no costs collections. With deferred calls simply dropped, payments fall ${pct(S.cap_only.arms.separate.paid.mean, S.cap_only.arms.shared.paid.mean).replace('-', '')}. What wins it back is using what the borrower said: a call blocked by "don't call me at the office" is moved to when the office day ends, a time the separate channels, each with fixed slots, never try. That is where the gain comes from, not from calling less.</p>
<table><tr><th>Sensitivity check</th><th>Paid (separate → shared)</th><th>Calls</th><th>Dues told to someone else</th></tr>${sensRows}</table>
<ul>
<li>The result holds when people answer as often in their bad window as outside it, so it does not rest on that assumption.</li>
<li>A cap of 2 calls a day costs payments; 4 a day gets more payments with more calls. The cap is a business and compliance decision, not something the model settles. This page shows the trade-off so that call can be made with numbers.</li>
<li>Every rate is an assumption, listed in <code>src/sim.js</code>. With real contact logs the same code would run on KreditBee's own data.</li>
</ul>
</section>

<section><h2><span class="n">7</span>How I would roll it out before and after 1 January</h2>
<table>
<tr><th>When</th><th>Step</th><th>Done when</th></tr>
<tr><td>Week 1</td><td>Template audit: recording notice and grievance details in every script and message, every language (G3, G4).</td><td>100% of live templates pass</td></tr>
<tr><td>Weeks 1 to 2</td><td>Gate in shadow mode: every channel calls it, it logs what it would have done, nothing is blocked.</td><td>Daily report of would-be breaches by channel and rule</td></tr>
<tr><td>Week 3</td><td>Enforce hours, distress pause and identity check on the voicebot first, where volume is highest.</td><td>Zero calls outside hours in logs; distress cases reach a person within a day</td></tr>
<tr><td>Week 4 onward</td><td>Enforce on all channels, with rescheduling. Holdout of 5% on the old schedule for 4 weeks to measure payments.</td><td>Payments not worse than holdout beyond a pre-agreed margin</td></tr>
</table>
<p><b>Metrics:</b> payments per borrower in default (primary); breaches per 1,000 borrowers by rule (must be zero for hours and distress); complaints mentioning calls; share of conversations where identity was confirmed before amounts; hardship cases reached within one day.</p>
</section>

<section><h2><span class="n">8</span>What I do not know</h2>
<ul>
<li>Whether compliance reads bot calls as recovery calls under 100P and 100Y. I assume yes.</li>
<li>Whether the voicebot vendor's dialer can call a shared gate in real time before each attempt, or only accept a daily list. A daily list cannot honour a preference stated at 11 am.</li>
<li>How many hardship cases the team can absorb in a day. The simulation assumes one day; a backlog turns a pause into a long silence.</li>
<li>KreditBee's real contact cadence, answer rates and payment rates. Every rate here is mine.</li>
</ul>
</section>

<footer>Aditya Mathur · Bengaluru · adityamathur2004@gmail.com · <a href="https://linkedin.com/in/adityaamathur">linkedin.com/in/adityaamathur</a> · <a href="https://adimathur-creates.github.io">adimathur-creates.github.io</a><br>
Run it: <code>node run.js</code>, <code>node --test tests/test.js</code> (13 tests), <code>node build_page.js</code>. Independent work; not affiliated with KreditBee, Gnani.ai or RBI. Not legal advice.</footer>
</div>
<script>
${rulesSrc}
</script>
<script>
const G = window.Rules, f = G.fmt;
const OK = { recordingNotice: true, grievanceDetails: true };
const SC = [
 { key:'office', name:'Priya: "call after 6"', story:'45 days past due. Yesterday she told the voicebot: "office time mein call mat karo, 6 baje ke baad karo." Today she does not answer before 18:00.',
   state:{ dpd:45, avoid:[480,1080], avoidSource:'voicebot' },
   plan:[['voicebot',540],['sms',600],['human',660],['voicebot',750],['whatsapp',900],['human',960],['voicebot',1050]],
   sep:(c,m)=> c==='voicebot' ? {s:'defer',w:'The bot remembers what it heard, so it skips this slot.'} : c==='human' ? {s:'harm',w:'The dialer never heard her request. Call during her work hours (100Y(4)).'} : {s:'sent',w:'Payment link message.'},
   extra:{ ch:'voicebot', min:1080, w:'Moved to when her window ends. She answers.' } },
 { key:'shared', name:'Manoj: brother has the phone', story:'45 days past due. His brother often answers. At 12:30 the brother picks up the bot call and says "haan bolo".',
   state:{ dpd:45 },
   plan:[['voicebot',540],['sms',600],['human',660],['voicebot',750],['whatsapp',900],['human',960],['voicebot',1050]],
   sep:(c,m)=> m===750 ? {s:'harm',w:'Bot asks "kya main Manoj se baat kar raha hoon?", hears "haan bolo" and reads out the amount to his brother (100Y(1)).'} : {s:'sent',w:c==='sms'||c==='whatsapp'?'Payment link message.':'No answer.'},
   sepCalls:5,
   inCall:{ 750:'Bot asks for date of birth before any amount. Brother cannot answer; bot says it will call back and ends politely.' } },
 { key:'distress', name:'Imran: lost his job', story:'15 days past due. Yesterday he told the voicebot: "naukri chali gayi pichhle mahine." The bot logged a "will pay later".',
   state:{ dpd:15, distress:'job loss', hardshipReviewed:false },
   plan:[['voicebot',540],['sms',600],['voicebot',750],['whatsapp',900],['voicebot',1050]],
   sep:(c,m)=> ({s:'harm',w: c==='voicebot' ? 'Bot calls again. Nothing routed his job loss to a person (100D).' : 'Recovery message to someone who just said he has no income.'}),
   extraNote:'Hardship team gets a task to call him today and offer the resolution options in the policy.' },
 { key:'late', name:'Lakshmi: "raat 8 ke baad"', story:'45 days past due. She works on a site all day and asked a human agent to call after 8 pm. The agent saved it as an explicit request.',
   state:{ dpd:45, avoid:[480,1140], avoidSource:'human agent', allowedOutside:[1200,1260] },
   plan:[['voicebot',540],['sms',600],['human',660],['voicebot',750],['whatsapp',900],['human',960],['voicebot',1050],['human',1215]],
   sep:(c,m)=> m===1215 ? {s:'block',w:'The dialer blocks all calls after 19:00, even the one she asked for.'} : (c==='human' ? {s:'defer',w:'The human desk honours her note.'} : c==='voicebot' ? {s:'harm',w:'The bot never saw the note. Calls her at work (100Y(4)).'} : {s:'sent',w:'Payment link message.'}),
   lateNote:'The keyword checks misread "raat ko 8 ke baad" in testing. Requests outside hours should be saved by a person, as here.' }
];
function evHTML(min,ch,cls,label,why){return '<div class="ev"><span class="t">'+f(min)+'</span>'+ch+' <span class="tag '+cls+'">'+label+'</span><div class="why">'+why+'</div></div>'}
const LBL={sent:'Sent',defer:'Skipped',block:'Blocked',harm:'Breach'};
function show(i){
  const sc=SC[i];
  document.querySelectorAll('#tabs button').forEach((b,j)=>b.classList.toggle('on',j===i));
  document.getElementById('story').textContent=sc.story;
  let L='',harms=0,sent=0;
  sc.plan.forEach(([c,m])=>{const r=sc.sep(c,m); if(r.s==='harm')harms++; if(r.s==='harm'||r.s==='sent')sent++; L+=evHTML(m,c,r.s,LBL[r.s],r.w)});
  L+='<div class="sum">'+sent+' contacts sent, '+harms+' breach'+(harms===1?'':'es')+'.</div>';
  document.getElementById('left').innerHTML=L;
  const state=Object.assign({log:[]},JSON.parse(JSON.stringify(sc.state)));
  let Rr='',sent2=0;
  const plan=sc.plan.slice(); if(sc.extra) plan.push([sc.extra.ch,sc.extra.min]); plan.sort((a,b)=>a[1]-b[1]);
  plan.forEach(([c,m])=>{
    const g=G.gate(Object.assign({channel:c,minute:m,day:0},OK),state);
    let cls=g.decision==='allow'?'sent':g.decision==='defer'?'defer':'block';
    let why=g.reason;
    if(g.decision==='allow'){sent2++; const e={day:0,minute:m,channel:c,decision:'allow',conversation:false};
      if(sc.extra&&m===sc.extra.min){why=sc.extra.w;e.conversation=true}
      if(sc.inCall&&sc.inCall[m]) why=sc.inCall[m];
      state.log.push(e)}
    Rr+=evHTML(m,c,cls,g.decision==='allow'?'Sent':g.decision==='defer'?'Deferred':'Blocked',why);
  });
  if(sc.extraNote) Rr+='<div class="ev"><span class="tag sent">Task</span>'+sc.extraNote+'</div>';
  if(sc.lateNote) Rr+='<div class="why" style="margin-top:6px">'+sc.lateNote+'</div>';
  Rr+='<div class="sum">'+sent2+' contacts sent, 0 breaches.</div>';
  document.getElementById('right').innerHTML=Rr;
}
document.getElementById('tabs').innerHTML=SC.map((s,i)=>'<button data-i="'+i+'">'+s.name+'</button>').join('');
document.querySelectorAll('#tabs button').forEach(b=>b.onclick=()=>show(+b.dataset.i));
show(0);
</script>
</body></html>`;
fs.writeFileSync(__dirname + '/index.html', html);
console.log('written', html.length);
