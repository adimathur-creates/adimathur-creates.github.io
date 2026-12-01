// Five from one call: an answer check for founder content interviews.
// Paste an interview transcript. For every founder answer it asks: could a writer post this as it is?
// If not, it says what's missing and gives the follow-up question that would have got it.
// Plain rules, no model calls, so the same transcript always gets the same read.

(function (root) {
  'use strict';

  // ---------- signals ----------
  // A postable answer usually has a moment, a number, a name, a view, a cost or a change of mind.

  var MONTHS = 'january|february|march|april|may|june|july|august|september|october|november|december|jan|feb|mar|apr|jun|jul|aug|sep|sept|oct|nov|dec';
  var SIGNALS = {
    moment: {
      label: 'a specific moment',
      re: new RegExp('\\b(i remember|the day|that day|that night|that morning|last (week|month|year|quarter|tuesday|monday|wednesday|thursday|friday)|yesterday|this morning|in (19|20)\\d\\d|back in|the first time|the moment|on a call with|at \\d{1,2}(am|pm)|(' + MONTHS + ')\\b|one (day|night|morning)|we were sitting|i was (sitting|standing|in))', 'i')
    },
    number: {
      label: 'a number',
      re: /(\$\s?\d|\d+(\.\d+)?\s?(%|x\b|k\b|m\b|percent|times|customers|people|users|deals|weeks|days|months|years|hours|calls|meetings|clients|accounts|reps|engineers|leads)|\b\d{2,}\b|\b(two|three|four|five|six|seven|eight|nine|ten|twelve|twenty|fifty|hundred|thousand|million|half)\b)/i
    },
    named: {
      label: 'a named customer, person or thing',
      // Capitalised words that aren't the first word of a sentence and aren't "I".
      test: function (text) {
        var hits = [];
        text.replace(/(?:[a-z,;:]\s)([A-Z][a-zA-Z0-9]+(?:\s[A-Z][a-zA-Z0-9]+)?)/g, function (m, w) {
          if (/^[A-Z]{2,5}s?$/.test(w)) return m; // acronyms like CFO, ARR, SDRs are roles and jargon, not names
          if (!/^(I|I'm|I've|I'd|I'll|SaaS|LinkedIn|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|Big Four)$/.test(w)) hits.push(w);
          return m;
        });
        return hits.length ? hits.slice(0, 3).join(', ') : false;
      }
    },
    opinion: {
      label: 'a view people could disagree with',
      re: /\b(i think|i believe|honestly|the truth is|most people|everyone (says|thinks)|nobody (talks|tells|says)|people get (this|it) wrong|is wrong|overrated|underrated|i disagree|unpopular|controversial|i'd argue|the mistake (most|everyone)|stop (doing|saying)|don't (believe|buy|pitch|hire|start)|never|always|myth)\b/i
    },
    cost: {
      label: 'a cost, mistake or near miss',
      re: /\b(mistake|failed|failure|lost|losing|almost|nearly|wrong|fired|churn(ed)?|struggl(ed|ing)|regret|painful|hardest|broke|burned|wasted|embarrass(ed|ing)|scared|panic(ked)?|blew up|went bust|shut down|ran out|cried|quit|our fault|my fault|rolled (it )?back|let (him|her|them) go|excuses|it wasn't)\b/i
    },
    change: {
      label: 'a change of mind or a before/after',
      re: /\b(used to|changed my mind|i was wrong|now (i|we)|we now|we stopped|we started|switched|turned out|realised|realized|it hit me|that's when|ever since|since then|what i took from|before (that|this)|after (that|this)|instead of|until we)\b/i
    }
  };
  var CORE = ['moment', 'cost', 'opinion', 'change'];

  // Phrases that sound like an answer but give a writer nothing to work with.
  var FILLER = [
    'at the end of the day', 'game changer', 'game-changer', 'leverage', 'synergy', 'it\'s all about', 'really passionate',
    'super excited', 'we help companies', 'in today\'s world', 'in today\'s landscape', 'value proposition', 'innovative',
    'customer-centric', 'cutting edge', 'cutting-edge', 'best-in-class', 'world-class', 'the future of', 'paradigm',
    'holistic', 'seamless', 'empower', 'unlock', 'transform', 'revolutioniz', 'move the needle', 'it\'s important to',
    'we\'re on a mission', 'disrupt', 'scalable solution', 'end-to-end', 'robust'
  ];

  // ---------- follow-ups ----------
  // What to ask next, chosen by what the answer is missing. Ordered: the most useful gap first.

  var FOLLOW = {
    filler: function (a) { return 'You said "' + a.filler[0] + '". What actually changed, for whom, and when did you first see it?'; },
    moment: function () { return 'When did you first notice that? Take me to that day: where were you and who was there?'; },
    cost: function () { return 'What did you get wrong on the way there? What did it cost you?'; },
    opinion: function () { return 'What do most founders in your space believe about this that you think is wrong?'; },
    number: function () { return 'Roughly how much, or how many? What was it before, and what is it now?'; },
    named: function () { return 'Which customer, deal or person made this click for you? (We can anonymise it in the post.)'; },
    change: function () { return 'What did you believe about this a year ago that you don\'t believe now?'; }
  };

  // ---------- post formats ----------

  function formatFor(s, text) {
    if (s.cost && s.moment) return 'Story: the moment it went wrong, and what they did next';
    if (s.change && s.opinion) return 'Hot take with proof: the common belief, why it\'s wrong, what changed when they acted on it';
    if (s.cost && (s.named || s.number)) return 'Lesson: what went wrong, what it cost, what they do differently now';
    if (s.change) return 'Changed my mind: what I believed, what happened, what I do now';
    if (s.opinion) return 'Hot take: the common belief, why it\'s wrong, what to do instead';
    if (/\b(step \d|steps|framework|three things|here's how|first,|the playbook)\b/i.test(text)) return 'Playbook: the steps, with one real example';
    if (s.number && s.named) return 'Result: what happened for a named customer, in numbers';
    if (s.moment) return 'Behind the scenes: one specific day at the company';
    return 'Needs more before it\'s a post';
  }

  // ---------- parsing ----------

  // Accepts "Name: text", "Q: / A:", "[00:12:03] Name: text", or Otter/Granola-style "Name  0:12" headers.
  function parseTranscript(raw, opts) {
    opts = opts || {};
    var lines = String(raw || '').replace(/\r/g, '').split('\n');
    var turns = [];
    var cur = null;
    var headerRe = /^\s*(?:\[?\(?\d{1,2}:\d{2}(?::\d{2})?\)?\]?\s*)?([A-Z][A-Za-z.'\- ]{0,30}?|Q|A|Interviewer|Founder)\s*(?:\(?\d{1,2}:\d{2}(?::\d{2})?\)?)?\s*:\s*(.*)$/;
    var bareHeaderRe = /^\s*([A-Z][A-Za-z.'\- ]{0,30}?)\s+\(?\d{1,2}:\d{2}(?::\d{2})?\)?\s*$/;
    lines.forEach(function (line) {
      if (!line.trim()) return;
      var m = line.match(headerRe);
      var b = !m && line.match(bareHeaderRe);
      if (m) {
        cur = { speaker: m[1].trim(), text: m[2].trim() };
        turns.push(cur);
      } else if (b) {
        cur = { speaker: b[1].trim(), text: '' };
        turns.push(cur);
      } else if (cur) {
        cur.text += (cur.text ? ' ' : '') + line.trim();
      } else {
        cur = { speaker: 'Unknown', text: line.trim() };
        turns.push(cur);
      }
    });
    turns = turns.filter(function (t) { return t.text; });

    // Who's the interviewer? The speaker whose turns end in "?" most often, unless told.
    var speakers = {};
    turns.forEach(function (t) {
      var s = speakers[t.speaker] || (speakers[t.speaker] = { q: 0, n: 0, words: 0 });
      s.n++; s.words += t.text.split(/\s+/).length;
      if (/\?\s*$/.test(t.text)) s.q++;
    });
    var names = Object.keys(speakers);
    var interviewer = opts.interviewer || (speakers.Q ? 'Q' : speakers.Interviewer ? 'Interviewer' :
      names.sort(function (a, b) { return (speakers[b].q / speakers[b].n) - (speakers[a].q / speakers[a].n); })[0]);
    return { turns: turns, interviewer: interviewer, speakers: speakers };
  }

  // ---------- scoring ----------

  function signalsOf(text) {
    var s = {};
    // Filler can trip the signals ("at the end of the DAY" is not a moment), so strip it first.
    FILLER.forEach(function (f) { text = text.split(new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig')).join(' '); });
    Object.keys(SIGNALS).forEach(function (k) {
      var sig = SIGNALS[k];
      var hit = sig.test ? sig.test(text) : (text.match(sig.re) || [])[0];
      if (hit) s[k] = hit;
    });
    return s;
  }

  function fillerOf(text) {
    var low = text.toLowerCase();
    return FILLER.filter(function (f) { return low.indexOf(f) >= 0; })
      .sort(function (a, b) { return low.indexOf(a) - low.indexOf(b); });
  }

  function words(text) {
    return (text.toLowerCase().match(/[a-z][a-z']{3,}/g) || []).filter(function (w) { return STOP.indexOf(w) < 0; });
  }
  var STOP = ['that', 'this', 'with', 'have', 'from', 'they', 'were', 'what', 'when', 'just', 'like', 'really', 'about', 'there',
    'their', 'would', 'could', 'because', 'which', 'then', 'them', 'into', 'some', 'also', 'very', 'know', 'think', 'mean',
    'yeah', 'kind', 'sort', 'thing', 'things', 'been', 'being', 'will', 'your', 'more', 'much', 'only', 'even', 'well', 'said',
    'going', 'want', 'make', 'made', 'actually', 'basically', 'right', 'okay', 'pretty', 'lot', 'lots', 'where', 'here',
    'those', 'these', 'other', 'than', 'over', 'back', 'still', 'didn\'t', 'don\'t', 'it\'s', 'that\'s', 'we\'re', 'i\'m'];

  function overlap(a, b) {
    var A = {}, B = {}, inter = 0, n = 0;
    words(a).forEach(function (w) { A[w] = 1; });
    words(b).forEach(function (w) { B[w] = 1; });
    Object.keys(A).forEach(function (w) { n++; if (B[w]) inter++; });
    var nb = Object.keys(B).length;
    if (!n || !nb) return 0;
    return inter / Math.min(n, nb);
  }

  // A ledger entry is a story already posted or already told in public: "title | keywords or a sentence".
  function parseLedger(raw) {
    return String(raw || '').split('\n').map(function (l) { return l.trim(); }).filter(function (l) { return l && !/^#/.test(l); })
      .map(function (l) {
        var parts = l.split('|');
        return { title: parts[0].trim(), text: (parts[1] || parts[0]).trim() };
      });
  }

  function bestSentence(text) {
    var raw = text.match(/[^.!?]+[.!?]?/g) || [text];
    var sents = [];
    raw.forEach(function (x) {
      if (sents.length && x.trim().split(/\s+/).length < 6) sents[sents.length - 1] += x; else sents.push(x);
    });
    var best = sents[0], bestScore = -1;
    sents.forEach(function (s) {
      var sc = Object.keys(signalsOf(s)).length - fillerOf(s).length;
      if (sc > bestScore && s.split(/\s+/).length >= 5) { best = s; bestScore = sc; }
    });
    var w = best.trim().split(/\s+/);
    return w.length > 24 ? w.slice(0, 24).join(' ') + '…' : best.trim();
  }

  function gradeAnswer(text, ledger) {
    var s = signalsOf(text);
    var filler = fillerOf(text);
    var n = Object.keys(s).length;
    var hasCore = CORE.some(function (k) { return s[k]; });
    var wc = text.split(/\s+/).length;

    var repeat = null;
    (ledger || []).forEach(function (e) {
      var o = overlap(text, e.text);
      if (o >= 0.5 && (!repeat || o > repeat.score)) repeat = { title: e.title, score: Math.round(o * 100) / 100 };
    });

    var grade;
    if (wc < 12) grade = 'thin';
    else if (n >= 3 && hasCore && filler.length <= 1) grade = 'postable';
    else if (n >= 2 && hasCore) grade = 'close';
    else grade = 'thin';
    if (filler.length >= 3 && grade === 'postable') grade = 'close';
    if (repeat && wc >= 12) grade = 'told';

    var missing = [];
    if (filler.length) missing.push('filler');
    ['moment', 'cost', 'opinion', 'number', 'named', 'change'].forEach(function (k) { if (!s[k]) missing.push(k); });
    var a = { filler: filler };
    var follow = grade === 'postable' ? null : wc < 12
      ? 'That\'s worth more than one line. Walk me through the last time it came up: what happened, step by step?'
      : grade === 'told'
      ? 'This is a story they\'ve already told ("' + repeat.title + '"). Ask: what happened after that, that you\'ve never said publicly?'
      : FOLLOW[missing[0]](a);
    var second = grade === 'postable' || grade === 'told' ? null : (missing[1] ? FOLLOW[missing[1]](a) : null);

    return {
      grade: grade,
      signals: s,
      signalCount: n,
      filler: filler,
      repeat: repeat,
      format: grade === 'thin' ? 'Not a post yet' : grade === 'told' ? 'Already told: only worth posting with a new angle' : formatFor(s, text),
      hook: bestSentence(text),
      followUp: follow,
      followUp2: second,
      words: wc
    };
  }

  // ---------- whole interview ----------

  function analyze(raw, opts) {
    opts = opts || {};
    var postsPerWeek = opts.postsPerWeek || 2.5;
    var weeksBetween = opts.weeksBetween || 2;
    var target = Math.round(postsPerWeek * weeksBetween);
    var ledger = parseLedger(opts.ledger || '');
    var t = parseTranscript(raw, opts);

    // Pair each founder answer with the question before it. Consecutive founder turns are one answer.
    var answers = [];
    var lastQ = null;
    t.turns.forEach(function (turn) {
      if (turn.speaker === t.interviewer) { lastQ = turn.text; return; }
      var prev = answers[answers.length - 1];
      if (prev && prev.question === lastQ && prev.speaker === turn.speaker) { prev.text += ' ' + turn.text; return; }
      answers.push({ speaker: turn.speaker, question: lastQ, text: turn.text });
    });

    answers.forEach(function (a, i) { a.i = i + 1; a.result = gradeAnswer(a.text, ledger); });

    var count = function (g) { return answers.filter(function (a) { return a.result.grade === g; }).length; };
    var postable = count('postable');
    var close = count('close');

    // Questions that led to thin answers are worth rewriting for next time.
    var weakQuestions = answers.filter(function (a) { return a.result.grade === 'thin' && a.question; })
      .map(function (a) { return { question: a.question, why: whyWeak(a.question) }; })
      .filter(function (q) { return q.why; });

    return {
      interviewer: t.interviewer,
      founderTurns: answers.length,
      target: target,
      postable: postable,
      close: close,
      thin: count('thin'),
      told: count('told'),
      verdict: postable >= target ? 'Enough for the next ' + weeksBetween + ' weeks.'
        : postable + close >= target ? 'Short by ' + (target - postable) + '. The "close" answers get there with one follow-up each.'
        : 'Short by ' + (target - postable) + '. Book a 15-minute follow-up with the questions below, or the writers will be padding.',
      answers: answers,
      weakQuestions: weakQuestions,
      followUpCall: answers.filter(function (a) { return a.result.grade !== 'postable' && a.result.words >= 6; })
        .sort(function (x, y) { return rank(y) - rank(x); })
        .slice(0, Math.max(3, target - postable + 1))
        .map(function (a) { return { answer: a.i, about: a.result.hook, ask: a.result.followUp }; }),
      cards: answers.filter(function (a) { return a.result.grade === 'postable' || a.result.grade === 'close'; }).map(card)
    };
  }

  // Which unfinished answers are most worth going back to: half-stories first, then retold ones, then the rest.
  function rank(a) {
    var r = a.result;
    return (r.grade === 'close' ? 30 : r.grade === 'told' ? 20 : 0) + r.signalCount * 3 + Math.min(r.words, 60) / 20 - r.filler.length;
  }

  function whyWeak(q) {
    if (/\b(how do you|how does|what is|what are|what's your (approach|philosophy|vision|strategy))\b/i.test(q)) return 'Asks for a general view, so it gets a general answer. Ask about one time instead.';
    if (/\b(tell me about (your company|yourself|the company)|what does .* do)\b/i.test(q)) return 'They\'ve answered this on every podcast. It gets the pitch, not a story.';
    if (/\b(do you|did you|is it|are you|was it|would you)\b/i.test(q) && !/\b(why|how|what|when|which|who)\b/i.test(q)) return 'Yes/no question. Founders answer the yes and stop.';
    if (/\b(and|or)\b.*\?.*\?|\?.*\b(and|or)\b.*\?/i.test(q) || (q.match(/\?/g) || []).length > 1) return 'Two questions at once. They answer the easier one.';
    if (/\b(future|trends?|next (5|five|ten|10) years)\b/i.test(q)) return 'Predictions sound like every other founder. Ask what they\'ve already changed because of it.';
    return null;
  }

  function card(a) {
    var r = a.result;
    var got = Object.keys(r.signals).map(function (k) { return SIGNALS[k].label; });
    return {
      answer: a.i,
      grade: r.grade,
      format: r.format,
      hook: r.hook,
      has: got,
      needs: r.grade === 'close' ? r.followUp : null,
      check: approvalCheck(a.text)
    };
  }

  // Things the client will need to approve before a post goes out.
  function approvalCheck(text) {
    var out = [];
    if (/\$\s?\d|\d+\s?(k|m)\b.*\b(arr|revenue|mrr|raised|round)\b|\b(arr|revenue|mrr)\b.*\d/i.test(text)) out.push('Revenue or funding figure: confirm it can be public');
    if (SIGNALS.named.test(text) && /\b(customer|client|deal|account|signed|churned|logo)\b/i.test(text)) out.push('Names a customer: check they\'re OK being named, or anonymise');
    if (/\b(investor|board|vc)\b/i.test(text) && /\b(said|told|wanted|pushed)\b/i.test(text)) out.push('Quotes an investor or board member: get approval');
    if (/\b(fired|let go|laid off|quit)\b/i.test(text)) out.push('About people leaving: keep it about the lesson, not the person');
    return out;
  }

  var api = { analyze: analyze, gradeAnswer: gradeAnswer, parseTranscript: parseTranscript, parseLedger: parseLedger, signalsOf: signalsOf, SIGNALS: SIGNALS, FILLER: FILLER };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.FiveFromOneCall = api;
})(this);
