// A pre-issuance suitability check, built only from the illustrations IRDAI's paper gives
// (as summarised by Cyril Amarchand Mangaldas): term cover for working-age customers or those
// with dependants; annuities for those nearing retirement; regular-premium products only with
// steady income; premium within the customer's capacity to pay.
// The age and affordability thresholds are MY ASSUMPTIONS: the paper gives no numbers.

const T = { workingAgeMin: 18, workingAgeMax: 60, nearRetirement: 50, maxPremiumShare: 0.10 };

function check(c) {
  const flags = [];
  const regular = c.payment === 'regular';
  if (c.product === 'term') {
    const working = c.age >= T.workingAgeMin && c.age <= T.workingAgeMax && c.earning;
    if (!working && !c.dependants) flags.push({ rule: 'term_needs_reason', text: 'Term cover for someone who is not earning and has no dependants. Record why it still fits, or do not sell it.' });
  }
  if (c.product === 'annuity' && c.age < T.nearRetirement) flags.push({ rule: 'annuity_too_early', text: `Annuity for a ${c.age}-year-old. The paper says annuities are for people nearing retirement.` });
  if (regular && !c.steadyIncome) flags.push({ rule: 'regular_without_income', text: 'Regular-premium plan for a customer without steady income. Year-two lapse risk is high.' });
  if (c.annualIncome > 0 && c.annualPremium / c.annualIncome > T.maxPremiumShare) flags.push({ rule: 'premium_over_capacity', text: `Premium is ${Math.round(100 * c.annualPremium / c.annualIncome)}% of yearly income (over ${T.maxPremiumShare * 100}%).` });
  if (c.annualIncome === 0 && regular) flags.push({ rule: 'income_missing', text: 'No income recorded for a regular-premium plan. The needs analysis is incomplete.' });
  if (c.recommended && c.chosen && c.recommended !== c.chosen && !c.departureReason) flags.push({ rule: 'departure_unrecorded', text: 'Customer chose a different plan from the one recommended and no reason is written down.' });
  return { ok: flags.length === 0, flags };
}

if (typeof module !== 'undefined') module.exports = { T, check };
