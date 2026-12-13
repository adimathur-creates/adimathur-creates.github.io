// Builds ../index.html. Run: node test/run.js && node src/build_page.js
const fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const M = require('./model'), S = require('./suitability'), CASES = require('./cases');
const CSS = R('style.css');
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const rs = x => (x < 0 ? '−' : '') + 'Rs ' + Math.abs(Math.round(x)).toLocaleString('en-IN');
const P = id => M.PRODUCTS.find(p => p.id === id);
const U = Object.fromEntries(M.PRODUCTS.map(p => [p.id, M.unit(p)]));
const pct = x => Math.round(x * 100) + '%';

const capRows = [
  ['Motor, new vehicle: third party', '0%', '2.5%'], ['Motor, new vehicle: own damage', '5%', '10%'],
  ['Motor, old vehicle: third party', '2.5%', '5%'], ['Motor, old vehicle: own damage', '10%', '15%'],
  ['Individual health: first purchase', '15%', '20%'], ['Individual health: renewal or porting', '5%', '10%'],
  ['Pure term life, regular pay: first year / renewal', '25% / 7.5%', '30% / 10%'],
].map(r => `<tr><td>${r[0]}</td><td class="num"><b>${r[1]}</b></td><td class="num">${r[2]}</td></tr>`).join('');

const caseRows = CASES.map(t => {
  const got = S.check(t.c).flags;
  return `<tr><td class="num">${t.id}</td><td>${esc(t.who)}</td><td>${got.length ? got.map(f => esc(f.text)).join('<br>') : '<span class="note">No flag</span>'}</td><td>${got.length === t.expect.length ? 'Matches' : 'Differs'}</td></tr>`;
}).join('');

const mins2w = U.old2w.minutes, minsCar = U.oldcar.minutes, minsHealth = U.healthNew.minutes;
const share2 = M.maxPartnerShare(P('old2w'), 2), shareH = M.maxPartnerShare(P('healthNew'), 30);

const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Forty rupees a policy: InsuranceDekho under IRDAI's proposed caps · Aditya Mathur</title>
<meta name="description" content="What IRDAI's proposed commission caps leave on one POSP-sold policy, product by product, how many minutes of human handling each policy can still pay for, and what has to change in the partner app before the caps start.">
<style>${CSS}</style></head><body><div class="wrap">
<p class="kicker">Insurance distribution · unit economics · written for InsuranceDekho's Founder's Office</p>
<h1>Forty rupees a policy</h1>
<p class="lede">When IRDAI's consultation paper came out on 23 September, InsuranceDekho gave the press one example: a Rs 800 own-damage premium on a new two-wheeler, at the proposed 5% cap, leaves about Rs 40 with the distributor, before the POSP is paid. I wanted to see that example through to the end. What is left after the partner, after verification and tech, and how many minutes of a person's time can each kind of policy still pay for?</p>
<div class="byline"><span>Aditya Mathur</span><span>Bengaluru</span><span>November 2026</span><span><a href="https://github.com/adimathur-creates/adimathur-creates.github.io/tree/main/insurancedekho-forty-rupees">Model, test cases and code</a></span></div>
<p class="disclaimer">Independent work, not affiliated with InsuranceDekho. The caps come from IRDAI's paper as summarised by two law firms (sources at the end); I have not seen the paper itself, and the final rules can change. Every premium, payout share and cost is my assumption, shown with a dotted underline. The point is the shape of the answer, and the controls let anyone put in the real numbers.</p>

<section class="tldr"><h2>What I found</h2><ul>
<li><b>Two-wheelers can't pay for a single human minute.</b> At my defaults, a new two-wheeler own-damage policy loses ${rs(-U.new2w.afterFixed)} before anyone touches it. An old two-wheeler leaves enough for about <b>${mins2w.toFixed(1)} minutes</b> of an ops person's time. One support call or one manual inspection fix and the policy is a loss.</li>
<li><b>Health and term are fine.</b> A first health policy can pay for about ${Math.round(minsHealth)} minutes, a car policy about ${Math.round(minsCar)}. The caps don't kill the business. They kill the idea that every policy gets the same handling.</li>
<li><b>So the work is three things:</b> make two-wheeler sales and service fully zero-touch; pay partners by product instead of one flat share; and put a suitability check inside the sale flow before mis-selling clawbacks and public seller records arrive.</li>
<li><b>The one-IDE rule raises the stakes.</b> A POSP may work with only one distributor. Every partner who today sells for two platforms has to pick one, and the payout grid is what they'll compare.</li>
</ul></section>

