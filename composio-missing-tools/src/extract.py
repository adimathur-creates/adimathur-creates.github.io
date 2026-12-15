"""Build data/history.json: every committed copy of Composio's public catalogue since 15 Jul 2026.
Start date: the day Composio's docs repo finished moving this file to production data (PR #3837).
Usage: python3 src/extract.py <path to a full clone of ComposioHQ/composio>"""
import json, subprocess, sys
repo, path = sys.argv[1], "docs/public/data/toolkits.json"
log = subprocess.run(["git","-C",repo,"log","--first-parent","--format=%H %cI","--",path],capture_output=True,text=True,check=True).stdout
commits = [l.split() for l in log.strip().splitlines()][::-1]
commits = [(h, d) for h, d in commits if d >= "2026-07-15"]
snaps, prev = [], {}
for h, d in commits:
    cat = json.loads(subprocess.run(["git","-C",repo,"show",f"{h}:{path}"],capture_output=True,check=True).stdout)
    now = {t["slug"]: {"v": t.get("version"), "tools": sorted(x["slug"] for x in t.get("tools", []))} for t in cat}
    # store only what changed, so the file stays small
    changed = {s: t for s, t in now.items() if prev.get(s) != t}
    snaps.append({"commit": h, "date": d[:10], "toolkits": len(now), "tools": sum(len(t["tools"]) for t in now.values()),
                  "changed": changed, "removed": sorted(set(prev) - set(now))})
    prev = now
json.dump(snaps, open("data/history.json","w"), separators=(",",":"))
print(len(snaps), "snapshots", snaps[0]["date"], "to", snaps[-1]["date"])
