"""Build the Excel workbook: assumptions, results, business case (live formulas) and a sample of conflicts."""
import json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment
from sim import ASSUMPTIONS, make_day, sla_due

ROOT = os.path.dirname(os.path.dirname(__file__))
res = json.load(open(os.path.join(ROOT, "results", "results.json")))
wb = Workbook()
B = Font(bold=True); H = Font(bold=True, color="FFFFFF"); HF = PatternFill("solid", fgColor="2B4FD8")
IN = PatternFill("solid", fgColor="FFF4CC")

def header(ws, row, cols):
    for i, c in enumerate(cols, 1):
        x = ws.cell(row=row, column=i, value=c); x.font = H; x.fill = HF

ws = wb.active; ws.title = "Read me"
lines = ["Corporate actions conflict triage: workbook",
 "Aditya Mathur · independent analysis · all data is simulated from the assumptions on the next sheet",
 "",
 "Question: when three sources disagree on a corporate action, which conflict should an analyst fix first?",
 "FIFO = work every conflict in arrival order. TRIAGE = auto-resolve formatting-only conflicts (10% audited), then work by risk: field criticality x urgency x client holdings.",
 "Sheets: Assumptions (inputs), Results (20 simulated days per scenario), Business case (yellow cells are inputs; the rest are formulas), Sample conflicts (one simulated normal day).",
 "Live page: https://adimathur-creates.github.io/sp-corporate-actions-triage/"]
for i, l in enumerate(lines, 1):
    ws.cell(row=i, column=1, value=l).font = B if i == 1 else Font()
ws.column_dimensions["A"].width = 140

ws = wb.create_sheet("Assumptions"); header(ws, 1, ["Assumption", "Value", "Note"])
rows = [("Announcements per normal day", ASSUMPTIONS["events"], "Peak day = 1,200 with 45% arriving in two bursts"),
 ("Share of events with any source conflict", ASSUMPTIONS["p_any_conflict"], ""),
 ("Conflict mix: formatting / critical / non-critical", "55% / 30% / 15%", "Formatting = same value written differently"),
 ("Minutes per conflict: formatting / critical / non-critical", "2 / 8 / 4", "Audit of an auto-resolved conflict: 1 minute"),
 ("Audit share of auto-resolved conflicts", ASSUMPTIONS["audit_share"], ""),
 ("Analysts on shift", ASSUMPTIONS["analysts"], "Also run with 4 and 5"),
 ("SLA: critical voluntary / critical mandatory / other (hours)", "2 / 4 / 8", "Voluntary also capped at 1 hour before the election deadline"),
 ("Election deadline after announcement (hours)", "3 to 72", "Voluntary events only")]
for r in rows: ws.append(list(r))
for col, w in zip("ABC", (58, 22, 70)): ws.column_dimensions[col].width = w

ws = wb.create_sheet("Results")
cols = ["Scenario", "Analysts", "Policy", "Conflicts/day", "Critical/day", "Critical on time % (avg)", "Critical on time % (worst day)",
        "Urgent voluntary conflicts/day", "...of which late", "Past election deadline (20 days)", "Median wait, critical (min)",
        "Low-risk conflicts late", "Analyst minutes/day", "Last conflict closed (hour)"]
header(ws, 1, cols)
for k, v in res.items():
    sc, n, pol = k.split("|")
    ws.append([sc, int(n), pol.upper(), v["conflicts_avg"], v["critical_avg"], v["critical_on_time_pct_avg"], v["critical_on_time_pct_worst"],
               v["voluntary_critical_avg"], v["voluntary_critical_late_avg"], v["past_deadline_total"], v["median_critical_wait_min_avg"],
               v["other_late_avg"], v["analyst_minutes_avg"], v["last_finish_h_avg"]])
for i in range(1, len(cols) + 1): ws.column_dimensions[chr(64 + i)].width = 16

ws = wb.create_sheet("Business case"); header(ws, 1, ["Item", "Value", "How it is calculated"])
n3f, n3t = res["normal|3|fifo"], res["normal|3|triage"]; p3f, p3t = res["peak|3|fifo"], res["peak|3|triage"]
data = [
 ("Analyst minutes, normal day, FIFO", n3f["analyst_minutes_avg"], "From Results"),
 ("Analyst minutes, normal day, TRIAGE", n3t["analyst_minutes_avg"], "From Results"),
 ("Analyst minutes, peak day, FIFO", p3f["analyst_minutes_avg"], "From Results"),
 ("Analyst minutes, peak day, TRIAGE", p3t["analyst_minutes_avg"], "From Results"),
 ("Working days per year", 250, "Input"),
 ("Peak days per year", 40, "Input: results and dividend seasons"),
 ("Productive hours per analyst per day", 7.5, "Input"),
 ("Hours saved per year", "=((B2-B3)*(B6-B7)+(B4-B5)*B7)/60", "Normal-day saving x normal days + peak-day saving x peak days"),
 ("Full-time analysts freed", "=B9/(B8*B6)", "Hours saved / hours one analyst works in a year"),
 ("Late urgent voluntary conflicts per peak day, FIFO", p3f["voluntary_critical_late_avg"], "From Results (3 analysts)"),
 ("Late urgent voluntary conflicts per peak day, TRIAGE", p3t["voluntary_critical_late_avg"], "From Results (3 analysts)"),
 ("Late urgent voluntary conflicts avoided per year", "=(B11-B12)*B7", "Per-peak-day difference x peak days"),
 ("Analysts FIFO needs on a peak day to match TRIAGE with 3", 5, "From Results: FIFO with 5 reaches 99.8% on time"),
]
for i, (a, b, c) in enumerate(data, 2):
    ws.cell(row=i, column=1, value=a); x = ws.cell(row=i, column=2, value=b); ws.cell(row=i, column=3, value=c)
    if c.startswith("Input"): x.fill = IN
for col, w in zip("ABC", (56, 16, 72)): ws.column_dimensions[col].width = w

ws = wb.create_sheet("Sample conflicts")
header(ws, 1, ["Conflict", "Event type", "Voluntary", "Field", "Kind", "Client holdings", "Arrived (hour)", "Election deadline (hour)", "SLA due (hour)"])
_, cf = make_day(seed=7)
for c in cf[:250]:
    e = c["event"]
    ws.append([c["cid"], e["type"], "Yes" if e["voluntary"] else "No", c["field"], c["kind"], e["holdings"], round(c["arrive_h"], 2),
               e["deadline_h"] if e["deadline_h"] else "", round(sla_due(c), 2)])
for i in range(1, 10): ws.column_dimensions[chr(64 + i)].width = 18

out = os.path.join(ROOT, "corporate_actions_triage.xlsx"); wb.save(out); print("saved", out)
