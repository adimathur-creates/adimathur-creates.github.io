#!/usr/bin/env node
// node check.mjs --price 299 --minutes 300 --channel app
// --money 15 instead of --price when the figure is already after tax and fees
import { check, net, years } from './model.mjs';
const a = {}; const v = process.argv.slice(2);
for (let i = 0; i < v.length; i += 2) a[v[i].replace(/^--/, '')] = v[i + 1];
if (!a.minutes || !(a.price || a.money)) {
  console.error('Need --minutes and one of --price or --money. If you do not know the minutes, that is your first question for the founder.');
  process.exit(1);
}
const money = a.money ? +a.money : net(+a.price, a.store !== undefined ? { store: +a.store / 100 } : {});
const r = check({ money, minutes: +a.minutes, channel: a.channel || 'app', cheaper: +(a.cheaper || 1) });
const f = (x, d = 2) => 'Rs ' + x.toFixed(d);
console.log(`Money for talk      ${f(money)}
Cost of the talk    ${f(r.cost)} (${a.minutes} min at ${f(r.rate)})
Talk eats           ${Math.round(r.share * 100)}% of the money
Money buys          ${Math.round(r.buys)} minutes
Clears 40% at       ${f(r.needRate)} a minute (${r.ok ? 'already there' : r.gap.toFixed(1) + 'x cheaper than rented voice today'})
If price halves     ${r.ok ? 'now' : years(r.gap, 2).toFixed(1) + ' years'}`);
