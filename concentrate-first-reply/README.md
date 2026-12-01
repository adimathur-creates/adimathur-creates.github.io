# First reply: a support triage kit for Concentrate AI

Independent work by Aditya Mathur for the Customer Success Engineer role at Concentrate AI.
Not affiliated with Concentrate. Built from the public docs as of 1 Dec 2026, not run against the live API.

Live page: https://adimathur-creates.github.io/concentrate-first-reply/

## What it is
Paste what a customer sent in Slack or Pylon (an error, a curl, a code snippet). It reads the status,
error code, model, SDK and request body, runs 32 checks written from Concentrate's docs, and returns:

- the most likely cause, what it matched on, and the doc page it comes from
- a reply written for the customer
- a Linear ticket with a curl repro (key as `$CONCENTRATE_API_KEY`) only when it looks like
  Concentrate's problem rather than the customer's setup
- questions for engineering and docs feedback, when a check raises one

No LLM in the loop: the same paste always gives the same answer. Keys are masked; nothing leaves the page.

## Files
- `src/core.js`: parser, the 32 checks, reply and ticket writers. Used by the page, the CLI and the tests.
- `src/template.html`: page source. `node build.js` inlines core.js and the cases into `index.html`.
- `cases/`: 15 customer messages, each with the check it should land on.
- `cli.js`: `node cli.js cases/02-openrouter-pinned.txt --name Priya`, or `pbpaste | node cli.js`.
- `tests/core.test.js`: 28 tests. Run `node --test tests/core.test.js` (Node 18+).

## Limits
Only knows what the docs say. Provider incidents, bugs and account settings show up as "possibly ours"
or as a question, never as a confident answer. First thing to do with an account: run the 15 cases live.
