# Make the booking the key

Scapia's lounge rule (₹20,000 spent in the previous billing cycle, from 27 Feb 2026) compared with five alternatives on 20,000 simulated members, including "a trip booked on Scapia unlocks the lounge for that trip" and a cost-neutral version of it.

Live page: https://adimathur-creates.github.io/scapia-book-to-unlock/

- `src/sim.py`: member groups (assumptions), rules, evaluation
- `src/run.py`: the six rules, robustness on four more member sets, a half-booking sensitivity, and the what-if grid
- `tests/test_sim.py`: repeatable; rules ordered as expected; the custom rule matches the current rule
- `results/results.json`: every number on the page

```
pip install numpy
python3 src/run.py && python3 tests/test_sim.py && python3 src/build_page.py
```

Independent work by Aditya Mathur. Simulated members; not affiliated with Scapia.
