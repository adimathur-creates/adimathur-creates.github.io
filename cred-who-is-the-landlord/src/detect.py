"""Run the signals, the rules, a simple model and the payment-time hold on both worlds.

v1 rules are written knowing only v1 attacks. v2 is the same attackers after they adapt.
The model is trained on v1 only and scored on v2, so it is tested on attacks it never saw.
"""
import duckdb, json, sys, numpy as np, pandas as pd, networkx as nx
from sklearn.ensemble import HistGradientBoostingClassifier

FRAUD = {"a1", "a2", "a3"}
NAMES = {"a1": "Self-landlord cash-out", "a2": "Cash-out broker with mule landlords", "a3": "Stolen card paid to a fake landlord"}
FEATS = ["n_payments", "n_tenants", "n_tenant_cities", "share_other_city", "max_amount", "rent_vs_city", "share_round",
         "max_pay_per_tenant", "tenant_device_is_landlord_device", "tenant_ip_is_landlord_ip", "days_onboard_to_first_pay",
         "share_new_card", "share_holder_mismatch", "cards_per_tenant", "landlords_same_device", "landlords_same_ip",
         "same_template_same_branch_30d", "ring_landlords"]

HUB_CAP = 10

def load(v, folder="data", hub_cap=None):
    con = duckdb.connect()
    con.execute(open("src/signals.sql").read().replace("{data}", f"{folder}/{v}_"))
    f = con.execute("SELECT * FROM features").df()
    aw = con.execute("SELECT * FROM after_window").df()
    L = con.execute("SELECT * FROM l").df()
    P = con.execute("SELECT p.*, t.device_id AS tdev, t.ip_block AS tip FROM p JOIN t USING (tenant_id)").df()
    C = con.execute("SELECT * FROM c").df()
    # ring size: landlords linked through onboarding phones, onboarding networks, or a phone that paid them
    G = nx.Graph()
    for r in L.itertuples():
        G.add_edge(("l", r.landlord_id), ("d", r.onboard_device)); G.add_edge(("l", r.landlord_id), ("ip", r.onboard_ip))
    for r in P[["landlord_id", "device_id"]].drop_duplicates().itertuples():
        G.add_edge(("l", r.landlord_id), ("d", r.device_id))
    # drop shared addresses and phones linked to too many landlords: mobile networks and genuine property managers
    # would otherwise glue thousands of honest landlords into one "ring"
    hubs = [n for n in G if n[0] != "l" and sum(1 for x in G[n] if x[0] == "l") > (hub_cap or HUB_CAP)]
    G.remove_nodes_from(hubs)
    ring = {}
    for comp in nx.connected_components(G):
        ls = [n[1] for n in comp if n[0] == "l"]
        for x in ls: ring[x] = len(ls)
    f["ring_landlords"] = f.landlord_id.map(ring).fillna(1) - 1
    f = f.merge(aw, on="landlord_id", how="left").fillna({"amount_after": 0, "fraud_after": 0})
    f["fraud"] = f.kind.isin(FRAUD).astype(int)
    return f, P, C, L

def rules_v1(f):
    return pd.DataFrame({
        "fan_in": (f.n_tenants >= 5) & (f.n_tenant_cities >= 3),
        "repeat_round": (f.max_pay_per_tenant >= 3) & (f.share_round >= .8),
        "big_round": (f.max_amount >= 50000) & (f.share_round == 1),
        "new_cards": (f.share_new_card >= .5) & (f.n_payments >= 3),
        "self_pay": (f.tenant_device_is_landlord_device == 1) & (f.rent_vs_city >= 2.5),
    })

def rules_v2(f):
    r = rules_v1(f)
    # a ring alone is not enough: honest property managers onboard several owners from one phone too.
    # Broker rings also take money from tenants in other cities, or far above local rent.
    r["ring"] = (f.ring_landlords >= 4) & ((f.share_other_city >= .5) | (f.rent_vs_city >= 2))
    r["far_above_local_rent"] = (f.rent_vs_city >= 2.5) & ((f.tenant_ip_is_landlord_ip == 1) | (f.share_other_city >= .5) | (f.tenant_device_is_landlord_device == 1))
    r["mismatched_cards"] = (f.share_holder_mismatch >= .5) & (f.cards_per_tenant >= 2)
    return r

