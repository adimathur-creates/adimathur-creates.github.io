# Qualified, not filled

What a Paid Ads agent for small manufacturers should own (qualified leads, not form fills), what it may change on its own, and how it should fail. Three agents on 40 simulated ad accounts for 120 days, plus five more account sets for robustness.

Live page: https://adimathur-creates.github.io/gushwork-qualified-not-filled/

- `src/sim.py`: accounts, keyword kinds, incidents (tracking breaks, bot fills, cost spikes, holidays) and the three agents. Every rate is an assumption in this file.
- `src/evaluate.py`: runs the comparison, the tracking-break detector comparison, the robustness check and one example account.
- `tests/test_sim.py`: repeatable runs, accounts untouched between agents, no false alarms from the test-fill check, budget respected.
- `results/results.json`: every number on the page.

```
pip install numpy
python3 src/evaluate.py && python3 tests/test_sim.py && python3 src/build_page.py
```

Independent work by Aditya Mathur. Simulated accounts; not affiliated with Gushwork.
