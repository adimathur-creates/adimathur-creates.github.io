/* Record check: finds the same person entered twice in a sourcing list.
   Three answers only: merge, ask a human, keep separate. Every answer carries its reason. */
(function (root) {
  // ---------- made-up test list ----------
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const FIRST = ['Sai Krishna','Lakshmi','Srinivas','Priya','Rahul','Sneha','Venkat','Divya','Arjun','Kavya','Sandeep','Swathi','Karthik','Pooja','Vamsi','Anusha','Rohit','Neha','Harish','Deepika','Manoj','Shruti','Naveen','Ramya','Aakash','Bhavana','Vijay','Meghana','Suresh','Keerthi'];
  const LAST = ['Reddy','Rao','Sharma','Kumar','Gupta','Iyer','Nair','Naidu','Singh','Verma','Chowdary','Shetty','Patel','Das','Menon','Joshi'];
  const SPELL = { Lakshmi: 'Laxmi', Srinivas: 'Sreenivas', Swathi: 'Swati', Deepika: 'Dipika', Chowdary: 'Choudhary', Keerthi: 'Kirti',
    /* the rules below do not know these four, on purpose */ Pooja: 'Puja', Meghana: 'Megana', Shetty: 'Shetti', Sharma: 'Sarma' };
  function makeList(seed, people) {
    const r = rng(seed), pick = a => a[Math.floor(r() * a.length)], out = [];
    let id = 0;
    for (let p = 0; p < people; p++) {
      const f = pick(FIRST), l = pick(LAST), college = 'College ' + (1 + Math.floor(r() * 40)), year = 2014 + Math.floor(r() * 11);
      const employer = 'Employer ' + (1 + Math.floor(r() * 25)), link = 'in/p' + p;
      const copies = r() < 0.18 ? (r() < 0.15 ? 3 : 2) : 1;
      for (let c = 0; c < copies; c++) {
        let name = f + ' ' + l, emp = employer, col = college, yr = year, lk = link;
        if (c > 0) {
          const v = r();
          if (v < 0.20) name = f.split(' ').map(x => x[0] + '.').join(' ') + ' ' + l;       // initials
          else if (v < 0.35) name = l + ' ' + f;                                              // order swapped
          else if (v < 0.50) name = (SPELL[f] || f.replace(' ', '')) + ' ' + (SPELL[l] || l); // spelling
          if (r() < 0.30) emp = 'Employer ' + (1 + Math.floor(r() * 25));                      // moved jobs
        }
        if (r() < 0.45) lk = '';            // no link saved
        if (r() < 0.15) col = '';           // education not filled in
        if (r() < 0.20) yr = null;
        out.push({ id: ++id, name, employer: emp, college: col, year: yr, link: lk, person: p });
      }
    }
    return out;
  }

  // ---------- the rules ----------
  const SAME = { laxmi: 'lakshmi', sreenivas: 'srinivas', swati: 'swathi', dipika: 'deepika', choudhary: 'chowdary', kirti: 'keerthi' };
  function parts(name) { return name.toLowerCase().replace(/\./g, ' ').split(/\s+/).filter(Boolean).map(t => SAME[t] || t).sort(); }
  function nameMatch(a, b) {
    const x = parts(a), y = parts(b);
    if (x.join('') === y.join('') || x.join(' ') === y.join(' ')) return 'full';
    const X = x.filter(t => t.length > 1), Y = y.filter(t => t.length > 1);
    const joined = s => s.slice().sort().join('');
    if (joined(x) === joined(y)) return 'full';
    // "saikrishna" against "sai krishna"
    const squeeze = (p, q) => p.some(t => q.length > p.length && q.filter(s => t.includes(s)).join('').length === t.length);
    if (X.length === x.length && Y.length === y.length && (squeeze(x, y) || squeeze(y, x)) && x.some(t => y.includes(t))) return 'full';
    // initials: every full word shared, every initial explained by a word on the other side
    const ini = (p, q) => { const left = q.slice(); let used = 0; for (const t of p.filter(t => t.length > 1)) { const i = left.indexOf(t); if (i < 0) return false; left.splice(i, 1); used++; } for (const t of p.filter(t => t.length === 1)) { const i = left.findIndex(s => s[0] === t); if (i < 0) return false; left.splice(i, 1); } return used > 0 && left.length === 0; };
    if ((X.length < x.length || Y.length < y.length) && (ini(x, y) || ini(y, x))) return 'initials';
    return 'no';
  }
  function compare(a, b) {
    if (a.link && b.link) return a.link === b.link ? { call: 'merge', why: 'Same profile link' } : { call: 'separate', why: 'Two different profile links' };
    const n = nameMatch(a.name, b.name);
    if (n === 'no') return { call: 'separate', why: 'Names do not match' };
    if (a.college && b.college && a.college !== b.college) return { call: 'separate', why: 'Same name, different college' };
    if (a.year && b.year && a.year !== b.year) return { call: 'separate', why: 'Same name, different graduation year' };
    const college = !!(a.college && b.college), year = !!(a.year && b.year), emp = a.employer === b.employer;
    // No shared link: merge only when college, year and employer all agree.
    // Two batchmates with one name at one employer is common, so anything less goes to a person.
    if (college && year && emp) return { call: 'merge', why: 'Name, college, year and employer all match' };
    if (emp || college || year) return { call: 'ask', why: n === 'initials' ? 'Initials fit, but not everything matches' : 'Same name, but not everything matches' };
    return { call: 'separate', why: 'Same name and nothing else' };
  }
  const METHODS = {
    link: (a, b) => ({ call: a.link && a.link === b.link ? 'merge' : 'separate' }),
    name: (a, b) => ({ call: a.name === b.name ? 'merge' : 'separate' }),
    nameEmployer: (a, b) => ({ call: a.name === b.name && a.employer === b.employer ? 'merge' : 'separate' }),
    rules: compare
  };
  function score(list, method) {
    const f = METHODS[method]; let real = 0, found = 0, wrong = 0, ask = 0, askReal = 0;
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const same = list[i].person === list[j].person, c = f(list[i], list[j]).call;
      if (same) real++;
      if (c === 'merge') same ? found++ : wrong++;
      if (c === 'ask') { ask++; if (same) askReal++; }
    }
    return { real, found, wrong, ask, askReal, missed: real - found - askReal };
  }
  const api = { makeList, nameMatch, compare, score };
  if (typeof module !== 'undefined') module.exports = api; else root.RecordCheck = api;
})(this);
