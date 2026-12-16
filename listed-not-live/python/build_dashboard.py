"""Render index.html: a single static page with the study's numbers drawn as SVG bars."""
import duckdb, html

con = duckdb.connect("data.duckdb")
df = lambda s: con.execute(s).df()

summ = df("select * from mart_cohort_summary order by seen_on, city")
facts = df("""select count(*) n, count(*) filter (where waiting) w,
  count(*) filter (where left_platform) churn, count(*) filter (where no_open_nights) non
  from mart_cohorts""").iloc[0]
start = df("""select count(*) obs, count(*) filter (where started) st from mart_cohorts
  where waiting and not left_platform""").iloc[0]
fac = df("""select signal, value, listings n, start_rate_pct pct
  from factor_table order by signal, value""")

def bar(pct, colour="#1f5f4f"):
    w = max(1.0, pct) * 3.2
    return (f'<svg width="330" height="14" role="img"><rect width="320" height="14" fill="#eceff1"/>'
            f'<rect width="{w:.1f}" height="14" fill="{colour}"/></svg>')

def pct(x): return f"{x:.1f}%"

rows = ""
for _, r in summ.iterrows():
    seen = r['seen_on'].strftime('%-d %b %Y') if hasattr(r['seen_on'], 'strftime') else str(r['seen_on'])[:10]
    rows += (f"<tr><td>{html.escape(r['city'])}</td><td>{seen}</td><td>{r['window_days']}</td>"
             f"<td>{r['new_listings']:,}</td><td>{r['waiting_for_first_review']:,}</td>"
             f"<td>{r['start_rate_pct'] if r['start_rate_pct']==r['start_rate_pct'] else '–'}</td>"
             f"<td>{r['left_before_next_scrape']:,}</td></tr>")

fact_rows = ""
for sig, grp in fac.groupby("signal"):
    vals = {r["value"]: (r["n"], r["pct"]) for _, r in grp.iterrows()}
    if "yes" not in vals or "no" not in vals: continue
    ny, py = vals["yes"]; nn, pn = vals["no"]
    gap = py - pn
    fact_rows += (f"<tr><td>{html.escape(sig)}</td><td>{pct(py)} <span class='muted'>({ny:,})</span></td>"
                  f"<td>{pct(pn)} <span class='muted'>({nn:,})</span></td>"
                  f"<td class='{'neg' if gap<-3 else ('pos' if gap>3 else '')}'>{gap:+.1f} pts</td>"
                  f"<td>{bar(py)}</td></tr>")

