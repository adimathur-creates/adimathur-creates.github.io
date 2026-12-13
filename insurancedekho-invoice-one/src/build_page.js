// node test/run.js && node src/build_page.js
'use strict';
const fs = require('fs'), path = require('path');
const R = require('./recon'), Lm = require('./layout');
const res = JSON.parse(fs.readFileSync(path.join(__dirname, '../results/results.json'), 'utf8'));
const CSS = fs.readFileSync(path.join(__dirname, 'style.css'), 'utf8');
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rs = x => (x < 0 ? '−' : '') + '₹' + Math.abs(Math.round(x)).toLocaleString('en-IN');
const lakh = x => '₹' + (x / 1e5).toFixed(x >= 1e6 ? 1 : 2) + ' lakh';
const fmtDate = d => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const W = res.watch, H = res.hours, I = res.perIns;
const monthsBetween = (a, b) => ((new Date(b) - new Date(a)) / (30.44 * 864e5));
const cS1 = W.first.C.S1, cAs = W.asis.C, bS2 = W.first.B.S2;
const leadC = monthsBetween(cS1.date, cAs.date);
const bShortMonths = res.invoiceView.filter(i => i.insurer === 'B' && i.month >= '2025-06' && i.month <= '2025-10');
const bShortPct = bShortMonths.reduce((s, i) => s + i.owed, 0) / bShortMonths.reduce((s, i) => s + i.brokerage, 0);
const oursTotal = ['A', 'B', 'C'].reduce((s, k) => s + I[k].ours + I[k].overpaid, 0);
const owedNotSilent = I.A.owed + I.B.owed;
const LABEL = { MATCHED: 'Matched', MATCHED_LATE: 'Matched, paid late', SHORT_RATE_OLD_CARD: 'Short: old rate card', SHORT_BASE: 'Short: lower premium (endorsement)', SHORT_UNEXPLAINED: 'Short or over: no rule fits', REVERSED: 'Reversed by insurer (cancellation)', OVERPAID_DUPLICATE: 'Paid twice', PROBABLE_MATCH: 'Probable match, number mistyped', MISSING_FROM_STATEMENT: 'Missing from a statement that exists', UNPAID_NO_ADVICE: 'No advice for the month' };
const ORDER = Object.keys(LABEL);
const statusRows = ORDER.filter(k => res.byStatus[k]).map(k => `<tr><td>${LABEL[k]}</td><td><span class="who ${R.STATUS[k].who}">${{ insurer: 'insurer owes', us: 'our fix', person: 'a person', none: 'done' }[R.STATUS[k].who]}</span></td><td class="num">${res.byStatus[k].lines.toLocaleString('en-IN')}</td><td class="num">${rs(res.byStatus[k].gap)}</td><td>${esc(R.STATUS[k].what)}</td></tr>`).join('');
const insRows = ['A', 'B', 'C'].map(k => `<tr><td>Insurer ${k}${k === 'A' ? ' <span class="pill">pays normally</span>' : k === 'B' ? ' <span class="pill">old rate card Jun–Oct 2025</span>' : ' <span class="pill">stops sending advice Mar 2025</span>'}</td><td class="num">${lakh(I[k].billed)}</td><td class="num">${lakh(I[k].owed)}</td><td class="num">${lakh(I[k].ours)}</td><td class="num">${lakh(I[k].overpaid)}</td></tr>`).join('');
const sampleRows = res.sample.map(r => `<tr><td><code>${esc(r.policyNo)}</code></td><td>${r.insurer}</td><td>${r.month}</td><td class="num">${rs(r.expected)}</td><td class="num">${rs(r.received)}</td><td>${LABEL[r.status]}</td><td class="note">${esc(r.rule)}${r.evidence ? '<br>' + esc(r.evidence) : ''}</td></tr>`).join('');
const m1 = Lm.proposeMapping(['Pol No', 'Issued On', 'Gross Premium', 'Comm %', 'Comm Amount', 'Branch']);
const m2 = Lm.proposeMapping(['Policy Number', 'Risk Start Date', 'OD Premium', 'Net Premium', 'Brokerage', 'GST']);
const chartData = JSON.stringify({ tl: W.timeline, avg: W.avgBill, first: W.first, asis: W.asis });
const confRows = Object.entries(res.conf).map(([k, v]) => `<tr><td>${esc(k.replace('->', '→'))}</td><td class="num">${v.toLocaleString('en-IN')}</td></tr>`).join('');

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Catch it at invoice one: brokerage receivables for a 52-insurer broker · Aditya Mathur</title>
<meta name="description" content="A working three-way brokerage reconciliation and early-warning tool, built on a synthetic book, for a broker that bills 52 insurers. Shows when a silent or short-paying insurer would be caught, which exceptions are the broker's own, and the claim pack per insurer.">
<style>${CSS}</style></head><body><div class="wrap">
<p class="kicker">Brokerage receivables · reconciliation · written for InsuranceDekho's Founder's Office</p>
<h1>Catch it at invoice one</h1>
<p class="lede">On 11 December, Go Digit disclosed that InsuranceDekho's parent had invoked arbitration over ₹204 crore of brokerage on 158 invoices raised between October 2024 and November 2025. Go Digit says nothing is due. I don't know the merits, and InsuranceDekho's finance team knows far more than any outsider. A dispute like this is usually about what is owed, not who noticed first, so earlier warning alone would not settle it. What I could test from outside is the layer underneath, for all 52 insurers rather than one: can we show, policy by policy, what each insurer owes and why, do we clear our own mistakes before we claim, and how early does a silent or short-paying insurer show up? I built the tool I would want on day one for that, and ran it on a made-up book.</p>
<div class="byline"><span>Aditya Mathur</span><span>December 2026</span><span><a href="https://github.com/adimathur-creates/adimathur-creates.github.io/tree/main/insurancedekho-invoice-one">Code, tests and claim packs</a></span><span><a href="../insurancedekho-forty-rupees/">Companion: Forty rupees a policy</a></span></div>
<p class="disclaimer">Independent work, not affiliated with InsuranceDekho or any insurer. There is no real data here: three made-up insurers, 15 months, ${res.total.toLocaleString('en-IN')} policies. Every rate, volume, TDS rate, due date and minute count is my assumption and is shown <span class="assume">like this</span>. Public facts are cited at the end.</p>

