"""Builds ../index.html from results/results.json. Run: python3 src/build_page.py"""
import json, html, os
R = json.load(open("results/results.json")); CSS = open("src/style.css").read()
e = html.escape
def pct(x): return f"{round(100 * x)}%"
def inr(x): return "Rs " + format(int(round(x)), ",")
def lakh(x): return f"Rs {x / 1e5:,.0f} lakh"
W1, W2 = R["worlds"]["v1"], R["worlds"]["v2"]
r = R["rules"]; m = R["model"]; h = R["hold"]
n_honest_v2 = W2["landlords_paid"] - sum(W2["fraud_landlords"].values())

rows = [("First rules, attackers haven't adapted", r["v1_on_v1"]), ("First rules, attackers adapted", r["v1_on_v2"]),
        ("Rules after red-teaming", r["v2_on_v2"]), ("Final rules (two rules retired)", r["final_on_v2"]),
        ("Model trained on the old attacks only", m["v1_model_on_v2_same_capacity"]), ("Final rules + model as a second opinion", m["final_rules_plus_model_on_v2"])]
def trow(name, s, top=False):
    return (f'<tr{" class=top" if top else ""}><td>{e(name)}</td><td class="num">{s["caught_a1"]}/{s["total_a1"]}</td><td class="num">{s["caught_a2"]}/{s["total_a2"]}</td>'
            f'<td class="num">{s["caught_a3"]}/{s["total_a3"]}</td><td class="num"><b>{s["fraud_caught"]}/{s["fraud_total"]}</b></td><td class="num">{s["honest_flagged"]}</td><td class="num">{pct(s["money_stopped"])}</td></tr>')
table = "".join(trow(n, s, top=(n.startswith("Final rules (two"))) for n, s in rows)

# bar chart: share of later fraud money stopped, per approach (single series, direct labels)
bars, y = [], 10
for name, s in rows:
    w = 520 * s["money_stopped"]
    bars.append(f'<text class="lab" x="0" y="{y + 15}">{e(name)}</text><rect x="300" y="{y}" width="{max(w, 2):.0f}" height="22" rx="4" fill="var(--accent)"><title>{e(name)}: {pct(s["money_stopped"])} of later fraud money stopped, {s["honest_flagged"]} honest landlords flagged</title></rect><text class="val" x="{306 + w:.0f}" y="{y + 15}">{pct(s["money_stopped"])}</text>')
    y += 34
chart = f'<svg viewBox="0 0 900 {y + 4}" role="img" aria-label="Share of later fraud money stopped by each approach">{"".join(bars)}</svg>'

pr = R["per_rule_v2"]; pr1 = R["per_rule_v1_on_v2"]
fp = {d["why"]: d["n"] for d in R["false_positives_v2"]}
signals = [
 ("Rent far above local rent", "median payment ÷ median rent in the landlord's city ≥ 2.5, together with a link between tenant and landlord (same phone, same network) or tenants mostly from other cities", "30 days after first payment", "Hold payouts, review", pr["far_above_local_rent"]),
 ("Ring of landlords", "4+ other landlords connected through the phones and networks used to onboard or pay them, after removing shared addresses with more than 10 landlords (mobile networks, real property managers); counts only when the money also looks wrong", "Daily batch (graph)", "Hold the whole ring, review together", pr["ring"]),
 ("Many tenants from many cities", "5+ tenants from 3+ cities in the first 30 days", "30 days", "Review", pr["fan_in"]),
 ("Landlord on the tenant's phone + high rent", "landlord onboarded on a phone that also pays it, and rent ≥ 2.5× local", "30 days", "Review", pr["self_pay"]),
 ("Cards in someone else's name", "half or more of payments on cards whose holder name doesn't match, and 2+ cards per tenant", "30 days", "Ask for proof of relationship before holding", pr["mismatched_cards"]),
 ("Fresh card to a fresh landlord", "at payment time: landlord onboarded in the last 45 days, card added in the last 7, holder name doesn't match", "Real time", "Hold settlement 48 hours", None),
]
hold_txt = f"{h['v2_wider']['a3_payments_held']} of {h['v2_wider']['a3_payments']} stolen-card payments / {h['v2_wider']['honest_payments_held']} honest payments"
sig_rows = "".join(f'<tr><td><b>{e(a)}</b></td><td>{e(b)}</td><td>{e(c)}</td><td>{e(d)}</td><td class="num">{hold_txt if s is None else str(s["fraud_caught"]) + " / " + str(s["honest_flagged"])}</td></tr>' for a, b, c, d, s in signals)

