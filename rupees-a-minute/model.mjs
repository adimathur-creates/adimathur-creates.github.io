// Rupees a minute: does the customer's money cover the talking?
// Used by the page, the command line and the tests, so all three always agree.
export const FX = 96;                        // rupees per US dollar (Rs 98 crore reported as $10.2M, Sept 2026)
export const RATE = { phone: 7.2, app: 5.3 }; // rupees a minute today. phone = my 11 billed calls. app = Bolna's standard rate without the phone line; my own app calls came to 4.9 to 5.5
export const LINE = 0.4;                     // my cut-off: talk may eat at most 40% of the money
export const GST = 0.18, STORE = 0.15;

export const net = (price, { gst = GST, store = STORE } = {}) => price / (1 + gst) * (1 - store);

export function check({ money, minutes, channel = 'app', cheaper = 1, line = LINE }) {
  for (const [k, v] of Object.entries({ money, minutes, cheaper, line }))
    if (!(Number.isFinite(v) && v > 0)) throw new Error(`${k} must be a number above zero`);
  if (!RATE[channel]) throw new Error('channel must be phone or app');
  const rate = RATE[channel] / cheaper;
  const cost = rate * minutes;
  const share = cost / money;
  const needRate = line * money / minutes;         // price a minute at which it clears the line
  return { rate, cost, share, needRate, buys: money / rate, gap: rate / needRate, ok: share <= line };
}
// years until it clears, if the price of talk is divided by `fall` every year
export const years = (gap, fall) => gap <= 1 ? 0 : Math.log(gap) / Math.log(fall);

export const CASES = [
  { id: 'card', name: 'Lost-card call to a bank', per: 'a call', channel: 'phone', money: 50, minutes: 72 / 60,
    moneyWhy: 'what this call cost a bank a year ago, per Rahul Taneja', minWhy: 'the average of my own phone calls' },
  { id: 'rm', name: 'Voice relationship manager', per: 'a month', channel: 'phone', money: 2300 / 12, minutes: 10,
    moneyWhy: 'Rs 2,300 a year in fees from the average bank customer, per Lightspeed', minWhy: 'my guess, one proper call and a couple of short ones' },
  { id: 'shop', name: 'Voice shopping', per: 'an order', channel: 'app', money: 15, minutes: 3,
    moneyWhy: 'my guess, 5% left over on a Rs 300 order', minWhy: 'my guess, a few questions and then checkout' },
  { id: 'speak', name: 'Daily speaking practice', per: 'a month', channel: 'app', money: net(299), minutes: 300,
    moneyWhy: 'what is left of SpeakX\'s Rs 299 after 18% GST and a 15% store fee', minWhy: 'my guess, 15 minutes a day for 20 days' },
];
