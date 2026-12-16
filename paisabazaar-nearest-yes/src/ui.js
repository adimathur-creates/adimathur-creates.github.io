// Browser side of the prototype. Uses Engine, View, Explain and LENDERS from the inlined files.
(function () {
const $ = id => document.getElementById(id);
const inr = x => '₹' + Math.round(x).toLocaleString('en-IN');
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PRESETS = {
  over: { label: 'Asks for more than any lender gives', score: 702, income: 28000, emp: 'salaried', workM: 20, age: 26, existingEmi: 4000, amount: 500000, tenure: 36, city: 'tier1' },
  close: { label: '10 points short', score: 640, income: 30000, emp: 'salaried', workM: 18, age: 29, existingEmi: 0, amount: 200000, tenure: 36, city: 'metro' },
  ntc: { label: 'No credit history', score: null, income: 22000, emp: 'salaried', workM: 14, age: 23, existingEmi: 0, amount: 100000, tenure: 24, city: 'tier2' },
  se: { label: 'Self-employed, smaller town', score: 715, income: 45000, emp: 'self', workM: 48, age: 38, existingEmi: 8000, amount: 800000, tenure: 60, city: 'tier2' },
  ok: { label: 'Strong profile', score: 780, income: 65000, emp: 'salaried', workM: 40, age: 31, existingEmi: 0, amount: 600000, tenure: 48, city: 'metro' },
};
let lang = 'en';
function read() {
  const noHist = $('f-nohist').checked;
  return { score: noHist ? null : +$('f-score').value, income: +$('f-income').value, emp: $('f-emp').value, workM: +$('f-work').value, age: +$('f-age').value, existingEmi: +$('f-emi').value, amount: +$('f-amount').value, tenure: +$('f-tenure').value, city: $('f-city').value };
}
function fill(p) {
  $('f-score').value = p.score == null ? 700 : p.score; $('f-nohist').checked = p.score == null; $('f-income').value = p.income; $('f-emp').value = p.emp; $('f-work').value = p.workM;
  $('f-age').value = p.age; $('f-emi').value = p.existingEmi; $('f-amount').value = p.amount; $('f-tenure').value = p.tenure; $('f-city').value = p.city;
}
function offerRows(list) {
  return list.map(o => `<tr><td>${esc(o.lender)}</td><td class="num">${inr(o.amount)}</td><td class="num">${o.tenure} mo</td><td class="num"><b>${o.apr.toFixed(2)}%</b><br><span class="note">rate ${o.rate}%</span></td><td class="num">${inr(o.emi)}</td><td class="num">${inr(o.fee)}</td><td class="note">${esc(o.penal)}</td><td class="note"><u>KFS</u></td></tr>`).join('');
}
const HEAD = '<tr><th>Lender</th><th class="num">Amount</th><th class="num">Tenure</th><th class="num">APR</th><th class="num">EMI</th><th class="num">Fee + GST</th><th>Penal charges</th><th>KFS</th></tr>';
function nearestBox(a, n) {
  if (!n) return '';
  const c = n.change, count = n.unlocks.length;
  const cnt = k => k + (k === 1 ? ' lender' : ' lenders');
  const L = LENDERS.filter(l => n.unlocks.some(u => u.startsWith('Lender ' + l.id + ' ')));
  let line, extra = '';
  if (c.type === 'longer_tenure') {
    const rates = L.map(l => Engine.priceFor(l, a.score)); const r = Math.min(...rates);
    const int = T => Engine.emi(a.amount, r, T) * T - a.amount;
    const up = Math.round((int(c.tenure) / int(a.tenure) - 1) * 100);
    const longer = Explain.say('longer_tenure', lang, { tenure: c.tenure, count: cnt(count), extra: up + '%' });
    if (n.alt) { line = Explain.say('lower_amount', lang, { amount: n.alt.amount }); extra = `<p class="note">${lang === 'hi' ? 'Ya poora amount, lambe tenure par' : 'Or keep the full amount over a longer tenure'}: ${esc(longer)}</p>`; }
    else line = longer;
  } else if (c.type === 'lower_amount') {
    line = Explain.say('lower_amount', lang, { amount: c.amount });
    if (c.stretched && n.alt) extra = `<p class="note">${inr(c.amount)} needs a longer tenure. At your own ${a.tenure} months the most is ${inr(n.alt.amount)}.</p>`;
    else if (c.stretched) extra = '<p class="note">This needs a longer tenure than you picked.</p>';
  } else if (c.type === 'reduce_emi') line = Explain.say('reduce_emi', lang, { by: c.by, count: cnt(count) });
  else if (c.type === 'raise_score') line = Explain.say('raise_score', lang, { points: c.points, count: cnt(count) });
  else if (c.type === 'wait_in_job') line = Explain.say('wait_in_job', lang, { months: c.months, count: cnt(count) });
  else if (c.type === 'score_and_time') line = Explain.say('score_and_time', lang, { points: c.points, months: c.months, count: cnt(count) });
  else line = Explain.say(c.type, lang, {});
  const when = { now: 'Possible today', weeks: 'Possible in weeks', months: 'Possible in months', build: 'Start a credit history', structural: 'Not likely soon' }[n.horizon];
  return `<div class="callout"><div class="note" style="text-transform:uppercase;letter-spacing:.06em">Nearest yes · ${when}</div><p style="margin:4px 0 6px;font-size:16px">${esc(line)}</p>${extra}<p class="note" style="margin:0">It names a change and how many lenders it opens. It never names one lender to pick.</p></div>`;
}
function render() {
  const a = read(), s = View.screen(LENDERS, a);
  const groups = [['months', 'Could change in months'], ['build', 'Needs a credit history'], ['weeks', 'Needs lower EMIs first'], ['now', 'Cannot lend this amount'], ['structural', 'Not likely to change soon']];
  let html = `<p class="note">Sorted by: ${esc(View.SORT_RULE)}</p>`;
  html += s.matched.length ? `<h3>${s.matched.length} lender${s.matched.length > 1 ? 's' : ''} can lend ${inr(a.amount)}</h3><div class="tablewrap"><table>${HEAD}${offerRows(s.matched)}</table></div>` : `<h3>No lender can lend ${inr(a.amount)} over ${a.tenure} months today</h3>`;
  html += nearestBox(a, s.nearest);
  const all = s.matched.concat(s.lower);
  if (a.score == null && all.length && Math.min(...all.map(o => o.apr)) >= 30) html += `<div class="callout"><div class="note" style="text-transform:uppercase;letter-spacing:.06em">New to credit</div><p style="margin:4px 0 0;font-size:16px">${esc(Explain.say('ntc_pair', lang, { apr: Math.min(...all.map(o => o.apr)).toFixed(1) + '%' }))}</p></div>`;
  if (s.lower.length) html += `<h3>${s.lower.length} lender${s.lower.length > 1 ? 's' : ''} can lend a smaller amount</h3><p class="note">Shown apart from the offers above, because they do not match what you asked for.</p><div class="tablewrap"><table>${HEAD}${offerRows(s.lower)}</table></div>`;
  html += `<h3>${s.unmatched.length} lender${s.unmatched.length === 1 ? '' : 's'} did not match</h3>`;
  for (const [h, title] of groups) {
    const rows = s.unmatched.filter(u => u.horizon === h); if (!rows.length) continue;
    html += `<p style="margin:10px 0 4px"><b>${title}</b></p><ul style="margin-top:0">${rows.map(u => `<li>${esc(u.lender)}: ${esc(u.reason)}${u.more.length ? `<span class="note"> · also: ${esc(u.more.join('; '))}</span>` : ''}</li>`).join('')}</ul>`;
  }
  $('screen').innerHTML = html;
}
document.addEventListener('DOMContentLoaded', () => {
  $('presets').innerHTML = Object.entries(PRESETS).map(([k, p]) => `<button data-k="${k}">${esc(p.label)}</button>`).join('');
  $('presets').addEventListener('click', e => { const k = e.target.dataset.k; if (!k) return; [...$('presets').children].forEach(b => b.classList.toggle('on', b === e.target)); fill(PRESETS[k]); render(); });
  document.querySelectorAll('#form input, #form select').forEach(x => x.addEventListener('input', render));
  $('langs').addEventListener('click', e => { if (!e.target.dataset.l) return; lang = e.target.dataset.l; [...$('langs').children].forEach(b => b.classList.toggle('on', b === e.target)); render(); });
  $('presets').children[0].classList.add('on'); fill(PRESETS.over); render();
});
})();
