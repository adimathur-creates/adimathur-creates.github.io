"""Builds ../index.html from results/results.json. Run: python3 src/build_page.py"""
import json, html, sys
sys.path.insert(0, "src")
from sim import INTENTS
R = json.load(open("results/results.json")); CSS = open("src/style.css").read(); e = html.escape
A, Q, G = R["autopilot"], R["qualified"], R["governed"]
usd = lambda x: "$" + format(int(round(x)), ",")
pct = lambda x: f"{round(100 * x)}%"
cut = 1 - Q["cpql"] / A["cpql"]
rob = R["robustness"]; cuts = [1 - x["qualified"] / x["autopilot"] for x in rob]
sw = R["sweep"]; hb = [x for x in sw if x["detector"] == "heartbeat"][0]; st = [x for x in sw if x["detector"] == "stats"]
best_st = max(st, key=lambda x: (x["caught"], -x["false_alerts"]))
ex = R["example_account"]; exA, exG = ex["autopilot"], ex["governed"]
acc = R["accounts"]

intent_rows = "".join(f'<tr><td>{e(k)}</td><td>{e(ex_)}</td><td class="num">${v["cpc"][0]}–{v["cpc"][1]}</td><td class="num">{v["fill"]:.1%}</td><td class="num">{pct(v["qual"])}</td></tr>'
    for (k, v), ex_ in zip(INTENTS.items(), ["cnc machining services houston", "a rival shop's name", "what is 5 axis machining", "cnc machinist jobs near me", "how to machine aluminium at home", "people selling to the shop"]))
def prow(name, x, top=False):
    return (f'<tr{" class=top" if top else ""}><td>{e(name)}</td><td class="num">{x["qualified"]:,}</td><td class="num"><b>{usd(x["cpql"])}</b></td><td class="num">{usd(x["crm"]["cpql"])}</td><td class="num">{usd(x["no_crm"]["cpql"])}</td>'
            f'<td class="num">{pct(x["mix"]["jobs"] + x["mix"]["diy"] + x["mix"]["vendor"])}</td><td class="num">{x["broken_days"]}</td><td class="num">{x["approvals_per_acct_month"]:.2f}</td></tr>')
results = prow("Owns form fills", A) + prow("Owns qualified leads", Q) + prow("Qualified + contract", G, True)
sweep_rows = "".join(f'<tr><td>{"Infer from missing fills, " + str(x["days"]) + "-day window, p < " + str(x["p"]) if x["detector"] == "stats" else "Daily test form fill (heartbeat)"}</td>'
                     f'<td class="num">{x["caught"]} of {acc["breaks"]}</td><td class="num">{x["false_alerts"]}</td><td class="num">{"" if x["days_to_detect"] is None else round(x["days_to_detect"], 1)}</td><td class="num">{x["broken_days"]}</td></tr>' for x in sw)
rob_rows = "".join(f'<tr><td>Account set {i + 1}</td><td class="num">{usd(x["autopilot"])}</td><td class="num">{usd(x["qualified"])}</td><td class="num">{usd(x["governed"])}</td><td class="num">{pct(1 - x["qualified"] / x["autopilot"])}</td></tr>' for i, x in enumerate(rob))

page = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Qualified, not filled: what a Paid Ads agent should own · Aditya Mathur</title>
<meta name="description" content="A Paid Ads agent for small manufacturers that owns qualified leads instead of form fills, with an autonomy contract (what it does alone, what needs the owner) and a failure design that tests tracking instead of guessing. Simulated on 40 ad accounts.">
<style>{CSS}</style></head><body><div class="wrap">
<p class="kicker">Paid Ads agent · metric, autonomy, failure design · written for Gushwork's product manager role</p>
<h1>Qualified, not filled</h1>
<p class="lede">Gushwork's agents each own one metric. For the SEO agent that's organic leads. For a Paid Ads agent the obvious choice is "leads" too, and that's the trap: Google Ads counts a form fill as a conversion. For a machining shop, many form fills come from people looking for a machinist job, hobbyists and vendors pitching their own services. An agent that owns form fills will buy those cheaply and report a great number. I wanted to see how big that gap is, what the agent should be allowed to change on its own, and how it should behave when the data breaks.</p>
<div class="byline"><span>Aditya Mathur</span><span>Bengaluru</span><span>December 2026</span><span><a href="https://github.com/adimathur-creates/adimathur-creates.github.io/tree/main/gushwork-qualified-not-filled">Simulator, agents and results</a></span></div>
<p class="disclaimer">Independent work, not affiliated with Gushwork. The ad accounts are simulated: every rate (cost per click, form-fill rate, how many leads sales qualifies) is my assumption, listed in section 2 and in one file anyone can change. It shows how the choices behave, not what a real account will earn.</p>

