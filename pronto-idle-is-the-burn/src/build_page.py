import json, html, sys
sys.path.insert(0, "src")
import sim
R = json.load(open("results/results.json")); CSS = open("src/style.css").read(); e = html.escape
A = R["assume"]; C = R["curve"]
c85, c90, c95, c80 = C["0.85"], C["0.9"], C["0.95"], C["0.8"]
f90 = c90["fixed"]; f85 = c85["fixed"]; f95 = c95["fixed"]
pct = lambda x, d=0: f"{100 * x:.{d}f}%"
rs = lambda x: f"₹{x:,.0f}"
idle = R["idle_by_hour"]; busy = R["busy_by_hour"]; hours = R["hours"]
idle_total = sum(idle); morning = sum(idle[0:5])
extra_shifts = c90["shifts"] - c85["shifts"]
extra_month = extra_shifts * 4 * A["pay_per_hour"] * 30
nd = R["noisy_days"]; fc = R["forecast"]
flex = R["flex"]

curve_rows = "".join(
    f'<tr{" class=top" if k == "0.9" else ""}><td>{int(float(k) * 100)}%</td><td class="num">{v["shifts"]}</td>'
    f'<td class="num">{rs(v["fixed"]["pay_per_order"])}</td><td class="num">{pct(v["fixed"]["idle_share"])}</td>'
    f'<td class="num">{pct(v["fixed"]["instant_on_time"])}</td><td class="num">{pct(v["fixed"]["broken_promises"], 1)}</td>'
    f'<td class="num">{pct(v["fixed"]["lost_share"], 1)}</td><td class="num">{pct(v["honest"]["lost_share"], 1)}</td></tr>'
    for k, v in C.items())

# stacked bar chart: busy vs idle Pros by hour (90% roster)
W, H, pad, bw = 760, 250, 34, 38
mx = max(b + i for b, i in zip(busy, idle))
bars = []
for j, (h, b, i) in enumerate(zip(hours, busy, idle)):
    x = pad + j * (bw + 7); hb = b / mx * (H - 60); hi = i / mx * (H - 60); y0 = H - 28
    bars.append(f'<rect x="{x}" y="{y0 - hb:.1f}" width="{bw}" height="{hb:.1f}" rx="3" fill="#3b5bdb"><title>{h}:00 busy {b:.1f} Pros</title></rect>'
                f'<rect x="{x}" y="{y0 - hb - hi - 2:.1f}" width="{bw}" height="{max(hi, 0):.1f}" rx="3" fill="#f0a35e"><title>{h}:00 idle {i:.1f} Pros</title></rect>'
                f'<text x="{x + bw / 2}" y="{H - 10}" font-size="11" text-anchor="middle" fill="currentColor" opacity=".7">{h}</text>')
chart = (f'<svg viewBox="0 0 {W} {H}" role="img" aria-label="Busy and idle Pros on shift by hour" style="width:100%;height:auto">'
         + "".join(bars) +
         f'<rect x="{W - 230}" y="8" width="12" height="12" rx="2" fill="#3b5bdb"/><text x="{W - 212}" y="18" font-size="12" fill="currentColor">Busy (on a job or travelling)</text>'
         f'<rect x="{W - 230}" y="28" width="12" height="12" rx="2" fill="#f0a35e"/><text x="{W - 212}" y="38" font-size="12" fill="currentColor">Paid, waiting for an order</text></svg>')

G = dict(R["grid"])
for t in ("80", "85", "90", "95"):          # use the 60-day results for the 350-order hub so numbers match section 3
    v = C[str(int(t) / 100)]; fx, hn = v["fixed"], v["honest"]
    G[f"350_{t}"] = dict(shifts=v["shifts"], pay=fx["pay_per_order"], idle=fx["idle_share"], on=fx["instant_on_time"],
                         broken=fx["broken_promises"], lost=fx["lost_share"], hlost=hn["lost_share"])
