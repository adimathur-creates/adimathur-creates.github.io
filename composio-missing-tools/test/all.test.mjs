import test from "node:test"; import assert from "node:assert/strict";
import { check } from "../src/gate.mjs"; import { find } from "../src/names.mjs"; import { load, moves } from "../src/history.mjs"; import { run } from "../live/unknown-name.mjs";
const many = (n, p = "X_CREATE_T") => Array.from({ length: n }, (_, i) => `${p}${i}`);
test("nothing lost ships, even when tools are added", () => assert.equal(check("x", ["X_GET_A1"], ["X_GET_A1", "X_GET_B1"]).verdict, "SHIP"));
test("same letters, new underscores is a rename", () => assert.deepEqual(check("x", ["X_LISTSITES"], ["X_LIST_SITES"]).renamed, [["X_LISTSITES", "X_LIST_SITES"]]));
test("a case change is a rename, because names are case-sensitive", () => assert.equal(check("x", ["X_get_set"], ["X_GET_SET"]).renamed.length, 1));
test("GET to LIST is a rename; GET to DELETE never is", () => {
  assert.equal(check("x", ["X_GET_BRANCHES_FOR_PROJECT"], ["X_LIST_PROJECT_BRANCHES"]).renamed.length, 1);
  assert.equal(check("x", ["X_GET_PROJECT"], ["X_DELETE_PROJECT"]).gone.length, 1); });
test("two possible new names is not a match: a person decides", () => assert.equal(check("x", ["X_GET_USER"], ["X_LIST_USERS", "X_FETCH_USER"]).renamed.length, 0));
test("one tool lost from a big toolkit ships with a notice", () => { const b = many(100); assert.equal(check("x", b, b.slice(1)).verdict, "NOTICE"); });
test("ten lost is held, whatever the size", () => { const b = many(500); assert.equal(check("x", b, b.slice(10)).verdict, "HOLD"); assert.equal(check("x", b, b.slice(9)).verdict, "NOTICE"); });
test("a tenth of a small toolkit is held", () => { const b = many(10); assert.equal(check("x", b, b.slice(1)).verdict, "HOLD"); });
test("growth cannot hide a loss", () => { const b = many(20); assert.equal(check("x", b, [...b.slice(12), ...many(200, "X_SEND_M")]).verdict, "HOLD"); });
test("replay: TikTok Ads on 22 Sep is held, with 278 tools gone", () => {
  const m = [...moves(load())].find(m => m.slug === "tiktok_ads" && m.to.v === "20260922_00"), r = check(m.slug, m.from.tools, m.to.tools);
  assert.deepEqual([r.before, r.after, r.gone.length, r.verdict], [418, 142, 278, "HOLD"]); });
test("replay: the last snapshot matches Composio's published totals", () => { const s = load().at(-1); assert.deepEqual([s.toolkits, s.tools], [2322, 135720]); });
test("docs checker flags a dead name in a block list and leaves a live one alone", () => {
  const r = find('"github": {"disable": ["GITHUB_DELETE_REPO", "GITHUB_DELETE_A_REPOSITORY"]}', new Set(["GITHUB_DELETE_A_REPOSITORY"]), ["GITHUB"]);
  assert.deepEqual(r, [{ name: "GITHUB_DELETE_REPO", line: 1, how: "block" }]); });
// The live test's logic, checked against stand-ins for both ways the real API could behave.
const fake = mode => { let list = []; return async (url, o) => { const b = JSON.parse(o.body), res = (status, body) => ({ status, json: async () => body });
  if (!url.endsWith("/execute")) { list = b.tools.hackernews.disable; return mode === "strict" && !list.includes("HACKERNEWS_GET_USER") ? res(400, { error: { message: "unknown tool" } }) : res(201, { session_id: "s" }); }
  return mode !== "broken" && list.includes(b.tool_slug) ? res(400, { error: { message: "[Session Restriction] not enabled" } }) : res(200, {}); }; };
test("live test reads a strict API as REFUSED", async () => assert.match((await run("k", fake("strict"))).answer, /^REFUSED/));
test("live test reads a lenient API as SILENT", async () => assert.match((await run("k", fake("lenient"))).answer, /^SILENT/));
test("live test refuses to conclude when its own control fails", async () => assert.match((await run("k", fake("broken"))).answer, /^INCONCLUSIVE/));
