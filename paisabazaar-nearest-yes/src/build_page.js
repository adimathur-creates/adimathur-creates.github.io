// Builds index.html. Run: node test/run.js && node src/build_page.js
const fs = require('fs'), path = require('path');
const R = f => fs.readFileSync(path.join(__dirname, f), 'utf8');
const { LENDERS } = require('./lenders'); const P = require('./population'); const A = require('./analyze');
const pct = (x, n) => Math.round(100 * x / n) + '%';
const inr = x => '₹' + Math.round(x).toLocaleString('en-IN');
const lakh = x => '₹' + (x / 1e5).toFixed(2) + ' lakh';
const S = A.summarise(LENDERS, P.make());
const nowShare = (S.now_tenure + S.now_lower) / S.n;
const scenarios = [['My default', {}], ['Lower scores (mean 690)', { scoreMean: 690 }], ['Higher scores (mean 740)', { scoreMean: 740 }], ['Lower income (median ₹25k)', { incomeMedian: 25000 }], ['Higher income (median ₹45k)', { incomeMedian: 45000 }], ['Smaller asks (6x income)', { askMedianMultiple: 6 }], ['Bigger asks (12x income)', { askMedianMultiple: 12 }], ['More existing EMIs', { emiShare: 0.65 }], ['More new-to-credit (20%)', { noHistoryShare: 0.2 }]]
  .map(([lab, p]) => { const s = A.summarise(LENDERS, P.make(p)); return { lab, s }; });
