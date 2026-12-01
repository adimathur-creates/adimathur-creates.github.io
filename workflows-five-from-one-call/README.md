# Five from one call: a founder interview kit for Workflows.io

Independent work by Aditya Mathur for the Founding Office Associate role at Workflows.io.
Not affiliated with Workflows.io or Landbase.

Live page: https://adimathur-creates.github.io/workflows-five-from-one-call/

## The problem
2–3 posts a week per founder, one interview every two weeks: each call has to give the writers ~5 stories.
Founders who do a lot of podcasts default to the stories they've already told.

## What's here
- `index.html`: the page. Worked example on Daniel Saks (Landbase): 9 podcasts' show notes mapped,
  what's worn, what's untold, and a 30-minute call plan. Plus the answer check, running in the browser.
- `src/core.js`: the answer check. Grades each founder answer postable / close / already told / thin,
  gives the missing follow-up, builds story cards and a follow-up call list.
- `skill/content-interview/`: a Claude Code skill (prep, live, debrief), question bank, story card template.
- `samples/`: a practice interview I wrote (made-up founder and company) and its ledger.
- `tests/core.test.js`: 14 tests. `node --test tests/core.test.js`
- `node build.js` rebuilds index.html from src/ and samples/.

## Limits
Landbase work is from show notes, not full episodes. The check reads words, not tone.
