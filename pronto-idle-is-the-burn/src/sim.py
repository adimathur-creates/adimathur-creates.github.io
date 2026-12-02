"""One Pronto-style micromarket hub, one day at a time.

Everything about demand and pay is an assumption, set in ASSUME and shown on the page.
Public anchors: Pros paid per 4-hour shift; about Rs 22,000 a month for 8 hours x 30 days
(so about Rs 92/hour); 70-80% of demand within 500 m of the hub; Rs 200-300 per order.
"""
import math
import numpy as np
from scipy.optimize import milp, LinearConstraint, Bounds

OPEN, CLOSE = 6 * 60, 24 * 60            # orders 06:00-22:00; late shifts may run to midnight
HOURS = list(range(6, 22))
SHIFT_MIN = 240                           # 4-hour shift blocks
STARTS = list(range(6, 21))               # a shift may start 06:00 ... 20:00

ASSUME = dict(
    orders_per_day=350,                   # all order types, one micromarket hub
    share_instant=0.55, share_scheduled=0.15, share_recurring=0.30,
    pay_per_hour=95,                      # Rs; ~Rs 22,000 / (8h x 30d) rounded up
    price_per_hour=250,                   # Rs the customer pays per hour of service
    flex_discount=20,                     # Rs off for a flexible window
    flex_take_scheduled=0.40,             # share of one-off scheduled who take a 3-hour window
    flex_take_instant_peak=0.20,          # share of peak-hour instant who take "within 60 min"
    target_on_time=0.90,                  # instant orders that must start within 10 min
)
DUR = ([30, 60, 90], [0.40, 0.45, 0.15])  # minutes of service

# Relative hourly shape (06..21). Morning and evening peaks.
INSTANT_SHAPE = np.array([2, 6, 9, 10, 9, 7, 5, 4, 3, 3, 4, 6, 8, 8, 6, 3], float)
SCHED_SHAPE = np.array([3, 6, 8, 8, 7, 6, 5, 4, 4, 4, 5, 6, 6, 5, 3, 2], float)
RECUR_SHAPE = np.array([6, 10, 10, 8, 5, 3, 2, 1, 1, 1, 2, 3, 3, 2, 1, 0], float)
PEAK = {8, 9, 10, 17, 18, 19}


def hourly(total, shape):
    return total * shape / shape.sum()


def travel(rng):
    # 75% of homes within 500 m (2-3 min); the rest 4-8 min
    return int(rng.integers(2, 4)) if rng.random() < 0.75 else int(rng.integers(4, 9))


def make_day(rng, scale=1.0, A=ASSUME, flex=False):
    """Return orders as dicts: kind, t (wanted start), dur, trav, latest (for flexible)."""
    n = A["orders_per_day"] * scale
    out = []
    for kind, share, shape in (("instant", A["share_instant"], INSTANT_SHAPE),
                               ("scheduled", A["share_scheduled"], SCHED_SHAPE),
                               ("recurring", A["share_recurring"], RECUR_SHAPE)):
        lam = hourly(n * share, shape)
        for i, h in enumerate(HOURS):
            for _ in range(rng.poisson(lam[i])):
                t = h * 60 + int(rng.integers(0, 60))
                if kind != "instant":
                    t = h * 60 + 30 * int(rng.integers(0, 2))   # slots on the half hour
                d = int(rng.choice(DUR[0], p=DUR[1]))
                o = dict(kind=kind, t=t, dur=d, trav=travel(rng), flex=False, latest=t)
                if flex and kind == "scheduled" and rng.random() < A["flex_take_scheduled"]:
                    o.update(flex=True, latest=min(t + 180, 22 * 60))
                if flex and kind == "instant" and h in PEAK and rng.random() < A["flex_take_instant_peak"]:
                    o.update(flex=True, latest=min(t + 120, 22 * 60))
                out.append(o)
    return out


_inst = hourly(ASSUME["orders_per_day"] * ASSUME["share_instant"], INSTANT_SHAPE)
RESERVE = [int(math.ceil(x / 60 * 10)) for x in _inst]
_all = (_inst + hourly(ASSUME["orders_per_day"] * ASSUME["share_scheduled"], SCHED_SHAPE)
        + hourly(ASSUME["orders_per_day"] * ASSUME["share_recurring"], RECUR_SHAPE))
