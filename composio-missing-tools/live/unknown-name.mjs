// One question, answered against Composio's real API: if a block list contains a tool name
// that does not exist, does the API refuse it, or accept it and block nothing?
// Uses Hacker News (no account needed) and only reads a public profile.
// Run:  COMPOSIO_API_KEY=your_key npm run live
import { writeFileSync } from "node:fs";
const BASE = process.env.COMPOSIO_BASE ?? "https://backend.composio.dev/api/v3.1/tool_router/session";
const REAL = "HACKERNEWS_GET_USER", WRONG = "HACKERNEWS_GET_USERS"; // one letter off

export async function run(key, call = fetch) {
  const post = async (url, body) => { const r = await call(url, { method: "POST", headers: { "x-api-key": key, "content-type": "application/json" }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json().catch(() => ({})) }; };
  const attempt = async blocked => {
    const s = await post(BASE, { user_id: "gate-test", toolkits: { enable: ["hackernews"] }, tools: { hackernews: { disable: [blocked] } } });
    if (s.status >= 300) return { blockList: blocked, session: s.status, message: s.body?.error?.message ?? null, call: null, outcome: "session refused" };
    const c = await post(`${BASE}/${s.body.session_id}/execute`, { tool_slug: REAL, arguments: { username: "pg" } });
    const restricted = /Session Restriction/i.test(c.body?.error?.message ?? "");
    return { blockList: blocked, session: s.status, warning: s.body?.warnings ?? null, call: c.status, message: c.body?.error?.message ?? null,
      outcome: c.status < 300 ? "tool ran" : restricted ? "tool blocked" : "other error" };
  };
  const control = await attempt(REAL), typo = await attempt(WRONG);
  const answer = control.outcome !== "tool blocked" ? "INCONCLUSIVE: the control did not block, so the test proves nothing"
    : typo.outcome === "session refused" ? "REFUSED: the API catches a wrong name. The docs example is broken, not dangerous."
    : typo.outcome === "tool ran" ? "SILENT: the API accepts a wrong name and blocks nothing."
    : "INCONCLUSIVE: see the message";
  return { ranAt: new Date().toISOString(), tool: REAL, control, typo, answer };
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  if (!process.env.COMPOSIO_API_KEY) { console.error("Set COMPOSIO_API_KEY first. Nothing was run."); process.exit(1); }
  const r = await run(process.env.COMPOSIO_API_KEY);
  writeFileSync(new URL("../results/live.json", import.meta.url), JSON.stringify(r, null, 1)); console.log(JSON.stringify(r, null, 1));
}
