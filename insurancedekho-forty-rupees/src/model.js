// Unit economics of one POSP-sold policy under IRDAI's proposed IDE commission caps
// (consultation paper "Recalibrating Economics of Insurance Distribution", 23 Sep 2026).
// Caps are from the paper as summarised by Khaitan & Co and Cyril Amarchand Mangaldas.
// Every premium and cost below is MY ASSUMPTION and is marked as such.

const CAPS = { // IDE caps, % of premium
  motorOdNew: 0.05, motorTpNew: 0, motorOdOld: 0.10, motorTpOld: 0.025,
  healthFirst: 0.15, healthRenew: 0.05, termFirst: 0.25,
};

const UPLIFT = { // extra on the first-year cap for individual policies
  city: { label: 'Town of 10 lakh people or more', add: 0 },
  town: { label: 'Town under 10 lakh people', add: 0.10 },
  rural: { label: 'Town under 50,000, or rural', add: 0.20 },
};

// premium parts: [premium in Rs, cap key, does the first-year uplift apply]
const PRODUCTS = [
  { id: 'new2w', name: 'New two-wheeler, own damage', parts: [[800, 'motorOdNew', true]],
    premiumNote: 'Rs 800 is the example InsuranceDekho itself gave the press' },
  { id: 'old2w', name: 'Old two-wheeler, comprehensive', parts: [[800, 'motorOdOld', true], [714, 'motorTpOld', true]],
    premiumNote: 'own damage Rs 800 (assumed) + third party Rs 714 (75-150cc tariff)' },
  { id: 'oldcar', name: 'Old car, comprehensive', parts: [[6000, 'motorOdOld', true], [3416, 'motorTpOld', true]],
    premiumNote: 'own damage Rs 6,000 (assumed) + third party Rs 3,416 (1000-1500cc tariff)' },
  { id: 'healthNew', name: 'Health, first purchase', parts: [[15000, 'healthFirst', true]],
    premiumNote: 'Rs 15,000 family floater (assumed)' },
  { id: 'healthRenew', name: 'Health, renewal', parts: [[15000, 'healthRenew', false]],
    premiumNote: 'same policy in year two; no small-town uplift on renewals' },
  { id: 'term', name: 'Term life, first year', parts: [[12000, 'termFirst', true]],
    premiumNote: 'Rs 12,000 a year, regular pay (assumed)' },
];

const DEFAULTS = {
  partnerShare: 0.60,   // share of the IDE's capped commission paid to the POSP (assumed)
  fixedPerPolicy: 25,   // Rs: customer verification (OTP, face match, dedupe) + tech (assumed)
  costPerMin: 6,        // Rs per minute of an ops person, ~Rs 50k/month loaded over ~140 hours (assumed)
  clawbackRate: 0.02,   // share of policies whose commission is clawed back (assumed)
  place: 'city',
};

function commission(p, place) {
  const up = UPLIFT[place].add;
  return p.parts.reduce((s, [prem, key, upliftOk]) => s + prem * CAPS[key] * (upliftOk ? 1 + up : 1), 0);
}

function premium(p) { return p.parts.reduce((s, [prem]) => s + prem, 0); }

function unit(p, o = {}) {
  const a = { ...DEFAULTS, ...o };
  const comm = commission(p, a.place);
  const expectedComm = comm * (1 - a.clawbackRate);
  const toPartner = comm * a.partnerShare * (1 - a.clawbackRate); // assume the platform recovers the partner's part too
  const keep = expectedComm - toPartner;
  const afterFixed = keep - a.fixedPerPolicy;
  const minutes = afterFixed / a.costPerMin;
  return { id: p.id, name: p.name, premium: premium(p), commission: comm, toPartner, keep, afterFixed, minutes };
}

// Partner share at which the platform keeps exactly enough to pay for `mins` of human handling
function maxPartnerShare(p, mins, o = {}) {
  const a = { ...DEFAULTS, ...o };
  const pool = commission(p, a.place) * (1 - a.clawbackRate);
  return Math.max(0, 1 - (a.fixedPerPolicy + mins * a.costPerMin) / pool);
}

if (typeof module !== 'undefined') module.exports = { CAPS, UPLIFT, PRODUCTS, DEFAULTS, commission, premium, unit, maxPartnerShare };