<section class="tldr"><h2>What I found</h2><ul>
<li><b>The metric decides where the money goes.</b> An agent chasing the cheapest form fill paid {usd(A['cpql'])} per qualified lead and ended with {pct(A['mix']['jobs'] + A['mix']['diy'] + A['mix']['vendor'])} of budget on job-seeker, DIY and vendor searches. The same agent chasing qualified leads paid {usd(Q['cpql'])}, {pct(cut)} less. On five other sets of accounts the gap was {pct(min(cuts))} to {pct(max(cuts))}.</li>
<li><b>The CRM link is the first onboarding step, not a nice-to-have.</b> Accounts that sent back sales outcomes reached {usd(Q['crm']['cpql'])} per qualified lead. Accounts without it, where the agent fell back to intent rules, reached {usd(Q['no_crm']['cpql'])}.</li>
<li><b>Asking the owner costs less than I expected.</b> Capping what the agent moves alone at 10% of budget a week meant {G['approvals_per_acct_month']:.1f} approval requests per account a month. Qualified leads were {G['qualified']:,} against {Q['qualified']:,} without the cap on this set, and about even across the other five.</li>
<li><b>Test the tracking, don't infer it.</b> Small accounts get a few form fills a week, so a day with none means nothing. Inferring breaks from missing fills caught at best {best_st['caught']} of {acc['breaks']} tracking breaks, with {best_st['false_alerts']} false alarms. One test form fill a day caught all {hb['caught']}, mostly the same day, with no false alarms, and cut days of broken tracking from {A['broken_days']} to {hb['broken_days']}.</li>
</ul></section>

<div class="stats">
<div class="stat"><b>{usd(A['cpql'])} → {usd(Q['cpql'])}</b><span>cost per qualified lead, owning form fills → owning qualified leads</span></div>
<div class="stat"><b>{pct(A['mix']['jobs'] + A['mix']['diy'] + A['mix']['vendor'])}</b><span>of budget the form-fill agent ends up spending on jobs, DIY and vendor searches</span></div>
<div class="stat"><b>{G['approvals_per_acct_month']:.1f}</b><span>owner approvals asked per account a month under the autonomy contract</span></div>
<div class="stat"><b>{hb['caught']}/{acc['breaks']}</b><span>tracking breaks caught by a daily test fill, 0 false alarms</span></div>
</div>

<h2><span class="n">1</span>Why the metric is the product</h2>
<p>Gushwork's customers are manufacturers, distributors and commercial services with fewer than 200 people, selling high-value work. Three things make paid ads hard for them:</p>
<ul>
<li><b>Most clicks aren't buyers.</b> "CNC machining" pulls in job seekers, students and hobbyists, and they fill in forms more readily than buyers do.</li>
<li><b>Volume is tiny.</b> A few qualified leads a month. Bidding systems that learn from conversions starve, and a quiet day looks the same as broken tracking.</li>
<li><b>The truth arrives late.</b> Whether a lead was real is known only when sales calls it back, days later, and only if that outcome is sent back from the CRM.</li>
</ul>
<p>So "owns qualified leads" isn't a slogan. It decides what data the agent needs before day one, how long it waits before judging a keyword, and what it reports.</p>

<h2><span class="n">2</span>How I tested it</h2>
<p>{acc['n']} simulated ad accounts, 120 days each, with $80 to $300 a day in budget. {acc['crm']} send CRM outcomes back with a 3 to 14 day lag. Over the period, {acc['breaks']} accounts have a tracking break (form fills stop being recorded while ads keep running), {acc['spam']} get bot form fills, and {acc['cpc']} see a competitor push costs up 60%. Two holiday stretches cut traffic by 45%, which is real and shouldn't set off alarms. Each account has keywords of six kinds:</p>
<div class="tablewrap"><table><thead><tr><th>Keyword kind</th><th>Example</th><th class="num">Cost per click</th><th class="num">Click → form fill</th><th class="num">Fills sales qualifies</th></tr></thead><tbody>{intent_rows}</tbody></table></div>
<p class="note">All assumptions, varied ±40% per account. Three agents run the same accounts with the same luck. Each week they move half the way toward the budget split their metric prefers.</p>