const lo = f => Math.min(...scenarios.map(x => f(x.s))), hi = f => Math.max(...scenarios.map(x => f(x.s)));
const rng = (f, fmt) => fmt(lo(f)) + ' to ' + fmt(hi(f));
const P100 = v => Math.round(v * 100) + '%';
const scenRows = scenarios.map(({ lab, s }) => `<tr${lab === 'My default' ? ' class="top"' : ''}><td>${lab}</td><td class="num">${pct(s.matched, s.n)}</td><td class="num">${pct(s.now_tenure + s.now_lower, s.n)}</td><td class="num">${pct(s.months, s.n)}</td><td class="num">${pct(s.structural + s.build + s.weeks, s.n)}</td><td class="num">${s.avgUnmatchedShown.toFixed(1)}</td><td class="num">${pct(s.blindPullsWasted, s.blindPulls)}</td></tr>`).join('');
const lenderRows = LENDERS.map(l => `<tr><td>${l.id}</td><td>${l.kind}</td><td class="num">${l.minScore}${l.minScoreSE ? ' / ' + l.minScoreSE + ' SE' : ''}${l.acceptsNoHistory ? '<br><span class="note">takes no history</span>' : ''}</td><td class="num">${inr(l.minIncome)}${l.minIncomeSE ? '<br><span class="note">' + inr(l.minIncomeSE) + ' SE</span>' : ''}</td><td>${l.emp.map(e => e === 'self' ? 'self-employed' : e).join(', ')}</td><td class="num">${l.minWorkM} mo</td><td class="num">${l.ageMin}–${l.ageMax}</td><td class="num">${l.mult}x · ${Math.round(l.foir * 100)}%</td><td class="num">${lakh(l.maxAmt).replace('.00', '')}</td><td class="num">${l.rate[0]}–${l.rate[1]}%</td><td class="num">${l.feePct}%</td></tr>`).join('');
const take = [0.05, 0.10, 0.20].map(t => { const loans = 1000 * nowShare * t; const disb = loans * S.meanNowAmount; return `<tr><td class="num">${Math.round(t * 100)}%</td><td class="num">${Math.round(loans)}</td><td class="num">₹${(disb / 1e7).toFixed(2)} crore</td><td class="num">₹${(disb * 0.0448 / 1e5).toFixed(1)} lakh</td></tr>`; }).join('');
const inline = ['lenders.js', 'engine.js', 'view.js', 'explain.js', 'ui.js'].map(f => R(f)).join('\n');
const EXTRA_CSS = `.tabs button.on{background:var(--accent);color:#fff;border-color:var(--accent)}#presets,#langs{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0 10px}#presets button,#langs button{font:inherit;font-size:13px;border:1px solid var(--line);background:var(--bg);color:var(--ink-soft);border-radius:999px;padding:5px 12px;cursor:pointer}#presets button.on,#langs button.on{background:var(--accent);color:#fff;border-color:var(--accent)}#form{display:grid;grid-template-columns:repeat(5,1fr);gap:10px}#form label{font-size:12.5px;color:var(--muted);display:block}#form input,#form select{width:100%;font:inherit;font-size:14px;padding:6px 8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)}#screen{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px;margin-top:12px}@media (max-width:760px){#form{grid-template-columns:1fr 1fr}}`;
const html = `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>The nearest yes: Paisabazaar's offer screen for people it can't lend to yet · Aditya Mathur</title>
<meta name="description" content="RBI's multi-lender rule makes a loan marketplace name every lender that didn't match. A working offer screen, a matching engine and 20,000 made-up applicants show what each 'no' should say.">
<style>${R('style.css')}${EXTRA_CSS}</style></head><body><div class="wrap">
<p class="kicker">Credit marketplace · offer screen · written for Paisabazaar's D2C product team</p>
<h1>The nearest yes</h1>
<p class="lede">Since 1 November 2025, RBI has required a loan marketplace to show every lender whose offer matches a borrower's request, and to name every lender that didn't. Paisabazaar ranks offers from 30+ lenders, and over 6 crore people have checked their credit score on it. So the offer screen is where those people turn into loans, or leave. I built that screen with a working engine behind it, and ran 20,000 made-up applicants through 12 made-up lenders built from Paisabazaar's own published eligibility ranges. The rule turns most of the screen into a list of no's. The useful question is what each no should say.</p>
<div class="byline"><span>Aditya Mathur</span><span>December 2026</span><span><a href="https://github.com/adimathur-creates/adimathur-creates.github.io/tree/main/paisabazaar-nearest-yes">Code and tests</a></span></div>
<p class="disclaimer">Independent work, not affiliated with Paisabazaar or any lender. Lenders A to L are made-up composites: every threshold sits inside the ranges Paisabazaar publishes on its eligibility pages, but no real lender's underwriting is known or claimed. The applicant population is my assumption, shown with its settings, and section 4 shows how the findings move when the assumptions do. Public facts are cited at the end.</p>

<section class="tldr"><h2>What I found</h2><ul>
<li><b>The "not matched" list is most of the screen, for everyone.</b> On average ${S.avgUnmatchedShown.toFixed(1)} of 12 lenders show as not matched, even for people who get an offer (${rng(s => s.avgUnmatchedShown, x => x.toFixed(1))} across my scenarios). A flat list of names reads as rejection. Grouped by when it can change, it becomes a plan.</li>
<li><b>Most people with no offer at their ask can get a yes today.</b> ${P100(nowShare)} of all applicants can get one by changing the amount or tenure in the same session, against ${pct(S.months, S.n)} who need months. Today's yes is usually smaller: a median ${P100(S.medianCut)} below what they asked for.</li>
<li><b>Some of today's yeses keep the full amount by stretching the loan, and that has a cost.</b> For ${P100(S.now_tenure / (S.now_tenure + S.now_lower))} of them, a longer tenure keeps the full amount, and total interest rises by a median ${P100(S.medianStretchExtra)}. In every one of those cases a smaller loan at the person's own tenure also exists. Show both, the smaller one first, with the extra interest beside the longer one. Otherwise the screen nudges people into costlier debt, the kind of design RBI's rule tells marketplaces to avoid.</li>
<li><b>For new-to-credit users, the only yes is expensive.</b> ${pct(S.ntcOnlyHighApr, S.ntc)} of applicants with no credit history only get offers at 30%+ APR (in my set, one digital lender takes them). A secured card that builds history belongs on the same screen.</li>
<li><b>Applying blind wastes inquiries.</b> If someone applied to the three lenders with the lowest advertised rates, ${pct(S.blindPullsWasted, S.blindPulls)} of those applications would fail a published rule (${rng(s => s.blindPullsWasted / s.blindPulls, P100)} across scenarios), because the cheapest lenders are the strictest. That is the marketplace's value, and why the screen should say why before anyone applies.</li>
</ul></section>
<div class="stats"><div class="stat"><b>${S.avgUnmatchedShown.toFixed(1)} of 12</b><span>lenders shown as not matched, on average</span></div><div class="stat"><b>${P100(nowShare)}</b><span>of applicants can get a yes today by changing amount or tenure</span></div><div class="stat"><b>+${P100(S.medianStretchExtra)}</b><span>median rise in total interest when a longer tenure keeps the full amount</span></div><div class="stat"><b>${S.medianPoints} points</b><span>median score gap for people whose yes is months away</span></div></div>

<h2><span class="n">1</span>Why this screen, and why now</h2>
<ul>
<li><b>Credit is the slower half of PB Fintech.</b> In Q2 FY27, Paisabazaar's core credit revenue grew 19% to ₹125 crore while core insurance revenue grew 42%. Core disbursals rose 22% to ₹2,791 crore, but total disbursals fell to ₹4,739 crore after wholesale sourcing was cut back, and management said core disbursals were broadly flat quarter on quarter.</li>
<li><b>The growth has to come from Paisabazaar's own users.</b> Over 6 crore people have checked their score on it, in 850+ cities. The offer screen is where that base becomes revenue. Every person who reaches it and leaves with nothing is the most expensive drop-off in the funnel, because they came in with intent.</li>
<li><b>RBI made this screen a regulated surface.</b> Para 6 of the Digital Lending Directions, 2025, in force since 1 November 2025, says a marketplace must show all loan offers matching the borrower's request, name the lenders that didn't match, show each offer's lender, amount, tenor, APR, monthly repayment, penal charges and a KFS link, stay unbiased, avoid dark patterns, and rank only by a metric it discloses. Paisabazaar's public pages say offers are ranked in order of chances of approval, which is that kind of disclosed metric.</li>
</ul>

<h2><span class="n">2</span>Try the screen</h2>
<p>Pick a person, or change any field. The same engine that produced every number on this page runs here in your browser.</p>
<div id="presets"></div>
<div id="form">
<label>Age<input id="f-age" type="number" min="18" max="70"></label>
<label>Employment<select id="f-emp"><option value="salaried">Salaried</option><option value="self">Self-employed</option></select></label>
<label>In-hand income / month (₹)<input id="f-income" type="number" step="500"></label>
<label>Credit score<input id="f-score" type="number" min="300" max="900"></label>
<label style="display:flex;align-items:end;gap:6px"><input id="f-nohist" type="checkbox" style="width:auto">No credit history</label>
<label>Months in job / business<input id="f-work" type="number" min="0"></label>
<label>Existing EMIs / month (₹)<input id="f-emi" type="number" step="500"></label>
<label>Amount asked (₹)<input id="f-amount" type="number" step="10000"></label>
<label>Tenure<select id="f-tenure"><option>12</option><option>24</option><option>36</option><option>48</option><option>60</option><option>72</option><option>84</option></select></label>
<label>City<select id="f-city"><option value="metro">Metro</option><option value="tier1">Tier 1</option><option value="tier2">Tier 2 and smaller</option></select></label>
</div>
<div id="langs"><button data-l="en" class="on">English</button><button data-l="hi">Hinglish</button></div>
<div id="screen"></div>
<p class="note">Fee includes 18% GST. APR is the monthly rate at which the money received (loan minus fee) equals the EMIs paid, times 12. "KFS" stands in for each lender's Key Facts Statement.</p>

<h2><span class="n">3</span>How matching works</h2>
<p>Each lender has hard rules (score, income, employment type, time in job, age at the end of the loan, city) and a limit on how much it lends: the lowest of its maximum, a multiple of monthly income, and what fits once all EMIs stay inside a share of income. Price moves inside the lender's range with the score. A lender either matches the ask, offers a smaller amount, or doesn't match, with every reason recorded.</p>
<div class="tablewrap"><table><tr><th></th><th>Kind</th><th class="num">Min score</th><th class="num">Min income</th><th>Lends to</th><th class="num">Time in job</th><th class="num">Age</th><th class="num">Income x · EMI cap</th><th class="num">Max</th><th class="num">Rate</th><th class="num">Fee</th></tr>${lenderRows}</table></div>
<p class="note">Ranges come from Paisabazaar's pages: age usually 21 to 60, income from ₹10,000 to ₹50,000 a month depending on lender, scores from 650 to 760+, all EMIs within 55% of in-hand income, loan amounts of 10 to 24 times monthly income, rates from 9.95% to 36%, fees from 0.5% to 5%. Which lender gets which mix is my choice.</p>
<h3>The nearest yes</h3>
<p>When nothing matches the ask, the engine looks for the smallest change that gets at least one offer, at the earliest point in time:</p>
<ol>
<li><b>Today:</b> the same amount over a longer tenure, or the largest amount any lender gives now. If both exist, both are shown, with the extra interest of going longer.</li>
<li><b>Weeks:</b> the smallest cut in existing EMIs that opens a lender.</li>
<li><b>Months:</b> the fewest score points, or months in a job, that open a lender. The screen never promises a date for a score; scores move only when lenders report.</li>
<li><b>Build:</b> no history and nothing lends without one: start one.</li>
<li><b>Not soon:</b> income, age, employment type or city. Say so plainly.</li>
</ol>
<p>It names a change and how many lenders that change opens. It never names a single lender, because picking one for the user is exactly the bias para 6 rules out.</p>

<h2><span class="n">4</span>20,000 made-up applicants</h2>
<p>My default population: in-hand income median ₹32,000; 10% with no history; scores averaging 715; 25% self-employed; 45% with existing EMIs; asks around 9 times monthly income; 45% in metros. None of this is Paisabazaar data, so the table runs the same engine on eight other populations. The shape holds across all of them.</p>
<div class="tablewrap"><table><tr><th>Population</th><th class="num">Matched at ask</th><th class="num">Yes today</th><th class="num">Yes in months</th><th class="num">Not soon</th><th class="num">Not matched shown</th><th class="num">Blind applications that fail</th></tr>${scenRows}</table></div>
<ul>
<li><b>"Yes today" beats "yes in months" in every population.</b> The biggest lever is in the session, not in a reminder six months later.</li>
<li><b>The months group is close.</b> ${P100(S.monthsScoreShare)} of it is a score gap, with a median of ${S.medianPoints} points to the nearest lender's line, because lender cut-offs bunch between 650 and 760. The rest just need more months in a job. That is a date, and a reminder can carry it.</li>
<li><b>Even people who match see a long no-list.</b> Ten names marked "not matched" under two offers is what the rule produces if nobody designs it.</li>
</ul>

<h2><span class="n">5</span>Checked against para 6</h2>
<div class="tablewrap"><table><tr><th>What the rule asks</th><th>What the screen does</th><th>Test</th></tr>
<tr><td>A digital view of all offers matching the request</td><td>Every lender whose rules pass at the asked amount and tenure is listed</td><td>Every matched lender appears, sorted by the printed rule</td></tr>
<tr><td>Name the lenders that didn't match</td><td>All are named, grouped by when they could change, each with its reason</td><td>Matched + smaller + unmatched always adds up to all 12</td></tr>
<tr><td>Lender, amount, tenor, APR, monthly repayment, penal charges, KFS link</td><td>Every offer row carries all seven</td><td>No offer row has an empty field</td></tr>
<tr><td>Unbiased, no dark patterns, rank by a disclosed metric</td><td>One sort rule, printed above the offers, the same for every lender; smaller-amount offers kept apart from matches; extra interest shown beside any longer tenure</td><td>The nearest yes never names a lender</td></tr>
<tr><td>Apply the matching consistently and document it</td><td>One engine, rules published above</td><td>Each rule fires at its threshold minus one and clears at the threshold</td></tr>
</table></div>
<p class="note">One question for legal: does an offer for a smaller amount "match the borrower's request"? I kept those in their own section, labelled, so the matched list stays exactly what was asked for.</p>

<h2><span class="n">6</span>Where AI fits: Paisa Saathi and the no-list</h2>
<p>Paisabazaar already has an AI credit expert in the app. The no-list is where people will ask it "why was I rejected?". The risky failure isn't a rude answer; it's a confident one that is wrong: "you'll be approved if you close your card", or "go with Lender B". So the engine decides and the assistant only phrases it:</p>
<ul>
<li><b>A fixed line for every reason and every change</b>, in English and Hinglish, filled from the engine's numbers. If a number is missing, the line refuses rather than guessing.</li>
<li><b>Banned words are tested:</b> no "guaranteed", "pakka", "approved", "best lender", "recommended" or pressure lines.</li>
<li><b>Coverage is tested:</b> every reason the engine can produce on 4,000 applicants has a line in both languages.</li>
</ul>

<h2><span class="n">7</span>Roadmap, ranked by return for effort</h2>
<div class="tablewrap"><table><tr><th>#</th><th>Bet</th><th>Effort</th><th>What should move</th><th>Guardrail</th></tr>
<tr><td>1</td><td><b>Group the no-list by when it can change</b>, one plain reason per lender. The matcher already knows the reasons; this is mostly front end.</td><td>S</td><td>Offer-screen exits; "rejected" in support tickets and reviews</td><td>All unmatched lenders still named (para 6)</td></tr>
<tr><td>2</td><td><b>Show today's nearest yes</b>: the smaller amount at the person's own tenure first, then the longer tenure with its extra interest beside it.</td><td>M</td><td>Share of no-offer sessions that end in an application that gets sanctioned; revenue per session</td><td>Share of loans that came from stretched tenure; early missed EMIs on them (from lender feedback)</td></tr>
<tr><td>3</td><td><b>Turn "months" into a dated follow-up</b>: "10 points from 3 lenders", re-checked after the next bureau update, linked to the credit improvement programme.</td><td>M</td><td>Return-and-sanction rate within 90 days for the months group</td><td>Opt-in only; no call unless asked</td></tr>
<tr><td>4</td><td><b>Put the secured card beside the only 30%+ offer</b> for people with no history.</td><td>S–M</td><td>Secured-card take-up among new-to-credit users</td><td>Share of new-to-credit users taking 30%+ APR loans</td></tr>
<tr><td>5</td><td><b>Give Paisa Saathi the line library</b> and its tests.</td><td>S</td><td>Chat answers about rejection that use an approved line</td><td>Escalations and complaints from chat</td></tr>
</table></div>
<p><b>How big bet 2 could be, as a formula you can fill.</b> Per 1,000 people who reach the offer screen, my default population has ${Math.round(nowShare * 1000)} with a yes today, at an average of ${inr(S.meanNowAmount)}. Paisabazaar's own blended figure is about 4.5% (₹125 crore revenue on ₹2,791 crore core disbursals in Q2 FY27). That includes card revenue, so treat it as a ceiling for personal loans.</p>
<div class="tablewrap"><table><tr><th class="num">If this share take the smaller yes</th><th class="num">Loans per 1,000 visits</th><th class="num">Disbursal</th><th class="num">Revenue at the 4.5% ceiling</th></tr>${take}</table></div>
<p class="note">Every input here is either my assumption or a blended public figure. The real number needs Paisabazaar's no-offer rate and take-up, which only an A/B test on the screen gives.</p>
<h3>Bet 2 as user stories</h3>
<ul>
<li>As a borrower with no offer at my ask, I see the largest amount I can get today at my own tenure, so I can decide without calling anyone. <i>Done when:</i> the amount equals the engine's figure, and applying pre-fills it.</li>
<li>As a borrower shown a longer tenure, I see how much more interest I'd pay before I choose it. <i>Done when:</i> the extra interest sits beside the option, in rupees and per cent, and the option is never pre-selected.</li>
<li>As the compliance owner, I can see that smaller-amount offers never mix with matched offers. <i>Done when:</i> a test fails the build if they do.</li>
</ul>
<h3>How I'd test it</h3>
<p>An A/B test on people who reach the screen with no offer at their ask. Primary: sanctioned applications per session. Secondary: applications per hard inquiry. Guardrails: stretched-tenure share, complaints, and early missed EMIs reported back by lenders. Run it until the primary metric's confidence interval excludes zero, with an even split by city tier and employment type.</p>

<h2><span class="n">8</span>What I don't know</h2>
<ul>
<li>Real lender rules. Underwriting uses bureau detail, employer category and bank statements that no public page shows.</li>
<li>Paisabazaar's real funnel: how many reach the offer screen with nothing, how often smaller amounts are already shown, and how people respond.</li>
<li>How the live screen groups unmatched lenders today. It may already do some of this; if so, the useful parts here are probably the stretched-tenure cost and the new-to-credit pairing.</li>
<li>Whether any lender on the platform takes applicants with no history. I assumed one does.</li>
</ul>

<h2>Sources</h2><ul class="sources">
<li>RBI, <a href="https://www.rbi.org.in/SCRIPTS/BS_ViewMasDirections.aspx?id=12848">Reserve Bank of India (Digital Lending) Directions, 2025</a>, para 6 (in force from 1 November 2025) and para 8.</li>
<li>PB Fintech Q2 FY27: <a href="https://www.tradingview.com/news/cnbctv:8c5a00cb7094b:0/">CNBC-TV18</a> (core credit revenue ₹125 crore, core disbursals ₹2,791 crore, total ₹4,739 crore); <a href="https://www.medianama.com/2026/11/223-pb-fintech-43-percent-profit-growth-q2/">Medianama</a>; <a href="https://ph.investing.com/news/stock-market-news/earnings-call-transcript-pb-fintech-q2-2026-revenue-beats-eps-misses-93CH-2665341">earnings call transcript</a> (core insurance +42%, core disbursals broadly flat sequentially); <a href="https://www.multibagg.ai/market-pulse/articles/paisabazaar-core-disbursals-retail-rebuild-ppt-cmvvddj4e00i62klzvsfgas9u">Multibagg</a> (99,000 cards, wholesale cut back).</li>
<li>Paisabazaar: <a href="https://www.businessminutes.in/2026/07/paisabazaar-s-free-credit-score-platform-reaches-60-million-consumers.html">60 million score checks, 850+ cities</a>; <a href="https://www.paisabazaar.com/personal-loan">offers from 30+ lenders ranked by chances of approval</a>; <a href="https://play.google.com/store/apps/details?id=com.paisabazaar&hl=en_GB">Paisa Saathi, the in-app AI credit expert</a>.</li>
<li>Eligibility ranges, all on paisabazaar.com: <a href="https://paisabazaar.com/personal-loan/eligibility-calculator">eligibility calculator</a>, <a href="https://www.paisabazaar.com/personal-loan/gurgaon">EMIs within 55% of in-hand income</a>, <a href="https://www.paisabazaar.com/personal-loan/personal-loan-for-25000-salary/">10 to 24 times monthly income</a>, <a href="https://www.paisabazaar.com/hdfc-bank/personal-loan-eligibility">HDFC Bank</a>, <a href="https://www.paisabazaar.com/idfc-first-bank/personal-loan-eligibility/">IDFC FIRST Bank</a>, <a href="https://www.paisabazaar.com/tata-capital/personal-loan-eligibility">Tata Capital</a>, <a href="https://www.paisabazaar.com/personal-loan/kreditbee/eligibility">KreditBee</a>, <a href="https://www.paisabazaar.com/personal-loan/money-view-eligibility">Money View</a>, <a href="https://www.paisabazaar.com/personal%20loan">bank listings</a>, <a href="https://www.paisabazaar.com/loan">rates from 9.95% to 36%</a>.</li>
</ul>
<p class="note">Run it: <code>node test/run.js && node src/build_page.js</code></p>
</div><script>${inline}</script></body></html>`;
fs.writeFileSync(path.join(__dirname, '..', 'index.html'), html);
fs.writeFileSync(path.join(__dirname, '..', 'results', 'summary.json'), JSON.stringify({ default: Object.fromEntries(Object.entries(S).filter(([k, v]) => !Array.isArray(v))), scenarios: scenarios.map(x => ({ label: x.lab, matched: x.s.matched / x.s.n, now: (x.s.now_tenure + x.s.now_lower) / x.s.n, months: x.s.months / x.s.n, avgUnmatchedShown: x.s.avgUnmatchedShown, blindWaste: x.s.blindPullsWasted / x.s.blindPulls })) }, null, 2));
console.log('built', (html.length / 1024).toFixed(0) + ' KB');
