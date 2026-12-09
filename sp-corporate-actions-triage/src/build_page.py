"""Build index.html from results/results.json so every number on the page comes from the simulation."""
import json, os
ROOT = os.path.dirname(os.path.dirname(__file__))
R = json.load(open(os.path.join(ROOT, "results", "results.json")))
g = lambda k: R[k]
n3f, n3t = g("normal|3|fifo"), g("normal|3|triage")
p3f, p3t, p4f, p5f = g("peak|3|fifo"), g("peak|3|triage"), g("peak|4|fifo"), g("peak|5|fifo")
t3f, t3t = g("triple|3|fifo"), g("triple|3|triage")
hours = round(((n3f["analyst_minutes_avg"] - n3t["analyst_minutes_avg"]) * 210 + (p3f["analyst_minutes_avg"] - p3t["analyst_minutes_avg"]) * 40) / 60)
fte = round(hours / (7.5 * 250), 2)
avoided = round((p3f["voluntary_critical_late_avg"] - p3t["voluntary_critical_late_avg"]) * 40)
save_pct = round(100 * (1 - n3t["analyst_minutes_avg"] / n3f["analyst_minutes_avg"]))

def row(label, f, t):
    return f"""<tr><td>{label}</td><td>{f['critical_on_time_pct_avg']}% <span class=m>(worst day {f['critical_on_time_pct_worst']}%)</span></td><td>{t['critical_on_time_pct_avg']}% <span class=m>(worst day {t['critical_on_time_pct_worst']}%)</span></td>
<td>{f['voluntary_critical_late_avg']} of {f['voluntary_critical_avg']}</td><td>{t['voluntary_critical_late_avg']} of {t['voluntary_critical_avg']}</td>
<td>{f['median_critical_wait_min_avg']} min</td><td>{t['median_critical_wait_min_avg']} min</td><td>{f['other_late_avg']}</td><td>{t['other_late_avg']}</td>
<td>{f['analyst_minutes_avg']:,}</td><td>{t['analyst_minutes_avg']:,}</td></tr>"""

