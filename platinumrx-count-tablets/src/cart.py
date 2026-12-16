"""The cart sums. Plain functions so the page, the tests and the results all use one rule."""
import csv, math, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent

def strip_for_strip(mrp, paid, strips):
    """What the cart showed on 16 Dec 2026: one old strip against one new strip."""
    return mrp * strips - paid

def tablet_for_tablet(mrp, old_pack, new_pack, paid, strips):
    """The same saving with the old brand priced for the same number of tablets."""
    return mrp / old_pack * new_pack * strips - paid

def gap(mrp, old_pack, new_pack, strips=1):
    """Cart figure minus like-for-like figure. The price paid cancels out."""
    return mrp * strips * (1 - new_pack / old_pack)

def matched_strips(old_pack, new_pack, old_strips):
    """Fewest new strips that give at least as many tablets as the old order."""
    return math.ceil(old_pack * old_strips / new_pack)

def swaps():
    out = []
    for r in csv.DictReader(open(ROOT / "data/swaps.csv")):
        r["original_pack"] = int(r["original_pack"]); r["original_mrp"] = float(r["original_mrp"])
        r["substitute_pack"] = int(r["substitute_pack"]) if r["substitute_pack"] else None
        out.append(r)
    return out

def checks():
    num = ("original_pack", "substitute_pack", "strips", "original_mrp", "paid", "cart_said_saved")
    return [{k: float(v) if k in num else v for k, v in r.items()}
            for r in csv.DictReader(open(ROOT / "data/cart_checks.csv"))]
