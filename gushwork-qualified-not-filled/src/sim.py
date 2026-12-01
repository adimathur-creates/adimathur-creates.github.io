"""A Paid Ads agent for industrial SMBs: should it chase form fills or qualified leads, and what may it do alone?

Simulated Google Ads accounts for small manufacturers and distributors. Nothing here is Gushwork or Google data;
every rate below is my assumption, in one place, so anyone can change it.

Three agents run the same 40 accounts for 120 days:
  autopilot     - moves budget to the cheapest form fill (what most auto-bidding optimises)
  qualified     - moves budget to the cheapest *qualified* lead, using CRM outcomes that arrive 3-14 days late
  governed      - same as qualified, plus an autonomy contract: caps on what it changes alone, owner approval above
                  the cap, and a tracking-break detector that pauses spend and reports instead of guessing
"""
import numpy as np, json, copy
from math import exp

def poisson_cdf(k, lam):
    term = total = exp(-lam)
    for i in range(1, int(k) + 1):
        term *= lam / i; total += term
    return total

DAYS = 120
HOLIDAYS = set(range(85, 88)) | set(range(112, 117))   # Thanksgiving-style and year-end dips: real, not broken tracking
# keyword intent classes: cpc range (USD), click-to-form-fill rate, share of fills that sales calls qualified
INTENTS = {
    "buyer":      dict(cpc=(6, 14), fill=.045, qual=.55, n=(4, 7)),   # "cnc machining services houston"
    "competitor": dict(cpc=(5, 10), fill=.020, qual=.35, n=(1, 3)),
    "research":   dict(cpc=(2, 4),  fill=.020, qual=.12, n=(3, 6)),   # "what is 5 axis machining"
    "jobs":       dict(cpc=(1, 2),  fill=.040, qual=.01, n=(1, 3)),   # "cnc machinist jobs near me"
    "diy":        dict(cpc=(1.5, 3), fill=.025, qual=.03, n=(1, 3)),  # "how to machine aluminum at home"
    "vendor":     dict(cpc=(2, 5),  fill=.020, qual=.02, n=(1, 2)),   # people selling TO the shop
}

def make_accounts(seed=1, n=40):
    r = np.random.default_rng(seed); A = []
    for a in range(n):
        kws = []
        for intent, p in INTENTS.items():
            for _ in range(int(r.integers(*p["n"]) )):
                kws.append(dict(intent=intent, cpc=r.uniform(*p["cpc"]), fill=p["fill"] * r.uniform(.6, 1.4),
                                qual=min(.95, p["qual"] * r.uniform(.6, 1.4)), demand=r.uniform(5, 60)))  # max clicks/day at full budget
        inc = []
        if r.random() < .30: s = int(r.integers(10, 105)); inc.append(dict(kind="tracking_break", start=s, end=s + int(r.integers(4, 12))))
        if r.random() < .15: s = int(r.integers(10, 110)); inc.append(dict(kind="spam_bots", start=s, end=s + int(r.integers(3, 9))))
        if r.random() < .20: s = int(r.integers(10, 100)); inc.append(dict(kind="cpc_spike", start=s, end=s + int(r.integers(7, 20))))
        A.append(dict(id=f"acct{a:02d}", budget=float(r.uniform(80, 300)), crm=bool(r.random() < .7), kws=kws, incidents=inc,
                      lag=int(r.integers(3, 15))))
    return A

def active(acct, kind, d):
    return any(i["kind"] == kind and i["start"] <= d < i["end"] for i in acct["incidents"])

