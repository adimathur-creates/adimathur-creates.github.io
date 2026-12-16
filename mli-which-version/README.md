# Which version is right?

Market-linked notes can change between the first SEC filing and the last. This compares four real notes field by field, decides what a product data team should do with each change, and explains why a data vendor might show a different number.

Page: https://adimathur-creates.github.io/mli-which-version/

    node --test            # tests
    node src/build.mjs     # tests, results, then index.html

Node 20+, nothing to install.

- `data/notes.json`: terms read from public SEC filings, with a link for every version
- `src/record.mjs`: compare versions, check the sums, explain a vendor difference
- `src/typos.mjs`: swaps neighbouring digits in every field to see what the sums catch
- `results/typos.json`: those results

Limits: four notes, chosen because they were restated. No internal data, no vendor feed. Not affiliated with any issuer. Built with AI help.
