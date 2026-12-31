#!/usr/bin/env bash
# Plays the part of the payment platform: sends sample notices to the n8n webhook.
# Usage: NOTICE_SECRET=... scripts/send-notice.sh samples/01-paid.json [more files]
#        TIMES=3 sends each file three times at once.
set -euo pipefail
url="${NOTICE_URL:-http://localhost:5678/webhook/payment-notice}"
: "${NOTICE_SECRET:?Set NOTICE_SECRET to the value of your n8n Header Auth credential}"
[ $# -gt 0 ] || { echo "Give at least one JSON file." >&2; exit 2; }

send() {
  printf '%s  %s\n' "$(basename "$1")" "$(curl -sS -m 30 -w ' (HTTP %{http_code})' -X POST "$url" \
    -H 'content-type: application/json' -H "x-notice-secret: $NOTICE_SECRET" --data-binary "@$1")"
}

for file in "$@"; do
  pids=()
  for _ in $(seq "${TIMES:-1}"); do send "$file" & pids+=($!); done
  for pid in "${pids[@]}"; do wait "$pid"; done
done