grid = json.dumps(G)
page = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>The price of the 10-minute promise: idle Pro hours in one hub · Aditya Mathur</title>
<meta name="description" content="Pronto pays Pros per shift, so every idle minute on shift is burn. A simulation of one micromarket hub: what each point of 10-minute on-time costs, where idle hours sit, why forecast error matters more than the roster, and what to measure in week one.">
<style>{CSS}
.tool{{display:grid;grid-template-columns:repeat(2,1fr);gap:12px;margin:10px 0}}.tool label{{font-size:13px;color:var(--muted)}}.tool select{{width:100%;font:inherit;padding:5px 6px;border:1px solid var(--line);border-radius:8px;background:var(--surface);color:var(--ink);margin-top:4px}}
.out{{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}}.out div{{border:1px solid var(--line);border-radius:10px;padding:10px 12px;background:var(--surface)}}.out b{{font-size:22px;display:block}}.out span{{font-size:12.5px;color:var(--muted)}}
@media (max-width:760px){{.out{{grid-template-columns:1fr 1fr}}}}</style></head><body><div class="wrap">
<p class="kicker">Capacity and promise design · one micromarket · written for Pronto's product team</p>
<h1>The price of the 10-minute promise</h1>
<p class="lede">Pronto pays its Pros per shift, not per job. That's the right call for the people doing the work, and it changes the maths: every minute a Pro spends on shift waiting for an order is money spent. Anjali has said that with demand ahead of supply, forecasting and capacity are the hard part. So I built one hub in code and asked three questions. What does each point of 10-minute on-time cost? Where do the idle hours actually sit? And what breaks the plan?</p>
<div class="byline"><span>Aditya Mathur</span><span>Bengaluru</span><span>December 2026</span><span><a href="https://github.com/adimathur-creates/adimathur-creates.github.io/tree/main/pronto-idle-is-the-burn">Simulation, tests and SQL</a></span></div>
<p class="disclaimer">Independent work, not affiliated with Pronto. Public facts (pay per 4-hour shift, about ₹22,000 a month for 8 hours a day, demand close to the hub, ₹200–300 orders) come from press coverage listed at the end. The hub's demand, job lengths and travel times are my assumptions, all in section 2. Read the numbers as shape and direction. Section 8 has the queries that would replace my guesses with Pronto's data.</p>

<section class="tldr"><h2>What I found</h2><ul>
<li><b>The last points of the promise are the expensive ones.</b> In a hub doing {A['orders_per_day']} orders a day, going from 85% to 90% of instant orders started within 10 minutes takes {extra_shifts} more 4-hour shifts a day (about {rs(extra_month)} a month at ₹{A['pay_per_hour']}/hour). Pro pay per order goes from {rs(f85['pay_per_order'])} to {rs(f90['pay_per_order'])}.</li>
<li><b>Idle time isn't in the quiet afternoon. It's in the morning rush.</b> At 90%, {pct(f90['idle_share'])} of paid Pro hours are spent waiting, and {pct(morning / idle_total)} of those idle hours fall between 06:00 and 11:00. That's the buffer you hold to be ready in 10 minutes, so moving demand into the afternoon doesn't remove it.</li>
<li><b>The forecast matters more than the roster.</b> The 90% roster delivers {pct(fc['as planned']['peak']['instant_on_time'])} on a day that matches the forecast, {pct(fc['20% higher']['peak']['instant_on_time'])} on a day 20% busier, and wastes {pct(fc['20% lower']['peak']['idle_share'])} of paid hours on a day 20% quieter. With a ±15% daily miss, it averages {pct(nd['0.9']['mean'])}, and {pct(nd['0.9']['below80'])} of days fall under 80%.</li>
<li><b>One idea I expected to work didn't.</b> Offering ₹{A['flex_discount']} off for a flexible slot (a 3-hour window for scheduled jobs, a 2-hour window at peaks) needed {flex['shifts']} shifts instead of {c90['shifts']}, and Pro pay plus discount per order rose to {rs(flex['m']['pay_per_order'])}. The flexible jobs land in hours that weren't the problem.</li>
<li><b>What I'd do:</b> treat the on-time target as a priced decision per micromarket, fix the forecast-to-roster loop before adding Pros, and test showing the real ETA when it's over 10 minutes. That ends broken promises ({pct(f90['broken_promises'], 1)} of instant orders today in my model) for about {pct(c90['honest']['lost_share'] - f90['lost_share'], 1)} more orders lost.</li>
</ul></section>

<div class="stats">
<div class="stat"><b>{pct(f90['idle_share'])}</b><span>of paid Pro hours idle at a 90% on-time target</span></div>
<div class="stat"><b>+{extra_shifts}</b><span>shifts a day to go from 85% to 90% on-time</span></div>
<div class="stat"><b>{pct(fc['20% higher']['peak']['instant_on_time'])}</b><span>on-time when demand is 20% above forecast</span></div>
<div class="stat"><b>{pct(morning / idle_total)}</b><span>of idle hours fall in the 06:00–11:00 rush</span></div>
</div>

