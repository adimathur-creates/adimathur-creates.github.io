# The first agent is the hard one

A product marketing plan for Razorpay Agent Studio: how to get a merchant to switch on a first AI agent, and how to prove it worked.

Page: https://adimathur-creates.github.io/razorpay-first-agent/

    node --test            # tests
    node src/build.mjs     # tests, simulation, then index.html

Node 22+, nothing to install.

- `data/evidence.json`: ten merchant questions, five claims and 21 agents, with the public pages they came from
- `src/stats.mjs`: how many orders a fair test needs
- `src/sim.mjs`: checks that sum by simulating stores order by order
- `results/simulation.json`: the results

Limits: public sources only, checked 18 December 2026. Return rates and order counts are assumptions. Not affiliated with Razorpay. Built with AI help.
