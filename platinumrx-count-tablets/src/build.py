"""Runs the tests, reruns the numbers, then writes index.html. Stops if anything fails."""
import html, json, pathlib, re, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
import backtest
from cart import ROOT, swaps
from experiment import per_arm
t = subprocess.run([sys.executable, "-W", "ignore", "-m", "unittest", "discover", "-s", "tests"], cwd=ROOT, capture_output=True, text=True)
if t.returncode: sys.exit(t.stderr)
tests = re.search(r"Ran (\d+) tests", t.stderr)[1]
backtest.main(); R = json.loads((ROOT / "results/results.json").read_text())
p = lambda w, k, m: round(100 * R["backtest"][w][k][m]["mean"])
T = "tablets ran out"; d = lambda n: f"{n} days since last order"
say = dict(
  mixed=f"Waiting 90 days is wrong about as rarely as counting tablets, but finds {p('mixed',d(90),'found')}% of lost patients instead of {p('mixed',T,'found')}%. A 30-day rule is wrong {p('mixed',d(30),'wrongly_called')}% of the time.",
  monthly=f"Here a plain 60-day rule does as well: wrong {p('monthly',d(60),'wrongly_called')}% of the time and finds {p('monthly',d(60),'found')}%, against {p('monthly',T,'wrongly_called')}% and {p('monthly',T,'found')}% for counting tablets. It isn't worth the extra work.")
names = {d(n): f"No order for {n} days" for n in (30, 45, 60, 75, 90)} | {T: "Ran out 14+ days ago", T + ", dose guessed": "Ran out 14+ days ago, assuming one tablet a day"}
for c in R["cart"]:
    for k in ("original_pack", "substitute_pack", "strips"): c[k] = int(c[k])
data = dict(cart=R["cart"], bt=R["backtest"], names=names, say=say,
  swaps=[dict(salt=s["salt"], o=s["original"], op=s["original_pack"], mrp=s["original_mrp"], s=s["substitute"], sp=s["substitute_pack"]) for s in swaps() if s["substitute_pack"]])
fill = dict(pages=R["pages"], swaps=R["swaps"], changed=R["changed"], smaller=R["smaller"], bigger=R["bigger"], fifteens=R["fifteens"], fto=R["fifteens_to_ten"],
  over=round(R["median_over"]), under=round(R["median_under"]), n2=f"{per_arm(.5,.02):,}", n3=f"{per_arm(.5,.03):,}", tests=tests,
  sql1=html.escape((ROOT/"sql/01_supply.sql").read_text().strip()), sql2=html.escape((ROOT/"sql/02_patient_status.sql").read_text().strip()),
  data=json.dumps(data, ensure_ascii=False).replace("</", "<\\/"))
page = (ROOT / "src/page.html").read_text()
for k, v in fill.items():
    assert f"@@{k}@@" in page, k
    page = page.replace(f"@@{k}@@", str(v))
assert "@@" not in page
(ROOT / "index.html").write_text(page); print("built,", tests, "tests", say)