<h2><span class="n">1</span>Why idle time is the number to watch</h2>
<ul>
<li><b>Pay is per shift.</b> Pros are paid per 4-hour shift, around ₹22,000 a month for eight hours a day. So the hub pays for readiness, not just for jobs done.</li>
<li><b>The category is now judged on cost per order.</b> Pronto has reportedly cut monthly burn to under $3 million at 50,000–60,000 orders a day. Urban Company reported losing ₹346 per InstaHelp order in Q1 FY27; Snabbit says its burn per job is under ₹250. Investors name more jobs per Pro per day as one of three levers.</li>
<li><b>Idle time is also the Pro's worst hour.</b> Reporting from Bengaluru describes Pros across these apps waiting outside gates for the next order. Fewer idle hours per shift is better for the business and for the person waiting, as long as guaranteed shift pay isn't what gets cut.</li>
</ul>

<h2><span class="n">2</span>The hub I built</h2>
<div class="tablewrap"><table><thead><tr><th>Input</th><th>Value I used</th><th>Basis</th></tr></thead><tbody>
<tr><td>Orders a day</td><td>{A['orders_per_day']} (also tested 250 and 500)</td><td>Assumption: about 50,000–60,000 orders a day spread across 150+ micromarkets</td></tr>
<tr><td>Order mix</td><td>{pct(A['share_instant'])} instant, {pct(A['share_scheduled'])} one-off scheduled, {pct(A['share_recurring'])} recurring</td><td>Assumption. The app offers all three</td></tr>
<tr><td>Job length</td><td>30 / 60 / 90 minutes (40% / 45% / 15%)</td><td>Assumption. Services are priced in these blocks</td></tr>
<tr><td>Travel</td><td>2–3 min for 75% of homes, 4–8 min for the rest</td><td>70–80% of demand within 500 m of the hub (Pronto, 2025)</td></tr>
<tr><td>Shifts</td><td>4-hour blocks, starting any hour 06:00–20:00</td><td>Paid per 4-hour shift (Pronto, 2025)</td></tr>
<tr><td>Pro pay</td><td>₹{A['pay_per_hour']} per paid hour</td><td>About ₹22,000 / (8 hours × 30 days), rounded up</td></tr>
<tr><td>Demand by hour</td><td>Morning peak 07:00–11:00, evening peak 17:00–20:00</td><td>Assumption: working households, pre-office and post-office</td></tr>
</tbody></table></div>
<p><b>How a roster gets built.</b> For each target, I estimate the Pros needed each hour with Erlang C (the standard call-centre staffing formula, here for "starts within 10 minutes"). I cover that with the fewest 4-hour shifts using a small integer program. Then I check it in a minute-by-minute simulation, add a shift where instant orders run late, and remove shifts while the target still holds. Rosters are tuned on 20 simulated days and judged on 60 different ones.</p>

<h2><span class="n">3</span>What each point of the promise costs</h2>
<div class="tablewrap"><table><thead><tr><th>Target</th><th class="num">Shifts</th><th class="num">Pay / order</th><th class="num">Idle</th><th class="num">Achieved</th><th class="num">Late vs promise</th><th class="num">Lost</th><th class="num">Lost (honest ETA)</th></tr></thead><tbody>{curve_rows}</tbody></table></div>
<p class="note">Hub of {A['orders_per_day']} orders a day. "On-time" means an instant order's Pro starts within 10 minutes. "Late vs promise" means the app promised 10 minutes and the Pro arrived later. "Lost" means no Pro could start within 30 minutes, or (with honest ETA) the customer saw a longer wait and didn't book. On four more sets of days, the 90% roster held {min(x['p90']['instant_on_time'] for x in R['robust']):.0%}–{max(x['p90']['instant_on_time'] for x in R['robust']):.0%}.</p>

<h2><span class="n">4</span>Where the idle hours sit</h2>
{chart}
<p class="note">Average Pros on shift per hour, 90% roster, 60 days. Hover a bar for the numbers.</p>
<ul>
<li><b>The rush holds most of the idle time.</b> At 09:00, about {idle[3]:.0f} Pros are on shift with nothing to do on an average day. They're the cushion that keeps the 10-minute promise when orders bunch up.</li>
<li><b>Shift edges make it worse.</b> A Pro with 30 minutes left on shift can't take a 90-minute job, so the hub needs fresh shifts to start inside the rush. Overlapping shifts add paid hours.</li>
<li><b>The afternoon is already tight.</b> That's why moving jobs there with a discount didn't help: it adds load to hours that weren't wasting money.</li>
</ul>

