// Plain-language lines for each reason and each change, in English and Hinglish.
// A chat assistant (or a voice agent) may only say these lines, filled from the engine.
// The engine decides; the words never do.
(function (root) {
const T = {
  score:       { en: 'This lender needs a credit score of {need}. Yours is {have}.', hi: 'Is lender ko {need} ka credit score chahiye. Aapka {have} hai.' },
  income:      { en: 'This lender needs ₹{need} a month in-hand.', hi: 'Is lender ko har mahine ₹{need} in-hand income chahiye.' },
  work:        { en: 'This lender needs {need} months in your current job or business.', hi: 'Is lender ko current job ya business mein {need} mahine chahiye.' },
  employment:  { en: 'This lender does not lend to your type of employment.', hi: 'Yeh lender aapke employment type ko loan nahi deta.' },
  city:        { en: 'This lender does not lend in your city yet.', hi: 'Yeh lender abhi aapke shehar mein loan nahi deta.' },
  age:         { en: 'This lender has an age limit your loan would cross.', hi: 'Is lender ki age limit aapke loan ke beech mein cross ho jaayegi.' },
  no_history:  { en: 'This lender needs some credit history first.', hi: 'Is lender ko pehle thodi credit history chahiye.' },
  obligations: { en: 'Your current EMIs leave too little room for this lender.', hi: 'Aapki abhi ki EMIs ke baad is lender ke liye jagah kam bachti hai.' },
  amount:      { en: 'This lender can lend up to ₹{cap} at your tenure.', hi: 'Yeh lender aapke tenure par ₹{cap} tak de sakta hai.' },
  below_min:   { en: 'This lender\'s smallest loan is larger than your ask.', hi: 'Is lender ka sabse chhota loan aapki maang se bada hai.' },
  longer_tenure: { en: 'Over {tenure} months, {count} can lend your full amount. Total interest goes up by about {extra}.', hi: '{tenure} mahine mein, {count} poora amount de sakte hain. Total interest lagbhag {extra} badhega.' },
  lower_amount:  { en: 'Today, lenders can lend up to ₹{amount}. You can apply for that, or keep your amount and check again later.', hi: 'Aaj lenders ₹{amount} tak de sakte hain. Aap utne ke liye apply kar sakte hain, ya apna amount rakh kar baad mein dobara check kar sakte hain.' },
  reduce_emi:    { en: 'If your current EMIs drop by ₹{by} a month, {count} open up.', hi: 'Agar aapki abhi ki EMIs ₹{by} mahine kam ho jaayein, to {count} khul jaate hain.' },
  raise_score:   { en: 'A score {points} points higher opens {count}. Scores move only when lenders report new payments, so this takes time.', hi: 'Score {points} points zyada hone par {count} khulte hain. Score tabhi badhta hai jab lenders naye payments report karein, isme samay lagta hai.' },
  wait_in_job:   { en: 'After {months} more months in your job, {count} open up.', hi: 'Job mein {months} mahine aur hone par {count} khul jaate hain.' },
  score_and_time:{ en: 'A score {points} points higher and {months} more months in your job open {count}.', hi: 'Score {points} points zyada aur job mein {months} mahine aur hone par {count} khulte hain.' },
  build_history: { en: 'No lender here lends without a credit history today. A secured card is one way to start one.', hi: 'Abhi yahan koi lender bina credit history ke loan nahi deta. Secured card se history shuru ki ja sakti hai.' },
  ntc_pair:      { en: 'With no credit history, the only offer here costs {apr} a year. A secured card, backed by a fixed deposit, is a cheaper way to start a history. You can do either, or both.', hi: 'Credit history na hone se yahan ka akela offer {apr} saalana ka hai. Fixed deposit wala secured card history shuru karne ka sasta tareeka hai. Aap dono mein se koi bhi, ya dono, le sakte hain.' },
  not_soon:      { en: 'Nothing here is likely to change soon. Here is what each lender needs.', hi: 'Jaldi kuch badalne ki sambhavna kam hai. Har lender ko kya chahiye, yeh dekhiye.' },
};
// Words the assistant may never use: promises, pressure, or picking a lender for the user.
const BANNED = /guarantee|guaranteed|pakka|sure shot|definitely|approved|best lender|recommended|hurry|limited time|abhi lo|instant approval/i;
function say(key, lang, vals) {
  const t = T[key]; if (!t) throw new Error('No line for ' + key);
  return t[lang || 'en'].replace(/\{(\w+)\}/g, (_, k) => { if (vals == null || vals[k] == null) throw new Error(`Missing ${k} for ${key}`); return typeof vals[k] === 'number' && k !== 'tenure' && k !== 'months' && k !== 'points' && k !== 'have' ? vals[k].toLocaleString('en-IN') : vals[k]; });
}
const api = { T, BANNED, say };
if (typeof module !== 'undefined') module.exports = api; else root.Explain = api;
})(typeof window !== 'undefined' ? window : globalThis);
