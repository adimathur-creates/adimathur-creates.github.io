# Renewal ready

A renewal prep agent for account managers at an employee health benefits broker. It checks the account's data, works out the numbers, has a model write an internal brief and a client email, checks the result, and stops at a person.

Page: https://adimathur-creates.github.io/renewal-ready/

The problem: 90 days before a group health policy renews, "claims paid / premium collected" and "incurred claims / earned premium" can put the same client in different price ranges. Both definitions are in public use. A copilot can quote either.

    node --test             # tests (Node 22+, nothing to install)
    node src/study.mjs      # how often the definition changes the price range, and what the data checks catch
    node src/build.mjs      # runs both, then writes index.html

- `src/book.mjs`, `src/demo.mjs`: invented accounts. Every rate is in `ASSUME`.
- `src/gate.mjs`: eight data checks. Any failure means no draft.
- `src/facts.mjs`: the fact sheet. Each number has a slot, a label and who may see it.
- `src/agent.mjs`: the tool-calling loop, instructions and tools (Anthropic Messages API, your own key).
- `src/check.mjs`: traces every number in the finished text, and lists the sentences only a person can judge.
- `data/drafts.json`: the saved drafts on the page, written by Claude in a working session, not through the API.
- `data/heldout*.json`, `results/heldout-*-run.json`: three sets of unseen lines and the first result on each.

Limits: no real data. The live agent is tested with scripted replies, not yet against the real service. I wrote both the checker and its test lines. Claims that have happened but haven't been reported are left out of the ratio. Not affiliated with Plum. Built with AI help.
