"""Made-up patients, used only to compare ways of spotting a lapsed patient. Every number in
WORLDS is my assumption, not PlatinumRx data. Strip-size changes are drawn from data/swaps.csv."""
import random
from cart import swaps

WORLDS = {  # share of patients who buy roughly 1, 2 or 3 months at a time
    "mixed":   (0.45, 0.40, 0.15),
    "monthly": (0.90, 0.08, 0.02),
}
SNAPSHOT, HORIZON = 240, 600

def patients(n, world, seed):
    rng = random.Random(seed)
    pairs = [(s["original_pack"], s["substitute_pack"]) for s in swaps() if s["substitute_pack"]]
    rows = []
    for pid in range(n):
        months = rng.choices((1, 2, 3), WORLDS[world])[0]
        meds = []
        for m in range(rng.choices((1, 2, 3), (0.4, 0.35, 0.25))[0]):
            old, new = rng.choice(pairs)
            dose = 2 if rng.random() < 0.2 else 1
            strips = max(1, round(30 * months * dose / old))   # same strips as with the old brand
            meds.append(dict(med=m, new=new, dose=dose, strips=strips, out=None))
        taken = rng.uniform(0.85, 1.0)                        # share of doses really taken
        day = rng.randint(0, 180)
        while day <= HORIZON:
            for m in meds:
                rows.append((pid, day, m["med"], m["strips"], m["new"], m["dose"]))
                start = day if m["out"] is None else max(day, m["out"])
                m["out"] = start + m["strips"] * m["new"] / (m["dose"] * taken)
            if rng.random() < 0.12: break                     # never orders again
            if len(meds) > 1 and rng.random() < 0.05: meds.pop()   # doctor stops one
            nxt = min(m["out"] for m in meds) + rng.gauss(0, 5)
            if rng.random() < 0.10: nxt += 30                 # one refill bought elsewhere
            day = max(day + 1, round(nxt))
    return rows
