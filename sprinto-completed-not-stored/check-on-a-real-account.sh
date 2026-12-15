#!/usr/bin/env bash
# I don't have a Sprinto account, so this is the check I'd run first on one.
# Use a TEST webhook with no Event ID Config and no filter, and a plan that stores name, identifier, disk_encrypted.
#   WEBHOOK_URL=... API_KEY=... ./check-on-a-real-account.sh
set -euo pipefail
: "${WEBHOOK_URL:?}" "${API_KEY:?}"; WAIT="${WAIT:-60}"; ID="check-$(date +%s)"
post() { printf '%-48s' "$1"; curl -sS -X POST "$WEBHOOK_URL" -H "X-Api-Key: $API_KEY" -H 'Content-Type: application/json' -d "$2" -w '  HTTP %{http_code}\n'; }
rec() { printf '{"identifier":"%s-%s","name":"%s","disk_encrypted":%s}' "$ID" "$1" "$1" "$2"; }
echo "Expected if the docs are right:"
post "1. first server (202)" "$(rec a true)"
post "2. second, straight after (202, but not stored)" "$(rec b true)"; sleep "$WAIT"
post "3. second again, same bytes (200 duplicate)" "$(rec b true)"
post "4. first, encryption off (202)" "$(rec a false)"; sleep "$WAIT"
post "5. first, back on (200 duplicate, stays off)" "$(rec a true)"
echo "Now open Entities: $ID-a should say false, $ID-b should be missing. If not, I'm wrong and the page needs fixing."
