"""Checks that the evaluation is honest: no label leaks into signals, the 30-day window holds, attackers really changed."""
import sys, duckdb, pandas as pd
sys.path.insert(0, "src")
import detect

def main():
    for x in ["kind", "label", "fraud", "chargeback_day", "fraud_after", "amount_after"]:
        assert x not in detect.FEATS, f"{x} would leak the answer"
    con = duckdb.connect()
    con.execute(open("src/signals.sql").read().replace("{data}", "data/v1_"))
    span = con.execute("SELECT max(day - d0) FROM w").fetchone()[0]
    assert span < 30, "signals saw payments after the 30-day decision point"
    f1, *_ = detect.load("v1"); f2, *_ = detect.load("v2")
    assert f1.fraud.sum() > 400 and f2.fraud.sum() > 400
    # the adapted world must actually be harder for the first rules
    r11 = detect.rules_v1(f1).any(axis=1); r12 = detect.rules_v1(f2).any(axis=1)
    assert (r11 & (f1.fraud == 1)).mean() / f1.fraud.mean() > (r12 & (f2.fraud == 1)).mean() / f2.fraud.mean()
    print("ok: no label leaks, 30-day window holds (max span", span, "days), v2 is harder for v1 rules")

if __name__ == "__main__":
    main()