imp = ", ".join(f"{e(k.replace('_', ' '))}" for k, v in m["importance_on_v2"][:3])

page = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Who is the landlord? Fraud signals for credit-card rent payments · Aditya Mathur</title>
<meta name="description" content="Rent payments by credit card are coming back with KYC on both sides. KYC proves a landlord is a real person, not that they are anyone's landlord. Signals, rules and a red-team round that test what catches cash-out rings and stolen-card payments in the first 30 days.">
<style>{CSS}</style></head><body><div class="wrap">
<p class="kicker">Fraud analytics · credit-card rent payments · written for CRED's fraud analytics engineer role</p>
<h1>Who is the landlord?</h1>
<p class="lede">CRED switched off credit-card rent in September 2025, after RBI's payment aggregator rules said money can only go to merchants who are fully onboarded. It is coming back with KYC on both sides. KYC proves the landlord is a real person with a real PAN. It doesn't prove they are anyone's landlord. So I wanted to know: once the easy fakes are gone, what does a fraudster do, and which signals still catch them in the first 30 days?</p>
<div class="byline"><span>Aditya Mathur</span><span>Bengaluru</span><span>December 2026</span><span><a href="https://github.com/adimathur-creates/adimathur-creates.github.io/tree/main/cred-who-is-the-landlord">SQL, Python, data generator and results</a></span></div>
<p class="disclaimer">Independent work, not affiliated with CRED. There is no CRED data here. The payments are generated by a script whose honest behaviour and attacks are my assumptions, all in one file you can change. What the numbers show is which signals survive when attackers adapt, not how much fraud CRED has.</p>

<section class="tldr"><h2>What I found</h2><ul>
<li><b>The first rules looked perfect, then broke.</b> Written against the first wave of attacks, they caught {r['v1_on_v1']['fraud_caught']} of {r['v1_on_v1']['fraud_total']} fraud landlords. After the attackers changed three habits, the same rules caught {r['v1_on_v2']['fraud_caught']} of {r['v1_on_v2']['fraud_total']} and stopped {pct(r['v1_on_v2']['money_stopped'])} of the money that came later.</li>
<li><b>Red-teaming got it back.</b> Three new signals, and two old rules retired, caught {r['final_on_v2']['fraud_caught']} of {r['final_on_v2']['fraud_total']} and stopped {pct(r['final_on_v2']['money_stopped'])} of later fraud money, while flagging {r['final_on_v2']['honest_flagged']} of {n_honest_v2:,} honest landlords ({r['final_on_v2']['honest_flagged'] / n_honest_v2:.1%}).</li>
<li><b>A model trained on the old attacks learned the old attacks.</b> Its top signals were {imp}. It caught {m['v1_model_on_v2_same_capacity']['caught_a3']} of {m['v1_model_on_v2_same_capacity']['total_a3']} adapted stolen-card cases, because those fraudsters had switched to small amounts. As a second opinion next to the rules, it lifted coverage to {m['final_rules_plus_model_on_v2']['fraud_caught']} of {m['final_rules_plus_model_on_v2']['fraud_total']}, at {m['final_rules_plus_model_on_v2']['honest_flagged']} honest landlords flagged.</li>
<li><b>The real-time hold for stolen cards went from 100% to 0% to 100%.</b> The first version held all stolen-card money and delayed {h['v1_first']['honest_payments_held']} honest payments. When the fraudsters waited a few days before using each card, it held nothing. Widening the window held all of it again, delaying {h['v2_wider']['honest_payments_held']} of {h['v2_wider']['honest_payments']:,} honest payments.</li>
</ul></section>

