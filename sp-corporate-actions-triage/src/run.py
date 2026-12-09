"""Run both policies on normal and peak days, across 20 random days, and save results."""
import json, statistics, sys
sys.path.insert(0, __file__.rsplit("/", 1)[0])
from sim import ASSUMPTIONS, PEAK_DAY, make_day, simulate, summarise

def run(seeds=range(1, 21)):
    out = {}
    for name, A in [("normal", ASSUMPTIONS), ("peak", PEAK_DAY), ("triple", dict(PEAK_DAY, events=1800))]:
        for n in [3, 4, 5]:
            for pol in ["fifo", "triage"]:
                rows = []
                for sd in seeds:
                    _, cf = make_day(seed=sd, a=A)
                    rows.append(summarise(simulate(cf, pol, analysts=n, seed=sd + 100, a=A), a=A))
                key = f"{name}|{n}|{pol}"
                out[key] = {
                    "days": len(rows),
                    "conflicts_avg": round(statistics.mean(r["conflicts"] for r in rows)),
                    "critical_avg": round(statistics.mean(r["critical"] for r in rows)),
                    "critical_on_time_pct_avg": round(statistics.mean(r["critical_on_time_pct"] for r in rows), 1),
                    "critical_on_time_pct_worst": min(r["critical_on_time_pct"] for r in rows),
                    "voluntary_critical_avg": round(statistics.mean(r["voluntary_critical"] for r in rows), 1),
                    "voluntary_critical_late_avg": round(statistics.mean(r["voluntary_critical_late"] for r in rows), 1),
                    "past_deadline_total": sum(r["past_election_deadline"] for r in rows),
                    "median_critical_wait_min_avg": round(statistics.mean(r["median_critical_wait_min"] for r in rows), 1),
                    "other_late_avg": round(statistics.mean(r["other_late"] for r in rows), 1),
                    "analyst_minutes_avg": round(statistics.mean(r["analyst_minutes"] for r in rows)),
                    "last_finish_h_avg": round(statistics.mean(r["last_finish_h"] for r in rows), 2),
                }
    return out

if __name__ == "__main__":
    res = run()
    json.dump(res, open(__file__.rsplit("/", 2)[0] + "/results/results.json", "w"), indent=1)
    for k, v in res.items():
        print(k, v)
