# Forty rupees a policy

What IRDAI's proposed commission caps (consultation paper, 23 Sep 2026) leave on one POSP-sold policy at InsuranceDekho, product by product, and how many minutes of human handling each policy can still pay for.

Live page: https://adimathur-creates.github.io/insurancedekho-forty-rupees/

- `src/model.js` — caps (from the paper, via Khaitan & Co and Cyril Amarchand Mangaldas) and the per-policy model. Premiums, partner share and costs are my assumptions.
- `src/suitability.js` — a pre-issuance check built from the paper's suitability examples. Thresholds are mine.
- `src/cases.js` — 12 invented customers with the expected outcome.
- `test/run.js` — checks the model against InsuranceDekho's own Rs 800 / Rs 40 example and runs the 12 cases.
- `src/build_page.js` — builds `index.html`.

```
node test/run.js && node src/build_page.js
```

Independent work by Aditya Mathur. Not affiliated with InsuranceDekho.