<div class="stats">
<div class="stat"><b>{r['v1_on_v2']['fraud_caught']} → {r['final_on_v2']['fraud_caught']}</b><span>of {r['final_on_v2']['fraud_total']} adapted fraud landlords caught, first rules → final rules</span></div>
<div class="stat"><b>{pct(r['final_on_v2']['money_stopped'])}</b><span>of fraud money paid after day 30 stopped by holding payouts</span></div>
<div class="stat"><b>{r['final_on_v2']['honest_flagged'] / n_honest_v2:.1%}</b><span>of honest landlords flagged for review ({r['final_on_v2']['honest_flagged']})</span></div>
<div class="stat"><b>{h['v2_wider']['honest_payments_held']}</b><span>honest payments delayed 48 hours by the stolen-card hold, out of {h['v2_wider']['honest_payments']:,}</span></div>
</div>

<h2><span class="n">1</span>The problem</h2>
<p>Rent on a credit card was one of the fastest-growing card categories for fintech apps, and RBI's worry was that it let people move money person to person on a card meant for merchants. Under the September 2025 rules, a payment aggregator can only pay merchants it has a direct contract with, so landlords now have to be onboarded and KYC'd as merchants. CRED and PhonePe started piloting a relaunch in June 2026, with both tenant and landlord verified.</p>
<p>KYC closes the laziest fraud. It leaves three that I'd expect to see within weeks of launch:</p>
<div class="tablewrap"><table><thead><tr><th>Attack</th><th>How the money moves</th><th>What it costs</th></tr></thead><tbody>
<tr><td><b>Self-landlord cash-out</b></td><td>A member registers a relative or a second identity as "landlord" and pays them on the card, to turn credit into cash and collect rewards.</td><td>Rewards paid on fake spend; card issuers and networks lose trust in the category.</td></tr>
<tr><td><b>Cash-out broker</b></td><td>A broker controls a set of real, KYC'd "landlords" (mules). Strangers pay them on their cards; the broker returns cash minus a cut.</td><td>The pattern RBI wanted to stop; a regulatory and bank-partner risk, not just a loss.</td></tr>
<tr><td><b>Stolen card to a fake landlord</b></td><td>The pattern Indian police have warned about: a fraudster registers as a landlord, gets a victim's card details on a call, and "pays rent" to themselves.</td><td>Chargebacks 25 to 60 days later, after the money has left.</td></tr>
</tbody></table></div>

<h2><span class="n">2</span>How I tested it</h2>
<ul>
<li><b>Two generated worlds, six months each.</b> About {W1['landlords_paid']:,} paid landlords and 170,000 payments. In <b>v1</b> the attackers don't know what's checked. In <b>v2</b> the same attackers have adapted to the first rules: relatives onboard on their own phones and pay one non-round "rent" a month; brokers spread mules over months, more phones and more networks, and rotate them; stolen-card fraudsters let the landlord age, wait a few days on each card and send smaller sums.</li>
<li><b>Honest people who look suspicious, on purpose.</b> PG owners with many tenants, tenants who onboard an older landlord from their own phone, property managers who onboard several owners from one phone, mobile networks that put thousands of people behind one address, spouses' cards, and round rents. Every honest landlord a rule flags is someone whose money gets held.</li>
<li><b>One decision point.</b> Signals see only a landlord's first 30 days of incoming rent. A flagged landlord's later payouts are held, so "money stopped" is the fraud paid after day 30 to landlords that were flagged. Stolen cards get a separate check at payment time, because the chargeback comes too late.</li>
<li><b>The model never sees v2.</b> It's trained on v1 and scored on v2, to test it on attacks it hasn't seen. A test file checks that no label leaks into the signals and that no signal looks past day 30.</li>
</ul>

<h2><span class="n">3</span>Results on the adapted attacks</h2>
<div class="tablewrap"><table><thead><tr><th>Approach</th><th class="num">Self-landlord</th><th class="num">Broker mules</th><th class="num">Stolen card</th><th class="num">All fraud</th><th class="num">Honest flagged</th><th class="num">Later money stopped</th></tr></thead><tbody>{table}</tbody></table></div>
<p class="note">First row is the v1 world; every other row is v2. Honest landlords in v2: {n_honest_v2:,}, of which {W2['honest_pg']:,} are PG owners. The model rows review as many landlords as the red-teamed rules do.</p>
<div class="chart">{chart}</div>

