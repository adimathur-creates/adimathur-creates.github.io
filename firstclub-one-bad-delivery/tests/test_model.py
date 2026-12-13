from dataclasses import asdict
import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from model import P, simulate, breakeven_failure_rate

def small():
    return P(members=3000)

def test_deterministic():
    a = simulate(small(), "reactive", seed=5)
    b = simulate(small(), "reactive", seed=5)
    assert a == b

def test_proactive_never_worth_it_without_sting_relief():
    p = P(**{**asdict(small()), "proactive_sting_relief": 0.0})
    assert simulate(p, "proactive")["contrib_per_member_12m"] < simulate(p, "reactive")["contrib_per_member_12m"]

def test_more_failures_means_less_contribution():
    rows = breakeven_failure_rate(small())
    contribs = [r["contrib"] for r in rows]
    assert contribs == sorted(contribs, reverse=True)

def test_more_failures_means_shorter_life():
    rows = breakeven_failure_rate(small())
    months = [r["months"] for r in rows]
    assert months == sorted(months, reverse=True)

def test_failure_rate_zero_is_the_ceiling():
    rows = breakeven_failure_rate(small())
    assert rows[0]["fail_per_order"] == 0.0
    assert rows[0]["contrib"] == max(r["contrib"] for r in rows)

def test_each_point_of_failure_rate_costs_more_than_one_refund():
    rows = breakeven_failure_rate(small())
    per_point = (rows[0]["contrib"] - rows[2]["contrib"]) / (rows[2]["fail_per_order"] * 100)
    p = small()
    assert per_point > p.fix_cost_refund

if __name__ == "__main__":
    fns = [v for k, v in sorted(globals().items()) if k.startswith("test_")]
    for fn in fns:
        fn(); print("pass:", fn.__name__)
    print(len(fns), "tests pass")

