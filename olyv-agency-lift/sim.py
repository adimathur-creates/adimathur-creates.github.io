"""Which collection agency is actually better? Fictional simulation, built with Claude.
All data is generated here. None of it is Olyv data."""
import random, json, statistics as st
random.seed(7)

AGENCIES = {"A": 0.00, "B": 0.04, "C": -0.03, "D": 0.01}   # true skill lift on recovery prob
BUCKETS = {"1-30": 0.62, "31-60": 0.38, "61-90": 0.21, "90+": 0.08}  # base 30-day recovery
# Allocation today is not random: A gets mostly early buckets, B gets mostly late ones
MIX = {"A": [0.60, 0.25, 0.10, 0.05], "B": [0.10, 0.20, 0.30, 0.40],
       "C": [0.35, 0.30, 0.20, 0.15], "D": [0.30, 0.30, 0.25, 0.15]}
BK = list(BUCKETS)

rows = []
for ag, mix in MIX.items():
    for i in range(3000):
        b = random.choices(BK, mix)[0]
        amt = random.randint(3000, 60000)
        p = max(0.01, min(0.95, BUCKETS[b] + AGENCIES[ag]))
        rec = random.random() < p
        # calls; agency C runs late-evening calling (RBI fair practice: 8am-7pm)
        calls = [random.choice(range(8, 19)) for _ in range(random.randint(1, 6))]
        if ag == "C" and random.random() < 0.18:
            calls.append(random.choice([7, 19, 20, 21]))
        rows.append(dict(agency=ag, bucket=b, amount=amt, recovered=rec,
                         off_hours=sum(1 for h in calls if h < 8 or h >= 19)))

def rate(rs): return sum(r["recovered"] for r in rs) / len(rs)

overall = {b: rate([r for r in rows if r["bucket"] == b]) for b in BK}
res = {}
for ag in MIX:
    mine = [r for r in rows if r["agency"] == ag]
    raw = rate(mine)
    expected = st.mean(overall[r["bucket"]] for r in mine)  # what an average agency would get on this mix
    by_b = {b: rate([r for r in mine if r["bucket"] == b]) for b in BK}
    off = sum(1 for r in mine if r["off_hours"]) / len(mine)
    res[ag] = dict(accounts=len(mine), raw=round(raw*100, 1), expected=round(expected*100, 1),
                   lift=round((raw-expected)*100, 1), by_bucket={b: round(v*100, 1) for b, v in by_b.items()},
                   off_hours_pct=round(off*100, 1))

raw_rank = sorted(res, key=lambda a: -res[a]["raw"])
adj_rank = sorted(res, key=lambda a: -res[a]["lift"])
# self-check: adjusted ranking must recover planted truth order
truth = sorted(AGENCIES, key=lambda a: -AGENCIES[a])
assert adj_rank[0] == truth[0] == "B", (adj_rank, truth)
assert adj_rank[-1] == "C"
assert raw_rank[0] == "A"  # the trap: raw view crowns the agency with the easy book
assert res["C"]["off_hours_pct"] > 5 * max(res[a]["off_hours_pct"] for a in "ABD" if True) or res["C"]["off_hours_pct"] > 10
json.dump(dict(results=res, raw_rank=raw_rank, adj_rank=adj_rank, overall={b: round(v*100,1) for b,v in overall.items()}),
          open("results.json", "w"), indent=1)
print(json.dumps(dict(raw_rank=raw_rank, adj_rank=adj_rank, res=res), indent=1))
