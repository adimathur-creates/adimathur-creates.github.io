# Simulated cohort. All data fictional. Built with Claude.
import random, json
random.seed(7)
N=20000
segs={"fd_first_bond":0.55,"bond_repeat":0.30,"bond_only":0.15}
base={"fd_first_bond":0.22,"bond_repeat":0.46,"bond_only":0.31}  # reinvest within 7 days of payout, control
# treatment: pre-maturity nudge at T-7 with 3 matched bonds (same/lower risk-o-meter band, similar tenor) + 1-tap reinvest
lift={"fd_first_bond":0.08,"bond_repeat":0.04,"bond_only":0.05}
risk_up_share={"control":0.0,"treat":0.0}
rows=[]
for i in range(N):
    s=random.choices(list(segs),list(segs.values()))[0]
    arm="treat" if random.random()<0.5 else "control"
    p=base[s]+(lift[s] if arm=="treat" else 0)
    re=random.random()<p
    # risk drift: user reinvests into a higher-risk band than the matured bond
    drift = re and random.random()<(0.18 if arm=="control" else 0.06)
    amt=random.choice([10000,25000,50000,100000])
    rows.append((s,arm,re,drift,amt))
out={}
for s in list(segs)+["all"]:
    d={}
    for arm in ["control","treat"]:
        r=[x for x in rows if (s=="all" or x[0]==s) and x[1]==arm]
        n=len(r); k=sum(x[2] for x in r); dr=sum(x[3] for x in r)
        d[arm]={"n":n,"reinvest":round(100*k/n,1),"risk_drift_of_reinvested":round(100*dr/max(k,1),1),
                "money_kept_cr":round(sum(x[4] for x in r if x[2])/1e7,2),"money_out_cr":round(sum(x[4] for x in r)/1e7,2)}
    out[s]=d
json.dump(out,open("results.json","w"),indent=1); print(json.dumps(out["all"]),"\n",{s:(out[s]["control"]["reinvest"],out[s]["treat"]["reinvest"]) for s in segs})
