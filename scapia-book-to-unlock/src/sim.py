"""Who keeps lounge access under Scapia's ₹20,000 rule, and is there a rule that spends the same
lounge budget on the members who bring the most travel business?

Public facts used (sources on the page):
  - from 27 Feb 2026: domestic lounge access needs ₹20,000+ spent in the previous billing cycle (was ₹10,000);
    utility and insurance spends no longer earn coins or help reach the bar
  - coins: 10% on Visa spends, 20% on travel booked in the Scapia app; 5 coins = ₹1
  - banks pay roughly ₹600-1,200 per domestic lounge visit
Everything about member behaviour is MY ASSUMPTION, in the PERSONAS table below.
"""
import numpy as np

MONTHS = 12
VISIT_COST = 900          # ₹ per domestic lounge visit, midpoint of the public ₹600-1,200 range

# share of members, median everyday card spend a month (excl. utilities), utilities a month, trips a year,
# share of trips whose flights are booked on the Scapia app, card spend a trip (flights + on-trip), flights paid by employer
PERSONAS = {
    "steady_high":   dict(share=.12, base=45000, util=4000, trips=2,  scapia=.20, trip=22000, corp=0),
    "steady_mid":    dict(share=.22, base=16000, util=3000, trips=2,  scapia=.20, trip=15000, corp=0),
    "lumpy_traveller": dict(share=.16, base=9000, util=3000, trips=6, scapia=.45, trip=32000, corp=0),
    "scapia_native": dict(share=.10, base=7000,  util=2000, trips=5,  scapia=.85, trip=28000, corp=0),
    "low_spend":     dict(share=.22, base=4000,  util=2000, trips=1,  scapia=.20, trip=10000, corp=0),
    "bill_payer":    dict(share=.08, base=5000,  util=9000, trips=2,  scapia=.20, trip=12000, corp=0),
    "work_flyer":    dict(share=.10, base=8000,  util=2000, trips=1,  scapia=.10, trip=12000, corp=14),
}
LABEL = {"steady_high": "High everyday spenders", "steady_mid": "Mid everyday spenders", "lumpy_traveller": "Frequent leisure travellers",
         "scapia_native": "Book-on-Scapia travellers", "low_spend": "Low spenders", "bill_payer": "Bill payers", "work_flyer": "Work flyers (employer pays tickets)"}

def members(n=20000, seed=1):
    r = np.random.default_rng(seed)
    kinds = r.choice(list(PERSONAS), size=n, p=[p["share"] for p in PERSONAS.values()])
    M = []
    for i, k in enumerate(kinds):
        p = PERSONAS[k]
        base = p["base"] * np.exp(r.normal(0, .45, MONTHS)) * np.exp(r.normal(0, .3))      # person level + month noise
        util = np.full(MONTHS, p["util"] * np.exp(r.normal(0, .25)))
        trip_spend = np.zeros(MONTHS); booking_prev = np.zeros(MONTHS)   # flight booking lands the month before, sometimes
        trips = []                                                       # (month, booked_on_scapia, booking_amount, visits, paid_on_card)
        n_trips = r.poisson(p["trips"])
        for _ in range(n_trips):
            m = int(r.integers(0, MONTHS)); amt = p["trip"] * np.exp(r.normal(0, .4))
            on_scapia = r.random() < p["scapia"]; flight = .45 * amt
            when = m - 1 if (r.random() < .55 and m > 0) else m
            trip_spend[when] += flight; trip_spend[m] += amt - flight
            trips.append((m, on_scapia, flight if on_scapia else 0.0, r.binomial(2, .6), True))
        for _ in range(r.poisson(p["corp"])):                            # work trips: no card spend, lounge visits only
            trips.append((int(r.integers(0, MONTHS)), False, 0.0, r.binomial(2, .8), False))
        M.append(dict(id=i, kind=k, base=base, util=util, trip_spend=trip_spend, trips=trips))
    return M

def eligible(m, rule_util):
    return m["base"] + m["trip_spend"] + (m["util"] if rule_util else 0)

RULES = {
    "old_10k":      "Old rule: ₹10,000 last cycle, bills count",
    "new_20k":      "Current rule: ₹20,000 last cycle, bills don't count",
    "trailing_60k": "₹60,000 over the last 3 cycles",
    "book_unlock":  "Current rule, or the trip's flight was booked on Scapia",
    "booking_2x":   "Current rule, Scapia bookings count double",
    "book_unlock_flat": "Booking on Scapia unlocks the trip; spend bar raised so cost stays flat",
}
FLAT_BAR = 20000   # set by run.py to the bar that keeps book_unlock_flat at the current rule's cost

def qualifies(m, month, rule, trip_on_scapia):
    if month == 0: return False                                          # no previous cycle in the window
    if isinstance(rule, tuple):                                          # ("custom", bar, bills_count, booking_unlocks)
        _, bar, bills, unlock = rule
        return eligible(m, bills)[month - 1] >= bar or (unlock and trip_on_scapia)
    if rule == "old_10k":   return eligible(m, True)[month - 1] >= 10000
    e = eligible(m, False)
    if rule == "new_20k":   return e[month - 1] >= 20000
    if rule == "trailing_60k": return e[max(0, month - 3):month].sum() >= 60000
    if rule == "book_unlock":  return e[month - 1] >= 20000 or trip_on_scapia
    if rule == "book_unlock_flat": return e[month - 1] >= FLAT_BAR or trip_on_scapia
    if rule == "booking_2x":
        bonus = sum(t[2] for t in m["trips"] if t[1] and (t[0] - 1 == month - 1 or t[0] == month - 1))  # Scapia flight spend in last cycle
        return e[month - 1] + bonus >= 20000
    raise ValueError(rule)

def evaluate(M, rule):
    out = {k: dict(members=0, travelled=0, got_lounge=0, visits=0, scapia_gmv=0.0, scapia_trips=0, scapia_trips_lounge=0) for k in PERSONAS}
    for m in M:
        o = out[m["kind"]]; o["members"] += 1
        flew = [t for t in m["trips"] if t[0] > 0]
        if flew: o["travelled"] += 1
        got = False
        for (mo, on_s, gmv, visits, paid) in flew:
            ok = qualifies(m, mo, rule, on_s)
            if on_s: o["scapia_trips"] += 1; o["scapia_gmv"] += gmv
            if ok:
                o["visits"] += visits; got = got or visits > 0
                if on_s: o["scapia_trips_lounge"] += 1
        o["got_lounge"] += got
    tot = dict(visits=sum(o["visits"] for o in out.values()))
    tot["cost"] = tot["visits"] * VISIT_COST
    tot["work_flyer_share"] = out["work_flyer"]["visits"] / max(tot["visits"], 1)
    st = sum(o["scapia_trips"] for o in out.values()); stl = sum(o["scapia_trips_lounge"] for o in out.values())
    tot["scapia_trips_with_lounge"] = stl / max(st, 1)
    gm = sum(o["scapia_gmv"] for o in out.values())
    tot["scapia_gmv"] = gm
    tot["travellers_with_lounge"] = sum(o["got_lounge"] for o in out.values()) / max(sum(o["travelled"] for o in out.values()), 1)
    return dict(rule=str(rule), label=RULES.get(rule, str(rule)) if not isinstance(rule, tuple) else str(rule), total=tot, by_persona=out)
