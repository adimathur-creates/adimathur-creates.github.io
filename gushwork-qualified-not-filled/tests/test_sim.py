"""Checks that keep the comparison fair."""
import sys; sys.path.insert(0, "src")
from sim import make_accounts, run
A = make_accounts(1)
a = A[0]
r1, r2 = run(a, "autopilot", seed=5), run(a, "autopilot", seed=5)
assert r1["qualified"] == r2["qualified"], "runs must be repeatable"
assert a == make_accounts(1)[0], "running an agent must not change the account (incidents are copied)"
for x in A:
    g = run(x, "governed", seed=5)
    assert all(al["true_break"] for al in g["alerts"]), "the heartbeat should never raise a false alarm"
    assert g["spend"] <= x["budget"] * 120 + 1, "never above budget"
print("ok: repeatable, accounts untouched, heartbeat has no false alarms, budget respected")
