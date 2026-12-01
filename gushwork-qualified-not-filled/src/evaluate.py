import json, numpy as np, sys
sys.path.insert(0, "src")
from sim import make_accounts, run, INTENTS, HOLIDAYS

def summarise(rows):
    s = lambda k: sum(x[k] for x in rows)
    q = s("qualified")
    return dict(spend=s("spend"), qualified=q, cpql=s("spend") / max(q, 1), fills=s("fills"), junk_share=s("junk") / max(s("fills"), 1),
                broken_days=s("broken_days"), lost_qualified=s("lost_qualified"), approvals_per_acct_month=s("approvals") / len(rows) / 4,
                changes_alone=s("changes_alone"), false_alerts=sum(1 for x in rows for a in x["alerts"] if not a["true_break"]),
                mix={i: float(np.mean([x["final_mix"][i] for x in rows])) for i in INTENTS})

if __name__ == "__main__":
    A = make_accounts(1)
    res = {}
    for pol in ["autopilot", "qualified", "governed"]:
        rows = [run(a, pol, seed=5) for a in A]
        res[pol] = summarise(rows)
        if pol == "governed":
            caught, ttd = 0, []
            for a_, r_ in zip(A, rows):
                for i in a_["incidents"]:
                    if i["kind"] != "tracking_break": continue
                    hit = [x["day"] for x in r_["alerts"] if i["start"] <= x["day"] < i["end"]]
                    if hit: caught += 1; ttd.append(min(hit) - i["start"])
            res["detector"] = dict(caught=caught, days_to_detect=float(np.mean(ttd)) if ttd else None)
        for k in ["crm", "no_crm"]:
            sub = [x for a, x in zip(A, rows) if a["crm"] == (k == "crm")]
            res[pol][k] = summarise(sub) | {"n": len(sub)}
    # detector comparison: infer the break from missing fills (several sensitivities) vs a daily test fill
    sweep = []
    configs = [("stats", 2, .05), ("stats", 3, .01), ("stats", 5, .01), ("stats", 7, .001), ("heartbeat", 1, None)]
    for det, k_days, p in configs:
        rows = [run(a, "governed", seed=5, detector=det, detector_k=k_days, detector_p=p or .01) for a in A]
        caught, ttd = 0, []
        for a_, r_ in zip(A, rows):
            for i in a_["incidents"]:
                if i["kind"] != "tracking_break": continue
                hit = [x["day"] for x in r_["alerts"] if i["start"] <= x["day"] < i["end"]]
                if hit: caught += 1; ttd.append(min(hit) - i["start"])
        sweep.append(dict(detector=det, days=k_days, p=p, false_alerts=sum(not x["true_break"] for r_ in rows for x in r_["alerts"]),
                          caught=caught, days_to_detect=float(np.mean(ttd)) if ttd else None,
                          broken_days=sum(x["broken_days"] for x in rows), lost_qualified=sum(x["lost_qualified"] for x in rows), qualified=sum(x["qualified"] for x in rows)))
    res["sweep"] = sweep
    res["accounts"] = dict(n=len(A), crm=sum(a["crm"] for a in A), breaks=sum(1 for a in A for i in a["incidents"] if i["kind"] == "tracking_break"),
                           spam=sum(1 for a in A for i in a["incidents"] if i["kind"] == "spam_bots"), cpc=sum(1 for a in A for i in a["incidents"] if i["kind"] == "cpc_spike"))
    json.dump(res, open("results/results.json", "w"), indent=1)
    for p in ["autopilot", "qualified", "governed"]:
        x = res[p]; print(f"{p:10s} spend {x['spend']:9.0f} qual {x['qualified']:5d} cpql {x['cpql']:6.0f} junk {x['junk_share']:.0%} broken_days {x['broken_days']} lost_q {x['lost_qualified']} appr/acct/mo {x['approvals_per_acct_month']:.2f} alone {x['changes_alone']} false_alerts {x['false_alerts']}  mix " + " ".join(f"{k}:{v:.0%}" for k, v in x['mix'].items()))
        print("   crm", round(x['crm']['cpql']), "no_crm", round(x['no_crm']['cpql']))
    print(res["detector"]); print(res["accounts"])
    for s_ in sweep: print(s_)

    # robustness: the same comparison on 5 different sets of accounts
    rob = []
    for sd in range(2, 7):
        Ax = make_accounts(sd)
        row = {"seed": sd}
        for pol in ["autopilot", "qualified", "governed"]:
            rr = [run(a, pol, seed=sd) for a in Ax]
            row[pol] = sum(x["spend"] for x in rr) / max(sum(x["qualified"] for x in rr), 1)
            if pol == "governed": row["governed_q"] = sum(x["qualified"] for x in rr)
            if pol == "qualified": row["qualified_q"] = sum(x["qualified"] for x in rr)
        rob.append(row)
    res["robustness"] = rob
    # one account's weekly report from the governed agent, for the page
    acct = next(a for a in A if a["crm"] and any(i["kind"] == "tracking_break" for i in a["incidents"]))
    res["example_account"] = dict(id=acct["id"], budget=acct["budget"], incidents=acct["incidents"], lag=acct["lag"],
                                  autopilot=run(acct, "autopilot", seed=5), governed=run(acct, "governed", seed=5))
    json.dump(res, open("results/results.json", "w"), indent=1, default=float)
    for r_ in rob: print({k: (round(v) if isinstance(v, float) else v) for k, v in r_.items()})
    print(acct["id"], acct["incidents"])
