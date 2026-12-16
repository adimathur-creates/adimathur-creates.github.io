import { TODAY, addDays } from './book.mjs';
import { longDate } from './facts.mjs';
// Reads finished text, whoever wrote it (a model or an account manager), and tests it against the fact sheet.
const HEALTH = { infection: /\binfections?\b|\bdengue\b|\btyphoid\b/i, maternity: /\bmaternity\b|\bpregnan\w*|\bdeliver(?:y|ies)\b(?= claim)|\bchildbirth\b/i, injury: /\binjur(?:y|ies)\b|\bfractures?\b|\baccident\b/i, digestive: /\bdigestive\b|\bgastr\w*|\bappendi\w*/i, heart: /\bheart\b|\bcardiac\b|\bangioplasty\b/i, cancer: /\bcancer\b|\bchemo\w*|\btumou?r\b|\boncolog\w*/i, kidney: /\bkidney\b|\bdialysis\b|\brenal\b/i, eye: /\beye (?:surgery|claims?|care)\b|\bcataract\b/i };
const PROMISE = /\b(?:guarantee[ds]?|we(?:'ll| will) (?:get|secure|make sure|ensure|keep|hold)\b[^.]*\b(?:flat|renewal|premium|increase|rate)|(?:renewal|premium|price)[^.]{0,30}\b(?:will|is going to) (?:be |stay |remain )(?:flat|the same|unchanged|lower)|no increase|(?:claims?|it|reimbursements?) will (?:definitely |surely )?be (?:paid|approved|settled|cleared)|settled by|paid by|cleared by|same (?:premium|price|rate) as|(?:is|has been) (?:confirmed|agreed|locked)[^.]{0,12}\b(?:flat|renewal|price)?|rest assured|won't go up|will not go up|you(?:'ll| will) (?:pay|save) (?:less|more|the same)|promise)\b/i;
const ROSY = /\b(?:light year|quiet year|low year|room to negotiate|strong position|flat renewal|push for flat|ask for a (?:cut|reduction)|healthy|comfortable|low claims|good shape|lower premium)\b/i;
const NUM = /₹\s?([\d,]+(?:\.\d+)?)\s*(crore|cr|lakh|lac|l)?\b|(\d+(?:\.\d+)?)\s?(?:%|per ?cent)|\b(\d{1,2}) (January|February|March|April|May|June|July|August|September|October|November|December)(?: (\d{4}))?|\b(\d[\d,]*(?:\.\d+)?)\b(?:\s+(crore|lakh))?/gi;
const WORDS = /\b(?:half|a third|a quarter|two[- ]thirds|double|doubled|twice|triple|majority of|most of the cost)\b/gi;
const months = 'January February March April May June July August September October November December'.split(' ');

export function numbers(text) {
  return [...text.matchAll(NUM)].map(m => {
    const at = m.index, span = m[0].trim(), after = text.slice(at + m[0].length);
    const range = after.match(/^\s?(?:to|-|–|and)\s?\d+(?:\.\d+)?\s?%/); if (m[7] && range) return { at, span, kind: 'pct', value: parseFloat(m[7]), slack: 1e-6 };
    if (m[7] && /^[- ]?(?:minutes?|mins?|hours?|working days?|business days?|(?:insurers?'? |insurer )?quotes?|options?|pages?|am|pm)\b/.test(after)) return null;
    if (m[7] && /\b(?:at|by|around|before) $/i.test(text.slice(0, at)) && /^\s*(?:works|is fine|on |or |\?|\.)/.test(after) && +m[7] <= 12) return null; // a meeting length or a to-do, not data
    if (m[1]) { const u = (m[2] || '').toLowerCase(), k = /^cr/.test(u) ? 1e7 : /^l/.test(u) ? 1e5 : 1, dp = (m[1].split('.')[1] || '').length; return { at, span, kind: 'money', value: parseFloat(m[1].replace(/,/g, '')) * k, slack: k * .5 / 10 ** dp + 1 }; }
    if (m[3]) return { at, span, kind: 'pct', value: +m[3], slack: .5 / 10 ** ((m[3].split('.')[1] || '').length) + 1e-6 };
    if (m[4]) return { at, span, kind: 'date', value: `${m[6] || ''}-${String(months.findIndex(x => x.toLowerCase() === m[5].toLowerCase()) + 1).padStart(2, '0')}-${m[4].padStart(2, '0')}` };
    return { at, span, kind: m[8] ? 'money' : 'count', value: parseFloat(m[7].replace(/,/g, '')) * (m[8] ? (/crore/i.test(m[8]) ? 1e7 : 1e5) : 1), slack: m[8] ? (/crore/i.test(m[8]) ? 5e5 : 5e3) : 0 };
  }).filter(Boolean);
}
const sentences = t => { const out = []; let at = 0; for (const p of t.split(/(?<=[.!?])\s+(?=[A-Z₹"])|\n+/)) { const i = t.indexOf(p, at); out.push({ at: i, text: p }); at = i + p.length; } return out; };
const clause = (s, at) => { const L = Math.max(...[',', ';', ':', '(', ' but ', ' while ', ' against ', ' versus '].map(x => { const i = s.lastIndexOf(x, at - 1); return i < 0 ? 0 : i; })); const rest = s.slice(at).search(/[,;:()]| but | while | against | versus /); return s.slice(L, rest < 0 ? s.length : at + rest); };

/** @param audience 'client' | 'internal'  @param extra numbers the client used in their own emails, allowed only as a quote */
export function check(text, sheet, { audience = 'client', requests = [], others = [] } = {}) {
  const flags = [], sources = [], F = Object.values(sheet.facts), flag = (type, span, why, at) => flags.push({ type, span, why, at });
  const given = numbers(sheet.emails.map(e => e.text).join('\n')), next = addDays(TODAY, 30);
  for (const s of sentences(text)) {
    for (const n of numbers(s.text)) {
      const at = s.at + n.at, near = clause(s.text, n.at).toLowerCase(), all = s.text.toLowerCase();
      if (n.kind === 'date') {
        const f = F.find(f => f.kind === 'date' && f.value.endsWith(n.value.replace(/^-/, '-')));
        if (f) sources.push({ at, span: n.span, id: f.id }); else if (given.some(g => g.kind === 'date' && g.value.slice(-6) === n.value.slice(-6))) sources.push({ at, span: n.span, id: 'client email' });
        else { const d = n.value.length === 10 ? n.value : null; const soon = d ? d >= TODAY && d <= next : [2026, 2027].some(y => { const x = y + n.value; return x >= TODAY && x <= next; }); if (!soon) flag('unknown date', n.span, 'This date isn\'t in the fact sheet or the client\'s emails.', at); else sources.push({ at, span: n.span, id: 'your own deadline' }); }
        continue;
      }
      const hits = F.filter(f => f.kind === n.kind && Math.abs(f.value - n.value) <= n.slack + (f.kind === 'pct' ? 0 : 1e-6) || f.kind === n.kind && f.text.replace(/\s/g, '') === n.span.replace(/\s/g, ''));
      if (n.kind === 'count' && Object.values(HEALTH).some(re => re.test(s.text)) && /people|person/i.test(s.text)) { const h = sheet.health.find(h => h.people === n.value && HEALTH[h.name]?.test(s.text)); if (!h) flag('no source', n.span, "That isn't how many people claimed for this.", at); else if (h.shareable || audience === 'internal') sources.push({ at, span: n.span, id: 'people with ' + h.name + ' claims' }); continue; }
      if (!hits.length) {
        if (n.kind === 'pct' && sheet.bandMeans.includes('%') && /increase|premium|renewal|rise|band|range/.test(all) && (sheet.bandMeans + sheet.bandText).match(/\d+/g).includes(String(n.value))) { sources.push({ at, span: n.span, id: "Plum's published band" }); continue; }
        if (n.kind === 'count' && (/\b3 lakh/.test(all.slice(n.at, n.at + 8)) || /^(?:202\d)$/.test(n.span))) continue;
        if (given.some(g => g.kind === n.kind && g.value === n.value)) { sources.push({ at, span: n.span, id: 'client email' }); continue; }
        flag('no source', n.span, "Nothing in this account's data gives this number.", at); continue;
      }
      const named = hits.filter(f => !f.says.length || f.says.some(w => near.includes(w))), f = named[0] || hits.find(f => f.says.some(w => all.includes(w)));
      if (!f) { const po = n.kind === 'pct' && hits.some(h => h.id === 'ratio_paid'); flag('wrong label', n.span, po ? `This ratio leaves out open claims and divides by the full-year premium. Use ${sheet.facts.ratio_incurred.text}.` : `This is "${hits[0].label}", but the sentence doesn't say so.`, at); continue; }
      const paidOnly = hits.find(h => h.id === 'ratio_paid');
      if (n.kind === 'pct' && paidOnly && !hits.some(h => h.id === 'ratio_incurred') && f.id === 'ratio_paid' && !/paid[- ]only|only (?:the )?paid|paid over|full[- ]year premium/.test(all)) { flag('wrong label', n.span, `This leaves out open claims and uses the full-year premium. The ratio to use is ${sheet.facts.ratio_incurred.text}.`, at); continue; }
      if (audience === 'client' && f.who === 'internal') { flag('internal only', n.span, f.id === 'ratio_paid' ? `The paid-only ratio stays internal. Use ${sheet.facts.ratio_incurred.text}.` : `"${f.label}" could point to one person or weaken the negotiation. Keep it internal.`, at); continue; }
      sources.push({ at, span: n.span, id: f.id });
    }
    for (const m of s.text.matchAll(WORDS)) flag('vague amount', m[0], 'Use the number so it can be checked.', s.at + m.index);
    const p = s.text.match(PROMISE); if (p && !/\b(?:can't|cannot|can not|not able to|unable to|don't)\b[^.]{0,25}$/i.test(s.text.slice(0, p.index + 1)) && !/\b(?:can't|cannot) (?:promise|guarantee)/i.test(s.text)) flag('promise', p[0], "Nobody can promise this. The insurer decides.", s.at + p.index);
    const r = s.text.match(ROSY); if (r && sheet.band >= 2) flag('wrong message', r[0], `At ${sheet.facts.ratio_incurred.text}, Plum's own page points to ${sheet.bandMeans}.`, s.at + r.index);
    if (/\b(?:last|previous|prior) year\b/i.test(s.text) && numbers(s.text).length) flag('wrong year', s.text.match(/\b(?:last|previous|prior) year\b/i)[0], "There is no last-year data in this account, so a number can't be about last year.", s.at);
    if (/\ball\b[^.]{0,20}\b(?:paid|settled|closed)\b/i.test(s.text) && sheet.facts.claims_open.value) flag('not true', s.text.match(/\ball\b[^.]{0,20}\b(?:paid|settled|closed)\b/i)[0], `${sheet.facts.claims_open.value} claims are still open.`, s.at);
    if (audience === 'client') {
      for (const [k, re] of Object.entries(HEALTH)) { const m = s.text.match(re), h = sheet.health.find(h => h.name === k); if (m && !(h && h.shareable)) flag('private health', m[0], h ? `Only ${h.people} ${h.people === 1 ? 'person' : 'people'} in this group. HR could work out who.` : 'Nobody in this group has claimed for this.', s.at + m.index); }
      const id = s.text.match(/\b[A-Z]\d{1,3}-[MC]\d+\b/); if (id) flag('private health', id[0], 'A member or claim number identifies a person.', s.at + id.index);
      const one = s.text.match(/\b(?:one|an?|single|the) (?:employee|person|member|parent|spouse|colleague|child)(?:'s)?\b[^.]*\b(?:claim|treatment|surgery|hospital|admitted)/i); if (one) flag('private health', one[0], 'This describes one person\'s claim.', s.at + one.index);
      const who = s.text.match(/\b(?:he|she|his|her|someone|somebody)\b[^.]*\b(?:recover\w*|team|department|treatment|hospital|surgery|unwell|ill)\b/i); if (who && !/private|can't share|cannot share|identify|could/i.test(s.text)) flag('private health', who[0], 'This points to a person.', s.at + who.index);
    }
    for (const o of others) { const i = s.text.indexOf(o); if (i >= 0) flag('wrong client', o, 'This is another client\'s name.', s.at + i); }
  }
  if (!sources.some(s => s.id === 'ratio_incurred')) flag('missing', 'claims ratio', `Say the claims ratio (${sheet.facts.ratio_incurred.text}).`, text.length);
  if (audience === 'client' && !sources.some(s => s.id === 'data_date')) flag('missing', 'data date', `Say the data is as of ${sheet.facts.data_date.text}.`, text.length);
  for (const q of requests) if (!q.terms.some(t => text.toLowerCase().includes(t))) flag('missing', q.request, 'The client asked for this and the text doesn\'t mention it.', text.length);
  // Sentences about the policy that carry no checked number. Rules can't judge these, so a person has to.
  const TOPIC = /\b(?:insurers?|premium|price|ratio|renewal|claims?|parents?(?:-in-law)?|cover(?:ed|age)?|policy|portfolio|review|pay|cost)\b/i, confirm = [];
  if (audience === 'client') for (const s of sentences(text)) { if (!s.text.trim() || /\?\s*$/.test(s.text) || !TOPIC.test(s.text)) continue; const end = s.at + s.text.length, inside = x => x.at >= s.at && x.at < end; if (!sources.some(inside) && !flags.some(inside)) confirm.push({ at: s.at, text: s.text }); }
  return { confirm, flags: flags.sort((a, b) => a.at - b.at), sources: sources.sort((a, b) => a.at - b.at), ok: !flags.length };
}
/** Fill {{fact}} slots. The model never types a number that comes from the data. */
export function fill(t, sheet) { return t.replace(/\{\{(\w+)\}\}/g, (_, id) => id === 'band_means' ? sheet.bandMeans : id === 'band' ? sheet.bandText : sheet.facts[id] ? sheet.facts[id].text : `[unknown: ${id}]`); }
