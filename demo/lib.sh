# shellcheck shell=bash
# shellcheck disable=SC2154 # set in ../demo.sh
# Building blocks for ../demo.sh.
dc() { docker compose -f demo/docker-compose.yml "$@"; }
tool() { dc exec -T standin node /repo/demo/tool.js "$@"; }
ledger() { dc exec -T postgres psql -U ledger -d ledger -Atc "$1"; }
count() { grep -c . || true; }
row_status() { tool rows "$1" | cut -d'|' -f1; }

finish() {
  code=$?
  if [ "$code" -ne 0 ] && [ ! -f "$results/verdict" ]; then
    stopped_early
    echo "NOT PASSED: the run stopped early. Last lines from the containers:" >&2
    dc logs --tail 40 >&2 || true
  fi
  dc down --timeout 0 --volumes --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$results"
  exit "$code"
}

# wait_for <seconds> <command...>: true as soon as the command succeeds
wait_for() {
  local until=$(($(date +%s) + $1)); shift
  until "$@" >/dev/null 2>&1; do
    [ "$(date +%s)" -lt "$until" ] || return 1
    sleep 1
  done
}

start_stack() { # start_stack <protection to remove, or empty>
  echo
  if [ -z "$1" ]; then echo "Starting n8n and importing the workflows..."
  else echo "### Checking the test itself: \"$1\" is taken out. The checks below SHOULD fail."; fi
  dc down --timeout 0 --volumes --remove-orphans >/dev/null 2>&1 || true
  REMOVE_PROTECTION="$1" dc up -d n8n >"$results/start.log" 2>&1 || { cat "$results/start.log" >&2; return 1; }
  wait_for 180 tool ready || { echo "n8n did not start in time" >&2; return 1; }
}

power_cut() { dc kill -s SIGKILL "$@" >/dev/null 2>&1; }
switch_on() { # started directly, so the one-off import does not run again
  local service
  for service in "$@"; do docker start "$(dc ps -aq "$service")" >/dev/null; done
}
database_up() { ledger 'SELECT 1'; }

round() { number=$1; echo; if [ "$1" = end ]; then echo "$2"; else echo "Round $1: $2"; fi; printf '%s\t%s\t%s\n' "$suite" "$1" "$2" >>"$results/rounds"; }

check() { # check <name> <expected> <actual>
  local mark=PASS
  [ "$2" = "$3" ] || mark=FAIL
  printf '  %s  %s: %s' "$mark" "$1" "$3"
  if [ "$mark" = PASS ]; then echo; else echo " (expected: $2)"; fi
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$suite" "$number" "$1" "$2" "$3" "$mark" >>"$results/checks"
}

no_open_notices() { [ "$(ledger "SELECT count(*) FROM payment_ledger WHERE state = 'open'")" = 0 ]; }
settle() { wait_for 150 no_open_notices || echo "  (still unfinished after 150 seconds)"; sleep 1; }

shows_problem() { tool rows "$1" | grep -q 'Will try again by itself'; }

must_have_failed() { # must_have_failed <check name>
  local line
  line=$(awk -F'\t' -v s="$suite" -v n="$1" '$1==s && $3==n && $6=="FAIL" {print "expected " $4 ", got " $5}' "$results/checks" | tail -1)
  if [ -n "$line" ]; then echo "  CAUGHT  \"$1\" failed as it should: $line"
  else echo "  MISSED  \"$1\" did not fail, so the test is not good enough"; fi
  printf '%s\t%s\t%s\n' "$suite" "$1" "$line" >>"$results/caught"
}
