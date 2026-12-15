import { readFileSync } from "node:fs"; import { gunzipSync } from "node:zlib";
export const load = () => JSON.parse(gunzipSync(readFileSync(new URL("../data/history.json.gz", import.meta.url))));
// Walk the snapshots in order and yield every toolkit whose version or tools changed.
export function* moves(snaps) {
  const state = new Map();
  for (const [i, s] of snaps.entries()) {
    for (const slug of s.removed) state.delete(slug);
    for (const [slug, t] of Object.entries(s.changed)) {
      const old = state.get(slug);
      if (old && i > 0) yield { index: i, date: s.date, commit: s.commit, prevDate: snaps[i-1].date, slug, from: old, to: t };
      state.set(slug, t);
    }
  }
}
