"""Synthetic rent-pay world for testing fraud signals.

Nothing here is CRED data. Honest behaviour and attacks are my assumptions,
written down so anyone can change them. Two worlds:
  v1: attackers who don't know what is being checked
  v2: the same attackers after the first rules go live (they adapt)
The point is to see which signals survive the adaptation.
"""
import numpy as np, pandas as pd, sys, os

CITIES = ["Bengaluru", "Mumbai", "Delhi NCR", "Hyderabad", "Pune", "Chennai", "Kolkata", "Ahmedabad", "Jaipur", "Lucknow"]
CITY_W = np.array([22, 18, 18, 11, 9, 8, 5, 4, 3, 2], float); CITY_W /= CITY_W.sum()
RENT_MED = dict(zip(CITIES, [26000, 32000, 24000, 20000, 18000, 17000, 14000, 13000, 12000, 11000]))
BANKS = ["HDFC", "ICICI", "SBI", "Axis", "Kotak", "IndusInd", "AU", "IDFC", "RBL", "YES"]
DAYS = 180

def world(seed, version):
    r = np.random.default_rng(seed)
    T, L, P, C = [], [], [], []          # tenants, landlords, payments, cards
    ids = {"t": 0, "l": 0, "c": 0, "d": 0, "ip": 0, "ag": 0, "acct": 0}
    def nid(k):
        ids[k] += 1; return f"{k}{ids[k]:06d}"
    branches = [f"{b}{i:04d}" for b in BANKS for i in range(400)]
    carrier_ips = [f"cgnat{i:03d}" for i in range(300)]                 # mobile networks put thousands of people behind one address
    managers = [(nid("d"), nid("ip")) for _ in range(150)]              # honest property managers onboarding owners from one phone

    def new_tenant(city, kind, device=None, ip=None):
        t = dict(tenant_id=nid("t"), city=city, kind=kind, device_id=device or nid("d"),
                 ip_block=ip or nid("ip"), joined_day=int(r.integers(-400, 120)))
        T.append(t); return t
    def new_card(t, day_added, holder_match=None):
        if holder_match is None: holder_match = r.random() > .03       # some honest people pay with a spouse's card
        c = dict(card_id=nid("c"), tenant_id=t["tenant_id"], bank=r.choice(BANKS), added_day=day_added,
                 holder_name_match=holder_match); C.append(c); return c
    def new_landlord(city, kind, onboard_day, device=None, ip=None, agreement=None, branch=None, template="std"):
        l = dict(landlord_id=nid("l"), city=city, kind=kind, onboard_day=onboard_day,
                 onboard_device=device or nid("d"), onboard_ip=ip or nid("ip"),
                 agreement_hash=agreement or nid("ag"),
                 agreement_template=template if template != "std" else f"public{int(r.integers(0, 40)):02d}",
                 payout_branch=branch or r.choice(branches), payout_acct=nid("acct"))
        L.append(l); return l
    def pay(t, l, card, day, amount, label, device=None, ip=None):
        if 0 <= day < DAYS:
            P.append(dict(tenant_id=t["tenant_id"], landlord_id=l["landlord_id"], card_id=card["card_id"],
                          day=int(day), amount=int(round(amount)), device_id=device or t["device_id"],
                          ip_block=ip or t["ip_block"], label=label))

    # ---------------- honest tenants ----------------
    n_honest = 30000
    pg_owners = {}
    for _ in range(n_honest):
        city = r.choice(CITIES, p=CITY_W)
        t = new_tenant(city, "honest")
        start = int(r.integers(0, 60)) if r.random() < .35 else 0       # some join rent-pay later
        cards = [new_card(t, int(r.integers(-600, 0))) for _ in range(r.choice([1, 2, 3], p=[.5, .35, .15]))]
        if start > 0 and r.random() < .3:                              # added a card the day they started paying rent
            cards.insert(0, new_card(t, start - int(r.integers(0, 2))))
        if r.random() < .12:                                            # PG / building owner with many tenants
            key = (city, int(r.integers(0, 40)))
            if key not in pg_owners:
                pg_owners[key] = new_landlord(city, "honest_pg", start - int(r.integers(0, 60)), template=f"pg{int(r.integers(0, 10))}")
            l = pg_owners[key]; rent = RENT_MED[city] * r.uniform(.35, .6)
        else:
            helped = r.random() < .3                                    # tenant onboards an older landlord from own phone
            u = r.random()
            if helped:
                dev, ip = t["device_id"], t["ip_block"]
            elif u < .05:                                               # a property manager onboards this owner
                dev, ip = managers[int(r.integers(0, len(managers)))]
            elif u < .30:
                dev, ip = None, carrier_ips[int(r.integers(0, len(carrier_ips)))]
            else:
                dev, ip = None, None
            l = new_landlord(city, "honest", start - int(r.integers(0, 5)), device=dev, ip=ip)
            rent = RENT_MED[city] * np.exp(r.normal(0, .35))
            if r.random() < .25: rent = round(rent, -3)                 # plenty of honest rents are round
        dom = int(r.integers(1, 8))
        for m in range(6):
            day = m * 30 + dom + int(r.integers(-2, 3)) - 1
            if day < start: continue
            if r.random() < .06: continue                               # skipped month / paid elsewhere
            card = cards[0] if r.random() < .8 else cards[int(r.integers(0, len(cards)))]
            pay(t, l, card, day, rent, "honest")
            if r.random() < .05: pay(t, l, card, day + int(r.integers(0, 3)), rent * r.uniform(.05, .2), "honest")  # maintenance
        if r.random() < .03 and len(cards) < 4:                          # new card, used normally later
            nc = new_card(t, int(r.integers(30, 150))); pay(t, l, nc, nc["added_day"] + int(r.integers(1, 20)), rent, "honest")

    # ---------------- A1: self-landlord cash-out ----------------
    for _ in range(450 if version == "v1" else 450):
        city = r.choice(CITIES, p=CITY_W)
        t = new_tenant(city, "a1")
        card = new_card(t, int(r.integers(-600, 0)))
        same_dev = r.random() < (.8 if version == "v1" else .25)        # v2: relative onboards on own phone
        l = new_landlord(city, "a1", int(r.integers(0, 120)), device=t["device_id"] if same_dev else None,
                         ip=t["ip_block"] if r.random() < .7 else None)
        for m in range(6):
            if version == "v1":
                for _k in range(int(r.integers(1, 4))):                 # several payments a month, big round sums
                    pay(t, l, card, l["onboard_day"] + m * 30 + int(r.integers(0, 28)), round(r.uniform(40000, 150000), -4), "a1")
            else:                                                       # v2: one 'rent' a month, non-round, but far above local rent
                pay(t, l, card, l["onboard_day"] + m * 30 + int(r.integers(0, 6)), RENT_MED[city] * r.uniform(2.5, 5) + r.integers(1, 999), "a1")

    # ---------------- A2: cash-out broker with mule landlords ----------------
    n_brokers = 12
    for b in range(n_brokers):
        dev_pool = [nid("d") for _ in range(3 if version == "v1" else 9)]
        ip_pool = [nid("ip") for _ in range(2 if version == "v1" else 6)]
        tmpl = f"broker{b}"
        home_branches = r.choice(branches, size=4, replace=False)
        n_mules = int(r.integers(6, 12)) if version == "v1" else int(r.integers(25, 45))
        burst = int(r.integers(0, 100))
        mules = []
        for _ in range(n_mules):
            od = burst + int(r.integers(0, 5)) if version == "v1" else int(r.integers(0, 150))   # v2: spread out
            mules.append(new_landlord(r.choice(CITIES, p=CITY_W), "a2", od, device=r.choice(dev_pool), ip=r.choice(ip_pool),
                                      template=tmpl, branch=r.choice(home_branches)))
        n_cust = int(r.integers(40, 90))
        for _ in range(n_cust):
            t = new_tenant(r.choice(CITIES, p=CITY_W), "a2")
            card = new_card(t, int(r.integers(-600, 0)))
            mule = mules[int(r.integers(0, len(mules)))]
            amt0 = r.uniform(30000, 120000)
            for m in range(6):
                day = max(mule["onboard_day"], 0) + m * 30 + int(r.integers(0, 10))
                if version == "v1":
                    pay(t, mule, card, day, round(amt0, -3), "a2")
                    if r.random() < .5: pay(t, mule, card, day + int(r.integers(1, 15)), round(r.uniform(20000, 80000), -3), "a2")
                else:
                    if r.random() < .3: mule = mules[int(r.integers(0, len(mules)))]   # rotate mules
                    pay(t, mule, card, day, amt0 * r.uniform(.97, 1.03), "a2")

    # ---------------- A3: stolen card details paid to a fake landlord ----------------
    for _ in range(25):
        city = r.choice(CITIES, p=CITY_W)
        fdev, fip = nid("d"), nid("ip")
        land = new_landlord(city, "a3", int(r.integers(0, 170)), device=fdev, ip=fip)
        for _k in range(int(r.integers(1, 3)) if version == "v1" else 4):   # fraudster's own tenant accounts
            t = new_tenant(city, "a3", device=fdev if version == "v1" else None, ip=fip)
            for _v in range(int(r.integers(3, 10))):                    # one victim card each
                if version == "v1":
                    day = land["onboard_day"] + int(r.integers(0, 12)); c = new_card(t, day, holder_match=False)
                    pay(t, land, c, day + (0 if r.random() < .7 else 1), r.uniform(25000, 95000), "a3")
                else:                                                   # v2: let the landlord age 2-3 weeks, sit on each card a few days, smaller sums
                    day = land["onboard_day"] + int(r.integers(15, 30)); c = new_card(t, day - int(r.integers(2, 6)), holder_match=False)
                    pay(t, land, c, day, r.uniform(9000, 24000), "a3")

    T, L, P, C = map(pd.DataFrame, (T, L, P, C))
    P["payment_id"] = [f"p{i:07d}" for i in range(len(P))]
    # chargebacks arrive late: only stolen-card payments, 25-60 days after
    P["chargeback_day"] = np.where(P.label == "a3", P.day + r.integers(25, 61, len(P)), -1)
    return T, L, P, C

if __name__ == "__main__":
    out = sys.argv[1] if len(sys.argv) > 1 else "data"
    os.makedirs(out, exist_ok=True)
    for seed, v in [(7, "v1"), (11, "v2")]:
        T, L, P, C = world(seed, v)
        for name, df in [("tenants", T), ("landlords", L), ("payments", P), ("cards", C)]:
            df.to_csv(f"{out}/{v}_{name}.csv", index=False)
        print(v, "tenants", len(T), "landlords", len(L), "payments", len(P), "fraud landlords",
              int((L.kind.isin(["a1", "a2", "a3"])).sum()), "fraud payments", int((P.label != "honest").sum()))
