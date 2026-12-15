# Tools that went missing

A release check for Composio's toolkits: did this version take any tools away? Built from public data for the APM, Integrations role. Independent work, not affiliated with Composio.

| Run | What it does |
|---|---|
| `npm test` | 15 tests, including a replay of the 22 September TikTok Ads release |
| `npm run replay` | Runs the check over every saved catalogue copy, writes `results/replay.json` |
| `node src/names.mjs <composio clone>` | Lists tool names in the docs that aren't in the catalogue |
| `COMPOSIO_API_KEY=... npm run live` | Asks the real API whether it rejects an unknown name in a block list |
| `node src/build.mjs` | Rebuilds `index.html` from the results |

Needs Node 20 or later and nothing else.

**Data.** `data/history.json.gz` holds 66 committed copies of `docs/public/data/toolkits.json` from [ComposioHQ/composio](https://github.com/ComposioHQ/composio), 15 July to 14 December 2026. `src/extract.py` rebuilds it. The start date is when that file was corrected to production data (their PR #3837).

**Limits.** Releases between two saved copies are missed. A tool can leave the list and still run. Nothing here says why a tool went. The limits (10 tools or 10%) were chosen by looking at this same history, so they need a fresh month before anyone trusts them.
