// Checks that need no document: only what the merchant has already typed. Most flags are questions the merchant can answer; only values that cannot exist must be corrected.
// Fourth letter of a PAN = kind of holder (Income Tax Department). Which letters fit each PayU business type is my mapping;
// societies, NGOs and government bodies can hold more than one kind, so the list is wide on purpose.
export const TYPES = { 'Individual': 'P', 'Sole Proprietorship': 'P', 'Partnership': 'F', 'LLP': 'F', 'Pvt Ltd': 'C', 'Public Limited': 'C', 'One Person Company': 'C',
  'Trust': 'T', 'Society': 'ATBJ', 'NGO': 'TACBJ', 'Government': 'GLCJ', 'Hindu Undivided Family': 'H' };
export const HOLDER = { P: 'an individual', C: 'a company', F: 'a partnership firm or LLP', H: 'a Hindu Undivided Family', T: 'a trust', A: 'an association of persons', B: 'a body of individuals', G: 'a government agency', L: 'a local authority', J: 'an artificial juridical person' };
const clean = s => String(s ?? '').trim().toUpperCase().replace(/\s+/g, '');
const PAN = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

export function words(name) {
  return String(name ?? '').toUpperCase().replace(/M\/S\.?/g, ' ').replace(/&/g, ' AND ').replace(/[^A-Z0-9 ]/g, m => m === '.' ? ' ' : ' ').split(/\s+/).filter(Boolean)
    .map(w => ({ PVT: 'PRIVATE', LTD: 'LIMITED', CO: 'COMPANY' })[w] ?? w).filter(w => !['MR', 'MRS', 'MS', 'SMT', 'SHRI', 'THE', 'AND'].includes(w));
}
function oneApart(a, b) {                              // one letter added, dropped or changed
  if (Math.abs(a.length - b.length) > 1 || Math.min(a.length, b.length) < 5) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i);
}
const FORM = ['PRIVATE', 'LIMITED', 'LLP', 'OPC'];
/** 'same', 'close' (let it through, tell the reviewer) or 'different' (ask the merchant). */
export function compareNames(x, y) {
  const a = words(x), b = words(y); if (!a.length || !b.length) return 'different';
  if ([...a].sort().join() === [...b].sort().join()) return 'same';
  const fa = a.filter(w => FORM.includes(w)).sort().join(), fb = b.filter(w => FORM.includes(w)).sort().join();
  if (fa && fb && fa !== fb) return 'different';      // a Pvt Ltd and an LLP are two businesses
  let [s, l] = [a, b].map(n => n.filter(w => !FORM.includes(w))).sort((p, q) => p.length - q.length); l = [...l]; let full = 0;
  for (const w of [...s].sort((p, q) => q.length - p.length)) {
    const i = l.findIndex(v => v === w || oneApart(v, w) || (w.length === 1 && v.length > 1 && v[0] === w) || (v.length === 1 && w.length > 1 && w[0] === v));
    if (i < 0) return 'different'; if (w.length > 1 && l[i].length > 1) full++; l.splice(i, 1);
  }
  return full && l.length <= 1 ? 'close' : 'different'; // at most one extra word, e.g. a middle name
}
export function check(m) {
  const out = [], pan = clean(m.pan), gst = clean(m.gstin), ifsc = clean(m.ifsc);
  if (!PAN.test(pan)) out.push({ id: 'pan_format' });
  else if (!HOLDER[pan[3]]) out.push({ id: 'pan_letter', letter: pan[3] });
  else {
    if (!TYPES[m.type]) throw Error('unknown type ' + m.type);
    if (!TYPES[m.type].includes(pan[3])) out.push({ id: 'type', letter: pan[3], fits: Object.keys(TYPES).filter(t => TYPES[t].includes(pan[3])) });
    const w = words(m.panName), first = pan[3] === 'P' ? w.map(v => v[0]) : w.slice(0, 1).map(v => v[0]);
    if (w.length && !first.includes(pan[4])) out.push({ id: 'pan_name', letter: pan[4] });
  }
  if (gst) { if (!/^[0-9]{2}[A-Z0-9]{10}[A-Z0-9]{3}$/.test(gst)) out.push({ id: 'gst_format' }); else if (PAN.test(pan) && gst.slice(2, 12) !== pan) out.push({ id: 'gst_pan', inside: gst.slice(2, 12) }); }
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifsc)) out.push({ id: 'ifsc' });
  // A sole proprietor's account is often in the shop's name, so either name will do.
  const all = [m.panName, m.shop].filter(Boolean).map(v => compareNames(m.holder, v)), n = ['same', 'close'].find(v => all.includes(v)) ?? 'different'; if (n !== 'same') out.push({ id: n === 'close' ? 'holder_close' : 'holder' });
  return out;
}
/** Of every pair of business types, how many the PAN letter alone can tell apart. */
export function separable() { const t = Object.values(TYPES); let all = 0, yes = 0; t.forEach((a, i) => t.slice(i + 1).forEach(b => { all++; if (![...a].some(c => b.includes(c))) yes++; })); return { all, yes }; }
/** Merchants per group to see first-time approval move from p to p+d (95% confidence, 80% power). */
export function perGroup(p, d) { const q = p + d; if (!(d > 0 && p > 0 && q < 1)) throw Error('range'); const z = 1.959964 + 0.841621; return Math.ceil(z * z * (p * (1 - p) + q * (1 - q)) / (d * d)); }
