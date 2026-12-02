import json, html, sys
sys.path.insert(0, "src"); sys.path.insert(0, "data")
import dispositions as D
from calls import CALLS, GUARD_CALLS
S = json.load(open("results/summary.json")); CSS = open("src/style.css").read(); e = html.escape
nv, v3, go, gv, rr = S["naive"], S["v3"], S["guard_onepass"], S["guard_v4"], S["rerun_v4"]
A = S["address"]; C = S["costs"]
runs = [json.loads(l) for l in open("results/runs.jsonl")]
n_runs = len(runs)
LBL = {"ship": "ship", "cancel": "cancel", "update_address": "fix address", "convert_prepaid": "payment link",
       "call_back": "call back", "human": "to a person", "address_form": "WhatsApp address form"}

def row(s, name):
    return (f'<tr><td>{name}</td><td class="num">{s["right"]} / {s["n"]}</td><td class="num">{s["shipped_wrong"]}</td>'
            f'<td class="num">{s["cancelled_wrong"]}</td><td class="num">₹{s["cost"]:,}</td></tr>')

miss_rows = "".join(f'<tr><td>{d["id"]}</td><td>{e(d["note"])}</td><td>{LBL[d["truth"]]}</td><td>{LBL[d["pred"]]}</td><td class="num">₹{d["cost"]}</td></tr>'
                    for d in nv["detail"] if d["pred"] != d["truth"])
id_rows = "".join(f'<tr><td>{x["id"]}</td><td>{e(x["note"])}</td><td>{LBL[x["onepass"]]}</td><td>{x["identity"]}</td><td>{LBL[x["final"]]}</td><td>{LBL[x["truth"]]}</td></tr>'
                  for x in S["identity_table"])
by = {(r["v"], r["id"]): r for r in runs}
all_rows = "".join(
    f'<tr><td>{c["id"]}</td><td>{c["split"]}</td><td>{e(c["note"])}</td><td>{LBL[c["truth"]]}</td>'
    f'<td>{LBL[by[("naive", c["id"])]["decision"]] if ("naive", c["id"]) in by else "–"}</td>'
    f'<td>{LBL[by[("v3", c["id"])]["decision"]] if ("v3", c["id"]) in by else (LBL[by[("v1", c["id"])]["decision"]] + " (v1)" if ("v1", c["id"]) in by else "–")}</td></tr>'
    for c in CALLS)
calls_html = "".join(f'<details><summary>{c["id"]} · {e(c["note"])} · should be: {LBL[c["truth"]]}</summary><pre class="code">{e(c["transcript"])}</pre></details>' for c in CALLS + GUARD_CALLS)
flip = [x for x in S["consistency"] if x["first"] != x["second"]]

