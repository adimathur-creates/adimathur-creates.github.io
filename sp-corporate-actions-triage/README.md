# Which conflict first? Triage for corporate actions validation

When an exchange and two data vendors disagree about a corporate action, which conflict should a validation analyst fix first? This folder simulates a day of announcements from three sources and compares working the conflict queue in arrival order with a triage approach: auto-resolve formatting-only conflicts (10% audited), then rank the rest by field criticality x client holdings x time left before SLA.

Live page: https://adimathur-creates.github.io/sp-corporate-actions-triage/

- `src/sim.py` the simulation and every assumption (standard library only)
- `src/run.py` runs normal, peak and triple-volume days, 20 days each, writes `results/results.json`
- `src/build_page.py` builds `index.html` from the results
- `src/build_xlsx.py` builds `corporate_actions_triage.xlsx` (assumptions, results, business case with live formulas, sample conflicts)
- `tests/test_sim.py` 6 tests

Run: `python3 src/run.py && python3 src/build_page.py && python3 src/build_xlsx.py && python3 -m pytest -q tests`

Independent analysis by Aditya Mathur. Not affiliated with S&P Global. All volumes and rates are assumptions.
