import json, html, sys
sys.path.insert(0, "src")
from sim import PERSONAS, LABEL, RULES
R = json.load(open("results/results.json")); CSS = open("src/style.css").read(); e = html.escape
ru = R["rules"]; cur = ru["new_20k"]["total"]; old = ru["old_10k"]["total"]; bu = ru["book_unlock"]["total"]; fl = ru["book_unlock_flat"]["total"]
lakh = lambda x: f"₹{x / 1e7:.1f} crore"
pct = lambda x: f"{round(100 * x)}%"
bp = lambda r, k: ru[r]["by_persona"][k]
sc_trips = sum(o["scapia_trips"] for o in ru["new_20k"]["by_persona"].values())
sc_cur = sum(o["scapia_trips_lounge"] for o in ru["new_20k"]["by_persona"].values())
extra_cost = bu["cost"] - cur["cost"]; per_trip = extra_cost / (sc_trips - sc_cur)
mid_lost = bp("new_20k", "steady_mid")["got_lounge"] - bp("book_unlock_flat", "steady_mid")["got_lounge"]
persona_rows = "".join(f'<tr><td>{e(LABEL[k])}</td><td class="num">{pct(p["share"])}</td><td class="num">₹{p["base"]:,}</td><td class="num">₹{p["util"]:,}</td><td class="num">{p["trips"]}{" + " + str(p["corp"]) + " work" if p["corp"] else ""}</td><td class="num">{pct(p["scapia"])}</td></tr>' for k, p in PERSONAS.items())
order = ["old_10k", "new_20k", "trailing_60k", "booking_2x", "book_unlock", "book_unlock_flat"]
def rrow(r):
    t = ru[r]["total"]; lab = RULES[r] if r != "book_unlock_flat" else f"Booking on Scapia unlocks the trip; bar raised to ₹{R['flat_bar']:,}"
    return (f'<tr{" class=top" if r == "book_unlock" else ""}><td>{e(lab)}</td><td class="num">{lakh(t["cost"])}</td><td class="num">{t["cost"] / cur["cost"] - 1:+.0%}</td>'
            f'<td class="num">{pct(t["scapia_trips_with_lounge"])}</td><td class="num">{pct(t["work_flyer_share"])}</td><td class="num">{pct(t["travellers_with_lounge"])}</td></tr>')
rule_rows = "".join(rrow(r) for r in order)
who_rows = "".join(f'<tr><td>{e(LABEL[k])}</td>' + "".join(f'<td class="num">{bp(r, k)["got_lounge"]:,} / {bp(r, k)["travelled"]:,}</td>' for r in ["old_10k", "new_20k", "book_unlock", "book_unlock_flat"]) + '</tr>' for k in PERSONAS)
rob = R["robust"]
grid = json.dumps(R["grid"])

page = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Make the booking the key: Scapia's lounge rule, re-targeted · Aditya Mathur</title>
<meta name="description" content="Scapia's ₹20,000 lounge rule cut lounge cost, but also locks out many trips booked on the Scapia app. A simulation of six rules on 20,000 members, a cost-neutral alternative, a what-if tool and the SQL to check it on real data.">
<style>{CSS}
.tool{{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:10px 0}}.tool label{{font-size:13px;color:var(--muted)}}.tool select{{width:100%;font:inherit;padding:5px 6px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);margin-top:4px}}
.out{{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}}.out div{{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--surface)}}.out b{{font-size:22px;display:block}}.out span{{font-size:12.5px;color:var(--muted)}}
@media (max-width:760px){{.tool,.out{{grid-template-columns:1fr 1fr}}}}</style></head><body><div class="wrap">
<p class="kicker">Lounge rules · member economics · written for Scapia's Founder's Office</p>
<h1>Make the booking the key</h1>
<p class="lede">On 27 February 2026, Scapia doubled the spend needed for lounge access to ₹20,000 in the previous billing cycle, and stopped counting bills. That's a sensible fix for a benefit that was getting expensive. But Scapia earns most of its revenue from travel booked in its own app, and a spend bar doesn't know whether a member booked the trip on Scapia or somewhere else. So I asked: with the same lounge budget, could the rule favour the members who book with Scapia?</p>
<div class="byline"><span>Aditya Mathur</span><span>Bengaluru</span><span>December 2026</span><span><a href="https://github.com/adimathur-creates/adimathur-creates.github.io/tree/main/scapia-book-to-unlock">Simulation, results and SQL</a></span></div>
<p class="disclaimer">Independent work, not affiliated with Scapia. The rules, coin rates and lounge costs come from public sources (listed at the end). The 20,000 members are simulated; how they spend and travel is my assumption, set out in section 2 so anyone can change it. Read the numbers as direction, then check them against real data with the SQL in section 6.</p>