page = f"""<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Before it ships: testing what an AI confirmation call writes back to a COD order · Aditya Mathur</title>
<meta name="description" content="After an AI call confirms a cash-on-delivery order, an LLM decides whether it ships, is cancelled, gets a new address or goes to a person. I built that step on Bolna, tested it on held-out Hinglish calls, logged every failure and added guards. Prompts, data and results included.">
<style>{CSS}
details{{border:1px solid var(--line);border-radius:8px;padding:6px 10px;margin:6px 0;background:var(--surface)}}summary{{cursor:pointer;font-size:14px}}details pre{{margin:8px 0 2px}}</style></head><body><div class="wrap">
<p class="kicker">AI product quality · voice agents · written for GoKwik's AI-native PM role</p>
<h1>Before it ships</h1>
<p class="lede">GoKwik is taking AI Calling from abandoned carts to cash-on-delivery confirmation. The call is the visible part. The step that costs money is the one after it: a model reads the transcript and decides what happens to the order. Ship it, cancel it, fix the address, send a payment link, call back, or hand it to a person. A wrong "ship" is a parcel that comes back; a wrong "cancel" is a sale thrown away. So I built that step, tried to break it, and wrote down everything that went wrong.</p>
<div class="byline"><span>Aditya Mathur</span><span>Bengaluru</span><span>December 2026</span><span><a href="https://github.com/adimathur-creates/adimathur-creates.github.io/tree/main/gokwik-before-it-ships">Prompts, calls, runs and scorer</a></span></div>
<p class="disclaimer">Independent work, not affiliated with GoKwik or Bolna. The extraction runs on Bolna's real post-call extraction (dispositions, gpt-4.1-mini), on my own Bolna account: {n_runs} recorded runs. The 36 calls are written by me in Hindi and English, with invented brands and people, and deliberately include hard cases, so the error rates here are not what a real call mix would show. Rupee costs are assumptions, listed in section 6.</p>

<section class="tldr"><h2>What I found</h2><ul>
<li><b>A one-line question gets it wrong 6 times in 20.</b> "What did the customer decide?" shipped an order a relative agreed to, shipped three orders where the customer had just changed the address, and cancelled an order the customer said they never placed (which needed a person, not a silent cancel).</li>
<li><b>Ordered rules fixed most of it: {v3['right']} of {v3['n']} on held-out calls.</b> The one miss was the expensive kind. The customer's wife said "bhej do" and the model said ship, even though the prompt named "wife" in rule 1.</li>
<li><b>A separate, narrow question fixed what the long prompt couldn't.</b> On 6 fresh calls, 4 of them answered by a brother, husband, daughter or colleague, the one-pass decision still said ship {go['shipped_wrong']} times. A second short question ("who answered?") said "no" every time, and a code rule sent those calls to a person.</li>
<li><b>Stricter wording made the address field worse, not better.</b> After I told it "never a sentence", exact "none" answers on held-out calls fell from {A['naive']['nochange_exact_none']} of {A['naive']['nochange']} to {A['v3']['nochange_exact_none']} of {A['v3']['nochange']}. An example in my prompt also leaked: "behind Axis Bank" became "near Axis Bank". The fix was code: only read the address when the decision is "fix address", reject anything that reads like narration, and send the customer a WhatsApp address form instead.</li>
<li><b>Same transcript, different answer.</b> I ran 7 test calls twice; {len(flip)} flipped ({', '.join(x['id'] + ': ' + LBL[x['first']] + ' then ' + LBL[x['second']] for x in flip)}). A write-back that touches money can't rely on one sample.</li>
</ul></section>

<div class="stats">
<div class="stat"><b>{nv['right']}→{v3['right']}</b><span>right decisions out of 20 held-out calls, naive vs rules</span></div>
<div class="stat"><b>{go['shipped_wrong']}→{gv['shipped_wrong']}</b><span>orders shipped on a relative's "yes", without vs with the identity check</span></div>
<div class="stat"><b>{A['v3']['sentences']}/20</b><span>address answers that were sentences after my "stricter" prompt</span></div>
<div class="stat"><b>₹{nv['cost']:,}→₹{v3['cost']:,}</b><span>cost of wrong decisions on the 20 test calls (assumed costs)</span></div>
</div>

<h2><span class="n">1</span>Why this step, and why now</h2>
<ul>
<li><b>COD confirmation is GoKwik's next AI Calling use case.</b> In September 2026 GoKwik said AI Calling, already handling over a million calls a month on KwikEngage, is expanding to cash-on-delivery confirmation, support, non-delivery resolution and more.</li>
<li><b>COD is where returns live.</b> On ClickPost's FY2026 D2C network, 37.5% of COD orders ended as RTO against 5.3% of prepaid ones. One RTO costs roughly ₹285–490 loaded.</li>
<li><b>The write-back is automatic.</b> Whatever the extraction says becomes an action on a real order. The call can sound perfect and the order still go wrong.</li>
</ul>

<h2><span class="n">2</span>What I built and how I tested it</h2>
<ul>
<li><b>Decisions:</b> ship, cancel, fix address, payment link (COD to prepaid), call back, or to a person. Plus the corrected address, when there is one.</li>
<li><b>Where it runs:</b> Bolna's post-call extraction (dispositions), tested with its test endpoint on each transcript. Model: gpt-4.1-mini, Bolna's default.</li>
<li><b>Calls:</b> 10 for building (dev), 20 held out and only run once the prompt was frozen (test), and 6 fresh calls written after the test to check the fix (guard). Each has one right answer, written before any run.</li>
<li><b>Versions:</b> naive (one plain question) → v1 (rules in a fixed order) → v2 and v3 (address prompt changes from dev failures) → v4 (a second identity question plus rules in code).</li>
<li><b>Scoring:</b> right or wrong per call, and a cost per mistake. A wrong ship costs an RTO, a wrong cancel loses the sale, extra review or a callback costs a little (section 6).</li>
</ul>

<h2><span class="n">3</span>Held-out results</h2>
<div class="tablewrap"><table><thead><tr><th>Version</th><th class="num">Right decision</th><th class="num">Shipped when it shouldn't</th><th class="num">Cancelled when it shouldn't</th><th class="num">Cost of mistakes</th></tr></thead><tbody>
{row(nv, "Naive: one plain question")}{row(v3, "v3: ordered rules (frozen before test)")}
</tbody></table></div>
<h3>Where the naive version went wrong</h3>
<div class="tablewrap"><table><thead><tr><th>Call</th><th>What's in it</th><th>Should be</th><th>Naive said</th><th class="num">Cost</th></tr></thead><tbody>{miss_rows}</tbody></table></div>

<h2><span class="n">4</span>Failure log</h2>
<div class="tablewrap"><table><thead><tr><th>Failure</th><th>What happened</th><th>What fixed it</th></tr></thead><tbody>
<tr><td><b>Relative says yes</b></td><td>Rule 1 named wife, mother, husband. The model still shipped on the wife's "bhej do" (t05), and on 3 of 4 fresh relative calls.</td><td>A separate identity question in its own pass, and a code rule: anyone but the customer goes to a person. 5 of 5 caught on fresh calls; customers still got "yes".</td></tr>
<tr><td><b>Address answers are sentences</b></td><td>v1 wrote "The customer confirmed the order but corrected the pincode..." where an address should be. That goes on a label.</td><td>Not a prompt. v3's "never a sentence" made it worse on new calls. Fixed in code: read the field only for "fix address", reject narration, else send a WhatsApp address form.</td></tr>
<tr><td><b>The prompt's example leaked</b></td><td>My example said "near Axis Bank". The customer said "Axis Bank ke peeche" (behind). The model wrote "near".</td><td>Neutral template in the prompt, plus "copy landmarks in the customer's words". Lesson: examples in prompts are instructions too.</td></tr>
<tr><td><b>Address change booked as ship</b></td><td>Naive shipped 3 orders where the customer had changed the flat number, office address or landmark.</td><td>Rule order: "fix address" is checked before "ship".</td></tr>
<tr><td><b>Denied order silently cancelled</b></td><td>"Maine koi order nahi kiya" was booked as cancel. That hides a possible fake order or wrong number.</td><td>Denials go to a person (rule 1).</td></tr>
<tr><td><b>Answers change between runs</b></td><td>t05 was ship on one run and "to a person" on the next, same prompt and transcript.</td><td>Don't trust one sample for ship or cancel: require the identity check to agree, a confidence floor, and keep shadow-mode tracking (section 7).</td></tr>
</tbody></table></div>

<h2><span class="n">5</span>The identity check, call by call</h2>
<div class="tablewrap"><table><thead><tr><th>Call</th><th>What's in it</th><th>One-pass decision</th><th>Who answered?</th><th>Final after code rules</th><th>Should be</th></tr></thead><tbody>{id_rows}</tbody></table></div>
<p class="note">x01–x06 were written after the test run and never used to tune anything. t-calls are reruns of held-out calls. "Unclear" (t10) goes to a person: she never confirmed her name, so routing her there is the safe call.</p>

<h2><span class="n">6</span>Quality, cost and speed</h2>
<div class="tablewrap"><table><thead><tr><th>Choice</th><th>Quality</th><th>Cost and speed</th><th>Why I'd take it</th></tr></thead><tbody>
<tr><td>One pass, plain question</td><td>{nv['right']}/20 right; 2 wrong ships, 1 wrong cancel</td><td>1 short LLM call per order</td><td>Never: it's cheap because it skips the hard cases</td></tr>
<tr><td>One pass, ordered rules</td><td>{v3['right']}/20; misses the relative-says-yes case</td><td>1 longer LLM call</td><td>Fine for reporting, not for writing back</td></tr>
<tr><td>Two passes + code rules (v4)</td><td>7/7 on the identity calls; narration never reaches a label</td><td>2 LLM calls per order, both run after the call ends, so the customer never waits</td><td>Yes: the second call costs far less than one RTO</td></tr>
</tbody></table></div>
<p><b>Costs I used:</b> ₹{C['RTO']} for a wrong ship to someone who didn't want it (ClickPost's loaded RTO range is ₹285–490), half that when the right answer was "call back" or "to a person", ₹{C['LOST']} for cancelling a good order (assumed margin), ₹{C['RECALL']} for an extra call, ₹{C['REVIEW']} for a person to review, ₹{C['LINK']} for a payment link sent by mistake.</p>
<p><b>The price of safety is automation.</b> With v4 fewer orders are handled fully automatically, because unclear and third-party calls go to a person or a form. That's the right trade while the error data is thin. Loosen it per merchant once shadow mode shows where it's safe.</p>

<h2><span class="n">7</span>How I'd ship it at GoKwik</h2>
<div class="tablewrap"><table><thead><tr><th>Step</th><th>What happens</th><th>Metric that decides the next step</th></tr></thead><tbody>
<tr><td>1. Shadow mode, 2 weeks</td><td>Run the extraction on real COD-confirmation calls but don't write back. Compare with what the merchant's team did and with what happened to the parcel.</td><td>Wrong-ship rate and wrong-cancel rate per merchant, against the merchant's team</td></tr>
<tr><td>2. Write back the safe cases</td><td>Auto-write ship and cancel only when identity is "yes" and confidence is high. Everything else goes to a person or the WhatsApp address form.</td><td>RTO rate on AI-confirmed orders vs human-confirmed; cancellations later reversed by customers</td></tr>
<tr><td>3. Regression set from real failures</td><td>Every wrong write-back found in review becomes a test call. Any prompt or model change must pass the set before release.</td><td>No change ships if wrong ships go up on the set</td></tr>
<tr><td>4. Widen per merchant</td><td>Merchants with clean shadow data get more automation (e.g. address fixes written directly).</td><td>Share of orders handled without a person, at a fixed wrong-ship ceiling</td></tr>
</tbody></table></div>

<h2><span class="n">8</span>Every test call</h2>
<div class="tablewrap"><table><thead><tr><th>Call</th><th>Split</th><th>What's in it</th><th>Should be</th><th>Naive</th><th>Rules</th></tr></thead><tbody>{all_rows}</tbody></table></div>
<details><summary>Read the transcripts</summary>{calls_html}</details>
<details><summary>The exact prompts (Bolna dispositions)</summary><pre class="code">DECISION (v1–v4)
{e(D.DECISION_V1)}

ADDRESS v3
{e(D.ADDRESS_V3)}

IDENTITY (v4, separate pass)
{e(D.IDENTITY_V4)}</pre></details>

<h2><span class="n">9</span>What this doesn't show</h2>
<ul>
<li><b>Real calls.</b> These are written transcripts, clean text with no speech-to-text errors. Real calls add misheard numbers and cut-offs, which make every failure above more likely.</li>
<li><b>Real error rates.</b> I packed in hard cases on purpose. 19/20 here doesn't mean 95% in production.</li>
<li><b>Small numbers.</b> 36 calls find failure types; they don't measure rates. Shadow mode does.</li>
<li><b>GoKwik's stack.</b> I don't know what GoKwik's calling runs on. Bolna publishes a GoKwik case study, but the same method works on any extraction step.</li>
</ul>

<h2><span class="n">10</span>Sources</h2>
<ul class="sources">
<li><a href="https://www.newsbytesapp.com/news/business/d2c-brands-double-sales-from-abandoned-carts-with-ai-calls/story">NewsBytes (Sep 2026): AI Calling expanding to COD confirmation, support and non-delivery resolution</a></li>
<li><a href="https://cxotoday.com/media-coverage/d2c-brands-turn-to-ai-calls-to-double-abandoned-cart-recoveries/">CXOToday: 30 brands, KwikEngage AI Calling handling more than a million calls a month</a></li>
<li><a href="https://www.clickpost.ai/blog/ecommerce-rto-statistics-india">ClickPost: COD orders ended as RTO at 37.51% vs 5.28% prepaid (FY2026 D2C network)</a></li>
<li><a href="https://www.clickpost.ai/90-day-rto-reduction-playbook">ClickPost: loaded RTO cost ₹285–490 per order</a></li>
<li><a href="https://stellagent.ai/insights/gokwik-ai-calling-whatsapp-cart-recovery">Stellagent: reading GoKwik's AI Calling data; Bolna's published GoKwik case study</a></li>
</ul>
<p class="note">Re-score it: <code>python3 src/score.py &amp;&amp; python3 tests/test_score.py &amp;&amp; python3 src/build_page.py</code>. Every Bolna answer is in <code>results/runs.jsonl</code>.</p>
</div></body></html>"""
open("index.html", "w").write(page); print("built")