<div class="stats">
<div class="stat"><b>Rs 40</b><span>whole distributor commission on a Rs 800 new two-wheeler own-damage premium</span></div>
<div class="stat"><b>${rs(U.new2w.afterFixed)}</b><span>left on it after the partner, verification and tech (my defaults)</span></div>
<div class="stat"><b>${mins2w.toFixed(1)} min</b><span>of human handling an old two-wheeler policy can pay for</span></div>
<div class="stat"><b>${Math.round(minsHealth)} min</b><span>for a first health policy, the same model</span></div>
</div>

<h2><span class="n">1</span>What the paper proposes</h2>
<p>IRDAI's consultation paper, <i>Recalibrating Economics of Insurance Distribution</i>, was released on 23 September 2026. Comments closed on 25 October. <b>Update, 13 December:</b> nothing is final yet. On 23 November IRDAI set up an expert committee to review more than 2 lakh responses, with a report due by 31 December, and reports say IRDAI may ease some caps and phase the changes in. Read every cap below as the proposal, not the rule. PB Fintech and Turtlemint lost over 47% each in the weeks after. For a POSP-led platform, five parts matter most:</p>
<ul>
<li><b>Hard caps by product, lower for distributors than for agents.</b> InsuranceDekho, as a broker, would become an Insurance Distribution Entity (IDE) and get the lower column below.</li>
<li><b>The POSP is paid out of the IDE's capped commission.</b> The paper wants a single level of payout, not layers.</li>
<li><b>One POSP, one IDE.</b> A POSP may not work with more than one distributor.</li>
<li><b>Suitability becomes enforceable.</b> Documented needs analysis above a ticket size, reasons recorded when the customer departs from the recommendation, and direct customer verification (OTP, face match, dedupe) before issue.</li>
<li><b>Clawback and public records.</b> Insurers claw back commission on mis-sold and cancelled policies, each policy is tagged to the seller, and mis-selling records would be public.</li>
</ul>
<div class="tablewrap"><table><thead><tr><th>Retail line (% of premium)</th><th class="num">IDE cap</th><th class="num">Agent cap</th></tr></thead><tbody>${capRows}</tbody></table></div>
<p class="note">Small towns get more: +10% of the first-year cap in towns under 10 lakh people, +20% in towns under 50,000 and rural areas. "Commission" is all-inclusive: incentives, rewards, trips and brand payments all count against the cap.</p>

