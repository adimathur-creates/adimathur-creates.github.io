# Count tablets, not strips

PlatinumRx swaps a brand for a cheaper one with the same salt. When the strip size changes, the cart's "You saved" line compares the wrong number of tablets. This project shows the error, measures how often strip size changes, and tests whether counting tablets is also a better way to spot lapsed patients.

Page: https://adimathur-creates.github.io/platinumrx-count-tablets/

## Run it
    python3 src/build.py                        # tests, numbers, then index.html
    python3 -m unittest discover -s tests       # tests only

Python 3.11+ and nothing to install. SQLite does the SQL.

## Files
- `data/swaps.csv`: 121 brand pages read on 16 Dec 2026 (strip size, MRP, substitute offered, link)
- `data/cart_checks.csv`: four "You saved" figures read from a logged-out cart
- `sql/`: when each patient runs out, and who to remind, call or count as lapsed
- `src/cart.py`: the cart's sum and the corrected one
- `src/simulate.py`, `src/backtest.py`: made-up patients and the comparison of rules
- `results/results.json`: every number on the page

## Limits
- Not affiliated with PlatinumRx. No internal data.
- The cart was checked for three medicines, on the website, logged out. The other 42 strip-size changes are assumed to use the same sum.
- The patients are simulated. The assumptions are at the top of `src/simulate.py`.
- Built with AI help.