<h2><span class="n">5</span>What breaks the plan: the forecast</h2>
<div class="tablewrap"><table><thead><tr><th>Roster planned for</th><th class="num">Average on-time, days ±15% off forecast</th><th class="num">Days under 80%</th><th class="num">Days under 70%</th></tr></thead><tbody>
{"".join(f'<tr><td>{int(float(k) * 100)}% on-time</td><td class="num">{pct(v["mean"])}</td><td class="num">{pct(v["below80"])}</td><td class="num">{pct(v["below70"])}</td></tr>' for k, v in nd.items())}
</tbody></table></div>
<p>A roster is only as good as the demand number it was built on. In a business growing as fast as Pronto, that number is wrong more often than it's right, and being short is far worse than being long. A 20% busier day drops the 90% roster to {pct(fc['20% higher']['peak']['instant_on_time'])}. A 20% quieter day keeps on-time but leaves {pct(fc['20% lower']['peak']['idle_share'])} of paid hours idle.</p>

<h2><span class="n">6</span>What I'd do as the PM</h2>
<div class="tablewrap"><table><thead><tr><th>Decision</th><th>Why</th><th>How I'd know it worked</th></tr></thead><tbody>
<tr><td><b>Price the promise per micromarket.</b> Show ops the curve in section 3 for every hub, and set its on-time target on purpose, reviewed weekly.</td><td>The cost of the last points varies with hub size: at 90%, Pro pay per order is {rs(R['grid']['250_90']['pay'])} in a 250-order hub and {rs(R['grid']['500_90']['pay'])} in a 500-order hub.</td><td>Idle share and on-time reported together for each hub, every day</td></tr>
<tr><td><b>Fix the forecast-to-roster loop before adding Pros.</b> Track forecast error per hub. Plan busy-variance hubs to the high end of the forecast. Add a same-morning top-up shift for the evening.</td><td>A ±15% miss costs more on-time than the gap between an 85% and a 90% roster</td><td>Share of days a hub misses its target, falling week on week</td></tr>
<tr><td><b>Test honest ETA in the tail.</b> When the predicted wait is over 10 minutes, show the real number, on a slice of micromarkets.</td><td>It turns {pct(f90['broken_promises'], 1)} of broken promises into choices the customer makes knowingly, at the cost of about {pct(c90['honest']['lost_share'] - f90['lost_share'], 1)} of orders</td><td>Booking conversion when ETA is over 10 min, complaints and refunds on late orders, repeat rate</td></tr>
<tr><td><b>Don't fund flexible-slot discounts yet.</b></td><td>In my model they cost more than they save, because the idle time sits in the rush</td><td>Only revisit if real data shows idle time in the afternoon</td></tr>
</tbody></table></div>

<h2><span class="n">7</span>Try another hub</h2>
<p>Each combination is a separate roster, built and tested the same way.</p>
<div class="tool">
<label>Orders a day in the hub<select id="n"><option value="250">250</option><option value="350" selected>350</option><option value="500">500</option></select></label>
<label>On-time target (instant orders within 10 min)<select id="t"><option value="80">80%</option><option value="85">85%</option><option value="90" selected>90%</option><option value="95">95%</option></select></label>
</div>
<div class="out"><div><b id="o-s"></b><span>4-hour shifts a day</span></div><div><b id="o-p"></b><span>Pro pay per order</span></div><div><b id="o-i"></b><span>paid hours idle</span></div><div><b id="o-b"></b><span>broken promises (or <span id="o-l"></span> lost with honest ETA)</span></div></div>

<h2><span class="n">8</span>Checking it on real data, in week one</h2>
<p>Table and column names are placeholders.</p>
<pre class="code">-- 1. Where idle time sits: paid minutes vs busy minutes, by hub and hour
SELECT s.hub_id, EXTRACT(HOUR FROM m.minute_ts) AS hr,
       COUNT(*) AS paid_pro_minutes,
       COUNT(*) FILTER (WHERE j.job_id IS NOT NULL) AS busy_pro_minutes
FROM shift_minutes m
JOIN shifts s ON s.shift_id = m.shift_id
LEFT JOIN jobs j ON j.pro_id = s.pro_id AND m.minute_ts BETWEEN j.dispatched_at AND j.completed_at
WHERE m.minute_ts &gt;= CURRENT_DATE - INTERVAL '28 days'
GROUP BY 1, 2;