<section class="tldr"><h2>What I found</h2><ul>
<li><b>The new rule did its job.</b> Against the old ₹10,000 rule, it roughly halves lounge cost ({lakh(old['cost'])} → {lakh(cur['cost'])} a year per 20,000 members). The share of lounge visits going to people whose employer pays for their flights falls from {pct(old['work_flyer_share'])} to {pct(cur['work_flyer_share'])}.</li>
<li><b>But it locks out the trips Scapia earns on.</b> {pct(1 - cur['scapia_trips_with_lounge'])} of trips whose flights were booked on the Scapia app get no lounge. These are often travellers with low everyday spend who book with Scapia.</li>
<li><b>"Book on Scapia, get the lounge for that trip"</b> covers every Scapia-booked trip, for {bu['cost'] / cur['cost'] - 1:+.0%} on lounge cost: about ₹{per_trip:,.0f} for each extra trip covered. Raising the spend bar to ₹{R['flat_bar']:,} alongside it keeps total cost flat, but takes lounge away from {mid_lost:,} mid spenders who book elsewhere.</li>
<li><b>My recommendation:</b> test booking-to-unlock on a slice of members for one quarter, without raising the bar, and decide on one number: did the share of flights booked in the app rise enough to cover ₹{per_trip:,.0f} a trip? Raising the bar again a few months after the last change is a trust cost I wouldn't take without that evidence.</li>
</ul></section>

<div class="stats">
<div class="stat"><b>{pct(1 - cur['scapia_trips_with_lounge'])}</b><span>of Scapia-booked trips with no lounge under today's rule</span></div>
<div class="stat"><b>{bu['cost'] / cur['cost'] - 1:+.0%}</b><span>lounge cost to cover all of them</span></div>
<div class="stat"><b>₹{per_trip:,.0f}</b><span>extra lounge cost per Scapia-booked trip covered</span></div>
<div class="stat"><b>₹{R['flat_bar']:,}</b><span>spend bar that makes it cost-neutral (with trade-offs)</span></div>
</div>

<h2><span class="n">1</span>What changed, and why it matters</h2>
<div class="tablewrap"><table><thead><tr><th></th><th>Before 27 Feb 2026</th><th>Now</th></tr></thead><tbody>
<tr><td>Domestic lounge access</td><td>₹10,000 spent in the previous billing cycle</td><td>₹20,000 spent in the previous billing cycle, Visa and RuPay combined</td></tr>
<tr><td>Bills (electricity, mobile, broadband, gas, water) and insurance</td><td>Earned coins and helped reach the bar</td><td>No coins; no longer an easy route to the bar</td></tr>
<tr><td>Coins</td><td colspan="2">10% on Visa spends, 20% on travel booked in the Scapia app; 5 coins = ₹1, redeemed only on Scapia travel</td></tr>
</tbody></table></div>
<p>Two facts make the booking matter. Most of Scapia's revenue in FY25 was service income, and its travel business is growing fast: flight bookings 5–6x and stays 8x year on year, with Tier-II and III cities taking a growing share. A rule that gives the lounge for booking on Scapia also gives every member a reason to book there.</p>

<h2><span class="n">2</span>How I tested it</h2>
<p>20,000 simulated members over 12 billing cycles, in seven groups. Each trip has flights (booked on Scapia or elsewhere, often paid the month before) and spend on the trip. Each trip produces 0 to 2 domestic lounge visits; each visit costs ₹{R['visit_cost']:,}, the middle of the public ₹600–1,200 range banks pay.</p>
<div class="tablewrap"><table><thead><tr><th>Group</th><th class="num">Share</th><th class="num">Everyday spend / month</th><th class="num">Bills / month</th><th class="num">Trips / year</th><th class="num">Flights booked on Scapia</th></tr></thead><tbody>{persona_rows}</tbody></table></div>
<p class="note">All assumptions. Spend varies month to month and person to person. Work flyers' tickets are paid by their employer, so those trips add lounge visits but no card spend.</p>

