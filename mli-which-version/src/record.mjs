// One product record, many versions. Three jobs: compare versions, check the sums, explain a vendor mismatch.
const isNum = v => typeof v === 'number';
const isRange = v => v && typeof v === 'object' && 'min' in v;
export const same = (a, b) => isNum(a) && isNum(b) ? Math.abs(a - b) < 1e-9 : a === b;

/** { start: {RTY: 1} } becomes { 'start.RTY': 1 }. Ranges such as { min: 8 } stay whole. */
export function flat(fields) {
  const out = {};
  for (const [k, v] of Object.entries(fields))
    if (v && typeof v === 'object' && !isRange(v)) for (const [u, x] of Object.entries(v)) out[`${k}.${u}`] = x;
    else out[k] = v;
  return out;
}

/** What changed between two versions, and how worried to be. */
export function compare(prev, next) {
  const a = flat(prev.fields), b = flat(next.fields), rows = [];
  for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const from = a[f], to = b[f];
    let kind;
    if (!(f in b)) kind = 'missing';                                  // the newer source doesn't show it
    else if (!(f in a)) kind = prev.partial ? 'unseen' : 'filled';    // unseen: I can't say it changed
    else if (isRange(from) && isNum(to)) kind = to >= from.min ? 'priced' : 'below minimum';
    else if (isRange(from) && isRange(to)) kind = from.min === to.min ? 'same' : 'draft changed';
    else if (same(from, to)) kind = 'same';
    else if (f === 'cusip') kind = 'new ID';
    else kind = next.status === 'restated' ? 'restated' : 'changed';
    rows.push({ field: f, from, to, kind });
  }
  return rows;
}
const STOP = ['new ID', 'below minimum'], REVIEW = ['restated', 'changed', 'draft changed'];
export function decide(rows) {
  if (rows.some(r => STOP.includes(r.kind))) return 'stop';
  if (rows.some(r => REVIEW.includes(r.kind))) return 'review';
  return rows.some(r => ['priced', 'filled'].includes(r.kind)) ? 'accept' : 'log only';
}

/** The last character of a CUSIP is worked out from the first eight. */
export function cusipOk(c) {
  if (!/^[0-9A-Z*@#]{8}\d$/.test(c)) return false;
  let sum = 0;
  for (let i = 0; i < 8; i++) {
    const ch = c[i];
    let v = /\d/.test(ch) ? +ch : ch === '*' ? 36 : ch === '@' ? 37 : ch === '#' ? 38 : ch.charCodeAt(0) - 55;
    if (i % 2) v *= 2;
    sum += Math.floor(v / 10) + v % 10;
  }
  return (10 - sum % 10) % 10 === +c[8];
}

const places = n => (String(n).split('.')[1] || '').length;
/** True if `shown` is `exact` written to the same number of decimals. Allows half a unit either way. */
export const rounds = (exact, shown) => Math.abs(exact - shown) <= 0.5 * 10 ** -places(shown) + 1e-9;

/** Sums the document lets us redo. Returns the ones that fail. `earlier` supplies any promised minimum. */
export function checks(v, earlier = []) {
  const f = v.fields, bad = [], fail = (check, fields) => bad.push({ check, fields });
  if (f.cusip && !cusipOk(f.cusip)) fail('CUSIP check digit', ['cusip']);
  const d = [f.pricingDate, f.issueDate, f.maturityDate].filter(Boolean);
  if (d.some((x, i) => i && x <= d[i - 1])) fail('Pricing, issue and maturity dates in order', ['pricingDate', 'issueDate', 'maturityDate']);
  for (const t of ['couponThreshold', 'downsideThreshold'])
    for (const [u, x] of Object.entries(f[t] || {}))
      if (!rounds(f.start[u] * f[t + 'Pct'] / 100, x)) fail('Threshold = percentage × starting value', [`${t}.${u}`, `start.${u}`, t + 'Pct']);
  if (f.couponCash) {
    // Either figure may be the rounded one, so accept a match from either side.
    const cash = 1000 * f.couponRate / 100 / f.couponsPerYear, rate = f.couponCash * f.couponsPerYear / 10;
    if (!rounds(cash, f.couponCash) && Math.abs(rate - f.couponRate) > 0.005) fail('Coupon in dollars = rate ÷ payments a year', ['couponCash', 'couponRate']);
  }
  if (f.proceeds && !same(f.offering - f.discountTotal, f.proceeds)) fail('Proceeds = offering − discount', ['proceeds', 'offering', 'discountTotal']);
  if (isNum(f.estimatedValue) && f.estimatedValue >= 1000) fail('Estimated value below the $1,000 price', ['estimatedValue']);
  for (const e of earlier) for (const k of ['couponRate', 'estimatedValue'])
    if (isRange(e.fields[k]) && isNum(f[k]) && f[k] < e.fields[k].min) fail('At or above the minimum in the draft', [k]);
  return bad;
}

/** A vendor shows a different value. Is it rounding, an old version, or something nobody can explain? */
export function explain(note, field, value) {
  const all = note.versions.map(v => ({ label: v.label, v: flat(v.fields)[field] })), now = all.at(-1);
  if (now.v === undefined) return { answer: 'no source' };
  if (same(now.v, value)) return { answer: 'match' };
  if (isNum(value) && isNum(now.v) && rounds(now.v, value)) return { answer: 'rounding' };
  const old = all.slice(0, -1).reverse().find(x => x.v !== undefined && !isRange(x.v) && same(x.v, value));
  if (old) return { answer: 'old version', version: old.label };
  return { answer: 'unexplained' };
}
