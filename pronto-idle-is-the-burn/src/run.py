import json, sys, copy
sys.path.insert(0, "src")
import numpy as np
import sim

TUNE = dict(days=20, seed=1)          # roster is tuned on these days
EVAL = dict(days=60, seed=7)          # and judged on 60 different days
f = lambda m: {k: round(float(v), 4) for k, v in m.items()}
out = {"assume": sim.ASSUME, "hours": sim.HOURS}
A = sim.ASSUME; n = A["orders_per_day"]
out["demand_by_hour"] = (sim.hourly(n * A["share_instant"], sim.INSTANT_SHAPE) + sim.hourly(n * A["share_scheduled"], sim.SCHED_SHAPE)
                         + sim.hourly(n * A["share_recurring"], sim.RECUR_SHAPE)).round(1).tolist()

# 1. the price of the promise: rosters planned for different on-time targets
out["curve"] = {}; needs = {}
for tg in (0.70, 0.75, 0.80, 0.85, 0.90, 0.95):
    r, nd = sim.plan("peak", target=tg, return_need=True, **TUNE); needs[tg] = nd
    m = sim.run_policy("peak", r, **EVAL); mh = sim.run_policy("honest", r, **EVAL)
    out["curve"][str(tg)] = dict(shifts=len(r), roster=r, coverage=[sum(1 for s in r if s <= h < s + 4) for h in sim.HOURS],
                                 fixed=f(m), honest=f(mh))
    print(tg, len(r), round(m["instant_on_time"], 3), round(m["pay_per_order"], 1), round(m["idle_share"], 3),
          "broken", round(m["broken_promises"], 3), "lost", round(m["lost_share"], 3), "| honest lost", round(mh["lost_share"], 3), flush=True)

# 2. flexible slots on top of the 90% roster
rf = sim.plan("flex", start_need=needs[0.90], **TUNE)
out["flex"] = dict(shifts=len(rf), m=f(sim.run_policy("flex", rf, **EVAL)))
print("flex", len(rf), out["flex"]["m"]["pay_per_order"], out["flex"]["m"]["instant_on_time"], flush=True)

# 3. where the idle hours sit (90% roster)
r90 = out["curve"]["0.9"]["roster"]
rng = np.random.default_rng(7); idle = np.zeros(len(sim.HOURS)); busy = np.zeros(len(sim.HOURS))
for _ in range(60):
    res = sim.simulate(r90, sim.make_day(rng), rng, busy_log=True)
    busy += res["busy_by_hour"]
cov = np.array(out["curve"]["0.9"]["coverage"], float)
out["idle_by_hour"] = (cov - busy / 60 / 60).round(2).tolist()
out["busy_by_hour"] = (busy / 60 / 60).round(2).tolist()

# 4. forecast error with the 90% roster
out["forecast"] = {}
for label, sc in (("20% lower", 0.8), ("as planned", 1.0), ("20% higher", 1.2)):
    out["forecast"][label] = {p: f(sim.run_policy(p, r90, days=30, seed=21, scale=sc)) for p in ("peak", "honest")}
print("forecast", {k: round(v["peak"]["instant_on_time"], 3) for k, v in out["forecast"].items()}, flush=True)

# 5. robustness: the 85%+honest vs 90% comparison on four more sets of days
r85 = out["curve"]["0.85"]["roster"]
out["robust"] = [dict(seed=s, p90=f(sim.run_policy("peak", r90, days=30, seed=s)), h85=f(sim.run_policy("honest", r85, days=30, seed=s)))
                 for s in (11, 12, 13, 14)]

# 6. what-if grid: hub size x on-time target
grid = {}
for n_ in (250, 350, 500):
    A3 = copy.deepcopy(sim.ASSUME); A3["orders_per_day"] = n_
    for tg in (0.80, 0.85, 0.90, 0.95):
        r3 = sim.plan("peak", A=A3, target=tg, days=12, seed=1)
        m = sim.run_policy("peak", r3, days=20, seed=5, A=A3); mh = sim.run_policy("honest", r3, days=20, seed=5, A=A3)
        grid[f"{n_}_{int(tg * 100)}"] = dict(shifts=len(r3), pay=round(m["pay_per_order"], 1), idle=round(m["idle_share"], 3),
                                            on=round(m["instant_on_time"], 3), broken=round(m["broken_promises"], 3),
                                            lost=round(m["lost_share"], 3), hlost=round(mh["lost_share"], 3),
                                            margin=round(m["margin_per_day"]), hmargin=round(mh["margin_per_day"]))
        print(n_, tg, grid[f"{n_}_{int(tg * 100)}"], flush=True)
out["grid"] = grid
json.dump(out, open("results/results.json", "w"), indent=1)
print("done")
