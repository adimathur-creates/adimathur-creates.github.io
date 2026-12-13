// Every insurer sends its remittance advice in its own layout. This maps a new layout's
// headers to our fields by known synonyms, and refuses to guess: anything unmapped or
// ambiguous goes to a person, who approves the mapping once per insurer.
'use strict';
const FIELDS = {
  policyNo:  ['policy no', 'policy number', 'pol no', 'policy_no', 'policyno', 'policy #'],
  issueDate: ['issue date', 'policy issue date', 'risk start date', 'issued on', 'inception date'],
  premium:   ['premium', 'gross premium', 'total premium', 'net premium', 'od premium'],
  rate:      ['rate', 'brokerage %', 'comm %', 'commission rate', 'brokerage rate'],
  brokerage: ['brokerage', 'brokerage amount', 'brokerage amt', 'comm amount', 'commission', 'commission amount', 'payout'],
};
const clean = h => String(h).toLowerCase().replace(/[^a-z0-9%# ]/g, ' ').replace(/\s+/g, ' ').trim();

function proposeMapping(headers) {
  const map = {}, unsure = [];
  for (const [field, syns] of Object.entries(FIELDS)) {
    const hits = headers.filter(h => syns.includes(clean(h)));
    if (hits.length === 1) map[field] = hits[0];
    else unsure.push({ field, candidates: hits.length ? hits : headers.filter(h => syns.some(s => clean(h).includes(s.split(' ')[0]))) });
  }
  // A header already claimed by another field is not a candidate for this one.
  const taken = new Set(Object.values(map));
  unsure.forEach(u => { u.candidates = u.candidates.filter(h => !taken.has(h)); });
  return { map, unsure, needsPerson: unsure.length > 0 };
}
module.exports = { proposeMapping, FIELDS };