<h2><span class="n">4</span>What each round taught me</h2>
<ul>
<li><b>Rules that catch nobody should go.</b> After adapting, "big round amounts" caught {pr['big_round']['fraud_caught']} fraud landlords and flagged {pr['big_round']['honest_flagged']} honest ones, mostly metro rents of Rs 50,000 or more. Retiring it costs something on the old attacks: the final rules catch {r['final_on_v1']['caught_a1']} of {r['final_on_v1']['total_a1']} old self-landlord cases instead of {r['v2_on_v1']['caught_a1']}. I'd keep a softer version as a review-later flag, not a hold.</li>
<li><b>Brokers can hide amounts, not plumbing.</b> Spread over months, phones and networks, mules stopped tripping "many tenants from many cities" ({pr1['fan_in']['fraud_caught']} caught). They still shared a handful of phones and networks, and their tenants still lived in other cities. A ring signal on its own flagged thousands of honest landlords, because mobile networks and real property managers link people too. Dropping shared addresses used by more than 10 landlords, and requiring the money to also look wrong, caught {pr['ring']['caught_a2']} of {pr['ring']['total_a2']} mule landlords for {pr['ring']['honest_flagged']} honest ones.</li>
<li><b>Self-landlords can fake cadence, not the rent level.</b> One non-round payment a month looks like rent. Rs 1 lakh a month in a city where the typical rent is Rs 20,000 doesn't. "Rent far above local rent", together with a tenant–landlord link, caught {pr['far_above_local_rent']['caught_a1']} of the {r['final_on_v2']['total_a1']} self-landlords. The {r['final_on_v2']['total_a1'] - r['final_on_v2']['caught_a1']} I still miss are relatives in the same city on their own phones and networks; the next signal I'd try is a family link between the tenant's and landlord's KYC.</li>
<li><b>Real-time checks are a window, and attackers learn its size.</b> "Card added in the last day" held every stolen-card payment until the fraudsters waited 2 to 5 days. Widening to 7 days for card age and 45 for landlord age held all of it again; the cost went from {h['v1_first']['honest_payments_held']} to {h['v2_wider']['honest_payments_held']} honest payments delayed. The next move is probably holding even longer, so the real fix is a signal they can't wait out, like the card holder's name.</li>
</ul>

<h2><span class="n">5</span>The signals, as I'd hand them to engineering</h2>
<div class="tablewrap"><table><thead><tr><th>Signal</th><th>Definition</th><th>When</th><th>Action</th><th class="num">Fraud / honest flagged (v2)</th></tr></thead><tbody>{sig_rows}</tbody></table></div>
<p class="note">All landlord signals are plain SQL over payments, landlords, tenants and cards (<a href="https://github.com/adimathur-creates/adimathur-creates.github.io/blob/main/cred-who-is-the-landlord/src/signals.sql">signals.sql</a>); the ring is a connected-components pass in Python.</p>
<pre class="code">-- typical rent per city, then each landlord's rent against it
CREATE TABLE city_rent AS
SELECT t.city, median(p.amount) AS med_rent FROM p JOIN t USING (tenant_id) GROUP BY 1;

SELECT l.landlord_id,
       median(w.amount) / max(cr.med_rent)            AS rent_vs_city,
       avg((w.tenant_city &lt;&gt; l.city)::INT)           AS share_other_city,
       max((w.tenant_device = l.onboard_device)::INT) AS tenant_device_is_landlord_device
FROM l JOIN w USING (landlord_id)              -- w = first 30 days of payments to each landlord
JOIN city_rent cr ON cr.city = l.city
GROUP BY l.landlord_id;</pre>