RETIRED = ["big_round", "repeat_round"]   # after red-teaming they catch no fraud and only flag honest landlords

def rules_final(f):
    return rules_v2(f).drop(columns=RETIRED)

def score(f, flag, label):
    flag = flag.values if hasattr(flag, "values") else flag
    out = {"name": label, "flagged": int(flag.sum()), "fraud_caught": int((flag & (f.fraud == 1)).sum()),
           "fraud_total": int(f.fraud.sum()), "honest_flagged": int((flag & (f.fraud == 0)).sum()),
           "honest_pg_flagged": int((flag & (f.kind == "honest_pg")).sum()),
           "fraud_after_total": float(f.fraud_after.sum()), "fraud_after_stopped": float(f.fraud_after[flag].sum())}
    for k in FRAUD:
        m = f.kind == k
        out[f"caught_{k}"] = int((flag & m).sum()); out[f"total_{k}"] = int(m.sum())
    out["precision"] = out["fraud_caught"] / max(out["flagged"], 1)
    out["recall"] = out["fraud_caught"] / max(out["fraud_total"], 1)
    out["money_stopped"] = out["fraud_after_stopped"] / max(out["fraud_after_total"], 1)
    return out

def payment_hold(P, C, L, landlord_age=14, card_age=1):
    """At payment time: landlord onboarded recently, card added recently, card holder name doesn't match the account."""
    x = P.merge(C[["card_id", "added_day", "holder_name_match"]], on="card_id").merge(L[["landlord_id", "onboard_day"]], on="landlord_id")
    hold = (x.day - x.onboard_day <= landlord_age) & (x.day - x.added_day <= card_age) & (~x.holder_name_match.astype(bool))
    a3 = x.label == "a3"
    return {"a3_rupees_total": float(x.amount[a3].sum()), "a3_rupees_held": float(x.amount[a3 & hold].sum()),
            "a3_payments": int(a3.sum()), "a3_payments_held": int((a3 & hold).sum()),
            "honest_payments_held": int((hold & (x.label == "honest")).sum()), "honest_payments": int((x.label == "honest").sum()),
            "other_fraud_held": int((hold & x.label.isin(["a1", "a2"])).sum())}

