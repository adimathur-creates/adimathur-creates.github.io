// Synthetic society generator. All data is simulated; no real society, resident or bank data.
export function makeRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const FIRST = ['Rahul','Priya','Arun','Meera','Sandeep','Kavita','Vikram','Anita','Rohit','Deepa','Nikhil','Shweta','Manoj','Divya','Suresh','Pooja','Ajay','Neha','Karthik','Lakshmi','Ravi','Sunita','Gaurav','Ritu','Anil','Sneha','Harish','Asha','Vinod','Nandini','Sathish','Isha','Ramesh','Tanvi','Pradeep','Jyoti','Mohan','Rekha','Suresh','Bhavna'];
const LAST = ['Sharma','Reddy','Nair','Iyer','Patel','Rao','Kumar','Menon','Gupta','Bhat','Shetty','Hegde','Joshi','Kulkarni','Pillai','Das','Chandra','Verma','Singh','Naidu','Gowda','Krishnan','Murthy','Desai','Acharya','Prasad','Kamath','Shenoy','Ranganathan','Bose'];

export const CHARGES = {
  maintenancePerSqft: 3.25,
  sinkingPerSqft: 1.0,
  waterPerFlat: 450,
  parkingPerSlot: 600,
  gstRate: 0.18, // on maintenance + sinking fund only
  aggregatorFeeRate: 0.019, // 1.9% on app collections
  gstOnFee: 0.18,
};

export const MONTHS = [
  { key: '2026-10', due: '2026-10-10' },
  { key: '2026-11', due: '2026-11-10' },
  { key: '2026-12', due: '2026-12-10' },
];

const round2 = (n) => Math.round(n * 100) / 100;
const iso = (d) => d.toISOString().slice(0, 10);
const addDays = (d, n) => new Date(new Date(d).getTime() + n * 86400000);

export function buildSociety(seed = 20261215) {
  const rnd = makeRng(seed);
  const flats = [];
  for (const tower of ['A', 'B', 'C']) {
    for (let f = 1; f <= 16; f++) {
      for (let u = 1; u <= 10; u++) {
        const area = 780 + Math.floor(rnd() * 9) * 100 + Math.floor(rnd() * 4) * 25; // 780-1675
        flats.push({
          id: `${tower}-${f}${String(u).padStart(2, '0')}`,
          tower,
          floor: f,
          areaSqft: area,
          parkingSlots: rnd() < 0.28 ? 0 : rnd() < 0.75 ? 1 : 2,
          resident: `${FIRST[Math.floor(rnd() * FIRST.length)]} ${LAST[Math.floor(rnd() * LAST.length)]}`,
        });
      }
    }
  }
  // payment behaviour per flat-month: ontime 0.86, late 0.09, unpaid 0.05
  const invoices = [];
  const payments = [];
  let paySeq = 0;
  for (const flat of flats) {
    for (const m of MONTHS) {
      const maint = round2(flat.areaSqft * CHARGES.maintenancePerSqft);
      const sinking = round2(flat.areaSqft * CHARGES.sinkingPerSqft);
      const water = CHARGES.waterPerFlat;
      const parking = flat.parkingSlots * CHARGES.parkingPerSlot;
      const gst = round2((maint + sinking) * CHARGES.gstRate);
      const total = round2(maint + sinking + water + parking + gst);
      const invoice = { id: `INV-${m.key}-${flat.id}`, flatId: flat.id, month: m.key, dueDate: m.due, heads: { maint, sinking, water, parking, gst }, total };
      invoices.push(invoice);
      const r = rnd();
      let payDay = null;
      if (r < 0.86) payDay = 1 + Math.floor(rnd() * 11); // 1-11 (before due)
      else if (r < 0.95) payDay = 18 + Math.floor(rnd() * 30); // late
      if (payDay === null) continue;
      const payDate = iso(addDays(m.due, payDay - 10)); // relative to the 10th
      if (payDate > '2026-12-15') continue; // nothing after the report date
      const modeR = rnd();
      const mode = modeR < 0.62 ? 'app' : modeR < 0.78 ? 'upi' : modeR < 0.90 ? 'neft' : modeR < 0.96 ? 'cheque' : 'cash';
      payments.push({ id: `P${String(++paySeq).padStart(5, '0')}`, flatId: flat.id, invoiceId: invoice.id, date: payDate, amount: total, mode, status: 'success' });
    }
  }
  return { flats, invoices, payments, meta: { seed, asOf: '2026-12-15', society: 'Palm Grove Residency (simulated)' } };
}

export { round2, iso, addDays };
