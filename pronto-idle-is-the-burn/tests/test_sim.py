import sys; sys.path.insert(0, "src")
import numpy as np
import sim

r = sim.cover(sim.hourly_need())
a = sim.run_policy("peak", r, days=5, seed=3); b = sim.run_policy("peak", r, days=5, seed=3)
assert a == b, "same seed, same answer"

big = sorted(r + [s for s in sim.STARTS for _ in range(3)])
assert sim.run_policy("peak", big, days=5, seed=3)["instant_on_time"] >= a["instant_on_time"], "more Pros never makes on-time worse"

h = sim.run_policy("honest", r, days=5, seed=3)
assert h["broken_promises"] == 0, "honest ETA never breaks the promise it showed"

rng = np.random.default_rng(4)
day = sim.make_day(rng, flex=True)
res = sim.simulate(r, day, rng)
assert res["served"] + res["lost"] == len(day), "every order is either served or lost"
assert res["busy_hours"] <= res["shift_hours"], "Pros can't be busy for longer than they're paid"
print("ok: repeatable, more Pros never hurts, honest ETA keeps its word, every order accounted for")