<h2><span class="n">3</span>Six rules, same members</h2>
<div class="tablewrap"><table><thead><tr><th style="min-width:280px">Rule</th><th class="num">Cost / year</th><th class="num">vs today</th><th class="num">Scapia trips with lounge</th><th class="num">Work flyers' share</th><th class="num">Travellers with lounge</th></tr></thead><tbody>{rule_rows}</tbody></table></div>
<p class="note">Per 20,000 members. On four other sets of simulated members, booking-to-unlock cost {min(x['book_unlock']['cost'] / x['new_20k']['cost'] - 1 for x in rob):+.0%} to {max(x['book_unlock']['cost'] / x['new_20k']['cost'] - 1 for x in rob):+.0%} vs today, and the cost-neutral version stayed within 2% of today's cost. If members book on Scapia half as often as I assume, booking-to-unlock costs {R['half_booking']['book_unlock']['cost'] / cur['cost'] - 1:+.0%}.</p>
<h3>Who gets the lounge on at least one trip</h3>
<div class="tablewrap"><table><thead><tr><th>Group (members who flew)</th><th class="num">Old ₹10,000</th><th class="num">Today ₹20,000</th><th class="num">Today + booking unlocks</th><th class="num">₹{R['flat_bar']:,} + booking unlocks</th></tr></thead><tbody>{who_rows}</tbody></table></div>

<h2><span class="n">4</span>The decision I'd put to leadership</h2>
<div class="tablewrap"><table><thead><tr><th>Option</th><th>Gains</th><th>Costs</th></tr></thead><tbody>
<tr><td><b>A. Keep today's rule</b></td><td>No change; the cost cut holds</td><td>{pct(1 - cur['scapia_trips_with_lounge'])} of Scapia-booked trips get nothing for booking with Scapia</td></tr>
<tr><td><b>B. Booking unlocks the trip, bar stays ₹20,000</b></td><td>Every Scapia-booked trip gets the lounge; a clear reason to book in the app</td><td>{bu['cost'] / cur['cost'] - 1:+.0%} lounge cost (about ₹{per_trip:,.0f} per extra trip covered)</td></tr>
<tr><td><b>C. Booking unlocks the trip, bar rises to ₹{R['flat_bar']:,}</b></td><td>Same cost as today; work flyers' share of visits drops to {pct(fl['work_flyer_share'])}</td><td>{mid_lost:,} mid spenders lose lounge on trips booked elsewhere; a second tightening within a year</td></tr>
</tbody></table></div>
<p><b>What I'd do:</b> run option B on 10% of members for one quarter, with the rest as control. Before starting, agree on the number that decides it: the share of flights booked in the app, test vs control, multiplied by the margin per booking. If that covers about ₹{per_trip:,.0f} per extra covered trip, roll it out. If it doesn't, option C is the fallback, announced with the booking unlock as the headline so members hear what they gain, not just what tightened.</p>

<h2><span class="n">5</span>Try other rules</h2>
<p>Every combination below was run on the same 20,000 members.</p>
<div class="tool">
<label>Spend bar, previous cycle<select id="bar">{"".join(f'<option value="{b}"{" selected" if b == 20000 else ""}>₹{b:,}</option>' for b in range(10000, 40001, 5000))}</select></label>
<label>Do bills count?<select id="bills"><option value="0">No (today)</option><option value="1">Yes</option></select></label>
<label>Booking on Scapia unlocks the trip?<select id="unlock"><option value="0">No (today)</option><option value="1">Yes</option></select></label>
</div>
<div class="out"><div><b id="o-cost"></b><span>lounge cost a year</span></div><div><b id="o-vs"></b><span>vs today</span></div><div><b id="o-sc"></b><span>Scapia-booked trips with lounge</span></div><div><b id="o-wk"></b><span>visits to work flyers</span></div></div>

<h2><span class="n">6</span>Checking it on real data, in week one</h2>
<p>Three queries settle whether the simulation's shape is real. Table and column names are placeholders for whatever Scapia's warehouse uses.</p>
<pre class="code">-- 1. Lounge visits in the last two quarters, split by whether that trip's flight was booked in the app
SELECT CASE WHEN b.booking_id IS NOT NULL THEN 'booked_on_scapia' ELSE 'booked_elsewhere' END AS trip_type,
       COUNT(*) AS lounge_visits, COUNT(DISTINCT v.member_id) AS members
FROM lounge_visits v
LEFT JOIN flight_bookings b
  ON b.member_id = v.member_id AND v.visit_date BETWEEN b.depart_date - 1 AND b.depart_date + 1