if __name__ == "__main__":
    f1, P1, C1, L1 = load("v1"); f2, P2, C2, L2 = load("v2")
    res = {"worlds": {}, "rules": {}, "model": {}, "hold": {}}
    for v, f in [("v1", f1), ("v2", f2)]:
        res["worlds"][v] = {"landlords_paid": int(len(f)), "fraud_landlords": {k: int((f.kind == k).sum()) for k in FRAUD},
                            "honest_pg": int((f.kind == "honest_pg").sum())}
    res["rules"]["v1_on_v1"] = score(f1, rules_v1(f1).any(axis=1), "First rules, before attackers adapt")
    res["rules"]["v1_on_v2"] = score(f2, rules_v1(f2).any(axis=1), "First rules, after attackers adapt")
    res["rules"]["v2_on_v2"] = score(f2, rules_v2(f2).any(axis=1), "Rules after red-teaming")
    res["rules"]["v2_on_v1"] = score(f1, rules_v2(f1).any(axis=1), "Rules after red-teaming, on the old attacks")
    res["rules"]["final_on_v2"] = score(f2, rules_final(f2).any(axis=1), "Final rules (two retired)")
    res["rules"]["final_on_v1"] = score(f1, rules_final(f1).any(axis=1), "Final rules, on the old attacks")
    res["per_rule_v2"] = {c: score(f2, rules_v2(f2)[c], c) for c in rules_v2(f2).columns}
    res["per_rule_v1_on_v2"] = {c: score(f2, rules_v1(f2)[c], c) for c in rules_v1(f2).columns}
    # model: trained on v1 only, scored on v2; reviewed at the same capacity the v2 rules use
    m = HistGradientBoostingClassifier(max_iter=300, learning_rate=.05, max_leaf_nodes=15, random_state=0)
    m.fit(f1[FEATS], f1.fraud)
    p2 = m.predict_proba(f2[FEATS])[:, 1]
    k = res["rules"]["v2_on_v2"]["flagged"]
    top = np.zeros(len(f2), bool); top[np.argsort(-p2)[:k]] = True
    res["model"]["v1_model_on_v2_same_capacity"] = score(f2, top, f"Model trained on v1, top {k} reviewed")
    # same model without the ring feature, to show where its lift comes from
    feats_nr = [x for x in FEATS if x != "ring_landlords"]
    m2 = HistGradientBoostingClassifier(max_iter=300, learning_rate=.05, max_leaf_nodes=15, random_state=0).fit(f1[feats_nr], f1.fraud)
    p2b = m2.predict_proba(f2[feats_nr])[:, 1]; topb = np.zeros(len(f2), bool); topb[np.argsort(-p2b)[:k]] = True
    res["model"]["v1_model_no_ring_on_v2"] = score(f2, topb, "Same model without the ring signal")
    # model as a second opinion next to the final rules: threshold chosen on v1 so that 0.5% of honest landlords cross it
    p1 = m.predict_proba(f1[FEATS])[:, 1]
    thr = float(np.quantile(p1[f1.fraud == 0], .995))
    union = rules_final(f2).any(axis=1).values | (p2 >= thr)
    res["model"]["final_rules_plus_model_on_v2"] = score(f2, union, "Final rules + model (threshold set on v1)")
    res["model"]["model_threshold"] = thr
    from sklearn.inspection import permutation_importance
    pi = permutation_importance(m, f2[FEATS], f2.fraud, n_repeats=5, random_state=0, scoring="average_precision")
    res["model"]["importance_on_v2"] = sorted([(FEATS[i], round(float(pi.importances_mean[i]), 4)) for i in range(len(FEATS))], key=lambda x: -x[1])[:8]
    res["hold"]["v1_first"] = payment_hold(P1, C1, L1); res["hold"]["v2_first"] = payment_hold(P2, C2, L2)
    res["hold"]["v2_wider"] = payment_hold(P2, C2, L2, landlord_age=45, card_age=7)
    res["hold"]["v1_wider"] = payment_hold(P1, C1, L1, landlord_age=45, card_age=7)
    # honest landlords the final rules would flag: which rule, and what they look like
    r2 = rules_final(f2); hf = f2[(r2.any(axis=1)) & (f2.fraud == 0)].copy()
    hf["why"] = r2[(r2.any(axis=1)) & (f2.fraud == 0)].apply(lambda row: ", ".join([c for c in r2.columns if row[c]]), axis=1)
    res["false_positives_v2"] = hf.groupby("why").agg(n=("landlord_id", "count"), pg=("kind", lambda s: int((s == "honest_pg").sum()))).reset_index().to_dict("records")
    json.dump(res, open("results/results.json", "w"), indent=1, default=float)
    f2.assign(score_v1_model=p2).to_csv("results/v2_landlord_signals.csv", index=False)
    for key, s in res["rules"].items():
        print(f"{key:10s} flagged {s['flagged']:4d}  fraud {s['fraud_caught']:3d}/{s['fraud_total']:3d}  honest {s['honest_flagged']:3d} (pg {s['honest_pg_flagged']})  "
              f"a1 {s['caught_a1']}/{s['total_a1']} a2 {s['caught_a2']}/{s['total_a2']} a3 {s['caught_a3']}/{s['total_a3']}  money stopped {s['money_stopped']:.0%}")
    for key in ["v1_model_on_v2_same_capacity", "v1_model_no_ring_on_v2", "final_rules_plus_model_on_v2"]:
        s = res["model"][key]
        print(f"{key:30s} fraud {s['fraud_caught']}/{s['fraud_total']} honest {s['honest_flagged']} a1 {s['caught_a1']} a2 {s['caught_a2']} a3 {s['caught_a3']} money {s['money_stopped']:.0%}")
    print("importance", res["model"]["importance_on_v2"])
    print("hold", res["hold"])
    print("per rule v1 on v2", {k: (v["fraud_caught"], v["honest_flagged"]) for k, v in res["per_rule_v1_on_v2"].items()})
    print("per rule v2", {k: (v["fraud_caught"], v["honest_flagged"]) for k, v in res["per_rule_v2"].items()})
    print("FP", res["false_positives_v2"])