-- 2. The promise curve, from real days: on-time vs Pros on shift, by hub and hour
SELECT o.hub_id, EXTRACT(HOUR FROM o.created_at) AS hr, p.pros_on_shift,
       AVG(CASE WHEN o.started_at - o.created_at &lt;= INTERVAL '10 minutes' THEN 1 ELSE 0 END) AS on_time
FROM orders o
JOIN hub_hour_staffing p ON p.hub_id = o.hub_id AND p.hour_start = DATE_TRUNC('hour', o.created_at)
WHERE o.type = 'instant' AND o.created_at &gt;= CURRENT_DATE - INTERVAL '28 days'
GROUP BY 1, 2, 3;

-- 3. Forecast error: how often each hub is short
SELECT f.hub_id,
       AVG(ABS(a.orders - f.forecast_orders)::numeric / NULLIF(a.orders, 0)) AS mape,
       AVG(CASE WHEN a.orders &gt; 1.15 * f.forecast_orders THEN 1 ELSE 0 END) AS share_days_15pct_short
FROM demand_forecast f
JOIN (SELECT hub_id, created_at::date AS d, COUNT(*) AS orders FROM orders GROUP BY 1, 2) a
  ON a.hub_id = f.hub_id AND a.d = f.forecast_date
WHERE f.forecast_date &gt;= CURRENT_DATE - INTERVAL '56 days'
GROUP BY 1 ORDER BY share_days_15pct_short DESC;</pre>

<h2><span class="n">9</span>What this doesn't show</h2>
<ul>
<li><b>Pronto's real hubs.</b> Hub size, the demand curve, job lengths and the on-time target are my guesses. Query 1 replaces the most important one: where idle time really sits.</li>
<li><b>Pronto's current roster method.</b> Pronto almost certainly shapes shifts to demand already. The point here isn't that rosters should follow demand. It's the price of each point of on-time, and how much forecast error costs.</li>
<li><b>Full unit economics.</b> I only count Pro pay on shift. Discounts, acquisition, training, hubs and support aren't in it.</li>
<li><b>Behaviour.</b> How customers react to a longer shown ETA is a guess (85% still book at 15 minutes, 50% at 30). Only a test can measure it.</li>
<li><b>Pros' choices.</b> I treat shifts as filled. In reality supply is the constraint, and shift design affects who joins and stays.</li>
</ul>

<h2><span class="n">10</span>Sources</h2>
<ul class="sources">
<li><a href="https://techcrunch.com/2025/05/15/bain-bets-on-indian-domestic-work-startup-pronto-even-as-rivals-face-criticism">TechCrunch (May 2025): paid per 4-hour shift; about ₹22,000 a month for 8 hours a day; 70–80% of demand within 500 m of a hub</a></li>
<li><a href="https://techcrunch.com/?p=3098556">TechCrunch (Mar 2026): 150+ micromarkets; demand ahead of onboarding</a></li>
<li><a href="https://techcrunch.com/?p=3119821">TechCrunch (2026): forecasting and capacity management named as key challenges</a></li>
<li><a href="https://inc42.com/features/inside-the-economics-that-may-make-or-break-instant-home-services/">Inc42: Pronto burn under $3M a month at 50,000–60,000 orders a day; InstaHelp ₹346 loss per order; Snabbit under ₹250 per job; utilisation as a lever</a></li>
<li><a href="https://yourstory.com/2025/11/prontos-10-minute-model-redefining-domestic-help-in-urban-india">YourStory: time-based pricing, ₹200–300 average orders, paid per shift</a></li>
<li><a href="https://www.deccanherald.com/india/karnataka/bengaluru/instant-home-service-apps-convenience-at-whose-cost-4003300">Deccan Herald: Pros waiting in the open between bookings in Bengaluru; fixed pay component per shift</a></li>
</ul>
<p class="note">Run it yourself: <code>python3 src/run.py &amp;&amp; python3 tests/test_sim.py &amp;&amp; python3 src/build_page.py</code> (needs numpy and scipy).</p>
</div>
<script>
const G = {grid}; const $ = id => document.getElementById(id);
const P = x => Math.round(x * 100) + "%";
function draw() {{
  const g = G[$("n").value + "_" + $("t").value];
  $("o-s").textContent = g.shifts; $("o-p").textContent = "₹" + Math.round(g.pay);
  $("o-i").textContent = P(g.idle); $("o-b").textContent = (g.broken * 100).toFixed(1) + "%";
  $("o-l").textContent = (g.hlost * 100).toFixed(1) + "%";
}}
["n", "t"].forEach(id => $(id).addEventListener("change", draw)); draw();
</script>
</body></html>"""
open("index.html", "w").write(page); print("built")