<h2><span class="n">6</span>Who gets caught by mistake</h2>
<div class="tablewrap"><table><thead><tr><th>Rule that flagged an honest landlord (v2, final rules)</th><th class="num">Honest landlords</th><th>What I'd do</th></tr></thead><tbody>
<tr><td>Cards in someone else's name</td><td class="num">{fp.get('mismatched_cards', 0)}</td><td>Mostly a spouse's card. Ask for the relationship in the app before any hold.</td></tr>
<tr><td>Landlord on tenant's phone + high rent</td><td class="num">{fp.get('self_pay, far_above_local_rent', 0)}</td><td>Expensive flats where the tenant helped the owner sign up. Ask for the rent agreement; don't hold.</td></tr>
<tr><td>Ring of landlords</td><td class="num">{fp.get('ring', 0)}</td><td>Property managers with out-of-town tenants. Review the ring once and allow-list the manager.</td></tr>
</tbody></table></div>
<p>No PG owner was flagged, partly because I generated all of a PG's tenants in its own city. Real PGs near colleges and IT parks have tenants from everywhere, which is why "many tenants from many cities" should only ever lead to a review, never a block.</p>

<h2><span class="n">7</span>Week one, if this were my desk</h2>
<ul>
<li>Pull the pilot's real landlords and run these signals on them, before reading any rule written so far. Label 100 by hand.</li>
<li>Find out which honest groups the pilot really has (PGs, property managers, NRI owners, companies paying for staff) and write one look-alike test for each.</li>
<li>Check what the card network and issuer return on holder name, since the stolen-card hold depends on it.</li>
<li>Set up a red-team review every two weeks: one person plays the broker, and every rule has to say what it costs honest people.</li>
</ul>

<h2><span class="n">8</span>What this doesn't show</h2>
<ul>
<li><b>Real fraud rates.</b> The mix of honest and fraud behaviour is my assumption. The numbers show the shape of the problem, not its size at CRED.</li>
<li><b>The next adaptation.</b> v2 is one round. Brokers will go after the ring signal next, probably with a fresh phone per mule.</li>
<li><b>Small stolen-card numbers.</b> 25 fake landlords per world: enough to show the window problem, not to tune the window.</li>
<li><b>Holder name matching.</b> I assume CRED can see when a card holder's name doesn't match the account. If it can't, the stolen-card hold needs another signal, such as how the card was added.</li>
<li><b>My simulator's habits.</b> A model trained on generated data learns the generator. That's why the rules carry the weight here, and why the first job on real data is labelling, not tuning.</li>
</ul>

<h2><span class="n">9</span>Sources</h2>
<ul class="sources">
<li><a href="https://www.business-standard.com/finance/personal-finance/phonepe-paytm-cred-end-rent-service-as-rbi-tightens-payment-rules-125091800422_1.html">Business Standard: PhonePe, Paytm, CRED end rent service as RBI tightens payment rules</a></li>
<li><a href="https://inc42.com/?p=532025">Inc42: landlords were not onboarded with full KYC</a></li>
<li><a href="https://www.newsbytesapp.com/news/business/phonepe-cred-pilot-credit-card-based-rent-payments/story">NewsBytes: PhonePe and CRED pilot credit-card rent again</a></li>
<li><a href="https://voice.lapaas.com/phonepe-cred-allow-rent-payment-using-credit-cards/">Lapaas Voice: dual KYC for tenant and landlord in the 2026 pilot</a></li>
<li><a href="https://www.greaterkashmir.com/news/kashmir/online-fraud-advisory-issued-on-cyber-crimes/">Indian Cyber Crime Coordination Centre advisory on fake-landlord rent fraud (via Greater Kashmir)</a></li>
<li><a href="https://inc42.com/features/cred-after-kunal-shah-can-the-walled-garden-business-model-pay-for-itself/">Inc42: CRED's business model and revenue lines, incl. rent commissions</a></li>
</ul>
<p class="note">Run it yourself: <code>python3 src/simulate.py data &amp;&amp; python3 src/detect.py &amp;&amp; python3 tests/test_checks.py &amp;&amp; python3 src/build_page.py</code> (about a minute; needs duckdb, pandas, networkx, scikit-learn).</p>
</div></body></html>"""
open("index.html", "w").write(page); print("built index.html")
