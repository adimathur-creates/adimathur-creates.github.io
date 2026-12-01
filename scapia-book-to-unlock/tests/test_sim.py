import sys; sys.path.insert(0, "src")
import sim
M = sim.members(n=3000, seed=9)
a = sim.evaluate(M, "new_20k")["total"]; b = sim.evaluate(sim.members(n=3000, seed=9), "new_20k")["total"]
assert a == b, "repeatable"
old = sim.evaluate(M, "old_10k")["total"]; new = sim.evaluate(M, "new_20k")["total"]; bu = sim.evaluate(M, "book_unlock")["total"]
assert old["cost"] >= new["cost"], "a lower bar with bills counted can't cost less"
assert bu["cost"] >= new["cost"] and bu["scapia_trips_with_lounge"] == 1.0, "book-to-unlock adds only Scapia-booked trips"
assert sim.evaluate(M, ("custom", 20000, False, False))["total"] == new, "custom rule matches the named current rule"
print("ok: repeatable, rules ordered as expected, custom rule matches current rule")
