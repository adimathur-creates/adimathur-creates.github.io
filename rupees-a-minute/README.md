# Rupees a minute
Does the customer's money cover the AI talk? Page: https://adimathur-creates.github.io/rupees-a-minute/

- `model.mjs`: the sum, used by the page, the command line and the tests
- `calls.json`: 16 calls I made to my own voice agents, with what each was billed
- `check.mjs`: `node check.mjs --price 299 --minutes 300 --channel app`
- `skill/SKILL.md`: instructions for an AI agent to run the check on a company
- `node --test test.mjs`: 13 tests

**Choices**
- Real bills over price lists. Small sample (one caller, one vendor), but nobody can say I made it up.
- One number, the share of money the talk eats. Retention, marketing cost and margins matter as much and aren't in it.
- The script does the sums and the agent does the reading. It refuses to answer without the minutes.

By Aditya Mathur. AI wrote the code and helped with the research. The voice agents and the calls are mine. Independent work, not connected to any company named.
