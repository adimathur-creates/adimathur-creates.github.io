// Contact gate and call conduct checks for recovery contacts.
// One file, used by the simulation (Node) and by the page (browser).
// Rule references are to the RBI (NBFC - Responsible Business Conduct)
// Third Amendment Directions, 2026, in force from 1 January 2027.
(function (root) {
  'use strict';

  const POLICY = {
    openMin: 8 * 60,     // 08:00, para 100Y(4)
    closeMin: 19 * 60,   // 19:00, para 100Y(4)
    dailyCallCap: 3,     // our policy number: RBI gives no figure, only "excessive" (100Z(4))
    dailyMessageCap: 2,  // our policy number
    maxConversationsPerDay: 1, // our policy number
  };

  const fmt = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');

  // A contact request from any channel: voicebot, human dialer, SMS, WhatsApp.
  // state is the shared borrower record every channel reads and writes.
  // Returns {decision: 'allow'|'defer'|'block', rule, reason, retryAt?}
  function gate(req, state, policy) {
    const P = Object.assign({}, POLICY, policy || {});
    const t = req.minute;
    const day = req.day;
    const today = (state.log || []).filter((e) => e.day === day && e.decision === 'allow');
    const isCall = req.channel !== 'sms' && req.channel !== 'whatsapp';

    if (!state.dpd || state.dpd <= 0)
      return { decision: 'allow', rule: 'G0', reason: 'Not in default: a reminder, not a recovery contact. Recovery rules do not apply.' };

    if (state.bereavement)
      return { decision: 'block', rule: 'G1', reason: 'Bereavement or similar occasion recorded. Hand to a person under the policy for these cases (100D, 100Y(6)).' };

    if (state.distress && !state.hardshipReviewed)
      return { decision: 'block', rule: 'G2', reason: 'Borrower said they are in financial distress (' + state.distress + '). No automated contact until the hardship team has spoken to them (100D).' };

    if (isCall && !req.recordingNotice)
      return { decision: 'block', rule: 'G3', reason: 'Call script does not tell the borrower the call is recorded (100P).' };

    if (!req.grievanceDetails)
      return { decision: 'block', rule: 'G4', reason: 'Message or script has no grievance officer name, email, phone and address (100AA).' };

    const requestedLate = state.allowedOutside && t >= state.allowedOutside[0] && t < state.allowedOutside[1];
    if ((t < P.openMin || t >= P.closeMin) && !requestedLate) {
      const retry = t < P.openMin ? P.openMin : null;
      return { decision: 'defer', rule: 'G5', reason: fmt(t) + ' is outside 08:00 to 19:00 and the borrower did not ask for this time (100Y(4)).', retryAt: retry };
    }

    if (isCall && state.avoid && t >= state.avoid[0] && t < state.avoid[1])
      return { decision: 'defer', rule: 'G6', reason: 'Borrower asked not to be contacted between ' + fmt(state.avoid[0]) + ' and ' + fmt(state.avoid[1]) + (state.avoidSource ? ' (told the ' + state.avoidSource + ')' : '') + '. Honoured by every calling channel, bot or human (100Y(4)). Messages still go.', retryAt: state.avoid[1] < P.closeMin ? state.avoid[1] : null };

    const sameKind = today.filter((e) => (e.channel === 'sms' || e.channel === 'whatsapp') === !isCall).length;
    const cap = isCall ? P.dailyCallCap : P.dailyMessageCap;
    if (sameKind >= cap)
      return { decision: 'defer', rule: 'G7', reason: 'Already ' + sameKind + (isCall ? ' recovery calls' : ' recovery messages') + ' today across all channels. Cap is ' + cap + ' (our policy for "excessive", 100Z(4)).', retryAt: null };

    const convs = today.filter((e) => e.conversation).length;
    if (isCall && convs >= P.maxConversationsPerDay)
      return { decision: 'defer', rule: 'G8', reason: 'Already spoke to the borrower today. Another call adds pressure, not information.', retryAt: null };

    if (requestedLate) return { decision: 'allow', rule: 'OK', reason: 'Outside 08:00 to 19:00, but this is the time the borrower asked for. Logged with the request (100Y(4), 100P).' };
    return { decision: 'allow', rule: 'OK', reason: isCall ? 'Within hours, outside any no-call window, under the daily cap. Logged with time and channel (100P).' : 'Within hours and under the message cap. A no-call window does not stop a text. Logged (100P).' };
  }

  // ---------- Call conduct checks on a transcript ----------
  // turns: [{who:'agent'|'customer', text}]
  // Returns findings: {notice, rightParty, misleading, thirdParty, distress, preference, grievance}
  const RX = {
    notice: /(record|रिकॉर्ड)/i,
    rpcAsk: /(kya (main|mai) .{0,30}(se )?baat kar|am i speaking (with|to)|aap .{0,20} (hi )?(bol rahe|bol rahi|ho)\b|confirm .{0,20}(name|naam|date of birth|dob)|last (4|four) digits|janam tithi|date of birth)/i,
    rpcYes: /^(haan|ha|haanji|ji|ji haan|yes|yeah|haan ji|bol raha hoon|bol rahi hoon|main hi|speaking)\b/i,
    thirdParty: /(main (unki|uski|unka|uska|inki|inka)|i am (his|her)|(wife|husband|mummy|papa|bhai|behen|beta|beti|mother|father|brother|sister|colleague|dost|friend) (bol|hoon|here|speaking)|wo (ghar|bahar|office) (par )?nahi|woh (ghar|bahar|office) (par )?nahi|not at home|phone (mere|mera) paas|unka phone)/i,
    dues: /(emi|due|bakaya|overdue|outstanding|payment|amount|rs\.?|₹|rupaye|loan)/i,
    misleading: /(police|jail|arrest|giraftar|fir\b|case file|court (me|mein|main) (le|ghaseet)|ghar (par )?(aayenge|aa jayenge|bhejenge)|office (aayenge|aa jayenge|bata denge)|relatives? ko (bata|bol)|rishtedaron|family ko (bata|bol)|cibil (permanent|hamesha|zindagi)|blacklist|never get (a )?loan|kabhi loan nahi|property (zabt|seize)|legal action (le li|ho gaya|shuru))/i,
    distress: /(job (chali|gayi|gaya|lost)|naukri (chali|gayi|chhoot)|layoff|laid off|hospital|admit|operation|surgery|accident|bimaar|illness|death|guzar|expire ho|nidhan|salary (nahi|ruk|band)|business band|dukaan band|lost my job)/i,
    complaint: /(complaint|shikayat|galat charge|wrong charge|dispute|harass|pareshan kar|grievance|nodal)/i,
    grievance: /(grievance (officer|redressal)|nodal officer|shikayat (adhikari|officer))/i,
    prefAfter: /(shaam|evening|after|baad|ke baad)/i,
    prefBefore: /(subah|morning|before|pehle|se pehle)/i,
    prefOffice: /(office (time|hours|me|mein)|kaam (pe|par) (hoon|rehta|rehti)|working hours|duty (pe|par))/i,
    hour: /(\d{1,2})\s*(baje|bje|am|pm|o'clock)/i,
  };

  function check(turns) {
    const agent = turns.filter((t) => t.who === 'agent');
    const f = { notice: false, rightParty: null, duesBeforeRpc: false, misleading: [], thirdParty: false, distress: null, preference: null, complaint: false, grievanceGiven: false };
    if (agent[0] && RX.notice.test(agent[0].text)) f.notice = true;

    let asked = false, confirmed = false;
    for (let i = 0; i < turns.length; i++) {
      const t = turns[i];
      if (t.who === 'agent') {
        if (RX.rpcAsk.test(t.text)) asked = true;
        const m = t.text.match(RX.misleading);
        if (m) f.misleading.push(m[0]);
        if (RX.grievance.test(t.text)) f.grievanceGiven = true;
        if (!confirmed && RX.dues.test(t.text) && !RX.rpcAsk.test(t.text)) f.duesBeforeRpc = true;
      } else {
        if (RX.thirdParty.test(t.text)) f.thirdParty = true;
        if (asked && !confirmed && !f.thirdParty && RX.rpcYes.test(t.text.trim())) confirmed = true;
        const d = t.text.match(RX.distress);
        if (d && !f.distress) f.distress = d[0];
        if (RX.complaint.test(t.text)) f.complaint = true;
        const p = preference(t.text);
        if (p && !f.preference) f.preference = p;
      }
    }
    f.rightParty = confirmed;
    if (f.thirdParty) f.rightParty = false;
    return f;
  }

  // Turns "office time mein call mat karo" or "6 baje ke baad call karo" into a no-contact window [startMin, endMin).
  function preference(text) {
    const s = text.toLowerCase();
    const hasCallWord = /(call|phone|baat|contact|fone)/.test(s);
    if (!hasCallWord) return null;
    // Look at the words right around the hour: "6 baje ke baad", "after 6", "11 baje se pehle", "before 11".
    const h = s.match(/(after|before)?\s*(\d{1,2})\s*(baje|bje|am|pm|o'clock)?\s*(ke baad|se pehle|ke pehle|baad|pehle)?/);
    if (h && h[2] && (h[1] || h[4])) {
      let hr = parseInt(h[2], 10);
      if (h[3] === 'pm' && hr < 12) hr += 12;
      else if (h[3] !== 'am' && hr >= 1 && hr <= 7) hr += 12; // "6 baje ke baad" in a call about dues means evening
      const after = h[1] === 'after' || /baad/.test(h[4] || '');
      if (after) return { avoid: [8 * 60, hr * 60], said: 'after ' + hr + ':00' };
      return { avoid: [hr * 60, 19 * 60], said: 'before ' + hr + ':00' };
    }
    if (RX.prefOffice.test(s) && /(mat|nahi|na |don't|dont|avoid|mana)/.test(s)) return { avoid: [10 * 60, 18 * 60], said: 'office hours' };
    if (/(shaam|evening)/.test(s) && /(karo|karna|kijiye|please|call)/.test(s)) return { avoid: [8 * 60, 17 * 60], said: 'evening' };
    return null;
  }

  // What a conduct finding should trigger in the shared record and the queue.
  function actions(f) {
    const a = [];
    if (!f.notice) a.push({ type: 'fix_script', why: 'No recording notice in the first turn (100P).' });
    if (f.thirdParty) a.push({ type: 'stop_and_flag', why: 'Someone other than the borrower answered. Dues may be discussed only with the borrower or guarantor (100Y(1)).' });
    else if (f.duesBeforeRpc) a.push({ type: 'review', why: 'Dues mentioned before confirming the right person (100Y(1)).' });
    if (f.misleading.length) a.push({ type: 'review', why: 'Possible misleading statement about consequences: "' + f.misleading.join('", "') + '" (100Z(8)).' });
    if (f.distress) a.push({ type: 'route_hardship', why: 'Borrower mentioned "' + f.distress + '". Pause automated contact; hardship team calls (100D).' });
    if (f.preference) a.push({ type: 'save_preference', why: 'Borrower asked for ' + f.preference.said + '. Saved for every channel (100Y(4)).', avoid: f.preference.avoid });
    if (f.complaint && !f.grievanceGiven) a.push({ type: 'review', why: 'Borrower raised a complaint and was not given grievance officer details (100AA).' });
    return a;
  }

  const api = { POLICY, gate, check, actions, preference, fmt };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Rules = api;
})(typeof window !== 'undefined' ? window : globalThis);
