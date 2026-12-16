# The nearest yes

What a loan marketplace's offer screen should say to people it can't lend to yet, now that RBI's Digital Lending Directions, 2025 (para 6, in force from 1 November 2025) require it to show every matching offer and name every lender that didn't match.

**Live page:** https://adimathur-creates.github.io/paisabazaar-nearest-yes/

- `src/lenders.js`: 12 made-up lender composites; thresholds sit inside the ranges Paisabazaar publishes on its eligibility pages.
- `src/engine.js`: gates, lending capacity (income multiple, EMI cap, lender max), risk-based price, APR with fee and GST, and the nearest yes (the smallest change that gets an offer, at the earliest point in time).
- `src/view.js`: the offer screen as data, in the shape para 6 asks for.
- `src/explain.js`: fixed English and Hinglish lines for every reason and change, for an in-app assistant to use; banned-word and coverage tests.
- `src/population.js`, `src/analyze.js`: 20,000 seeded made-up applicants and the summary, plus 8 alternative populations.
- `src/ui.js`, `src/build_page.js`: the interactive page.

```
node test/run.js        # 17 tests
node src/build_page.js
```

Independent work, not affiliated with Paisabazaar or any lender. No real data.
