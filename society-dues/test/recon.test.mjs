import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFlatRef, matchNameCandidates, interest, reconcile, whatIf } from '../lib/recon.mjs';
import { buildSociety } from '../lib/society.mjs';
import { buildBank } from '../lib/bank.mjs';

const flatIds = new Set(['A-1204', 'A-102', 'B-702', 'C-509']);
const flatsByName = new Map([
  ['rahul sharma', ['A-1204']],
  ['suresh desai', ['A-102', 'C-509']],
]);

test('flat reference with a dash, without one, and inside a longer narration', () => {
  assert.deepEqual(parseFlatRef('UPI/YESB/445566/A-1204/MAINT', flatIds), { flatId: 'A-1204', confidence: 'high' });
  assert.deepEqual(parseFlatRef('UPI/YESB/445566/B702/MAINT', flatIds), { flatId: 'B-702', confidence: 'high' });
  assert.deepEqual(parseFlatRef('NEFT/N1220/AXISBK/FLAT C 509/MAINT', flatIds), { flatId: 'C-509', confidence: 'high' });
});

test('a flat that is not in the register is reported as missing, not matched to a near neighbour', () => {
  assert.deepEqual(parseFlatRef('UPI/HDFC/991120/FLAT D-402/MAINT', flatIds), { flatId: null, missing: 'D-402', confidence: 'none' });
});

test('name matching returns every namesake so the caller can disambiguate', () => {
  assert.deepEqual(matchNameCandidates('NEFT/N1/AXISBK/RAHUL SHARMA/MAINT', flatsByName), ['A-1204']);
  assert.deepEqual(matchNameCandidates('NEFT/N1/AXISBK/SURESH DESAI/MAINT', flatsByName).sort(), ['A-102', 'C-509']);
  assert.deepEqual(matchNameCandidates('NEFT/N1/AXISBK/ANONYMOUS/MAINT', flatsByName), []);
});

test('interest does not start inside the grace period', () => {
  assert.equal(interest(10000, '2026-11-10', null, '2026-11-20', { rate: 0.21, graceDays: 10 }), 0);
});

test('interest is simple, pro-rata, and stops on the payment date', () => {
  const cfg = { rate: 0.21, graceDays: 10 };
  const onDay = interest(10000, '2026-11-10', '2026-12-10', '2026-12-15', cfg);
  assert.equal(onDay, 115.07);
  const unpaid = interest(10000, '2026-11-10', null, '2026-12-15', cfg);
  assert.equal(unpaid, 143.84);
  assert.ok(unpaid > onDay);
});

test('a cheque credited twice is reported, and the duplicate is held out of the ledger', () => {
  const flats = [{ id: 'A-101', resident: 'Rahul Sharma', areaSqft: 1000, parkingSlots: 1 }];
  const invoices = [{ id: 'I1', flatId: 'A-101', month: '2026-11', dueDate: '2026-11-10', heads: {}, total: 5000 }];
  const bankLines = [
    { id: 'L1', date: '2026-11-05', narration: 'CHQ/445123/A-101', amount: 5000, direction: 'credit', kind: 'cheque' },
    { id: 'L2', date: '2026-11-10', narration: 'CHQ/445123/A-101', amount: 5000, direction: 'credit', kind: 'cheque', duplicateOf: 'L1' },
  ];
  const r = reconcile({ flats, invoices, appBatches: [], bankLines, cfg: {} });
  assert.equal(r.findings.filter((f) => f.type === 'duplicate_cheque').length, 1);
  assert.equal(r.totals.collected, 5000);
  assert.equal(r.totals.outstandingDue, 0);
});

test('an unplaceable credit goes to suspense and stays out of collections', () => {
  const flats = [{ id: 'A-101', resident: 'Rahul Sharma', areaSqft: 1000, parkingSlots: 1 }];
  const invoices = [{ id: 'I1', flatId: 'A-101', month: '2026-11', dueDate: '2026-11-10', heads: {}, total: 5000 }];
  const bankLines = [{ id: 'L1', date: '2026-11-06', narration: 'UPI/HDFC/778812/MAHESH KULKARNI/MAINT', amount: 5000, direction: 'credit', kind: 'upi' }];
  const r = reconcile({ flats, invoices, appBatches: [], bankLines, cfg: {} });
  assert.equal(r.totals.suspenseCount, 1);
  assert.equal(r.totals.suspenseTotal, 5000);
  assert.equal(r.totals.collected, 0);
  assert.equal(r.totals.outstandingDue, 5000);
});