WHERE v.visit_date &gt;= CURRENT_DATE - INTERVAL '180 days'
GROUP BY 1;

-- 2. Scapia-booked trips that got no lounge because last cycle's spend was under ₹20,000
SELECT COUNT(*) AS trips, AVG(c.eligible_spend) AS avg_last_cycle_spend
FROM flight_bookings b
JOIN billing_cycles c ON c.member_id = b.member_id AND c.cycle_end &lt; b.depart_date
     AND c.cycle_end &gt;= b.depart_date - INTERVAL '31 days'
WHERE c.eligible_spend &lt; 20000;

-- 3. How lumpy is spend? Members who cross ₹20,000 in some cycles but not others
SELECT member_id, COUNT(*) FILTER (WHERE eligible_spend &gt;= 20000) AS cycles_over, COUNT(*) AS cycles
FROM billing_cycles WHERE cycle_end &gt;= CURRENT_DATE - INTERVAL '6 months'
GROUP BY 1 HAVING COUNT(*) FILTER (WHERE eligible_spend &gt;= 20000) BETWEEN 1 AND COUNT(*) - 1;</pre>

<h2><span class="n">7</span>What this doesn't show</h2>
<ul>
<li><b>Real members.</b> The groups, their spend and how often they book on Scapia are my guesses. Query 1 replaces the most important one: how many lounge visits come from Scapia-booked trips.</li>
<li><b>Behaviour change.</b> The simulation holds behaviour fixed. The point of option B is that it changes behaviour (more bookings in the app); only a test can measure that.</li>
<li><b>Booking margin.</b> I don't know Scapia's margin per flight or hotel booking after the 20% coins. That number decides whether ₹{per_trip:,.0f} per trip pays back.</li>
<li><b>Lounge pricing.</b> I used one price per visit. Scapia's real cost depends on its lounge contracts, which changed after DreamFolks left domestic aggregation in 2025.</li>
</ul>

<h2><span class="n">8</span>Sources</h2>
<ul class="sources">
<li><a href="https://apps.apple.com/in/app/id1625270866">Scapia on the App Store: coin rates and the ₹20,000 previous-cycle lounge rule</a></li>
<li><a href="https://cardadvisor.in/changes/2026-W09">CardAdvisor: the 27 February 2026 changes to coins on bills and insurance</a></li>
<li><a href="https://www.pickmycard.in/blog/scapia-idfc-yes-bank-devaluation-2026">PickMyCard: lounge bar doubled from ₹10,000 to ₹20,000</a></li>
<li><a href="https://www.scapia.cards/llms.txt">Scapia: coin earn rates and 5 coins = ₹1</a></li>
<li><a href="https://yourstory.com/2026/05/scapia-raises-63-million-led-by-general-catalyst">YourStory: $63M round, flights 5–6x and stays 8x year on year</a></li>
<li><a href="https://startup.siliconindia.com/startup-funding/scapia-posts-rs-83-cr-loss-on-rs-29-crore-revenue-in-fy25-nwid-52871.html">FY25 results: service income about 83% of operating revenue</a></li>
<li><a href="https://news24online.com/business/airport-lounges-whos-really-paying-for-your-free-food-is-it-hidden-charges-on-credit-cards/621963/">News24: banks pay ₹600–1,200 per domestic lounge visit</a></li>
</ul>
<p class="note">Run it yourself: <code>python3 src/run.py &amp;&amp; python3 tests/test_sim.py &amp;&amp; python3 src/build_page.py</code> (needs numpy).</p>
</div>
<script>
const G = {grid}; const CUR = G["20000_0_0"].cost;
const $ = id => document.getElementById(id);
function draw() {{
  const g = G[$("bar").value + "_" + $("bills").value + "_" + $("unlock").value];
  $("o-cost").textContent = "₹" + (g.cost / 1e7).toFixed(1) + " crore";
  const d = g.cost / CUR - 1; $("o-vs").textContent = (d >= 0 ? "+" : "") + Math.round(d * 100) + "%";
  $("o-sc").textContent = Math.round(g.scapia * 100) + "%"; $("o-wk").textContent = Math.round(g.work * 100) + "%";
}}
["bar", "bills", "unlock"].forEach(id => $(id).addEventListener("change", draw)); draw();
</script>
</body></html>"""
open("index.html", "w").write(page); print("built")
