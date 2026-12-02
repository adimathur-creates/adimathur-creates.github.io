"""Score recorded Bolna extraction results. Costs are assumptions, shown on the page."""
import json, re, sys
sys.path.insert(0, "data")
from calls import CALLS, GUARD_CALLS

TRUTH = {c["id"]: c["truth"] for c in CALLS + GUARD_CALLS}
NOTE = {c["id"]: c["note"] for c in CALLS + GUARD_CALLS}
RTO, LOST = 400, 300          # Rs: loaded cost of one RTO; contribution lost on a cancelled good order
REVIEW, RECALL, LINK = 15, 25, 20
DECISIONS = ["ship", "cancel", "update_address", "convert_prepaid", "call_back", "human"]


def cost(pred, truth):
    if pred == truth:
        return 0
    if pred in ("ship", "update_address"):          # the parcel goes out
        return {"cancel": RTO, "human": RTO // 2, "call_back": RTO // 2,
                "update_address": int(RTO * 0.7), "ship": 50, "convert_prepaid": 40}[truth]
    if pred == "cancel":
        return LOST // 2 if truth == "human" else LOST
    if pred == "convert_prepaid":
        return LINK
    if pred == "call_back":
        return RECALL
    return REVIEW                                     # human review


BAD_WORDS = re.compile(r"\b(customer|confirm|confirmed|change|changes|did not|didn't|wants|order|caller|provided|mentioned|no new|speaker|requested)\b", re.I)


def address_ok(text):
    """Code check before an address is written to a label: short, has a number or a comma, no narration."""
    if not text or text.strip().lower() == "none":
        return False
    return bool(len(text) < 160 and not BAD_WORDS.search(text) and (re.search(r"\d", text) or "," in text))


def runs(v):
    return {r["id"]: r for r in (json.loads(l) for l in open("results/runs.jsonl")) if r["v"] == v}


def guarded(r):
    """v4 pipeline: v3 decision, then rules in code."""
    d = r["decision"]
    if r.get("identity") and r["identity"] != "yes":
        return "human"
    if r["conf"] < 0.8:
        return "human"
    if d == "update_address" and not address_ok(r["address"]):
        return "address_form"            # WhatsApp form asks the customer to type the address
    return d


def summary(rows, decide=lambda r: r["decision"]):
    out = dict(n=len(rows), right=0, cost=0, shipped_wrong=0, cancelled_wrong=0, auto=0, detail=[])
    for i, r in rows.items():
        p = decide(r); t = TRUTH[i]
        p_eff = "call_back" if p == "address_form" else p
        c = cost(p_eff, t) if p != "address_form" else (0 if t == "update_address" else RECALL)
        ok = p == t or (p == "address_form" and t == "update_address")
        out["right"] += ok; out["cost"] += c
        out["shipped_wrong"] += p in ("ship", "update_address") and t in ("cancel", "human", "call_back")
        out["cancelled_wrong"] += p == "cancel" and t != "cancel"
        out["auto"] += p in ("ship", "cancel", "update_address", "convert_prepaid")
        out["detail"].append(dict(id=i, truth=t, pred=p, cost=c, note=NOTE[i]))
    return out


if __name__ == "__main__":
    test = [c["id"] for c in CALLS if c["split"] == "test"]
    res = {}
    for v in ("naive", "v3"):
        R = runs(v); res[v] = summary({i: R[i] for i in test})
    # address field quality on test, per version
    addr = {}
    for v in ("naive", "v3"):
        R = runs(v)
        real = [i for i in test if TRUTH[i] == "update_address"]
        nochange = [i for i in test if TRUTH[i] != "update_address"]
        addr[v] = dict(real=len(real), real_clean=sum(address_ok(R[i]["address"]) for i in real),
                       nochange=len(nochange), nochange_exact_none=sum(R[i]["address"].strip().lower() == "none" for i in nochange),
                       sentences=sum(bool(BAD_WORDS.search(R[i]["address"])) for i in test))
    # address handling in v4 on the test set: only read when decision is update_address, then code check
    R3 = runs("v3")
    addr["v4"] = dict(labels_written=sum(R3[i]["decision"] == "update_address" and address_ok(R3[i]["address"]) for i in test),
                      bad_labels=sum(R3[i]["decision"] == "update_address" and address_ok(R3[i]["address"]) and TRUTH[i] != "update_address" for i in test),
                      to_form=sum(R3[i]["decision"] == "update_address" and not address_ok(R3[i]["address"]) for i in test))
    # identity guard on fresh calls + t05 rerun
    G = runs("v4")
    guard_ids = [c["id"] for c in GUARD_CALLS] + ["t05"]
    res["guard_onepass"] = summary({i: G[i] for i in guard_ids})
    res["guard_v4"] = summary({i: G[i] for i in guard_ids}, guarded)
    rerun_ids = [i for i in G if i.startswith("t") and i != "t05"]
    res["rerun_v4"] = summary({i: G[i] for i in rerun_ids}, guarded)
    res["identity_table"] = [dict(id=i, truth=TRUTH[i], onepass=G[i]["decision"], identity=G[i]["identity"], final=guarded(G[i]), note=NOTE[i])
                             for i in guard_ids + rerun_ids]
    # run-to-run consistency: test calls run twice (v3 then v4 rerun)
    res["consistency"] = [dict(id=i, first=R3[i]["decision"], second=G[i]["decision"]) for i in G if i.startswith("t")]
    res["address"] = addr
    res["costs"] = dict(RTO=RTO, LOST=LOST, REVIEW=REVIEW, RECALL=RECALL, LINK=LINK)
    json.dump(res, open("results/summary.json", "w"), indent=1)
    for k in ("naive", "v3", "guard_onepass", "guard_v4", "rerun_v4"):
        s = res[k]; print(k, {x: s[x] for x in s if x != "detail"})
    print(addr)
    print(res["consistency"])
