"""
One bad delivery: what a quality failure costs a member-only quick-commerce business.
Simulation only. Every parameter is an assumption, listed on the page.
"""
import json, random, statistics
from dataclasses import dataclass, asdict

@dataclass
class P:
    members: int = 40000
    months: int = 12
    fee_per_month: int = 249   # assumption: FirstClub does not publish its fee
    aov: int = 1200
    gross_margin: float = 0.26
    delivery_cost: int = 55
    orders_mean: float = 4.2
    orders_sd: float = 1.5
    p_fail_fresh: float = 0.09
    p_fail_pack: float = 0.02
    share_fresh_baskets: float = 0.55
    fix_cost_refund: int = 150
    fix_cost_proactive: int = 180
    claim_rate_reactive: float = 0.55
    churn_base: float = 0.035
    churn_per_failure: float = 0.022
    order_hit: float = 0.20
    proactive_sting_relief: float = 0.50

def simulate(p, policy, seed=7):
    rnd = random.Random(seed)
    total_contrib = 0.0; months_survived = 0; failures_total = 0
    fix_spend = 0.0; per_member = []
    for _ in range(p.members):
        lam = max(1.0, rnd.gauss(p.orders_mean, p.orders_sd))
        months_alive = 0; contrib = 0.0; recent = 0.0
        for m in range(p.months):
            orders = max(0, round(rnd.gauss(lam, 1.0) * (1 - p.order_hit * min(1.0, recent / 2))))
            for _o in range(orders):
                fresh = rnd.random() < p.share_fresh_baskets
                p_fail = p.p_fail_fresh if fresh else p.p_fail_pack
                failed = rnd.random() < p_fail
                contrib += p.aov * p.gross_margin - p.delivery_cost
                if failed:
                    failures_total += 1
                    if policy == "reactive":
                        if rnd.random() < p.claim_rate_reactive:
                            fix_spend += p.fix_cost_refund; contrib -= p.fix_cost_refund
                        recent += 1.0
                    else:
                        fix_spend += p.fix_cost_proactive; contrib -= p.fix_cost_proactive
                        recent += (1.0 - p.proactive_sting_relief)
            contrib += p.fee_per_month
            months_alive += 1
            churn = min(0.9, p.churn_base + p.churn_per_failure * recent)
            recent *= 0.7
            if rnd.random() < churn:
                break
        total_contrib += contrib; months_survived += months_alive; per_member.append(contrib)
    return {"policy": policy, "members": p.members,
            "contrib_per_member_12m": round(total_contrib / p.members),
            "months_per_member": round(months_survived / p.members, 2),
            "failures_per_member": round(failures_total / p.members, 2),
            "fix_spend_per_member": round(fix_spend / p.members),
            "contrib_median": round(statistics.median(per_member)),
            "share_negative": round(sum(1 for c in per_member if c < 0) / len(per_member), 3)}

def breakeven_failure_rate(p):
    out = []
    for mult in [0.0, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0]:
        q = P(**{**asdict(p), "p_fail_fresh": p.p_fail_fresh * mult, "p_fail_pack": p.p_fail_pack * mult})
        r = simulate(q, "reactive", seed=11)
        out.append({"mult": mult,
                    "fail_per_order": round(p.p_fail_fresh * p.share_fresh_baskets * mult + p.p_fail_pack * (1 - p.share_fresh_baskets) * mult, 3),
                    "contrib": r["contrib_per_member_12m"], "months": r["months_per_member"]})
    return out

def first_failure_cost(p):
    rnd = random.Random(23)
    def run(force_failure):
        tot = []
        for _ in range(20000):
            lam = max(1.0, rnd.gauss(p.orders_mean, p.orders_sd))
            contrib = 0.0; recent = 0.0; forced = not force_failure
            for m in range(p.months):
                orders = max(0, round(rnd.gauss(lam, 1.0) * (1 - p.order_hit * min(1.0, recent / 2))))
                for _o in range(orders):
                    contrib += p.aov * p.gross_margin - p.delivery_cost
                    if not forced and m < 3 and rnd.random() < 0.25:
                        forced = True; contrib -= p.fix_cost_refund; recent += 1.0
                contrib += p.fee_per_month
                churn = min(0.9, p.churn_base + p.churn_per_failure * recent)
                recent *= 0.7
                if rnd.random() < churn:
                    break
            tot.append(contrib)
        return statistics.mean(tot)
    clean = run(False); one = run(True)
    return {"clean_12m": round(clean), "one_failure_12m": round(one), "cost_of_one_failure": round(clean - one)}

if __name__ == "__main__":
    p = P()
    res = {"params": asdict(p), "reactive": simulate(p, "reactive"), "proactive": simulate(p, "proactive"),
           "breakeven": breakeven_failure_rate(p), "first_failure": first_failure_cost(p),
           "margin_per_order": p.aov * p.gross_margin - p.delivery_cost}
    res["delta_proactive"] = res["proactive"]["contrib_per_member_12m"] - res["reactive"]["contrib_per_member_12m"]
    res["extra_fix_spend"] = res["proactive"]["fix_spend_per_member"] - res["reactive"]["fix_spend_per_member"]
    print(json.dumps(res, indent=1))