<h2><span class="n">3</span>Results</h2>
<div class="tablewrap"><table><thead><tr><th>Agent</th><th class="num">Qualified</th><th class="num">Cost / qualified</th><th class="num">CRM</th><th class="num">No CRM</th><th class="num">Junk-search budget</th><th class="num">Broken days</th><th class="num">Asks / month</th></tr></thead><tbody>{results}</tbody></table></div>
<p class="note">"CRM" and "No CRM" are cost per qualified lead for accounts with and without sales outcomes. "Junk-search budget" is the share on jobs, DIY and vendor searches at the end. "Asks / month" is owner approval requests per account.</p>
<div class="tablewrap"><table><thead><tr><th>Same test, other account sets</th><th class="num">Form fills</th><th class="num">Qualified</th><th class="num">Qualified + contract</th><th class="num">Saving</th></tr></thead><tbody>{rob_rows}</tbody></table></div>

<h2><span class="n">4</span>The autonomy contract</h2>
<p>The owner sets the goal and decides what the agent may do. This is the default I'd ship, written so an owner can read it in a minute:</p>
<div class="tablewrap"><table><thead><tr><th>Does on its own</th><th>Asks the owner first</th><th>Never does</th></tr></thead><tbody>
<tr><td>Moves up to 10% of the budget a week between keywords</td><td>Moves more than 10% in a week</td><td>Spends above the monthly budget</td></tr>
<tr><td>Adds negative keywords for job, DIY and vendor searches once their search terms show up</td><td>Raises the total budget, adds a new campaign or a new region</td><td>Changes billing or payment details</td></tr>
<tr><td>Pauses a keyword that spent 3× the target cost per qualified lead with none in 30 days</td><td>Publishes ad copy with a specific claim (certification, price, lead time), after a fact check against the business profile</td><td>States a fact the business profile doesn't support</td></tr>
<tr><td>Freezes all changes when tracking breaks, and reports it</td><td>Changes what counts as a conversion</td><td>Deletes campaigns or history</td></tr>
</tbody></table></div>
<p>Each week, a move above the cap becomes one plain question: "Move $X from research searches to buyer searches? Last 4 weeks: research cost $Y per qualified lead, buyer $Z." If the owner doesn't answer, the agent does only the part within its cap. In the test, owners answered 80% of the time.</p>

<h2><span class="n">5</span>How it fails, recovers and reports</h2>
<div class="tablewrap"><table><thead><tr><th>What breaks</th><th>How the agent knows</th><th>What it does</th><th>What the owner sees</th></tr></thead><tbody>
<tr><td>Tracking stops recording form fills</td><td>Its daily test form fill doesn't arrive</td><td>Freezes changes, asks the Developer agent to fix the tag, re-checks daily</td><td>"Tracking broke on Tuesday. I froze budget changes; it was fixed Thursday."</td></tr>
<tr><td>CRM outcomes stop arriving</td><td>No sales outcomes for 2× the usual lag</td><td>Stops judging keywords on quality and keeps the last split</td><td>"I haven't seen sales outcomes for 10 days. Is the CRM sync on?"</td></tr>
<tr><td>Bot form fills</td><td>A burst of fills with no sales outcomes, from cheap research terms</td><td>Doesn't reward those keywords; flags them for a captcha</td><td>"30 fills from bots this week. Your real leads: 4."</td></tr>
<tr><td>Costs jump</td><td>Cost per click up 50%+ on buyer terms for 3 days</td><td>Holds the split; asks before chasing with more budget</td><td>"A competitor is bidding up 'CNC machining Houston'. Match, or hold?"</td></tr>
<tr><td>Too little data</td><td>Fewer than 3 qualified leads in 6 weeks</td><td>Makes only small moves; widens the window before judging</td><td>"Too few leads to judge keywords yet; here's what I'm watching."</td></tr>
</tbody></table></div>
<h3>Why the test fill wins</h3>
<div class="tablewrap"><table><thead><tr><th>How a tracking break is detected</th><th class="num">Breaks caught</th><th class="num">False alarms</th><th class="num">Days to detect</th><th class="num">Days of broken tracking</th></tr></thead><tbody>{sweep_rows}</tbody></table></div>
<p>A false alarm here costs trust: an owner pinged about "broken tracking" during a slow week stops reading the alerts. The test fill needs one filter in the CRM so it never reaches sales.</p>
<h3>One account's 120 days</h3>
<p>{e(ex['id'])}: a ${int(ex['budget'])}/day account with CRM outcomes. Its tracking broke on day 14. With the form-fill agent nobody noticed, the tracking stayed broken for {exA['broken_days']} days, and it finished with {exA['qualified']} qualified leads, with {pct(exA['final_mix']['jobs'] + exA['final_mix']['diy'] + exA['final_mix']['vendor'])} of budget on jobs, DIY and vendor searches. The governed agent caught the break the same day and it was fixed {exG['broken_days']} days later. It made {exG['changes_alone']} changes on its own, asked the owner {exG['approvals']} times, and finished with {exG['qualified']} qualified leads and {pct(exG['final_mix']['buyer'])} of budget on buyer searches.</p>