EXPECTED_BUSY = _all * (float(np.dot([30, 60, 90], [0.40, 0.45, 0.15])) + 3.5) / 60


def accept_prob(eta):
    if eta <= 10: return 1.0
    if eta <= 15: return 0.85
    if eta <= 20: return 0.70
    if eta <= 30: return 0.50
    return 0.0


def simulate(roster, orders, rng, honest_eta=False, busy_log=False):
    """roster: list of shift start hours (one entry per 4-hour shift).

    Minute-by-minute dispatch. Fixed-time orders (instant, scheduled, recurring) go to the
    Pro who can start soonest. Flexible orders wait in a queue and go to any Pro who would
    otherwise sit idle, before their latest start.
    """
    starts = np.array([s * 60 for s in roster]); ends = starts + SHIFT_MIN
    free = starts.copy().astype(float)
    busy = 0.0
    # Flexible orders: at booking, the platform picks the start inside the customer's window,
    # in the hour where the roster has the most spare Pros over expected load.
    cov = np.array([((starts <= h * 60) & (ends > h * 60)).sum() for h in HOURS], float)
    spare = cov - EXPECTED_BUSY
    orders = [dict(o) for o in orders]
    for o in orders:
        if o["flex"]:
            hs = [h for h in HOURS if o["t"] // 60 <= h <= o["latest"] // 60]
            h = max(hs, key=lambda h: spare[h - 6])
            spare[h - 6] -= (o["dur"] + o["trav"]) / 60
            o["t"] = max(o["t"], h * 60 + int(rng.integers(0, 45)))
            o["kind"] = "flexible"
    fixed = sorted(orders, key=lambda o: o["t"])
    flexq = []
    res = dict(instant=0, instant_on_time=0, instant_late=0, lost=0, served=0,
               sched=0, sched_on_time=0, flex=0, flex_on_time=0, shown_over_10=0,
               service_min=0, flex_served=0)
    bad = np.zeros(len(HOURS))
    bh = np.zeros(len(HOURS))

    def log_busy(a, b):
        if busy_log:
            for m in range(int(a), int(b)):
                if OPEN <= m < OPEN + 60 * len(HOURS):
                    bh[(m - OPEN) // 60] += 1
    fi = 0; pending = []

    def best(t, dur, trav):
        st = np.maximum(free, t) + trav
        ok = (starts <= st - trav) & (st + dur <= ends + 15)
        if not ok.any():
            return None, None
        st = np.where(ok, st, np.inf); j = int(np.argmin(st)); return j, st[j]

    for minute in range(OPEN, CLOSE + 1):
        # fixed-time orders whose wanted start is now
        while fi < len(fixed) and fixed[fi]["t"] <= minute:
            o = fixed[fi]; fi += 1
            j, st = best(o["t"], o["dur"], o["trav"])
            wait = None if j is None else st - o["t"]
            if o["kind"] == "instant":
                res["instant"] += 1
                if wait is None or wait > 30:
                    res["lost"] += 1; bad[o["t"] // 60 - 6] += 1; continue
                if honest_eta and wait > 10:
                    res["shown_over_10"] += 1
                    if rng.random() > accept_prob(wait):
                        res["lost"] += 1; continue
                elif wait > 10:
                    res["instant_late"] += 1      # a broken 10-minute promise
                if wait > 10:
                    bad[o["t"] // 60 - 6] += 1
                res["instant_on_time"] += wait <= 10
            elif o["kind"] == "flexible":
                res["flex"] += 1
                if wait is None:
                    res["lost"] += 1; continue
                res["flex_on_time"] += wait <= 15; res["flex_served"] += 1
            else:
                res["sched"] += 1
                if wait is None:
                    res["lost"] += 1; continue
                res["sched_on_time"] += wait <= 10
            log_busy(st - o["trav"], st + o["dur"])
            free[j] = st + o["dur"]; busy += o["dur"] + o["trav"]; res["served"] += 1; res["service_min"] += o["dur"]
        # flexible orders become available at their wanted time
        while flexq and flexq[0]["t"] <= minute:
            pending.append(flexq.pop(0))
        if pending:
            pending.sort(key=lambda o: o["latest"])
            idle = [j for j in range(len(free)) if free[j] <= minute and starts[j] <= minute < ends[j]]
            # keep back enough idle Pros for the instant orders expected in the next 10 minutes
            idle = idle[RESERVE[min(minute // 60 - 6, len(RESERVE) - 1)]:]
            keep = []
            for o in pending:
                fit = [j for j in idle if minute + o["trav"] + o["dur"] <= ends[j] + 15]
                if fit:
                    j = fit[0]; idle.remove(j)
                    free[j] = minute + o["trav"] + o["dur"]; busy += o["dur"] + o["trav"]
                    res["flex"] += 1; res["served"] += 1; res["flex_on_time"] += 1
                    res["service_min"] += o["dur"]; res["flex_served"] += 1
                elif minute >= o["latest"]:
                    # window closing: dispatch to whoever can start soonest
                    j, st = best(minute, o["dur"], o["trav"])
                    res["flex"] += 1
                    if j is None:
                        res["lost"] += 1
                    else:
                        free[j] = st + o["dur"]; busy += o["dur"] + o["trav"]; res["served"] += 1
                        res["flex_on_time"] += st - minute <= 15
                        res["service_min"] += o["dur"]; res["flex_served"] += 1
                else:
                    keep.append(o)
            pending = keep
    res["shift_hours"] = len(roster) * SHIFT_MIN / 60
    res["busy_hours"] = busy / 60
    res["bad_by_hour"] = bad
    if busy_log:
        res["busy_by_hour"] = bh
    return res


def summarise(rs, A=ASSUME, flex=False):
    s = {k: sum(r[k] for r in rs) for k in rs[0] if k not in ("bad_by_hour", "busy_by_hour")}
    n = len(rs)
    pay = s["shift_hours"] * A["pay_per_hour"]
    disc = s["flex_served"] * A["flex_discount"] if flex else 0
    revenue = s["service_min"] / 60 * A["price_per_hour"] - disc
    return dict(
        shifts_per_day=s["shift_hours"] / 4 / n,
        paid_hours_per_day=s["shift_hours"] / n,
        idle_share=1 - s["busy_hours"] / s["shift_hours"],
        orders_per_paid_hour=s["served"] / s["shift_hours"],
        instant_on_time=s["instant_on_time"] / max(1, s["instant"]),
        broken_promises=s["instant_late"] / max(1, s["instant"]),
        lost_share=s["lost"] / max(1, s["instant"] + s["sched"] + s["flex"]),
        sched_on_time=s["sched_on_time"] / max(1, s["sched"]),
        pay_per_order=(pay + disc) / max(1, s["served"]),
        idle_pay_per_day=(s["shift_hours"] - s["busy_hours"]) * A["pay_per_hour"] / n,
        served_per_day=s["served"] / n,
        flex_per_day=s["flex_served"] / n,
        revenue_per_day=revenue / n,
        margin_per_day=(revenue - pay) / n,
        margin_per_order=(revenue - pay) / max(1, s["served"]),
    )


# ---------- roster planning ----------

def erlang_c_wait_ok(c, lam, mu, t):
    """P(wait <= t) for M/M/c with arrival lam/min, service rate mu/min per server."""
    a = lam / mu
    if c <= a:
        return 0.0
    s = sum(a ** k / math.factorial(k) for k in range(c))
    top = a ** c / math.factorial(c) * c / (c - a)
    pw = top / (s + top)
    return 1 - pw * math.exp(-(c * mu - lam) * t)


def hourly_need(A=ASSUME, flex=False, target=None, extra=None):
    """Pros needed on shift each hour, from expected load (Erlang C, 10-min target)."""
    target = target or A["target_on_time"]
    n = A["orders_per_day"]
    mean_d = float(np.dot(*DUR)) + 3.5
    load = (hourly(n * A["share_instant"], INSTANT_SHAPE) + hourly(n * A["share_scheduled"], SCHED_SHAPE)
            + hourly(n * A["share_recurring"], RECUR_SHAPE))
    if flex:
        # flexible orders leave their peak hour and fill the quietest hours
        inst = hourly(n * A["share_instant"], INSTANT_SHAPE)
        sch = hourly(n * A["share_scheduled"], SCHED_SHAPE)
        moved = np.zeros(len(HOURS))
        for i, h in enumerate(HOURS):
            m = sch[i] * A["flex_take_scheduled"] + (inst[i] * A["flex_take_instant_peak"] if h in PEAK else 0)
            moved[i] = m
        load = load - moved
        spare = moved.sum()
        trough = np.argsort(load)[:6]
        load[trough] += spare / len(trough)
    need = []
    for i in range(len(HOURS)):
        lam = load[i] / 60; mu = 1 / mean_d
        c = max(1, math.ceil(lam / mu))
        while erlang_c_wait_ok(c, lam, mu, 10 - 3.5) < target:
            c += 1
        need.append(c)
    need = np.array(need)
    if extra is not None:
        need = need + extra
    return need


def cover(need):
    """Fewest 4-hour shifts so that every hour has at least need[h] Pros on shift."""
    S, H = len(STARTS), len(HOURS)
    M = np.zeros((H, S))
    for j, s in enumerate(STARTS):
        for i, h in enumerate(HOURS):
            if s <= h < s + 4:
                M[i, j] = 1
    r = milp(c=np.ones(S), constraints=LinearConstraint(M, need, np.inf),
             integrality=np.ones(S), bounds=Bounds(0, np.inf))
    x = np.round(r.x).astype(int)
    return [s for j, s in enumerate(STARTS) for _ in range(x[j])]


def run_policy(policy, roster, days=30, seed=1, scale=1.0, noise=0.0, A=ASSUME, detail=False):
    rng = np.random.default_rng(seed)
    flex = policy in ("flex", "flex_honest")
    honest = policy in ("honest", "flex_honest")
    rs = []
    for _ in range(days):
        sc = scale * (1 + noise * rng.standard_normal()) if noise else scale
        rs.append(simulate(roster, make_day(rng, sc, A, flex), rng, honest_eta=honest))
    m = summarise(rs, A, flex)
    if detail:
        return m, sum(r["bad_by_hour"] for r in rs)
    return m


def plan(policy, A=ASSUME, seed=1, days=20, target=None, start_need=None, return_need=False):
    """Roster for a policy, searched at the level of shifts.

    1. Start from Erlang staffing per hour, covered with the fewest 4-hour shifts.
    2. While instant on-time is below target, add the one shift (from a few candidate start hours
       around the worst hour) that helps most.
    3. Then remove shifts one at a time while the target still holds.
    The same tuning days are reused for every candidate, so candidates are compared fairly.
    """
    target = target or A["target_on_time"]
    flex = policy in ("flex", "flex_honest")
    sim_pol = "flex" if flex else "peak"
    rng = np.random.default_rng(seed)
    tune_days = [make_day(rng, 1.0, A, flex) for _ in range(days)]

    def score(roster):
        r2 = np.random.default_rng(seed + 1)
        rs = [simulate(roster, d, r2) for d in tune_days]
        return summarise(rs, A, flex)["instant_on_time"], sum(r["bad_by_hour"] for r in rs)

    need = np.array(start_need if start_need is not None else hourly_need(A, False, target=target))
    roster = cover(need)
    on, bad = score(roster)
    for _ in range(120):
        if on >= target:
            break
        worst = HOURS[int(np.argmax(bad))]
        cands = [s for s in STARTS if worst - 3 <= s <= worst]
        best = max(((score(sorted(roster + [c])), c) for c in cands), key=lambda x: x[0][0])
        roster = sorted(roster + [best[1]]); on, bad = best[0]
    while True:
        best = None
        for s_ in sorted(set(roster)):
            r2 = list(roster); r2.remove(s_)
            o2, b2 = score(r2)
            if o2 >= target and (best is None or o2 > best[0]):
                best = (o2, b2, r2)
        if best is None:
            break
        on, bad, roster = best
    if return_need:
        cov = np.array([sum(1 for s in roster if s <= h < s + 4) for h in HOURS])
        return roster, cov
    return roster
