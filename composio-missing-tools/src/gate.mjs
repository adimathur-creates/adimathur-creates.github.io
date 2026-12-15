// The release gate. Compares the tools a toolkit had with the tools it is about to have.
// Three answers: SHIP (nothing lost), NOTICE (ship, and publish old name -> new name), HOLD (a person decides).

export const HOLD_COUNT = 10;    // hold when this many tools vanish with no matching new name
export const HOLD_SHARE = 0.10;  // ...or when this share of the toolkit vanishes

// A rename is only called when the words match. Filler and "read" verbs are ignored;
// anything looser would hide a real loss behind a guess.
const FILLER = new Set(["A","AN","THE","OF","FOR","TO","BY","ID","NEW"]);
const READ = new Set(["GET","LIST","FETCH","RETRIEVE","ACCESS"]);
const single = w => w.length > 3 && w.endsWith("IES") ? w.slice(0,-3)+"Y" : w.length > 3 && w.endsWith("S") && !w.endsWith("SS") ? w.slice(0,-1) : w;

export function words(slug, toolkit) {
  const p = toolkit.toUpperCase() + "_", s = slug.toUpperCase();
  return (s.startsWith(p) ? s.slice(p.length) : s).split("_").filter(Boolean)
    .map(w => READ.has(w) ? "READ" : w).filter(w => !FILLER.has(w)).map(single);
}
const bag = (s, t) => [...words(s, t)].sort().join(" ");
const letters = (s, t) => { const p = t.toUpperCase()+"_", u = s.toUpperCase(); return (u.startsWith(p) ? u.slice(p.length) : u).replaceAll("_",""); };

export function check(toolkit, before, after) {
  const now = new Set(after), was = new Set(before);
  const lost = before.filter(t => !now.has(t)), added = after.filter(t => !was.has(t));
  if (!lost.length) return { toolkit, verdict: "SHIP", before: before.length, after: after.length, lost: [], renamed: [], gone: [] };
  const free = new Set(added), renamed = [], gone = [];
  for (const t of lost) {
    const hits = [...free].filter(n => letters(n, toolkit) === letters(t, toolkit) || bag(n, toolkit) === bag(t, toolkit));
    if (hits.length === 1) { renamed.push([t, hits[0]]); free.delete(hits[0]); } else gone.push(t);
  }
  const hold = gone.length >= HOLD_COUNT || gone.length / before.length >= HOLD_SHARE;
  return { toolkit, verdict: hold ? "HOLD" : "NOTICE", before: before.length, after: after.length, lost, renamed, gone };
}