<h2><span class="n">6</span>What it costs to run, per account</h2>
<div class="tablewrap"><table><thead><tr><th>Step</th><th>How often</th><th>Runs on</th><th>Why</th></tr></thead><tbody>
<tr><td>Tracking check (test fill) and anomaly checks</td><td>Daily</td><td>Code</td><td>Rules are free and never hallucinate</td></tr>
<tr><td>Budget split from CRM outcomes</td><td>Weekly</td><td>Code</td><td>It's arithmetic on cost and outcomes</td></tr>
<tr><td>Sorting new search terms into buyer, research, jobs, DIY, vendor</td><td>Weekly</td><td>Small model</td><td>The only judgement call; batch a week's terms in one request</td></tr>
<tr><td>Owner report and approval questions</td><td>Weekly</td><td>Small model, fixed template</td><td>Short and structured; numbers filled in by code</td></tr>
<tr><td>Ad copy drafts + fact check</td><td>When asked</td><td>Large model + claim check</td><td>The only step where a wrong word costs trust</td></tr>
</tbody></table></div>
<p>So the cost per account is close to (weekly search terms × tokens per term + one report) × small-model price, plus ad copy only when the owner asks for it. I'd track it per customer and per step from the first beta account; the step to watch is the search-term sort, which grows with spend.</p>

<h2><span class="n">7</span>What I wouldn't build in v1</h2>
<ul>
<li><b>Bid strategy switching.</b> With a few conversions a month, Google's own bidding barely learns. Budget split and negatives move the metric more, and an owner can understand them.</li>
<li><b>Meta and LinkedIn.</b> Search intent is where industrial buyers show up first. Second channel after the first one owns its number.</li>
<li><b>Generated images and video.</b> Expensive, hard to fact-check, and not what a manufacturer's buyer clicks on.</li>
<li><b>Multi-touch attribution.</b> Not enough data per account to say anything honest about it. Last click plus CRM outcome is enough to rank keywords.</li>
</ul>

<h2><span class="n">8</span>How I'd launch it</h2>
<ul>
<li><b>Before launch, write down the numbers:</b> cost per qualified lead against each account's baseline, approvals asked and answered, owner overrides, false alarms, and run cost per account.</li>
<li><b>Weeks 1–2, shadow mode on 10 accounts with a CRM link:</b> the agent proposes, a person approves every change, and every proposal is logged to become the eval set.</li>
<li><b>Weeks 3–6, contract on:</b> the agent acts within its cap; the weekly report goes to owners. Review every override, since each one is a missing rule or a wrong one.</li>
<li><b>Then widen:</b> accounts without a CRM link, starting with the intent rules, plus an onboarding step that asks for the CRM connection first.</li>
</ul>

<h2><span class="n">9</span>What this doesn't show</h2>
<ul>
<li><b>Real accounts.</b> The rates are my assumptions. The gap between owning form fills and owning qualified leads depends on how much junk an account attracts, which varies a lot by industry and keyword list.</li>
<li><b>Google's own bidding.</b> I modelled budget moves between keywords, not Google's automated bidding, which reacts to the same broken data in its own way.</li>
<li><b>Owners.</b> I assumed owners answer 80% of approval questions. That number is the thing to measure first, because the contract only works if they answer.</li>
<li><b>Simple agents.</b> These agents are rules on purpose, so the comparison is about the metric and the contract, not about a model. The search-term sorting step is where an LLM earns its place, and it needs its own eval on real search-term reports.</li>
</ul>

<h2><span class="n">10</span>Sources</h2>
<ul class="sources">
<li><a href="https://techcrunch.com/2026/02/25/gushwork-bets-on-ai-search-for-customer-leads-and-early-results-are-emerging/">TechCrunch: Gushwork's seed round, and AI search bringing 20% of traffic but 40% of leads</a></li>
<li><a href="https://www.caplight.com/company/gushwork">Caplight: Gushwork building an agent for paid advertising (March 2026)</a></li>
<li><a href="https://jobs.lever.co/gushwork">Gushwork careers: the Agent Operating System, SEO agent, Paid Ads and Developer agents</a></li>
</ul>
<p class="note">Run it yourself: <code>python3 src/evaluate.py &amp;&amp; python3 tests/test_sim.py &amp;&amp; python3 src/build_page.py</code> (a few seconds; needs numpy). Related: <a href="https://adimathur-creates.github.io/gushwork-content-fact-guard/">Fact Guard</a>, my earlier note on checking AI-written pages against the business profile, which is the fact check the ad copy step uses.</p>
</div></body></html>"""
open("index.html", "w").write(page); print("built")