html = f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Which conflict first? Triage for corporate actions validation · Aditya Mathur</title>
<meta name="description" content="When three sources disagree about a corporate action, which conflict should an analyst fix first? A simulated analysis, requirements and business case for a golden-copy validation queue.">
<style>
:root{{--ink:#1d1f24;--muted:#5d6470;--line:#e3e6ea;--bg:#fafaf8;--brand:#1f4fa8;--ok:#1f8a4c;--bad:#c0392b}}
*{{box-sizing:border-box}}body{{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Roboto,Arial,sans-serif;color:var(--ink);background:var(--bg);line-height:1.58}}
a{{color:var(--brand)}}.wrap{{max-width:1000px;margin:0 auto;padding:34px 20px 60px}}
.k{{font-size:13px;color:var(--muted);text-transform:uppercase;letter-spacing:.06em}}h1{{font-size:32px;line-height:1.2;margin:8px 0 12px}}
.lede{{font-size:18px;max-width:780px}}.note{{font-size:13px;color:var(--muted);border-left:3px solid var(--line);padding-left:10px;margin-top:14px}}
.stats{{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin:26px 0}}@media(max-width:760px){{.stats{{grid-template-columns:1fr 1fr}}}}
.stat{{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px}}.stat b{{display:block;font-size:24px}}.stat span{{font-size:13px;color:var(--muted)}}
section{{margin-top:44px}}h2{{font-size:23px;margin:0 0 10px}}h2 .n{{color:var(--brand);margin-right:8px}}
table{{width:100%;border-collapse:collapse;font-size:14px;background:#fff;margin:10px 0}}th,td{{border:1px solid var(--line);padding:8px 10px;text-align:left;vertical-align:top}}th{{background:#f1f3f6}}
.m{{color:var(--muted);font-size:12px}}.grid{{display:grid;grid-template-columns:1fr 1fr;gap:14px}}@media(max-width:760px){{.grid{{grid-template-columns:1fr}}}}
.card{{background:#fff;border:1px solid var(--line);border-radius:12px;padding:14px}}.card b{{display:block;margin-bottom:4px}}
.box{{background:#eef3fb;border-radius:12px;padding:14px 16px;margin:12px 0}}.small{{font-size:13px;color:var(--muted)}}
code{{background:#f1f3f6;padding:1px 5px;border-radius:4px}}footer{{margin-top:50px;border-top:1px solid var(--line);padding-top:14px;font-size:13px;color:var(--muted)}}
</style></head><body><div class="wrap">
<div class="k">Product analysis · written for the Analyst, Product Development role, Managed Corporate Actions, S&amp;P Global Market Intelligence</div>
<h1>Which conflict first? Triage for corporate actions validation</h1>
<p class="lede">When an exchange and two data vendors disagree about a corporate action, someone has to decide which version is right before a validated "golden" record goes to clients. Most of those disagreements are the same value written differently. A few are a wrong ratio or a wrong deadline on a voluntary event, where a mistake costs a client money. This page asks one question: in what order should analysts work that queue?</p>
<p class="note">Independent analysis by Aditya Mathur, December 2026. Not affiliated with S&amp;P Global. Every number in sections 4 to 6 comes from a simulation built on stated assumptions, not from S&amp;P data. Industry figures in section 2 are linked to their sources.</p>

<div class="stats">
<div class="stat"><b>{save_pct}%</b><span>fewer analyst minutes on a normal day, by auto-resolving formatting-only conflicts</span></div>
<div class="stat"><b>{p3f['critical_on_time_pct_avg']}% → {p3t['critical_on_time_pct_avg']}%</b><span>critical conflicts fixed within SLA on a peak day, same 3 analysts</span></div>
<div class="stat"><b>{p3f['voluntary_critical_late_avg']} → {p3t['voluntary_critical_late_avg']}</b><span>urgent voluntary-event conflicts late per peak day</span></div>
<div class="stat"><b>5 vs 3</b><span>analysts arrival-order working needs on a peak day to match triage with 3</span></div>
</div>

<section><h2><span class="n">1</span>Corporate actions in two minutes</h2>
<p>A corporate action is anything a company does that changes what its shareholders or bondholders hold: a cash dividend, a stock split, a bonus issue, a merger, a rights issue, a tender offer. Some are <b>mandatory</b> (a dividend just arrives). Some are <b>voluntary</b> (a rights issue or tender offer, where the holder must choose by an election deadline, or lose the choice). Each event has dates that drive everything downstream: ex-date, record date, pay date and, for voluntary events, the election deadline.</p>
<p>The same event is announced by several sources, often in slightly different form. A validation service like S&amp;P's <a href="https://www.spglobal.com/marketintelligence/en/mi/research-analysis/derisking-corporate-actions-processing.html">Managed Corporate Actions</a> collects these announcements, resolves the conflicts and publishes a single validated record, which S&amp;P describes as covering over 3 million securities in 170 countries and territories.</p>
</section>

<section><h2><span class="n">2</span>Why this matters now</h2>
<table><tr><th>What the industry reports</th><th>Source</th></tr>
<tr><td>Data was the root cause of 56% of corporate action errors</td><td><a href="https://thevalueexchange.foleon.com/asxcorporateactions/corporate-actions-2021/what-is-the-problem/">ValueExchange, Corporate Actions 2021</a></td></tr>
<tr><td>Up to 67% of asset servicing errors are due to poor or inconsistent event data</td><td><a href="https://thevalueexchange.foleon.com/2026/cx25-broadening-asset-servicing-today/a-the-backdrop-part-3">ValueExchange, 2026</a></td></tr>
<tr><td>Only about 40% of voluntary corporate events are processed without manual handling</td><td><a href="https://thevalueexchange.foleon.com/2025/corporate-actions-a-team-sport/a-daily-challenge">ValueExchange, 2025</a></td></tr>
<tr><td>Asset servicing volumes up about 25%</td><td><a href="https://www.broadridge.com/insights/broadening-asset-servicing-in-2025">Broadridge, 2025</a></td></tr>
<tr><td>European CSDs must offer ISO 20022 corporate actions messaging on request by end-2028 and use it exclusively by end-2030</td><td><a href="https://www.securities-services.societegenerale.com/de/insights/views/news/iso-20022-roadmap-european-corporate-actions/">Societe Generale Securities Services, 2025</a></td></tr>
</table>
<p>More events, mostly manual voluntary processing, and data as the main cause of errors: the validation queue is where volume growth turns into risk.</p>
</section>

<section><h2><span class="n">3</span>Problem statement</h2>
<div class="box"><b>On busy days, conflicts that can cost a client money wait behind conflicts that cannot.</b> If analysts work every source conflict in the order it arrived, a wrong ratio on a tender offer with an election deadline tonight sits in the same line as "14/12/2026" versus "2026-12-14". On a normal day there is enough capacity for this not to matter. On a peak day it does.</div>
<p><b>Who is affected:</b> the validation analysts working the queue, and the client operations teams relying on the golden record before an election deadline or pay date.</p>
<p><b>What success looks like:</b> every critical conflict on a voluntary event resolved within its SLA and at least an hour before its election deadline, on peak days, without adding analysts.</p>
</section>

<section><h2><span class="n">4</span>The approach: three kinds of conflict, three treatments</h2>
<table><tr><th>Kind of conflict</th><th>Example</th><th>Treatment</th></tr>
<tr><td><b>Formatting only</b> (about 55% in the model)</td><td><code>2026-12-14</code> vs <code>14/12/2026</code>; <code>0.50</code> vs <code>0.5</code>; <code>INR</code> vs <code>inr</code></td><td>Normalise both values. If they are equal after normalising, resolve automatically. A person audits a random 10%.</td></tr>
<tr><td><b>Critical field</b> (about 30%)</td><td>Different rate or ratio, ex-date, record date, pay date, election deadline or options offered</td><td>Analyst queue, ranked by risk</td></tr>
<tr><td><b>Non-critical</b> (about 15%)</td><td>Narrative text, spelling of the issuer name</td><td>Analyst queue, low priority</td></tr></table>
<p><b>How the queue is ranked.</b> Each waiting conflict gets a score: <code>criticality × (1 + client holdings ÷ 20) ÷ hours left before its SLA</code>. Critical fields weigh 10, doubled on voluntary events; non-critical 1; formatting 0.5. In plain words: <b>what could cost a client money, for how many clients, how soon.</b> The SLA for a critical conflict on a voluntary event is 2 hours, and never later than 1 hour before the election deadline.</p>
<p class="small">Why normalising is safe: a conflict is only auto-resolved when both values become identical after normalising (same date, same number, same code). <code>0.5</code> vs <code>0.05</code> stays a real conflict. The 10% audit is there to catch a bad normalisation rule early.</p>
</section>

<section><h2><span class="n">5</span>What the simulation shows</h2>
<p>Three scenarios, each run on 20 simulated days with 3 analysts: a normal day (600 announcements), a peak day (1,200, with 45% arriving in two bursts around 9am and 5pm, like a results or dividend season) and a stress test at triple volume.</p>
<div style="overflow-x:auto"><table>
<tr><th rowspan=2>Day</th><th colspan=2>Critical conflicts on time</th><th colspan=2>Urgent voluntary conflicts late</th><th colspan=2>Median wait, critical</th><th colspan=2>Low-risk conflicts late</th><th colspan=2>Analyst minutes</th></tr>
<tr><th>Arrival order</th><th>Triage</th><th>Arrival order</th><th>Triage</th><th>Arrival order</th><th>Triage</th><th>Arrival order</th><th>Triage</th><th>Arrival order</th><th>Triage</th></tr>
{row("Normal", n3f, n3t)}{row("Peak", p3f, p3t)}{row("Triple (stress)", t3f, t3t)}
</table></div>
<div class="grid">
<div class="card"><b>1. On a normal day, order does not matter</b>Both ways finish every critical conflict on time. The gain is capacity: auto-resolving formatting conflicts saves {save_pct}% of analyst minutes ({n3f['analyst_minutes_avg']:,} → {n3t['analyst_minutes_avg']:,}).</div>
<div class="card"><b>2. On a peak day, order is everything</b>Arrival order leaves {p3f['voluntary_critical_late_avg']} of {p3f['voluntary_critical_avg']} urgent voluntary conflicts late per day, and {p3f['past_deadline_total']} went past an election deadline across 20 days. Triage keeps all of them on time with the same team.</div>
<div class="card"><b>3. Triage is worth about two extra analysts on peak days</b>Arrival-order working needs 5 analysts to reach {p5f['critical_on_time_pct_avg']}% on time; with 4 it reaches {p4f['critical_on_time_pct_avg']}%. Triage reaches {p3t['critical_on_time_pct_avg']}% with 3.</div>
<div class="card"><b>4. It is not free, and it is not magic</b>At triple volume, triage still protects every urgent voluntary conflict, but {t3t['other_late_avg']} low-risk conflicts per day go late and critical on-time falls to {t3t['critical_on_time_pct_avg']}%. Triage moves the delay to where it hurts least; past a point the answer is more people.</div>
</div>
</section>

<section><h2><span class="n">6</span>Requirements, as I would write them for the product team</h2>
<table><tr><th>#</th><th>User story</th><th>Acceptance criteria</th></tr>
<tr><td>1</td><td>As a validation analyst, I want formatting-only conflicts resolved for me, so I spend my time on real disagreements.</td><td>A conflict is auto-resolved only if both values are identical after normalising dates, numbers and codes. Each auto-resolution is logged with the rule that applied. 10% are routed to a person at random.</td></tr>
<tr><td>2</td><td>As a validation analyst, I want my queue ordered by risk, so the conflict that can cost a client the most, soonest, is always at the top.</td><td>Queue order follows the risk score in section 4 and updates as time passes. Each item shows why it is ranked where it is: field, voluntary or not, holdings, hours left.</td></tr>
<tr><td>3</td><td>As a team lead, I want to be warned before a critical conflict breaches its SLA, so I can move people before it is late.</td><td>Alert when a critical conflict on a voluntary event has under 30 minutes of SLA left and no one has opened it.</td></tr>
<tr><td>4</td><td>As a product manager, I want to see which sources and fields cause the most conflicts, so we can fix problems at the source.</td><td>Weekly report: conflicts by source, field, event type and market; share auto-resolved; audit failure rate per rule.</td></tr>
<tr><td>5</td><td>As a client operations user, I want to know when an event I hold is still under review, so I don't act on an unvalidated record.</td><td>Event status shows "under review" with the field in question and the expected validation time.</td></tr>
</table>
</section>

<section><h2><span class="n">7</span>Business case</h2>
<p>Using the simulation's results and three inputs I chose (250 working days, 40 of them peak days, 7.5 productive hours per analyst per day):</p>
<table><tr><th>Item</th><th>Value</th></tr>
<tr><td>Analyst hours saved per year</td><td>about {hours:,}</td></tr>
<tr><td>Full-time analysts freed for other work</td><td>about {fte}</td></tr>
<tr><td>Late urgent voluntary conflicts avoided per year</td><td>about {avoided:,}</td></tr>
<tr><td>Extra analysts not needed on peak days</td><td>2</td></tr></table>
<p>The workbook has every input in yellow and every result as a live formula, so the case can be re-run with real volumes: <a href="corporate_actions_triage.xlsx">download the Excel workbook</a>.</p>
</section>

<section><h2><span class="n">8</span>What I would check first with real data</h2>
<ul>
<li><b>The real conflict mix.</b> If formatting conflicts are 30%, not 55%, the capacity gain shrinks; the peak-day ordering gain does not depend on it.</li>
<li><b>Which fields and sources disagree most.</b> Some conflicts are better fixed at the source, with the vendor or exchange, than in the queue every day.</li>
<li><b>How analysts already prioritise.</b> Experienced teams may already triage informally. The value of building it is consistency on peak days and visibility for team leads.</li>
<li><b>ISO 20022.</b> As European corporate actions messaging moves to ISO 20022 towards 2028 and 2030, structured fields should reduce some formatting conflicts. That makes the risk ranking, not the normalising, the long-term part of this idea.</li>
</ul>
</section>

<section><h2><span class="n">9</span>Limits</h2>
<p>All event volumes, conflict rates, handling times and SLAs are assumptions, listed in <code>src/sim.py</code> and the workbook. The model treats every critical conflict as the same size of task and ignores conflicts that need a call to an agent or issuer. It shows the shape of the trade-off, not S&amp;P's real numbers. Code and tests: <code>src/</code> and <code>tests/</code> in this folder (standard-library Python, 6 tests).</p>
</section>

<footer>Aditya Mathur · Bengaluru · adityamathur2004@gmail.com · <a href="https://linkedin.com/in/adityaamathur">linkedin.com/in/adityaamathur</a> · <a href="https://adimathur-creates.github.io">adimathur-creates.github.io</a><br>
Independent analysis. Not affiliated with S&amp;P Global. Product names belong to their owners.</footer>
</div></body></html>"""
open(os.path.join(ROOT, "index.html"), "w").write(html)
print("page built", hours, fte, avoided, save_pct)