<h2><span class="n">2</span>What one policy leaves</h2>
<p>For each policy: premium × cap = commission. The partner gets a share. Some policies get clawed back. Verification and tech cost a fixed amount per policy. Whatever is left, divided by what a minute of an ops person costs, is how much human handling that policy can afford.</p>
<div class="controls" id="ctl">
<div><label>Where the policy is sold<select id="place">${Object.entries(M.UPLIFT).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select></label></div>
<div><label>Partner's share of commission: <output id="o-share"></output><input type="range" id="share" min="0" max="0.9" step="0.05" value="${M.DEFAULTS.partnerShare}"></label></div>
<div><label>Verification + tech per policy: <output id="o-fixed"></output><input type="range" id="fixed" min="0" max="80" step="5" value="${M.DEFAULTS.fixedPerPolicy}"></label></div>
<div><label>Cost of one ops minute: <output id="o-min"></output><input type="range" id="min" min="2" max="15" step="0.5" value="${M.DEFAULTS.costPerMin}"></label></div>
<div><label>Policies clawed back: <output id="o-claw"></output><input type="range" id="claw" min="0" max="0.1" step="0.005" value="${M.DEFAULTS.clawbackRate}"></label></div>
</div>
<div class="tablewrap"><table id="unit"><thead><tr><th>Policy</th><th class="num">Premium</th><th class="num">Commission</th><th class="num">To partner</th><th class="num">Platform keeps</th><th class="num">After fixed costs</th><th class="num">Human minutes it can pay for</th></tr></thead><tbody></tbody></table></div>
<div class="chart" id="chart"><svg viewBox="0 0 900 250" role="img" aria-label="Human minutes each policy can pay for"></svg><div class="tip" id="tip"></div></div>
<p class="note">Premiums: ${M.PRODUCTS.map(p => `<b>${esc(p.name)}</b>, ${esc(p.premiumNote)}`).join('; ')}. Defaults: <span class="assume">partner share 60%</span>, <span class="assume">Rs 25 for verification and tech</span>, <span class="assume">Rs 6 an ops minute</span> (about Rs 50,000 a month, loaded, over 140 working hours), <span class="assume">2% clawed back</span>. I assume the platform can recover the partner's part of a clawback; if it can't, the platform's loss is bigger.</p>

<h2><span class="n">3</span>What it means</h2>
<h3>a. Two-wheelers have to be zero-touch, end to end</h3>
<p>At almost any sensible setting, an old two-wheeler policy pays for two or three minutes of a person. That rules out a support call, a manual fix on a failed payment, or an ops review of a break-in inspection. The jobs people do today on these policies have to move to software, with people only on exceptions that the software sends up:</p>
<ul>
<li><b>Quote to issue in the partner app with no ops step:</b> RC and previous-policy details read from documents, payment retries handled automatically.</li>
<li><b>Break-in inspections from photos,</b> with only unclear cases going to a person.</li>
<li><b>Renewal reminders and partner questions handled by an agent</b> on WhatsApp or voice in Hindi and English, trained on each insurer's policy wording and the partner's own book.</li>
<li><b>The number to run the review on:</b> share of two-wheeler policies with zero human touches, and human minutes per policy, every week, by state.</li>
</ul>
<h3>b. Pay partners by product, not one flat share</h3>
<p>With a flat ${pct(M.DEFAULTS.partnerShare)} share, the platform loses on two-wheelers and has room to spare on health and term. For an old two-wheeler to still pay for 2 minutes of handling, the partner's share can be at most <b>${pct(share2)}</b>. A first health policy could pay a partner up to <b>${pct(shareH)}</b> and still pay for 30 minutes. Because a POSP can now work with only one distributor, this grid is also the main thing partners will compare between platforms, so where competition is fiercest (health and term, where HSBC expects POSP premiums to grow fastest) cutting the share is the wrong move.</p>
<div class="tablewrap"><table id="share-t"><thead><tr><th>Policy</th><th class="num">Max partner share, 0 min of handling</th><th class="num">2 min</th><th class="num">10 min</th><th class="num">30 min</th></tr></thead><tbody></tbody></table></div>
<h3>c. A suitability check inside the sale flow</h3>
<p>Mis-selling now costs the commission and the seller's public record. The cheapest place to stop it is the minute before the partner presses "issue". Below is a working check built only from the examples in IRDAI's paper. The paper gives no age or income cut-offs, so the thresholds are mine (term for ages 18 to 60 or anyone with dependants, annuities from 50, premium under 10% of income) and would be set with compliance.</p>
<div class="demo card">
<div>
<label>Product<select id="d-product"><option value="term">Term life</option><option value="health">Health</option><option value="annuity">Annuity</option><option value="motor">Motor</option></select></label>
<label>Age<input id="d-age" type="number" value="24"></label>
<label>Earning?<select id="d-earning"><option value="0">No</option><option value="1">Yes</option></select></label>
<label>Dependants?<select id="d-dep"><option value="0">No</option><option value="1">Yes</option></select></label>
</div><div>
<label>Payment<select id="d-pay"><option value="regular">Regular premium</option><option value="single">Single premium</option></select></label>
<label>Steady income?<select id="d-steady"><option value="0">No</option><option value="1">Yes</option></select></label>
<label>Yearly income (Rs)<input id="d-inc" type="number" value="0"></label>
<label>Yearly premium (Rs)<input id="d-prem" type="number" value="8000"></label>
<div id="d-out"></div>
</div></div>
<p>I wrote 12 test customers and what a careful reviewer would conclude for each. The check agrees on all 12. That only proves the rules do what I meant; whether they are the right rules needs compliance and a sample of real sales.</p>
<div class="tablewrap"><table><thead><tr><th class="num">#</th><th>Customer</th><th>What the check says</th><th>vs. expected</th></tr></thead><tbody>${caseRows}</tbody></table></div>
<p>Where AI helps here is the input, not the rule. Partners in small towns won't type a needs analysis. They will speak one. A Hindi or English voice note, turned into these fields and a one-line reason when the customer picks a different plan, gives a record that holds up if the policy is questioned later.</p>

<h2><span class="n">4</span>The first 90 days, if this were my desk</h2>
<div class="tablewrap"><table><thead><tr><th>When</th><th>What</th><th>With whom</th><th>Done means</th></tr></thead><tbody>
<tr><td>Weeks 1–2</td><td>Replace every assumption on this page with real numbers: premium and payout by product and state, support and ops minutes per policy from ticket logs, and how many partners also sell for another platform.</td><td>Finance, Ops, Partner team</td><td>This model, on real data, agreed by Finance</td></tr>
<tr><td>Weeks 2–4</td><td>Draft the new partner payout grid by product, with two or three options and what each does to platform margin and to partners' monthly income.</td><td>Partner team, Finance, leadership</td><td>One grid chosen at a leadership review</td></tr>
<tr><td>Weeks 3–8</td><td>Zero-touch two-wheeler pilot in two states: no ops step from quote to issue, photo inspections, an agent for renewals and partner questions.</td><td>Product, Ops, Tech</td><td>Zero-touch share and minutes per policy, weekly, against the old flow</td></tr>
<tr><td>Weeks 4–8</td><td>Suitability check live in the partner app for term and health, with voice-note input; sample 100 sales a week for review.</td><td>Product, Compliance</td><td>Check rules signed off; flag rate and false-flag rate known</td></tr>
<tr><td>Weeks 8–12</td><td>Roll out what worked; set the weekly review: margin per policy by product, zero-touch share, flags per 100 sales, partners lost to other platforms.</td><td>Leadership forum</td><td>One page every Monday; each number has an owner</td></tr>
</tbody></table></div>

<h2><span class="n">5</span>What I don't know</h2>
<ul>
<li><b>InsuranceDekho's real numbers.</b> Premium mix, what partners are paid today, what a support minute costs, and how many minutes each policy takes. These decide the size of the answer, not its shape.</li>
<li><b>The final rules.</b> This is a consultation paper. Caps, the one-IDE rule and the start date can all change.</li>
<li><b>Some readings.</b> Whether the small-town uplift applies to motor policies that are renewed every year, and whether a clawback can be passed on to the POSP, aren't clear from the summaries I read.</li>
<li><b>Revenue outside commission.</b> Insurer marketing fees and other income now count against the cap, which is why I left them out; if part of it survives, the picture improves.</li>
</ul>

<h2><span class="n">6</span>Sources</h2>
<ul class="sources">
<li><a href="https://www.khaitanco.com/sites/default/files/2026-09/Insurance_IRDA_Distribution%20Reforms_29%20September%202026_ergo.pdf">Khaitan &amp; Co: IRDAI distribution reforms</a> (caps table, IDE and POSP rules, clawback, suitability)</li>
<li><a href="https://www.cyrilshroff.com/wp-content/uploads/2026/10/Client-Alert-IRDAIs-Proposed-Distribution-Reforms-Restrictions-and-Reset.pdf">Cyril Amarchand Mangaldas: Restrictions and reset</a> (suitability examples, comment deadline, start dates)</li>
<li><a href="https://businesstoday.in/personal-finance/story/insurance-commissions-may-fall-what-irdais-new-distribution-rules-mean-for-policyholders-557491-2026-09-24">Business Today, 24 Sep 2026</a> (InsuranceDekho's Rs 800 / Rs 40 example)</li>
<li><a href="https://inc42.com/?p=575325">Inc42: caps from January 2027</a> (start date, IBAI warning, share-price falls)</li>
<li><a href="https://inc42.com/buzz/irdai-may-ease-proposed-insurance-distribution-reforms-report/">Inc42, 9 Dec 2026: IRDAI may ease proposed reforms</a> and <a href="https://bharatsure.com/blog/irdai-insurance-distribution-reform-expert-panel">Bharatsure</a> (expert committee formed 23 Nov, report due 31 Dec)</li>
<li><a href="https://www.republicworld.com/initiatives/posp-insurance-distribution-gains-momentum-nationwide-pbpartners-identified-as-a-leading-enabler-hsbc">HSBC on POSP growth</a> (POSP premium growth by line, FY25–30)</li>
<li><a href="https://cafemutual.com/news/insurance/38706-insurancedekho-renewbuy-join-hands-to-create-pan-india-insurance-distribution-platform">InsuranceDekho and RenewBuy merger</a> (Rs 6,600 crore premium book, 6 lakh+ partners)</li>
</ul>
<p class="note">Run it yourself: <code>node test/run.js</code> checks the model against the Rs 800 / Rs 40 example and the 12 suitability cases; <code>node src/build_page.js</code> rebuilds this page.</p>
</div>
<script>
${R('model.js')}
${R('suitability.js')}
(function(){
const $=id=>document.getElementById(id);
const rs=x=>(x<0?'−':'')+'Rs '+Math.abs(Math.round(x)).toLocaleString('en-IN');
const pct=x=>Math.round(x*100)+'%';
function opts(){return{place:$('place').value,partnerShare:+$('share').value,fixedPerPolicy:+$('fixed').value,costPerMin:+$('min').value,clawbackRate:+$('claw').value};}
function draw(){
  const o=opts();
  $('o-share').textContent=pct(o.partnerShare);$('o-fixed').textContent='Rs '+o.fixedPerPolicy;$('o-min').textContent='Rs '+o.costPerMin;$('o-claw').textContent=(o.clawbackRate*100).toFixed(1)+'%';
  const us=PRODUCTS.map(p=>unit(p,o));
  $('unit').tBodies[0].innerHTML=us.map(u=>'<tr><td>'+u.name+'</td><td class="num">'+rs(u.premium)+'</td><td class="num">'+rs(u.commission)+'</td><td class="num">'+rs(u.toPartner)+'</td><td class="num">'+rs(u.keep)+'</td><td class="num '+(u.afterFixed<0?'neg':'')+'">'+rs(u.afterFixed)+'</td><td class="num '+(u.minutes<3?'neg':'pos')+'">'+(u.minutes<0?'none (loss)':u.minutes.toFixed(1)+' min')+'</td></tr>').join('');
  $('share-t').tBodies[0].innerHTML=PRODUCTS.map(p=>'<tr><td>'+p.name+'</td>'+[0,2,10,30].map(m=>'<td class="num">'+pct(maxPartnerShare(p,m,o))+'</td>').join('')+'</tr>').join('');
  const svg=document.querySelector('#chart svg'),W=900,L=230,R=60,top=14,bh=28,gap=10;
  const mx=Math.max(30,...us.map(u=>u.minutes)),mn=Math.min(0,...us.map(u=>u.minutes));
  const x=v=>L+(v-mn)/(mx-mn)*(W-L-R),x0=x(0);
  let s='<line x1="'+x0+'" x2="'+x0+'" y1="6" y2="'+(top+us.length*(bh+gap))+'" stroke="var(--s2)" stroke-width="1"/>';
  us.forEach((u,i)=>{const y=top+i*(bh+gap),a=Math.min(x0,x(u.minutes)),w=Math.max(2,Math.abs(x(u.minutes)-x0));
    s+='<text class="lab" x="'+(L-10)+'" y="'+(y+bh/2+4)+'" text-anchor="end">'+u.name+'</text>';
    s+='<rect data-i="'+i+'" x="'+a+'" y="'+y+'" width="'+w+'" height="'+bh+'" rx="4" fill="'+(u.minutes<3?'var(--bad)':'var(--accent)')+'"/>';
    s+='<text class="val" x="'+(u.minutes<0?x0+6:a+w+6)+'" y="'+(y+bh/2+4)+'" text-anchor="start">'+(u.minutes<0?'loss, '+rs(u.afterFixed):u.minutes.toFixed(1)+' min')+'</text>';});
  svg.innerHTML=s;
  svg.querySelectorAll('rect').forEach(r=>{r.addEventListener('mousemove',e=>{const u=us[+r.dataset.i],t=$('tip'),b=$('chart').getBoundingClientRect();t.innerHTML='<b>'+u.name+'</b><br>Commission '+rs(u.commission)+', platform keeps '+rs(u.keep)+'<br>After fixed costs '+rs(u.afterFixed);t.style.left=(e.clientX-b.left+12)+'px';t.style.top=(e.clientY-b.top+12)+'px';t.style.opacity=1;});r.addEventListener('mouseleave',()=>$('tip').style.opacity=0);});
}
function demo(){
  const c={product:$('d-product').value,age:+$('d-age').value,earning:$('d-earning').value==='1',dependants:$('d-dep').value==='1',payment:$('d-pay').value,steadyIncome:$('d-steady').value==='1',annualIncome:+$('d-inc').value,annualPremium:+$('d-prem').value};
  const r=check(c);
  $('d-out').innerHTML=r.ok?'<div class="verdict ok"><b>OK to issue.</b> Nothing in the checks applies.</div>':'<div class="verdict flag"><b>Hold before issue.</b><ul class="issues">'+r.flags.map(f=>'<li>'+f.text+'</li>').join('')+'</ul></div>';
}
['place','share','fixed','min','claw'].forEach(id=>$(id).addEventListener('input',draw));
['d-product','d-age','d-earning','d-dep','d-pay','d-steady','d-inc','d-prem'].forEach(id=>$(id).addEventListener('input',demo));
draw();demo();
})();
</script>
</body></html>`;
fs.writeFileSync(path.join(__dirname, '..', 'index.html'), html);
fs.writeFileSync(path.join(__dirname, '..', 'results', 'defaults.json'), JSON.stringify({ units: U, maxPartnerShare: { old2w_2min: share2, healthNew_30min: shareH } }, null, 2));
console.log('built index.html');
