(function () {
const $ = id => document.getElementById(id);
const fmt = x => Math.round(x).toLocaleString('en-IN');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let world = null, lastKey = '';
function knobs() { return { attrition: +$('k-attr').value / 100, runAsBuilder: +$('k-personal').value / 100 }; }
function simKnobs() { return { gateAbandon: +$('k-giveup').value / 100, claimRate: +$('k-claim').value / 100 }; }
function labels() { $('v-attr').textContent = $('k-attr').value + '%'; $('v-personal').textContent = $('k-personal').value + '%'; $('v-giveup').textContent = $('k-giveup').value + '%'; $('v-claim').textContent = $('k-claim').value + '%'; }
function run() {
  labels();
  const key = JSON.stringify(knobs());
  if (key !== lastKey) { world = Estate.make(knobs()); lastKey = key; }
  const r = Sim.compare(world, simKnobs());
  const rows = [
    ['Automations that change data, running with nobody answerable (weeks)', m => fmt(m.zombieWeeks)],
    ['…of them high blast radius', m => fmt(m.zombieHighWeeks)],
    ['Things with no active owner at month 12', m => fmt(m.orphansEnd)],
    ['…of them still used by 50+ people', m => fmt(m.orphansEndBig)],
    ['Never built (builder gave up at publish)', m => fmt(m.notBuilt)],
    ['People-weeks of work served', m => fmt(m.valueUserWeeks)],
    ['People-weeks lost to broken tools', m => fmt(m.brokenUserWeeks)],
    ['Hours: builders + IT + team leads', m => fmt(m.builderHours + m.itHours + m.leadHours)],
    ['AI spend on automations nobody uses', m => '₹' + (m.wasteSpend / 1e5).toFixed(1) + ' lakh'],
  ];
  $('out').innerHTML = '<table><tr><th></th>' + r.map(m => `<th class="num">${esc(Sim.POLICIES[m.policy].label)}</th>`).join('') + '</tr>' + rows.map(([lab, f]) => `<tr><td>${lab}</td>${r.map(m => `<td class="num">${f(m)}</td>`).join('')}</tr>`).join('') + '</table>';
}
function cardFor(tier) {
  const w = world || Estate.make();
  const a = w.artifacts.find(x => Tier.tier(x) === tier && w.builders[x.builder].exit != null && x.unattended === (tier !== 'low')) || w.artifacts.find(x => Tier.tier(x) === tier && w.builders[x.builder].exit != null);
  const c = Card.card(a, w, w.builders[a.builder].exit);
  $('card').innerHTML = `<div class="note" style="text-transform:uppercase;letter-spacing:.06em">Handover · ${c.tier} blast radius</div><table style="margin-top:6px">${c.lines.map(([k, v]) => `<tr><td style="width:180px" class="note">${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table><div style="display:flex;gap:8px;flex-wrap:wrap">${c.choices.map((x, i) => `<span class="pill" style="border:1px solid var(--line);border-radius:999px;padding:4px 10px;font-size:13px${i === 0 ? ';background:var(--accent);color:#fff;border-color:var(--accent)' : ''}">${esc(x)}</span>`).join('')}</div><p class="note" style="margin:8px 0 0">${esc(c.deadline)}. Everyone who uses it is told before anything is paused.</p>`;
}
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('#knobs input').forEach(x => x.addEventListener('change', run));
  document.querySelectorAll('#knobs input').forEach(x => x.addEventListener('input', labels));
  $('tiers').addEventListener('click', e => { const t = e.target.dataset.t; if (!t) return; [...$('tiers').children].forEach(b => b.classList.toggle('on', b === e.target)); cardFor(t); });
  run(); cardFor('high');
});
})();
