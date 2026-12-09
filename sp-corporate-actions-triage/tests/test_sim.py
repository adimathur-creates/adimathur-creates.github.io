import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "src"))
from sim import ASSUMPTIONS, PEAK_DAY, make_day, simulate, summarise, sla_due

def test_same_seed_same_day():
    a = make_day(seed=3)[1]; b = make_day(seed=3)[1]
    assert [c["cid"] for c in a] == [c["cid"] for c in b]

def test_every_conflict_gets_resolved():
    _, cf = make_day(seed=5, a=PEAK_DAY)
    for pol in ["fifo", "triage"]:
        assert len(simulate(cf, pol, a=PEAK_DAY)) == len(cf)

def test_voluntary_sla_respects_election_deadline():
    _, cf = make_day(seed=9)
    for c in cf:
        if c["kind"] == "critical" and c["event"]["deadline_h"] is not None:
            assert sla_due(c) <= c["event"]["deadline_h"] - 1 + 1e-9

def test_triage_only_auto_resolves_formatting():
    _, cf = make_day(seed=2)
    for t in simulate(cf, "triage"):
        if t.get("auto"):
            assert t["kind"] == "formatting"

def test_no_task_finishes_before_it_arrives():
    _, cf = make_day(seed=4, a=PEAK_DAY)
    for pol in ["fifo", "triage"]:
        for t in simulate(cf, pol, a=PEAK_DAY):
            assert t["finish_h"] >= t["arrive_h"] - 1e-9

def test_triage_beats_fifo_on_peak_day():
    _, cf = make_day(seed=1, a=PEAK_DAY)
    f = summarise(simulate(cf, "fifo", analysts=3, a=PEAK_DAY), a=PEAK_DAY)
    t = summarise(simulate(cf, "triage", analysts=3, a=PEAK_DAY), a=PEAK_DAY)
    assert t["critical_on_time_pct"] >= f["critical_on_time_pct"]
    assert t["analyst_minutes"] < f["analyst_minutes"]
