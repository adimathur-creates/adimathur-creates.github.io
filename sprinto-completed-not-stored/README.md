# Completed, not stored

A support investigation of Sprinto's ingestion webhooks. Made for the Product Support Engineer role. Independent work from public docs, not affiliated with Sprinto, built with AI help.

**Page:** https://adimathur-creates.github.io/sprinto-completed-not-stored/

**The problem.** Sprinto's docs say a webhook's plan runs once at a time, and events that arrive during a run are dropped but still show "Completed". Until that's fixed, support has to find the missing records and get them back. Sending the same events again doesn't work, because they count as duplicates. Replaying old ones can overwrite newer data.

| Run | What it does |
|---|---|
| `npm install && npm test` | 31 tests |
| `npm run diagnose -- tickets/1-completed-but-missing.json` | Finds the cause, writes the reply, the internal note and the resend |
| `npm run replica` | Starts a local copy of the webhook you can `curl` |
| `npm run experiment` | Recreates every number on the page |
| `./check-on-a-real-account.sh` | Five requests that show whether a real account behaves this way |

**Where to look first**
- `src/replica.mjs`: the documented rules, in the documented order
- `src/diagnose.mjs`: what's missing, why, and what's safe to send

**Limits**
- Never run against a real Sprinto account. The replica follows the docs as of 16 December 2026.
- The plan run time (10 s) is my assumption. The docs don't give one.
- The docs don't say how long Sprinto remembers an event.
- The ticket files use a format I made up. A real export would need a small converter.