page = f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Listed is not live: what happens to a marketplace's new supply</title>
<style>
:root{{--ink:#12211d;--muted:#5f6b66;--line:#e3e7e4;--accent:#1f5f4f}}
*{{box-sizing:border-box}}
body{{margin:0;font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;color:var(--ink);background:#fbfbf9}}
main{{max-width:920px;margin:0 auto;padding:56px 24px 80px}}
h1{{font-size:34px;line-height:1.15;margin:0 0 8px;letter-spacing:-0.5px}}
h2{{font-size:21px;margin:44px 0 10px}}
p.lede{{font-size:18px;color:#33413c;margin:0 0 8px}}
.kicker{{text-transform:uppercase;letter-spacing:1.6px;font-size:12px;color:var(--muted);margin-bottom:14px}}
.grid{{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:26px 0 8px}}
.card{{background:#fff;border:1px solid var(--line);border-radius:10px;padding:16px}}
.card .n{{font-size:28px;font-weight:650;letter-spacing:-0.5px}}
.card .l{{font-size:13px;color:var(--muted);margin-top:4px}}
table{{width:100%;border-collapse:collapse;margin:12px 0;font-size:14px;background:#fff;border:1px solid var(--line);border-radius:10px;overflow:hidden}}
th,td{{text-align:left;padding:9px 12px;border-bottom:1px solid var(--line)}}
th{{font-size:12px;text-transform:uppercase;letter-spacing:.6px;color:var(--muted);background:#f6f8f7}}
tr:last-child td{{border-bottom:0}}
.muted{{color:var(--muted)}}
.neg{{color:#a3341f;font-weight:600}} .pos{{color:#1f5f4f;font-weight:600}}
.note{{background:#fff;border-left:3px solid var(--accent);padding:14px 16px;margin:18px 0;border-radius:0 8px 8px 0}}
ul{{margin:8px 0 8px 18px;padding:0}} li{{margin:6px 0}}
footer{{margin-top:52px;color:var(--muted);font-size:13px;border-top:1px solid var(--line);padding-top:18px}}
code{{background:#eef1ef;padding:1px 5px;border-radius:4px;font-size:13px}}
</style></head><body><main>
<div class="kicker">Independent analysis · public data · Aditya Mathur</div>
<h1>Listed is not live</h1>
<p class="lede">When a marketplace makes it easy to publish supply, the question stops being "how many listings" and becomes "how many of them can actually sell". This follows {facts.n:,.0f} new listings across five cities for about 90 days each.</p>

<div class="grid">
  <div class="card"><div class="n">{100*facts.w/facts.n:.1f}%</div><div class="l">had no review at all when first seen</div></div>
  <div class="card"><div class="n">{100*start.st/start.obs:.1f}%</div><div class="l">of those still listed got a first review inside 90 days</div></div>
  <div class="card"><div class="n">{100*facts.churn/facts.n:.1f}%</div><div class="l">were gone from the city's next scrape</div></div>
  <div class="card"><div class="n">{100*facts.non/facts.n:.1f}%</div><div class="l">had no open night in the next 90 days</div></div>
</div>

<h2>What the numbers say</h2>
<div class="note">
<p style="margin:0 0 8px"><strong>A listing with no open night is almost never a listing that sells.</strong> Among new listings that were still waiting for a first review, the ones with zero open nights got a first review 8.6% of the time, against 54.4% for the rest. A 46-point gap, on 486 listings.</p>
<p style="margin:0"><strong>The same is true of a long minimum stay.</strong> A minimum stay of 28 nights or more cuts the chance of a first review to 23.1%, against 56.1%.</p>
</div>
<p>Two checks built on the March cohort, tested on June: <strong>19.4% of June's waiting listings were flagged, and 80.6% of those never got a first review</strong>, against 43.5% of the listings the rule left alone. It catches 30.9% of all failures. That is a precise rule with poor recall, and that is the honest headline: four out of five waiting listings are not flagged, and the public fields here do not separate them, so the fix is an internal listing-state field and a test, not a better guess from outside.</p>

<h2>Every new listing, by city and cohort</h2>
<table><thead><tr><th>City</th><th>First seen</th><th>Window (days)</th><th>New listings</th><th>Waiting for a first review</th><th>Start rate</th><th>Gone by next scrape</th></tr></thead>
<tbody>{rows}</tbody></table>

<h2>What separates a new listing that starts from one that does not</h2>
<p class="muted">Start rate inside the window, among waiting new listings still listed at the next scrape. March and June cohorts together.</p>
<table><thead><tr><th>Signal</th><th>With it</th><th>Without it</th><th>Gap</th><th></th></tr></thead><tbody>{fact_rows}</tbody></table>
<p class="muted">Host size made no difference (51.3% against 51.7%). Instant booking could not be tested: the column is empty in these files.</p>

<h2>How it was built</h2>
<ul>
<li>Data: Inside Airbnb, public quarterly scrapes, four per city for London, Barcelona, Madrid, Lisbon and Amsterdam, December 2025 to September 2026. Licence CC BY 4.0; this page and the repo hold code, aggregate results and no raw records.</li>
<li>New listing: present in a scrape, absent from every earlier scrape (short ones included), first seen in a complete scrape, and either no first review or one dated less than 200 days before that scrape.</li>
<li>Two scrapes returned far fewer rows than the city's usual size (London March 2026: 53,639 against a 92,296 typical). They are marked incomplete, because a short file cannot prove absence. They are used only to rule listings out: no listing is counted as new from a short file.</li>
<li>Pipeline: Python ingest into DuckDB, SQL models in <code>models/</code> run in order, each one a plain view over the one before. The rule is built on the March cohort only and scored once on June.</li>
</ul>

<h2>What this cannot tell you</h2>
<ul>
<li>A review is not a booking. Listings that sell without reviews look like failures here, so every start rate is a floor.</li>
<li>28.2% of new listings leave before the next scrape, and a listing that left has no outcome. Those are reported separately, not scored.</li>
<li>Homes are not tours. The shared problem is new supply waiting for its first customer, and the method is what transfers, not the market.</li>
<li>This is a link, not a cause. The next step is a test: prompt half of the new operators to fix the flagged issue, then compare first bookings in 30 days.</li>
</ul>

<h2>If I ran this at Headout</h2>
<p>Magic Listing lets an operator import a whole catalogue and go live in under two minutes, so the bottleneck moves from adding supply to a listing's first booking. The same three measures would run on internal data in a week: share of new listings with no open slot in 30 days, share with no first booking in 30, and the share that never gets a booking while still indexed. The rule would start as a flag on a supply-health dashboard and become an experiment on the operators who get a nudge.</p>

<footer>Built by Aditya Mathur as an independent portfolio project. Public data, no affiliation with Headout, Airbnb or Inside Airbnb. Data fetched 16 December 2026.</footer>
</main></body></html>"""
open("index.html", "w").write(page)
print("wrote index.html", len(page))

