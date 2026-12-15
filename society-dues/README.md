# Society dues, matched to the bank

A reconciliation model for a housing society's monthly billing and collection cycle, built on the
shape of MyGate's society accounting product: area-based maintenance with GST on each charge head,
committee-set interest and grace periods, member-wise ledgers, and the collection report a committee
actually reads.

**All data is simulated.** A seeded generator builds a 480-flat society across three towers and turns
its payments into the bank statement a society really receives. No real society, resident, bank or
payment data is used, and nothing here is connected to MyGate.

## What it found, on a simulated 480-flat society over Oct to Dec 2026

- 1,440 invoices, Rs 1,01,01,921 billed, Rs 91,78,997 collected and applied (90.9%), Rs 9,22,924 in
  arrears at 15 Dec.
- 63% of the money arrives as 23 aggregate settlement credits, each covering 1 to 80 app payments.
  The bank credits them net of the aggregator's 1.9% fee, so Rs 57,91,646 collected reaches the
  account as Rs 56,61,798. The other 491 credits arrive directly by UPI, NEFT, cheque and cash; 163 of
  those carry no flat number and are matched on the resident's name, and 3 cannot be placed at all
  (Rs 20,916 held in suspense rather than guessed onto a flat).
- Rs 1,29,849 of aggregator fee and GST over three months never reaches the expense book: it is the
  difference between the Rs 57,91,646 the app shows collected and the Rs 56,61,798 the bank received.
- A cheque was credited twice, another bounced after its receipt had been issued, three flats paid the
  same invoice twice (Rs 22,386 sitting as credit balances the app counted as collected), and
  Rs 12,332 of refunded app payments still count in the app's own collection total.
- Arrears of Rs 23,240 on one flat are 66 days old. Aged by the newest invoice instead of the oldest
  unpaid month, the same money reads as this month's dues.
- The interest rule is a product decision: 21% with a 10-day grace carries Rs 10,780 across 134 flats;
  18% with 15 days carries Rs 6,437 across 116.

## The page

`index.html` is self-contained: the report, plus a control that recomputes the interest on the same
book from the 1,440 invoice rows, invoice by invoice, in the browser.

## Run it

```
node run.mjs                      # rebuilds every number and writes out/report.json
node --test test/recon.test.mjs   # 11 tests
node make-site.mjs                # rebuilds index.html from out/report.json
```

The tests cover reference parsing, namesakes disambiguated by the amount due, interest inside and
outside the grace period, oldest-invoice-first application, ageing, a duplicate cheque, an unplaceable
credit, the settlement split, and a full-book tie-out where billed minus collected equals arrears.

## Files

- `lib/society.mjs` - charges, flats, invoices and payment behaviour (seeded, reproducible)
- `lib/bank.mjs` - statement lines, settlement batches and the exceptions that break reconciliation
- `lib/recon.mjs` - reference parsing, matching, ledger, interest, ageing, report
- `run.mjs` - end-to-end run and the report JSON
- `test/recon.test.mjs` - the test suite
- `make-site.mjs` - builds index.html from the report
- `index.html` - the published page (GitHub Pages serves this)
