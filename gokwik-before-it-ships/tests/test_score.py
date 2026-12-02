import sys; sys.path.insert(0, "src"); sys.path.insert(0, "data")
import score
from calls import CALLS, GUARD_CALLS
assert len({c["id"] for c in CALLS + GUARD_CALLS}) == 36, "36 unique calls"
assert all(c["truth"] in score.DECISIONS for c in CALLS + GUARD_CALLS), "every label is a known decision"
assert score.cost("ship", "ship") == 0 and score.cost("ship", "cancel") == score.RTO, "shipping a cancel costs an RTO"
assert score.cost("human", "ship") < score.cost("cancel", "ship"), "a review is cheaper than a lost order"
assert score.address_ok("B-21, Green Park Apartments, landmark: Axis Bank ke peeche")
assert not score.address_ok("The customer confirmed the existing address without any changes.")
assert not score.address_ok("none")
r = dict(decision="ship", conf=0.95, address="none", identity="no")
assert score.guarded(r) == "human", "anyone but the customer goes to a person"
r = dict(decision="update_address", conf=0.95, address="The customer wants it at the office", identity="yes")
assert score.guarded(r) == "address_form", "narration never reaches a label"
print("ok: labels valid, costs ordered, address check, identity and address guards")
