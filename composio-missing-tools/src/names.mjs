// Finds tool names in Composio's docs that are not in the live catalogue.
// Usage: node src/names.mjs <path to ComposioHQ/composio clone>
import { readFileSync, readdirSync, writeFileSync } from "node:fs"; import { join, relative } from "node:path";
// Read and checked by hand: not tool names, or shown as made-up examples.
export const NOT_TOOLS = [/^COMPOSIO_/, /_(API_KEY|KEY|TOKEN|SECRET|URL|ID)$/];
export function find(text, live, toolkits) {
  const out = [];
  text.split("\n").forEach((line, i) => { for (const m of line.match(/\b[A-Z][A-Z0-9]+(?:_[A-Z0-9]+)+\b/g) ?? [])
    if (!live.has(m) && !NOT_TOOLS.some(r => r.test(m)) && m.split("_").length > 2 && toolkits.some(t => m.startsWith(t + "_"))) out.push({ name: m, line: i + 1, how: /disable/.test(line) ? "block" : /enable|allowed/i.test(line) ? "allow" : "other" }); });
  return out;
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const root = process.argv[2], docs = join(root, "docs/content"), cat = JSON.parse(readFileSync(join(root, "docs/public/data/toolkits.json")));
  const live = new Set(cat.flatMap(t => [...t.tools, ...t.triggers].map(x => x.slug.toUpperCase()))), kits = cat.filter(t => t.tools.length).map(t => t.slug.toUpperCase());
  const seen = new Map();
  for (const f of readdirSync(docs, { recursive: true })) { if (!/\.mdx?$/.test(f) || /^changelog|sdk-reference/.test(f)) continue;
    for (const h of find(readFileSync(join(docs, f), "utf8"), live, kits)) { const k = h.name; const e = seen.get(k) ?? { name: k, places: [] }; e.places.push(`${f}:${h.line}${h.how === "other" ? "" : " (" + h.how + " list)"}`); seen.set(k, e); } }
  const rows = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  writeFileSync(new URL("../results/docs-names.json", import.meta.url), JSON.stringify(rows, null, 1));
  for (const r of rows) console.log(r.name.padEnd(34), r.places.length, r.places[0]);
}