test('an aggregate settlement is split across its app transactions and nets the fee', () => {
  const flats = [
    { id: 'A-101', resident: 'Rahul Sharma', areaSqft: 1000, parkingSlots: 1 },
    { id: 'A-102', resident: 'Meera Nair', areaSqft: 1000, parkingSlots: 1 },
  ];
  const invoices = [
    { id: 'I1', flatId: 'A-101', month: '2026-11', dueDate: '2026-11-10', heads: {}, total: 5000 },
    { id: 'I2', flatId: 'A-102', month: '2026-11', dueDate: '2026-11-10', heads: {}, total: 5000 },
  ];
  const appBatches = [{ batchId: 'STL-0001', posting: '2026-11-08', txns: [
    { id: 'P1', flatId: 'A-101', date: '2026-11-05', amount: 5000, status: 'success' },
    { id: 'P2', flatId: 'A-102', date: '2026-11-06', amount: 5000, status: 'success' },
  ], gross: 10000, net: 10000, fee: 190, feeGst: 34.2, credit: 9775.8 }];
  const bankLines = [{ id: 'L1', date: '2026-11-08', narration: 'NEFT CR/HDFC/PAYTM/STL-0001', amount: 9775.8, direction: 'credit', kind: 'settlement', batchId: 'STL-0001' }];
  const r = reconcile({ flats, invoices, appBatches, bankLines, cfg: {} });
  assert.equal(r.totals.collected, 10000);
  assert.equal(r.totals.feeUnbooked, 224.2);
  assert.equal(r.totals.outstandingDue, 0);
});

test('the oldest invoice is paid first and arrears age from the oldest unpaid month', () => {
  const flats = [{ id: 'A-101', resident: 'Rahul Sharma', areaSqft: 1000, parkingSlots: 1 }];
  const invoices = [
    { id: 'I1', flatId: 'A-101', month: '2026-10', dueDate: '2026-10-10', heads: {}, total: 5000 },
    { id: 'I2', flatId: 'A-101', month: '2026-11', dueDate: '2026-11-10', heads: {}, total: 5000 },
    { id: 'I3', flatId: 'A-101', month: '2026-12', dueDate: '2026-12-10', heads: {}, total: 5000 },
  ];
  const bankLines = [{ id: 'L1', date: '2026-12-05', narration: 'NEFT/N1/AXISBK/A-101/MAINT', amount: 5000, direction: 'credit', kind: 'neft' }];
  const r = reconcile({ flats, invoices, appBatches: [], bankLines, cfg: { asOf: '2026-12-15' } });
  assert.equal(r.totals.outstandingDue, 10000);
  assert.equal(r.flatRows[0].oldestUnpaid, '2026-11-10');
  assert.equal(r.flatRows[0].bucket, '31-60');
  assert.equal(r.buckets['31-60'], 10000);
});

test('the interest rule the committee picks moves the number', () => {
  const rows = [
    { flatId: 'A-101', dueDate: '2026-11-10', principal: 10000, outstanding: 10000, paidDate: null },
    { flatId: 'A-102', dueDate: '2026-11-10', principal: 5000, outstanding: 0, paidDate: '2026-12-01' },
  ];
  const a = whatIf(rows, { rate: 0.21, graceDays: 10, asOf: '2026-12-15' });
  const b = whatIf(rows, { rate: 0.18, graceDays: 15, asOf: '2026-12-15' });
  assert.ok(a.total > b.total);
  assert.ok(b.total > 0);
});

test('the full simulated society ties out and surfaces every injected exception', () => {
  const s = buildSociety();
  const bank = buildBank(s);
  const r = reconcile({ flats: s.flats, invoices: s.invoices, appBatches: bank.appBatches, bankLines: bank.lines, cfg: {} });
  const gap = Math.round((r.totals.billed - r.totals.collected - r.totals.outstandingDue) * 100) / 100;
  assert.ok(Math.abs(gap) < 1, `ledger does not tie: ${gap}`);
  assert.ok(r.totals.suspenseCount >= 1);
  assert.ok(r.findings.some((f) => f.type === 'aggregator_fee'));
  assert.ok(r.findings.some((f) => f.type === 'duplicate_cheque'));
  assert.ok(r.findings.some((f) => f.type === 'bounce'));
});
