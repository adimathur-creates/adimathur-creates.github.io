# When the builder leaves

Ownership for Ether apps, workflows and agents after the person who built them has left. A model of one customer year at Eternal's published shape (5,000 things, 3,363 builders, 92 teams), three ownership policies, an ablation, and a design that asks most builders nothing.

**Live page:** https://adimathur-creates.github.io/ether-when-the-builder-leaves/

- `src/estate.js`: the made-up customer estate; every rate is a knob, and all randomness is drawn once so every policy faces the same world.
- `src/tier.js`: blast-radius points and what the publish screen asks for each tier.
- `src/sim.js`: 52 weeks under no rules, IT-approves-everything, and owners by blast radius (exit handover, 14-day pause rule, failure alerts, archiving).
- `src/card.js`: the handover card a team lead gets, built only from the thing's own definition.
- `test/run.js`: 13 tests, including results holding on other seeds.

```
node test/run.js
node src/build_page.js
```

Independent work, not affiliated with Eternal or Ether. No real data.
