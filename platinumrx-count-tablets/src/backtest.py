"""Freeze the data on one day. Let each rule name its lapsed patients. Then look at who came back."""
import json, sqlite3, statistics, sys, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from simulate import patients, SNAPSHOT, WORLDS
from cart import ROOT, swaps, checks, gap, strip_for_strip, tablet_for_tablet
SQL = ROOT / "sql"; GRACE = 14

def load(rows):
    db = sqlite3.connect(":memory:")
    db.execute("CREATE TABLE order_items(patient_id,order_date,medicine,strips,tablets_per_strip,tablets_per_day)")
    db.executemany("INSERT INTO order_items VALUES(?,?,?,?,?,?)", rows)
    db.executescript((SQL / "01_supply.sql").read_text())
    return db

def status(db, today, grace=GRACE):
    return db.execute((SQL / "02_patient_status.sql").read_text(), dict(today=today, grace=grace)).fetchall()

def score(flagged, back, everyone):
    gone = everyone - back
    return dict(called_lapsed=len(flagged), wrongly_called=len(flagged & back) / max(1, len(flagged)),
                found=len(flagged & gone) / max(1, len(gone)))

def one_run(world, seed, n=5000):
    rows = patients(n, world, seed); out = {}
    back = {r[0] for r in rows if r[1] > SNAPSHOT}
    db = load(rows); st = status(db, SNAPSHOT); everyone = {s[0] for s in st}; back &= everyone
    for w in (30, 45, 60, 75, 90):
        out[f"{w} days since last order"] = score({s[0] for s in st if SNAPSHOT - s[1] > w}, back, everyone)
    out["tablets ran out"] = score({s[0] for s in st if s[4] == "lapsed"}, back, everyone)
    guess = load([r[:5] + (1,) for r in rows])      # dose not recorded, so assume one a day
    out["tablets ran out, dose guessed"] = score({s[0] for s in status(guess, SNAPSHOT) if s[4] == "lapsed"}, back, everyone)
    return out

def main():
    sample = [s for s in swaps() if s["substitute_pack"]]
    ch = [s for s in sample if s["original_pack"] != s["substitute_pack"]]
    gaps = [gap(s["original_mrp"], s["original_pack"], s["substitute_pack"]) for s in ch]
    f15 = [s for s in sample if s["original_pack"] == 15]
    res = dict(pages=len(swaps()), swaps=len(sample), changed=len(ch),
        smaller=sum(s["substitute_pack"] < s["original_pack"] for s in ch), bigger=sum(s["substitute_pack"] > s["original_pack"] for s in ch),
        fifteens=len(f15), fifteens_to_ten=sum(s["substitute_pack"] == 10 for s in f15),
        median_over=statistics.median(g for g in gaps if g > 0), median_under=-statistics.median(g for g in gaps if g < 0),
        cart=[dict(c, formula=round(strip_for_strip(c["original_mrp"], c["paid"], c["strips"]), 1),
                   fair=round(tablet_for_tablet(c["original_mrp"], c["original_pack"], c["substitute_pack"], c["paid"], c["strips"]), 1)) for c in checks()],
        backtest={})
    for w in WORLDS:
        runs = [one_run(w, seed) for seed in range(20)]
        res["backtest"][w] = {rule: {k: dict(mean=statistics.mean(r[rule][k] for r in runs), low=min(r[rule][k] for r in runs), high=max(r[rule][k] for r in runs))
                              for k in runs[0][rule]} for rule in runs[0]}
    (ROOT / "results/results.json").write_text(json.dumps(res, indent=1))
    print({k: v for k, v in res.items() if k not in ("backtest", "cart")}); [print(c) for c in res["cart"]]
    for w, t in res["backtest"].items():
        print(w); [print(f"  {r:34s} called {v['called_lapsed']['mean']:6.0f}  wrong {v['wrongly_called']['mean']:.1%} [{v['wrongly_called']['low']:.1%}-{v['wrongly_called']['high']:.1%}]  found {v['found']['mean']:.1%}") for r, v in t.items()]
if __name__ == "__main__": main()
