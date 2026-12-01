import json, sys
sys.path.insert(0, "src")
from sim import members, evaluate, RULES, PERSONAS, LABEL, VISIT_COST
M = members()
import sim
cur = evaluate(M, "new_20k")["total"]["cost"]
for bar in range(20000, 60001, 1000):            # smallest bar at which book-to-unlock costs no more than today
    sim.FLAT_BAR = bar
    if evaluate(M, "book_unlock_flat")["total"]["cost"] <= cur: break
flat_bar = bar
res = {"flat_bar": flat_bar, "rules": {r: evaluate(M, r) for r in RULES}, "n": len(M), "visit_cost": VISIT_COST}
# robustness: 4 more member sets
res["robust"] = []
for sd in range(2, 6):
    Mx = members(seed=sd); row = {"seed": sd}; sim.FLAT_BAR = flat_bar
    for r in RULES:
        e = evaluate(Mx, r)["total"]; row[r] = dict(cost=e["cost"], work=e["work_flyer_share"], scapia=e["scapia_trips_with_lounge"])
    res["robust"].append(row)
# sensitivity: what if Scapia-booked trips are rarer than I assume (half the booking shares)?
orig = {k: v["scapia"] for k, v in PERSONAS.items()}
for k in PERSONAS: PERSONAS[k]["scapia"] = orig[k] / 2
Mh = members(seed=1); res["half_booking"] = {r: evaluate(Mh, r)["total"] for r in ["new_20k", "book_unlock", "book_unlock_flat"]}
for k in PERSONAS: PERSONAS[k]["scapia"] = orig[k]
# grid for the page's what-if tool
grid = {}
for bar in range(10000, 40001, 5000):
    for bills in (0, 1):
        for unlock in (0, 1):
            t = evaluate(M, ("custom", bar, bool(bills), bool(unlock)))["total"]
            grid[f"{bar}_{bills}_{unlock}"] = dict(cost=t["cost"], work=t["work_flyer_share"], scapia=t["scapia_trips_with_lounge"], trav=t["travellers_with_lounge"], visits=t["visits"])
res["grid"] = grid
json.dump(res, open("results/results.json", "w"), indent=1, default=float)
base = res["rules"]["new_20k"]["total"]["cost"]
for r, e in res["rules"].items():
    t = e["total"]
    print(f"{r:13s} visits {t['visits']:6d} cost ₹{t['cost']/1e5:6.1f}L ({t['cost']/base-1:+.0%} vs current)  work-flyer share {t['work_flyer_share']:.0%}  scapia trips w/ lounge {t['scapia_trips_with_lounge']:.0%}  travellers w/ lounge {t['travellers_with_lounge']:.0%}")
    print("     ", "  ".join(f"{k[:8]}:{o['got_lounge']}/{o['travelled']}" for k, o in e["by_persona"].items()))
for row in res["robust"]: print(row["seed"], {r: (round(row[r]['cost']/row['new_20k']['cost']-1, 2), round(row[r]['scapia'], 2)) for r in RULES})
print("flat bar", flat_bar); print("half booking", {r: (round(v['cost']/1e5,1), round(v['scapia_trips_with_lounge'],2)) for r, v in res["half_booking"].items()})
