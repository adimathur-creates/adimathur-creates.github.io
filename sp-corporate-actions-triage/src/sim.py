"""Corporate actions conflict triage: a small, fully assumed simulation.

One working day of corporate action announcements arrives from three sources
(an exchange/CSD feed and two vendor feeds). Where the sources disagree on a
field, an analyst has to resolve the conflict before the golden record can be
published. We compare two ways of working the conflict queue:

  FIFO    every conflict, in the order it arrived
  TRIAGE  formatting-only conflicts are auto-resolved by normalisation rules
          (with a 10% audit sample), the rest are worked by a risk score:
          field criticality x urgency x client holdings

Every rate below is an assumption, kept in one place (ASSUMPTIONS) so anyone
can change it. Standard library only.
"""
import heapq
import random

ASSUMPTIONS = {
    "events": 600,                 # announcements in one working day
    "day_start_h": 8, "day_end_h": 18,
    "event_mix": {                 # share of events by type
        "Cash dividend": 0.44, "Optional dividend": 0.06, "Interest payment": 0.10,
        "Stock split": 0.06, "Bonus issue": 0.06, "Name/identifier change": 0.10,
        "Merger": 0.06, "Rights issue": 0.06, "Tender offer": 0.06,
    },
    "voluntary_types": ["Optional dividend", "Rights issue", "Tender offer"],
    "p_any_conflict": 0.45,        # share of events where sources disagree on something
    "conflict_kind_mix": {"formatting": 0.55, "critical": 0.30, "non_critical": 0.15},
    "minutes": {"formatting": 2, "critical": 8, "non_critical": 4, "audit": 1},
    "audit_share": 0.10,           # share of auto-resolved conflicts a person still checks
    "analysts": 3,
    "sla_h": {"critical_voluntary": 2, "critical_mandatory": 4, "other": 8},
    "deadline_h_range": (3, 72),   # election deadline, hours after the announcement
    "burst_share": 0.0,            # share of announcements arriving in two bursts (9-10am, 5-6pm)
}

PEAK_DAY = dict(ASSUMPTIONS, events=1200, burst_share=0.45)   # e.g. results/dividend season

CRITICAL_FIELDS = ["Rate / ratio", "Ex-date", "Record date", "Pay date", "Election deadline", "Options offered"]
NON_CRITICAL_FIELDS = ["Narrative text", "Issuer name spelling"]
FORMAT_EXAMPLES = {
    "Ex-date": ("2026-12-14", "14/12/2026"),
    "Pay date": ("2026-12-21", "21-Dec-2026"),
    "Rate / ratio": ("0.50", "0.5"),
    "Currency": ("INR", "inr"),
}


def make_day(seed=7, a=ASSUMPTIONS):
    rng = random.Random(seed)
    types, weights = zip(*a["event_mix"].items())
    conflicts = []
    events = []
    for i in range(a["events"]):
        t = rng.choices(types, weights)[0]
        voluntary = t in a["voluntary_types"]
        if rng.random() < a.get("burst_share", 0):
            arrive = rng.choice([rng.uniform(9, 10), rng.uniform(17, 18)])
        else:
            arrive = rng.uniform(a["day_start_h"], a["day_end_h"])
        holdings = max(1, int(rng.lognormvariate(2.2, 1.0)))   # client positions affected
        deadline = arrive + rng.uniform(*a["deadline_h_range"]) if voluntary else None
        ev = {"id": f"E{i+1:04d}", "type": t, "voluntary": voluntary, "arrive_h": round(arrive, 3),
              "holdings": holdings, "deadline_h": round(deadline, 3) if deadline else None}
        events.append(ev)
        if rng.random() < a["p_any_conflict"]:
            n = 1 + (rng.random() < 0.25)          # some events have two conflicting fields
            for j in range(n):
                kind = rng.choices(list(a["conflict_kind_mix"]), list(a["conflict_kind_mix"].values()))[0]
                if kind == "formatting":
                    field = rng.choice(list(FORMAT_EXAMPLES))
                elif kind == "critical":
                    field = rng.choice(CRITICAL_FIELDS if voluntary else CRITICAL_FIELDS[:4])
                else:
                    field = rng.choice(NON_CRITICAL_FIELDS)
                conflicts.append({"cid": f"{ev['id']}-{j+1}", "event": ev, "kind": kind, "field": field,
                                  "arrive_h": ev["arrive_h"] + j * 0.01})
    return events, conflicts