<section class="tldr"><h2>What I found</h2><ul>
<li><b>A silent insurer shows up ${leadC.toFixed(0)} months earlier at invoice level.</b> Watching total past-due once a month, Insurer C surfaces on ${fmtDate(cAs.date)} with <b>${cAs.openInv} invoices</b> open. A rule on each invoice ("15 days past due and no remittance advice") raises it on ${fmtDate(cS1.date)} with <b>${cS1.openInv}</b> open.</li>
<li><b>An insurer that pays every month but on the old rate card never shows up on a total view.</b> Insurer B paid about ${Math.round(bShortPct * 100)}% short for five months, but money kept landing, so past-due never looked large. Checking each remittance against the current card raises it on ${fmtDate(bS2.date)}, a month after the second short advice.</li>
<li><b>Before you claim, clean your own side.</b> At my error rates, the broker's own corrections (cancellations still billed, endorsements not booked, duplicates the insurer paid twice) add up to ${lakh(oursTotal)}. That is more than the two normal insurers owe us (${lakh(owedNotSilent)}). In a dispute, these come back as counter-claims.</li>
<li><b>Matching stays in rules a finance person can read.</b> AI goes at the edges: reading 52 different statement layouts (approved by a person once per insurer) and drafting the claim letter from the pack.</li>
</ul></section>
<div class="stats">
<div class="stat"><b>${res.total.toLocaleString('en-IN')}</b><span>policies given one status, a rule and an owner in one pass</span></div>
<div class="stat"><b>${Math.round(H.manual)} → ${Math.round(H.exceptions)} hrs</b><span>person-hours for the 15 months, matching every line vs reviewing exceptions only</span></div>
<div class="stat"><b>${cS1.openInv} vs ${cAs.openInv}</b><span>invoices open when the silent insurer is raised: invoice rule vs monthly total</span></div>
<div class="stat"><b>0</b><span>alarms on the insurer that pays normally</span></div>
</div>

