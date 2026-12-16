import pathlib, random, sys, unittest
ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "src"))
from cart import *
from backtest import load, status, score
from experiment import per_arm

def count_by_hand(orders):
    """Independent check: take one day at a time, eat tablets, note the day the stock hits zero."""
    stock, day, last = 0, min(o[0] for o in orders), max(o[0] for o in orders)
    while True:
        stock += sum(t for d, t in orders if d == day)
        if day >= last and stock == 0: return day
        stock = max(0, stock - 1); day += 1

class Cart(unittest.TestCase):
    def test_formula_matches_every_figure_seen_on_the_site(self):
        for c in checks():
            self.assertAlmostEqual(strip_for_strip(c["original_mrp"], c["paid"], c["strips"]), c["cart_said_saved"], delta=0.06)
    def test_gap_is_the_difference_and_price_paid_cancels(self):
        for paid in (1, 67.52, 500):
            self.assertAlmostEqual(strip_for_strip(202.39, paid, 3) - tablet_for_tablet(202.39, 15, 10, paid, 3), gap(202.39, 15, 10, 3))
    def test_no_gap_when_strips_match(self): self.assertEqual(gap(300, 10, 10, 4), 0)
    def test_gap_direction(self):
        self.assertGreater(gap(100, 15, 10), 0); self.assertLess(gap(100, 10, 15), 0)
    def test_product_page_percentage_agrees_with_like_for_like(self):
        self.assertEqual(round(100 * tablet_for_tablet(120.94, 14, 10, 63.3, 1) / (120.94 / 14 * 10)), 27)
        self.assertEqual(round(100 * tablet_for_tablet(202.39, 15, 10, 67.52, 1) / (202.39 / 15 * 10)), 50)
    def test_matched_strips_never_short_and_never_a_spare_strip(self):
        for old in (10, 14, 15, 20, 30):
            for new in (10, 14, 15):
                for n in range(1, 13):
                    k = matched_strips(old, new, n)
                    self.assertGreaterEqual(k * new, old * n); self.assertLess((k - 1) * new, old * n)

class Data(unittest.TestCase):
    def test_sample(self):
        s = swaps(); self.assertEqual(len(s), 121)
        self.assertEqual(len({x["page"] for x in s}), 121)
        self.assertEqual(sum(not x["substitute_pack"] for x in s), 4)
    def test_pack_size_in_name_agrees(self):
        import re
        for x in swaps():
            for name, pack in ((x["original"], x["original_pack"]), (x["substitute"], x["substitute_pack"])):
                m = re.search(r"(\d+)s$", name)
                if m: self.assertEqual(int(m[1]), pack, name)

class Supply(unittest.TestCase):
    def out(self, rows): return dict(((r[0], r[1], r[2]), r[4]) for r in load(rows).execute("SELECT * FROM supply"))
    def test_leftovers_carry_over(self): self.assertEqual(self.out([(1,0,"a",3,10,1),(1,20,"a",3,10,1)])[(1,"a",20)], 60)
    def test_gap_restarts_clock(self): self.assertEqual(self.out([(1,0,"a",3,10,1),(1,50,"a",3,10,1)])[(1,"a",50)], 80)
    def test_two_lines_same_day_are_one_fill(self): self.assertEqual(self.out([(1,0,"a",1,10,1),(1,0,"a",2,10,1)]), {(1,"a",0): 30})
    def test_two_a_day_halves_supply(self): self.assertEqual(self.out([(1,0,"a",3,10,2)])[(1,"a",0)], 15)
    def test_swap_15_to_10_runs_out_ten_days_early(self):
        self.assertEqual(self.out([(1,0,"a",2,15,1)])[(1,"a",0)] - self.out([(1,0,"a",2,10,1)])[(1,"a",0)], 10)
    def test_against_counting_by_hand(self):
        rng = random.Random(7)
        for case in range(1500):
            days = sorted(rng.sample(range(200), rng.randint(1, 7)))
            orders = [(d, rng.randint(1, 6), rng.choice((10, 14, 15))) for d in days]
            sql = self.out([(1, d, "a", s, p, 1) for d, s, p in orders])[(1, "a", days[-1])]
            self.assertEqual(sql, count_by_hand([(d, s * p) for d, s, p in orders]), orders)

class Status(unittest.TestCase):
    def st(self, rows, today): return {r[0]: r[4] for r in status(load(rows), today)}
    def test_each_status(self):
        rows = [(1,0,"a",6,10,1)]
        self.assertEqual([self.st(rows, d)[1] for d in (30, 53, 54, 60, 61, 74, 75)],
                         ["has tablets", "has tablets", "remind now", "remind now", "ran out, call", "ran out, call", "lapsed"])
    def test_one_stopped_medicine_is_not_a_lapsed_patient(self):
        self.assertEqual(self.st([(1,0,"a",1,10,1),(1,0,"b",9,10,1)], 60)[1], "ran out, call")
    def test_future_orders_are_not_used(self):
        self.assertEqual(self.st([(1,0,"a",1,10,1),(1,90,"a",9,10,1)], 60)[1], "lapsed")
    def test_score(self):
        s = score({1,2,3,4}, {1,9}, {1,2,3,4,5,9})
        self.assertEqual((s["called_lapsed"], s["wrongly_called"], s["found"]), (4, .25, .75))

class Experiment(unittest.TestCase):
    def test_known_value(self): self.assertAlmostEqual(per_arm(.5, .02), 9807, delta=5)
    def test_smaller_lift_needs_more(self): self.assertGreater(per_arm(.5, .01), 3.9 * per_arm(.5, .02))
if __name__ == "__main__": unittest.main()
