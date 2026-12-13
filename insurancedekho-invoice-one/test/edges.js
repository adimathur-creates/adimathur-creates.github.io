// Hand-written cases where the rules should NOT be confident. node test/edges.js
'use strict';
const D = require('../src/data'), R = require('../src/recon');
let fails = 0; const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };
const P = (id, no, o) => ({ id, policyNo: no, insurer: 'B', lob: '4W', month: '2025-07', issueDate: '2025-07-14', kind: 'new', code: 'GIRNAR', od: 10000, tp: 3000, base: 10000, premium: 13000, rate: .19, rateVersion: '2025-06', expected: 1900, ...o });
const S = (no, b, o) => ({ insurer: 'B', month: '2025-07', policyNo: no, premium: 13000, issueDate: '2025-07-14', rate: .19, brokerage: b, kind: 'PAY', ...o });

// 1. Two of our policies share date and premium; the insurer mistyped one number. Must not guess.
let r = R.reconcile({ policies: [P('x1', '4112-11111111-G'), P('x2', '4112-22222222-G')], statements: [S('4112/11111111/G', 1900), S('4112/22222229/G', 1900)] }, D.INSURERS).rows;
ok(r.find(x => x.id === 'x2').status === 'PROBABLE_MATCH', '1a: only one free line left after the exact match, so it is offered to a person, not auto-closed');
r = R.reconcile({ policies: [P('x1', '4112-11111111-G'), P('x2', '4112-22222222-G')], statements: [S('4112/11111119/G', 1900), S('4112/22222229/G', 1900)] }, D.INSURERS).rows;
ok(r.every(x => x.status === 'SHORT_UNEXPLAINED' && /not guessing/.test(x.rule)), '1b: two typos, two twins: both go to a person');

// 2. Endorsement AND old rate card on the same policy. No single rule explains it.
r = R.reconcile({ policies: [P('y1', '4112-33333333-G')], statements: [S('4112/33333333/G', 8000 * .16, { premium: 11000 })] }, D.INSURERS).rows;
ok(r[0].status === 'SHORT_BASE', '2: double cause is labelled as the endorsement; the old-card part is missed (known limit)');

// 3. Insurer pays with a different number AND a different premium: we show both sides instead of pairing them.
const out = R.reconcile({ policies: [P('z1', '4112-44444444-G')], statements: [S('4112/44444449/G', 1500, { premium: 11500 })] }, D.INSURERS);
ok(out.rows[0].status === 'MISSING_FROM_STATEMENT' && out.orphans.length === 1, '3: unpaired policy and an orphan line, both shown to a person');
console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0);