<h2><span class="n">1</span>Why this is a founder's-office problem, not just a finance one</h2>
<ul>
<li><b>Brokerage is the business.</b> In FY24, insurance brokerage was ₹726.6 crore of ₹743.6 crore operating revenue. FY25 operating revenue was about ₹1,290 crore, and the largest cost was partner payouts, ₹836.8 crore. If partners are paid before the insurer pays the broker (I don't know whether they are), every short-paid line is cash already spent.</li>
<li><b>The book just got bigger and messier.</b> After the RenewBuy merger the combined business lists 750+ products from 52 insurers. Two broking businesses mean two intermediary codes and two ledgers to reconcile against the same insurers.</li>
<li><b>The rules are about to multiply the rates.</b> IRDAI's September paper proposes product-wise caps, lower commission on renewals than first sales, a 10–20% bonus for smaller towns and rural areas, and recovery of commission when mis-selling is proven. Every one of those adds rates an insurer can get wrong, or reversals it can make. An expert committee is due to report by 31 December.</li>
<li><b>A listing puts receivables under a light.</b> With an IPO planned, ageing brokerage receivables and disputed amounts are numbers investors and auditors will ask about.</li>
</ul>

<h2><span class="n">2</span>How it works</h2>
<div class="flow">
<div class="card"><b>Our bookings</b><small>policy, insurer, line, premium base, rate card version, intermediary code</small></div>
<div class="card"><b>Our invoice</b><small>one per insurer per month, brokerage + 18% GST</small></div>
<div class="card"><b>Insurer's remittance advice</b><small>policy-level lines in the insurer's own layout and number format</small></div>
<div class="card"><b>Bank receipt</b><small>brokerage + GST − <span class="assume">${res.params.TDS * 100}% TDS</span>, never equal to the invoice</small></div>
</div>
<p>Policy numbers are normalised first (Insurer B writes slashes, Insurer C pads zeros and drops separators). Then every policy gets exactly one status from nine rules, in order. The first rule that fits decides, and the row records which one. Nothing is fuzzy-matched without a person: a mistyped number is offered as a probable match, never auto-closed.</p>
<div class="tablewrap"><table><thead><tr><th>Status</th><th>Who acts</th><th class="num">Lines</th><th class="num">Gap</th><th>Next step</th></tr></thead><tbody>${statusRows}</tbody></table></div>
<p class="note">Gap = expected brokerage minus what the insurer paid. Negative means we were overpaid.</p>

<h3>By insurer</h3>
<div class="tablewrap"><table><thead><tr><th>Insurer</th><th class="num">Billed (15 months)</th><th class="num">Insurer owes us</th><th class="num">Our corrections</th><th class="num">Overpaid to us</th></tr></thead><tbody>${insRows}</tbody></table></div>
<p class="note">"Our corrections" are cancellations we still billed and endorsements we never booked. "Overpaid to us" is duplicate payments we should offset before the insurer finds them.</p>

<h2><span class="n">3</span>When each problem would have been raised</h2>
<p>I replayed the 15 months week by week, using only what the broker would have known on each date (advice for a month arrives with its receipt around the 20th of the next month). Four rules:</p>
<ul>
<li><b>S1, silent invoice:</b> ${esc(W.RULES.S1)}</li>
<li><b>S2, repeated short-pay:</b> ${esc(W.RULES.S2)}</li>
<li><b>S3, exposure:</b> ${esc(W.RULES.S3)}</li>
<li><b>Comparison, a monthly total view:</b> ${esc(W.RULES.ASIS)} <span class="note">(a stand-in for a typical monthly review; I don't know how InsuranceDekho's finance team works today)</span></li>
</ul>
<div class="chart" id="ch"><div class="tabs" role="tablist"><button data-k="C" aria-selected="true">Insurer C: goes silent</button><button data-k="B" aria-selected="false">Insurer B: old rate card</button><button data-k="A" aria-selected="false">Insurer A: pays normally</button></div><svg viewBox="0 0 900 300" role="img" aria-label="Past-due brokerage over time, in months of billing"></svg><div class="tip"></div><p class="note" id="chnote"></p></div>
<p>The point for Insurer C is not the exact dates, which come from my made-up timings. It is that a rule on each invoice fires on the first missed one, while any total view waits for the pile to grow. The point for Insurer B is sharper: a total view never fires, because the insurer is paying, just not enough.</p>

<h2><span class="n">4</span>What finance gets: a claim pack per insurer</h2>
<p>For every insurer that owes money, one file lists each policy, expected brokerage, what was paid, the claim, and the evidence (which rate card version was applied, which month has no advice). That turns "you owe us ₹X" into a list the insurer\'s finance team can check line by line. Download: <a href="results/claim_pack_insurer_B.csv">Insurer B</a> · <a href="results/claim_pack_insurer_C.csv">Insurer C</a>.</p>
<div class="tablewrap"><table><thead><tr><th>Policy</th><th>Ins.</th><th>Month</th><th class="num">Expected</th><th class="num">Paid</th><th>Status</th><th>Rule and evidence</th></tr></thead><tbody>${sampleRows}</tbody></table></div>

<h2><span class="n">5</span>Where it breaks</h2>
<ul>
<li><b>The perfect score proves less than it looks.</b> It labels ${res.right.toLocaleString('en-IN')} of ${res.total.toLocaleString('en-IN')} lines the same as the hidden labels, and ${res.right2.toLocaleString('en-IN')} of ${res.total2.toLocaleString('en-IN')} on a second random book. But I wrote both the errors and the rules, so this only shows the rules do what I meant. The real test is one month of one insurer's actual advice.</li>
<li><b>Two causes on one policy.</b> If an endorsement and an old rate card hit the same policy, it is labelled as the endorsement and the rate part is missed. A hand-written test (<code>test/edges.js</code>) keeps this visible.</li>
<li><b>Twins.</b> When two of our policies share an issue date and premium and the insurer mistypes both numbers, it refuses to pair them and sends both to a person. That is deliberate.</li>
<li><b>What I left out:</b> slab and volume-linked rates, rewards paid outside brokerage, GST credit timing, partial remittances inside a month, and insurers that send advice only at summary level. Each needs a rule once I see the real files.</li>
</ul>
<details><summary class="note">Full comparison with the hidden labels</summary><div class="tablewrap"><table><thead><tr><th>Hidden label → engine status</th><th class="num">Lines</th></tr></thead><tbody>${confRows}</tbody></table></div></details>

<h2><span class="n">6</span>Where AI fits, and where it doesn't</h2>
<p>No model decides whether money is owed. Those rules are short enough for a finance person to read and an auditor to test. AI earns its place in two narrow jobs:</p>
<div class="grid2">
<div class="card"><h3>Reading 52 layouts</h3><p>Each insurer sends advice in its own columns. A mapper proposes which column is which and stops when it isn't sure. A person approves the mapping once per insurer. Today it uses a synonym list; an LLM would only widen what it can propose, not what it can approve.</p>
<p class="note">Headers <code>Pol No, Issued On, Gross Premium, Comm %, Comm Amount, Branch</code> → ${m1.needsPerson ? 'needs a person' : 'mapped, no person needed'}.<br>Headers <code>Policy Number, Risk Start Date, OD Premium, Net Premium, Brokerage, GST</code> → ${m2.needsPerson ? 'needs a person: ' + m2.unsure.map(u => u.field + (u.candidates.length ? ' (' + u.candidates.join(' or ') + '?)' : ' (not in this file)')).join('; ') : 'mapped'}.</p></div>
<div class="card"><h3>Drafting the claim</h3><p>Turning a claim pack of hundreds of lines into a letter an insurer's finance team can act on: totals by month, the rate card clause, the five largest lines. A person sends it. The pack, not the letter, is the evidence.</p></div>
</div>

<h2><span class="n">7</span>The hours</h2>
<p>Matching every line by hand at <span class="assume">${H.MIN_MANUAL} minutes a line</span> is about ${Math.round(H.manual)} hours for this book. With the engine, a person looks at ${H.perLine} exception lines at <span class="assume">${H.MIN_EXC} minutes</span> each and ${H.perBatch} insurer-months of unpaid or old-card lines at <span class="assume">${H.MIN_BATCH} minutes</span> each: about ${Math.round(H.exceptions)} hours. Real volumes are far larger than my ${res.total.toLocaleString('en-IN')} policies, so the ratio matters more than the hours.</p>

<h2><span class="n">8</span>My first 90 days on this, as a Founder's Office associate</h2>
<ol>
<li><b>Weeks 1–2: size it.</b> Pull one month of advice from the five insurers with the largest billing, plus our booking extract and the signed rate cards. Run them through. Output: past-due by insurer by age, and how much of the gap is ours.</li>
<li><b>Weeks 3–6: make it a habit.</b> Turn on S1–S3 as a weekly list for finance and the insurer-relations owner for each insurer. Clear our side first: credit notes for reversals, offsets for duplicates, fixes for codes.</li>
<li><b>Weeks 7–12: cover the book.</b> Add the remaining insurers, approve each layout once, map ex-RenewBuy codes, and send claim packs monthly instead of yearly.</li>
</ol>
<p><b>How I'd know it worked:</b> share of lines closed without a person; brokerage past due more than 45 days, by insurer; days from the first short advice to a claim sent; credit notes issued before an insurer asks.</p>

<h2><span class="n">9</span>What I don't know</h2>
<ul>
<li>How InsuranceDekho's finance team reconciles today. It may already do much of this. If so, the useful part here is S2, the short-pay rule a total view misses.</li>
<li>The real rate card structure, TDS treatment and due dates in broker agreements.</li>
<li>Whether every insurer sends policy-level advice for every line of business.</li>
<li>Anything about the merits of the Go Digit matter. This page is about process, not that dispute.</li>
</ul>

<h2>Sources</h2>
<ul class="sources">
<li>Inc42, "InsuranceDekho Invokes Arbitration Against Go Digit, Seeks ₹204 Cr In Dues", 12 Dec 2026 (158 invoices, Oct 2024–Nov 2025; Go Digit disputes the claim; 52 insurers, 750+ products after the RenewBuy merger).</li>
<li>Entrackr / Inc42 on FY24 results (brokerage ₹726.6 crore of ₹743.6 crore operating revenue); Inc42 and MCA-based reports on FY25 (operating revenue about ₹1,290 crore, net loss ₹47.5 crore, partner payouts ₹836.8 crore).</li>
<li>IRDAI consultation paper, "Recalibrating Economics of Insurance Distribution", 23 Sep 2026, as summarised by Lexology and Monocept (renewal vs first-sale commission, 10–20% bonus for smaller towns and rural areas, recovery of commission on proven mis-selling); Bharatsure and Inc42 on the expert committee due 31 Dec 2026.</li>
</ul>
<p class="note">Run it: <code>node test/run.js && node test/edges.js && node src/build_page.js</code></p>
</div>
<script>
const D=${chartData};
(function(){
const box=document.getElementById('ch'), svg=box.querySelector('svg'), tip=box.querySelector('.tip'), note=document.getElementById('chnote');
const W=900,H=300,L=52,R=16,T=18,B=34, fmt=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'2-digit',timeZone:'UTC'});
function draw(k){
  const tl=D.tl[k], avg=D.avg[k], ys=tl.map(p=>p.openRs/avg), maxY=Math.max(4,Math.ceil(Math.max(...ys)+.5));
  const t0=new Date(tl[0].date), t1=new Date(tl[tl.length-1].date), x=d=>L+(new Date(d)-t0)/(t1-t0)*(W-L-R), y=v=>T+(1-v/maxY)*(H-T-B);
  let s='';
  for(let v=0;v<=maxY;v++){s+='<line x1="'+L+'" x2="'+(W-R)+'" y1="'+y(v)+'" y2="'+y(v)+'" stroke="var(--grid)"/><text x="'+(L-8)+'" y="'+(y(v)+4)+'" text-anchor="end">'+v+'</text>';}
  ['2024-12-01','2025-03-01','2025-06-01','2025-09-01','2025-12-01'].forEach(d=>{s+='<text x="'+x(d)+'" y="'+(H-12)+'" text-anchor="middle">'+new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{month:'short',year:'numeric',timeZone:'UTC'})+'</text>';});
  s+='<text x="12" y="'+(T+4)+'" transform="rotate(-90 12 '+(T+4)+')" text-anchor="end">past due, months of billing</text>';
  s+='<polyline fill="none" stroke="var(--accent)" stroke-width="2.5" points="'+tl.map((p,i)=>x(p.date)+','+y(ys[i])).join(' ')+'"/>';
  const marks=[]; const f=D.first[k]||{}; for(const r of ['S1','S2','S3']) if(f[r]) marks.push([r,f[r],'var(--good)']); if(D.asis[k]) marks.push(['Monthly total',D.asis[k],'var(--bad)']);
  marks.sort((a,b)=>a[1].date.localeCompare(b[1].date)).forEach((m,i)=>{const X=x(m[1].date);s+='<line x1="'+X+'" x2="'+X+'" y1="'+T+'" y2="'+(H-B)+'" stroke="'+m[2]+'" stroke-dasharray="4 3" stroke-width="1.5"/><text class="lab" x="'+(X+5)+'" y="'+(T+14+i*16)+'" style="fill:'+m[2]+'">'+m[0]+' · '+fmt(m[1].date)+' · '+m[1].openInv+' open</text>';});
  s+='<rect x="'+L+'" y="'+T+'" width="'+(W-L-R)+'" height="'+(H-T-B)+'" fill="transparent" id="hit"/>';
  svg.innerHTML=s;
  svg.querySelector('#hit').onmousemove=e=>{const r=svg.getBoundingClientRect(),px=(e.clientX-r.left)/r.width*W;let i=0,b=1e9;tl.forEach((p,j)=>{const dd=Math.abs(x(p.date)-px);if(dd<b){b=dd;i=j;}});const p=tl[i];tip.style.opacity=1;tip.style.left=Math.min(r.width-200,(x(p.date)/W*r.width)+12)+'px';tip.style.top='40px';tip.textContent=fmt(p.date)+': '+p.openInv+' invoices open, ₹'+p.openRs.toLocaleString('en-IN')+' past due';};
  svg.querySelector('#hit').onmouseleave=()=>tip.style.opacity=0;
  note.textContent = k==='C'?'Green: invoice-level rules. Red: the monthly total view. Insurer C keeps climbing because nothing is paid from March 2025.':k==='B'?'Insurer B never crosses the monthly-total threshold. Only the short-pay rule (S2) sees it.':'Insurer A has normal noise (cancellations, typos, late payments) and raises nothing.';
}
box.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{box.querySelectorAll('.tabs button').forEach(c=>c.setAttribute('aria-selected',c===b));draw(b.dataset.k);});
draw('C');
})();
</script>
</body></html>`;
fs.writeFileSync(path.join(__dirname, '../index.html'), html);
console.log('wrote index.html', html.length);
