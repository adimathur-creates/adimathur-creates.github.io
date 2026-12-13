import json
from dataclasses import asdict
from model import P, simulate, first_failure_cost

p = P()
sweep = []
for relief in [0.0, 0.25, 0.4, 0.5, 0.75, 1.0]:
    q = P(**{**asdict(p), "proactive_sting_relief": relief})
    pro = simulate(q, "proactive", seed=7)
    rea = simulate(p, "reactive", seed=7)
    sweep.append({"relief": relief, "proactive": pro["contrib_per_member_12m"], "reactive": rea["contrib_per_member_12m"],
                  "net": pro["contrib_per_member_12m"] - rea["contrib_per_member_12m"],
                  "pro_months": pro["months_per_member"], "rea_months": rea["months_per_member"]})

# failure mix by basket type, per 1000 orders
n = 1000
fresh_orders = n * p.share_fresh_baskets
pack_orders = n - fresh_orders
fresh_fail = fresh_orders * p.p_fail_fresh
pack_fail = pack_orders * p.p_fail_pack
mix = {"fresh_orders": fresh_orders, "pack_orders": pack_orders, "fresh_fail": round(fresh_fail, 1),
       "pack_fail": round(pack_fail, 1), "fresh_share_of_failures": round(fresh_fail / (fresh_fail + pack_fail), 3)}

# cost of one failure, with months of life
ff = first_failure_cost(p)

# how much one failure costs vs the refund it triggers, and per point of failure rate
be = json.load(open("out.json"))["breakeven"]
pp_cost = (be[0]["contrib"] - be[2]["contrib"]) / (be[2]["fail_per_order"] * 100)

print(json.dumps({"sweep": sweep, "mix": mix, "first_failure": ff,
                  "cost_per_point_of_failure_rate": round(pp_cost),
                  "breakeven_relief": next((s["relief"] for s in sweep if s["net"] >= 0), None)}, indent=1))

