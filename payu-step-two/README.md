# The mistake was at step two

A prototype, spec and test plan for catching KYC errors before a merchant submits, based on the 66 KYC errors PayU publishes.

Page: https://adimathur-creates.github.io/payu-step-two/

    node --test            # tests (Node 22.5+, nothing to install)
    node src/build.mjs     # tests, then index.html

- `data/reasons.json`: the 66 reasons, shortened, each sorted by the earliest point it could be caught (my judgement)
- `src/checks.mjs`: checks on PAN, GST number, IFSC and names that need no document
- `data/names.json`: 26 made-up name pairs the matcher has to get right
- `src/funnel.sql`: first-time approval and 14-day first payment by test group, run in the tests

Limits: public docs only, read 18 December 2026. Counts are types of error, not merchants. Not affiliated with PayU. Built with AI help.
