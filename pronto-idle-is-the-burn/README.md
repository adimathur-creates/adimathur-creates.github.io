# The price of the 10-minute promise

Pronto pays Pros per 4-hour shift, so idle time on shift is the cost of being ready. This simulates one micromarket hub minute by minute to show what each point of 10-minute on-time costs, where idle hours sit, how much forecast error hurts, and what an honest ETA would change.

Live page: https://adimathur-creates.github.io/pronto-idle-is-the-burn/

- `src/sim.py`: hub demand (assumptions), dispatch simulation, Erlang C staffing, shift cover (integer program), roster search
- `src/run.py`: promise cost curve, flexible slots, idle by hour, forecast error, robustness, what-if grid
- `tests/test_sim.py`: repeatable; more Pros never hurts on-time; honest ETA never breaks a shown promise; every order is served or lost
- `results/results.json`: every number on the page

```
pip install numpy scipy
python3 src/run.py && python3 tests/test_sim.py && python3 src/build_page.py
```

Independent work by Aditya Mathur. Simulated hub; not affiliated with Pronto.