def sla_due(c, a=ASSUMPTIONS):
    ev = c["event"]
    if c["kind"] == "critical":
        h = a["sla_h"]["critical_voluntary" if ev["voluntary"] else "critical_mandatory"]
        due = c["arrive_h"] + h
        if ev["deadline_h"] is not None:
            due = min(due, ev["deadline_h"] - 1)   # must be fixed at least an hour before the deadline
        return due
    return c["arrive_h"] + a["sla_h"]["other"]


def risk_score(c, now):
    """Higher = work it sooner. Criticality x urgency x holdings."""
    w = {"critical": 10.0, "non_critical": 1.0, "formatting": 0.5}[c["kind"]]
    if c["event"]["voluntary"] and c["kind"] == "critical":
        w *= 2
    hours_left = max(0.25, sla_due(c) - now)
    holdings = min(c["event"]["holdings"], 200)
    return w * (1 + holdings / 20) / hours_left


def simulate(conflicts, policy, analysts=None, seed=11, a=ASSUMPTIONS):
    """Discrete-event simulation of a team working the conflict queue."""
    analysts = analysts or a["analysts"]
    rng = random.Random(seed)
    work = []
    for c in conflicts:
        task = dict(c)
        if policy == "triage" and c["kind"] == "formatting":
            task["auto"] = True
            task["minutes"] = a["minutes"]["audit"] if rng.random() < a["audit_share"] else 0
        else:
            task["auto"] = False
            task["minutes"] = a["minutes"][c["kind"]]
        work.append(task)
    work.sort(key=lambda t: t["arrive_h"])

    done = []
    free_at = [a["day_start_h"]] * analysts
    pending = []          # tasks that have arrived and wait for a person
    idx = 0
    # Zero-minute auto-resolutions finish the moment they arrive.
    while idx < len(work) or pending:
        now = min(free_at)
        # move everything that has arrived by 'now' into the waiting list
        while idx < len(work) and work[idx]["arrive_h"] <= now:
            t = work[idx]; idx += 1
            if t["minutes"] == 0:
                t["finish_h"] = t["arrive_h"]; done.append(t)
            else:
                pending.append(t)
        if not pending:
            if idx < len(work):
                k = free_at.index(now); free_at[k] = work[idx]["arrive_h"]
                continue
            break
        if policy == "fifo":
            pending.sort(key=lambda t: t["arrive_h"])
            t = pending.pop(0)
        else:
            best = max(range(len(pending)), key=lambda i: risk_score(pending[i], now))
            t = pending.pop(best)
        k = free_at.index(now)
        start = max(now, t["arrive_h"])
        t["finish_h"] = start + t["minutes"] / 60
        free_at[k] = t["finish_h"]
        done.append(t)
    return done


def summarise(done, a=ASSUMPTIONS):
    crit = [t for t in done if t["kind"] == "critical"]
    crit_vol = [t for t in crit if t["event"]["voluntary"]]
    late = lambda ts: [t for t in ts if t["finish_h"] > sla_due(t) + 1e-9]
    waits_crit = sorted((t["finish_h"] - t["arrive_h"]) * 60 for t in crit)
    med = waits_crit[len(waits_crit) // 2] if waits_crit else 0
    missed_deadline = [t for t in crit_vol if t["event"]["deadline_h"] and t["finish_h"] > t["event"]["deadline_h"]]
    return {
        "conflicts": len(done),
        "critical": len(crit),
        "critical_late": len(late(crit)),
        "critical_on_time_pct": round(100 * (1 - len(late(crit)) / max(1, len(crit))), 1),
        "voluntary_critical": len(crit_vol),
        "voluntary_critical_late": len(late(crit_vol)),
        "past_election_deadline": len(missed_deadline),
        "median_critical_wait_min": round(med, 1),
        "other_late": len(late([t for t in done if t["kind"] != "critical" and t["minutes"] > 0])),
        "analyst_minutes": sum(t["minutes"] for t in done),
        "auto_resolved": sum(1 for t in done if t.get("auto")),
        "audited": sum(1 for t in done if t.get("auto") and t["minutes"] > 0),
        "last_finish_h": round(max(t["finish_h"] for t in done), 2),
    }
