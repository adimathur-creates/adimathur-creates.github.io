# Before it ships

Testing the step after an AI COD-confirmation call: the LLM extraction that decides whether an order ships, is cancelled, gets a new address, gets a payment link, gets a callback, or goes to a person. Built on Bolna's post-call extraction (dispositions, gpt-4.1-mini) and tested on invented Hinglish calls with a dev / held-out / fresh-guard split.

Live page: https://adimathur-creates.github.io/gokwik-before-it-ships/

- `data/calls.py`: 30 labelled calls (10 dev, 20 held out) + 6 fresh identity-guard calls, with the right answer for each
- `src/dispositions.py`: the exact prompts per version (naive, v1 decision, v1-v3 address, v4 identity)
- `results/runs.jsonl`: every Bolna answer recorded; `results/notes.md`: what failed and what changed between versions
- `src/score.py`: right/wrong, cost-weighted mistakes, the v4 code guards (identity, confidence floor, address check)
- `tests/test_score.py`, `src/build_page.py`

```
python3 src/score.py && python3 tests/test_score.py && python3 src/build_page.py
```

Independent work by Aditya Mathur. Not affiliated with GoKwik or Bolna. Brands and people in the calls are invented.
