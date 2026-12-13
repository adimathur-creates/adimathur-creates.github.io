# Day 90 at a new Ether customer

Live: https://adimathur-creates.github.io/ether-day-ninety/

What I would own on Ether's deployment team: the first 90 days at a new enterprise customer, measured by the number its sponsor renews on.

Independent work. Not affiliated with Eternal or Ether, and no customer data. The lender is invented and every rate is a labelled assumption in `src/model.js`.

## Findings (illustrative 6,000-person lender, 600 deployment hours, 300 runs per plan)
- Opening Ether to everyone in week 2 and proving three teams first tie on total value at day 90 (about ₹28L a month). Prove-three has 2.2x the provable value (₹18.5L vs ₹8.3L) from about half the builders.
- The customer's security review speed decides the plan. With 7-day connection reviews, opening up early wins on total value; at about 14 days the plans tie; slower than that, prove-three wins.
- Asking for a before-number when an app is published lifts the open plan's provable value 3.1x, more than any rollout plan.
- In Ether's own launch post, 6 of 9 internal wins state a before-number; the other 3 are described by reach.

## Run
```
node run.js                 # results/results.json
node build_page.js          # index.html, generated from results.json
node tests/model.test.js    # 10 tests
```
