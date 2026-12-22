# The number moved. Did we move it?
Which acceptance rule should decide whether an outcome fee gets paid? Page: https://adimathur-creates.github.io/did-we-move-it/

- `model.mjs`: four things that can happen after go-live, four ways to decide who gets paid, and the check on whether a promise can be proved. The page and the tests both use it.
- `test.mjs`: `node --test test.mjs`, 14 tests. The figures quoted on the page are in there.

**Choices**
- The result is the share of the fee paid, next to the share that should have been. That's what a client and a delivery team would argue about.
- Returns are counted per order placed. Counted per parcel shipped, an agent that cancels good orders looks like a success.
- The two starting figures (4.91% returns, falling to 3.06%) come from a public devx labs case study and only set a realistic size. How it was measured isn't covered there, and this isn't a review of it. Everything else is my assumption.

By Aditya Mathur. AI wrote the code and helped with the research. Independent work, not connected to devx labs.
