# Catch it at invoice one

A three-way brokerage reconciliation (our bookings → our invoice → insurer remittance advice → bank receipt) and an early-warning replay, written for InsuranceDekho's Founder's Office. It asks how early a broker billing 52 insurers would know that one insurer has stopped paying, or is paying the old rate card.

Live page: https://adimathur-creates.github.io/insurancedekho-invoice-one/

- `src/data.js`: a synthetic book. Three made-up insurers, Oct 2024 to Dec 2025, ~6,000 policies, with injected problems (old rate card, silent insurer, cancellations, endorsements, duplicates, late payments, mistyped numbers, wrong intermediary code). Every rate and volume is my assumption.
- `src/recon.js`: nine ordered rules; every policy gets one status, the rule that decided it, the rupee gap and who acts next.
- `src/watch.js`: replays the months week by week with only what was known on each date, and records when each rule would have fired.
- `src/layout.js`: maps a new insurer's statement headers to our fields and sends anything ambiguous to a person.
- `test/run.js`: scores the engine against hidden labels on two random books, checks the warning dates, writes `results/` (including claim packs per insurer).
- `test/edges.js`: hand-written cases where the rules should not be confident, including one known miss.

```
node test/run.js && node test/edges.js && node src/build_page.js
```

No InsuranceDekho or insurer data is used. This takes no view on any dispute between InsuranceDekho and any insurer.

Independent work by Aditya Mathur. Not affiliated with InsuranceDekho.
