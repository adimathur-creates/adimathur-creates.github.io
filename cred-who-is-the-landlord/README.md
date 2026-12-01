# Who is the landlord?

Fraud signals for credit-card rent payments after the KYC'd relaunch: cash-out by self-landlords, cash-out brokers with mule landlords, and stolen cards paid to fake landlords. Tested in two generated worlds: before and after the attackers adapt to the first rules.

Live page: https://adimathur-creates.github.io/cred-who-is-the-landlord/

- `src/simulate.py`: generates both worlds (honest look-alikes and attacks are assumptions, all in this file)
- `src/signals.sql`: landlord signals over each landlord's first 30 days of rent (DuckDB SQL)
- `src/detect.py`: ring signal (graph), first rules, red-teamed rules, final rules, a model trained on v1 only, the payment-time hold, evaluation
- `tests/test_checks.py`: no label leaks into signals; no signal sees past day 30; v2 is really harder
- `results/results.json`: every number on the page

```
pip install duckdb pandas networkx scikit-learn
python3 src/simulate.py data && python3 src/detect.py && python3 tests/test_checks.py && python3 src/build_page.py
```

Independent work by Aditya Mathur. No CRED data; not affiliated with CRED.
