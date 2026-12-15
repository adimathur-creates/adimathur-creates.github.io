# The other side of KYC

A sourcing plan for one live job: KYC Specialist / Senior Specialist at D. E. Shaw India, Hyderabad.

Most KYC people ask for documents. This job answers those requests. The plan covers who to look for, how to find them, how to judge them, and how to stop one person being saved twice.

- `index.html`: the page. Opens on its own, nothing to install.
- `engine.js`: the duplicate-record rules and the made-up test list.
- `test.js`: 17 checks. Run `node test.js`.
- `run.js`: prints results for five made-up lists. Run `node run.js`.

On the first list (1,182 made-up records, 206 true duplicate pairs) the rules merged 112 alone, sent 173 pairs to a human (87 were real), missed 7 and merged no strangers. Matching on same name plus same employer merged 79 and also merged 54 pairs of strangers.

An earlier, looser version merged 151 alone but joined 5 pairs of strangers, so I tightened it.

I wrote both the list and the rules, so a real list will do worse.

Independent project from public information. Not connected to D. E. Shaw. All profiles and records are made up. Built with AI help.

Aditya Mathur, December 2026