def run(acct, policy, seed=0, detector="heartbeat", detector_k=3, detector_p=.01, cap=.10):
    """detector: 'stats' infers a tracking break from missing fills; 'heartbeat' sends one test form fill a day and checks it lands."""
    acct = copy.deepcopy(acct)
    r = np.random.default_rng(seed + int(acct["id"][4:]))
    K = len(acct["kws"]); w = np.ones(K) / K
    log, leads, alerts = [], [], []
    approvals = changes_alone = 0
    frozen_until = -1
    for d in range(DAYS):
        hol = .55 if d in HOLIDAYS else 1.0
        spend = clicks = 0.0; fills_real = q = 0
        for k, kw in enumerate(acct["kws"]):
            cpc = kw["cpc"] * (1.6 if active(acct, "cpc_spike", d) else 1)
            c = min(r.poisson(kw["demand"] * hol), int(acct["budget"] * w[k] / cpc))
            n_fill = r.binomial(c, kw["fill"]); spend += c * cpc; clicks += c
            for _ in range(n_fill):
                ql = r.random() < kw["qual"]; leads.append((d, k, ql, False)); fills_real += 1; q += ql
            if active(acct, "spam_bots", d) and kw["intent"] in ("research", "diy", "jobs"):
                for _ in range(r.poisson(3)): leads.append((d, k, False, True)); fills_real += 1
        broken = active(acct, "tracking_break", d)
        log.append(dict(day=d, spend=spend, clicks=clicks, fills_seen=0 if broken else fills_real, fills_real=fills_real, qual=q, broken=broken))

        # ---- governed agent: daily check on tracking
        if policy == "governed" and d >= 14:
            alert = False
            if detector == "heartbeat":
                alert = broken                                     # the test fill didn't arrive
            else:
                past = [x for x in log[-17:-detector_k] if x["day"] not in HOLIDAYS]
                rate = sum(x["fills_seen"] for x in past) / max(sum(x["clicks"] for x in past), 1)
                recent = log[-detector_k:]
                lam = rate * sum(x["clicks"] for x in recent)
                seen = sum(x["fills_seen"] for x in recent)
                alert = lam > 0 and d not in HOLIDAYS and poisson_cdf(seen, lam) < detector_p
            if alert and d >= frozen_until:
                alerts.append(dict(day=d, true_break=broken))
                frozen_until = d + 3                               # freeze changes, tell the owner, ask the Developer agent to fix the tag
                for i in acct["incidents"]:                        # a reported break gets fixed two days later
                    if i["kind"] == "tracking_break" and i["start"] <= d < i["end"]: i["end"] = min(i["end"], d + 2)
        # ---- weekly reallocation
        if d % 7 == 6 and d >= 13:
            if policy == "governed" and d < frozen_until:
                continue                                           # don't optimise on data it doesn't trust
            if policy == "autopilot":
                score = np.zeros(K)
                for k in range(K):
                    f = sum(1 for (dd, kk, ql, bot) in leads if kk == k and d - 14 < dd <= d and not log[dd]["broken"])
                    score[k] = (f + .5) / (w[k] * acct["budget"] * 14 + 1)
            else:
                mature = [(dd, kk, ql) for (dd, kk, ql, bot) in leads if dd <= d - acct["lag"] and dd > d - 42 and not log[dd]["broken"]]  # no click ID, no credit
                score = np.zeros(K)
                for k in range(K):
                    if acct["crm"]:
                        qk = sum(1 for (dd, kk, ql) in mature if kk == k and ql)
                    else:   # no CRM: fall back to intent rules (near-negatives for jobs, diy, vendor terms)
                        qk = sum(1 for (dd, kk, ql) in mature if kk == k) * (0.05 if acct["kws"][k]["intent"] in ("jobs", "diy", "vendor") else 1)
                    score[k] = (qk + .3) / (w[k] * acct["budget"] * 28 + 1)
            new = .5 * w + .5 * score / score.sum()
            if policy == "governed":
                move = np.abs(new - w).sum() / 2                   # share of budget that changes hands
                if move > cap:
                    approvals += 1
                    if r.random() >= .8: new = w + (new - w) * (cap / move)   # owner didn't answer this week: do only the capped part
                else:
                    changes_alone += 1
            w = new / new.sum()
    tot = lambda key: sum(x[key] for x in log)
    return dict(account=acct["id"], policy=policy, spend=tot("spend"), qualified=int(tot("qual")), fills=int(tot("fills_real")),
                junk=sum(1 for l in leads if not l[2]), bot_fills=sum(1 for l in leads if l[3]),
                broken_days=int(tot("broken")), lost_qualified=int(sum(x["qual"] for x in log if x["broken"])), approvals=approvals, changes_alone=changes_alone,
                alerts=alerts, final_mix={i: float(sum(w[k] for k, kw in enumerate(acct["kws"]) if kw["intent"] == i)) for i in INTENTS})
