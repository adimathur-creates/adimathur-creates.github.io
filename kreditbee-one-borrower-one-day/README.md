# Each channel follows the rules. The borrower's day doesn't.

AI voice collections and RBI's loan recovery rules for NBFCs, in force from 1 January 2027. Written for KreditBee.

Live: https://adimathur-creates.github.io/kreditbee-one-borrower-one-day/

## The problem
A lender that collects with voicebots, a human dialer, SMS and WhatsApp can have every channel follow the rules on its own and still break them together: too many contacts in a day, calls in a window the borrower asked to avoid (told to a different channel), dues read out to a relative, and distress said to a bot that never reaches a person.

## What is here
- `src/rules.js`: the shared contact gate (9 rules, each tied to a paragraph of the RBI NBFC Responsible Business Conduct Third Amendment Directions, 2026) and call conduct checks for Hinglish/English transcripts. Used by both the simulation and the page.
- `data/calls.json`: 24 labelled calls I wrote (12 used to build the checks, 12 held out and scored once).
- `src/sim.js`: a month of recovery contact for 4,000 simulated borrowers, separate channels vs shared gate, 20 runs. Every rate is an assumption and is marked in the code.
- `run.js`: main result and 8 sensitivity checks -> `results/results.json`.
- `tests/test.js`: 12 tests, including one that fails if the held-out score changes from its first run.
- `build_page.js`: builds `index.html`.

## Run
```
node run.js
node --test tests/test.js
node build_page.js
```

## Results (simulated, per 1,000 borrowers in default, 30 days)
- Days with more than 3 recovery calls: 5,217 -> 0
- Calls inside a window the borrower asked to avoid: 1,392 -> 0
- Dues told to someone other than the borrower: 212 -> 31
- Borrowers who paid: 657 -> 687 (+4.4%) with 14.5% fewer calls. With deferred calls dropped instead of moved, payments fall 2.6%.
- Held-out call checks: 79 of 84 right. Missed a bereavement ("passed away"), shaming and contacting neighbours.

## What is real and what is not
RBI paragraph references and KreditBee facts are linked on the page. Borrowers, calls and rates are made up. Not affiliated with KreditBee, Gnani.ai or RBI. Not legal advice.
