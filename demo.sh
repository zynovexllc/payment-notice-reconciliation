#!/usr/bin/env bash
# Runs the whole demo and test with one command. Needs Docker and nothing else.
#   ./demo.sh
# It starts a real n8n and PostgreSQL plus a local stand-in for Google and the payment
# platform, imports the workflows, sends sample notices, breaks things on purpose, checks the
# results, and prints PASSED or NOT PASSED. The report is written to reports/test-report.md.
set -euo pipefail
cd "$(dirname "$0")"
command -v docker >/dev/null || { echo "Docker is not installed: https://docs.docker.com/get-docker/" >&2; exit 2; }
docker compose version >/dev/null 2>&1 || { echo "Docker Compose version 2 is needed." >&2; exit 2; }
docker info >/dev/null 2>&1 || { echo "Docker is not running, or you may not use it." >&2; exit 2; }

results=$(mktemp -d)
# shellcheck source=demo/lib.sh
. demo/lib.sh
# shellcheck source=demo/rounds.sh
. demo/rounds.sh
# shellcheck source=demo/report.sh
. demo/report.sh
trap finish EXIT

started=$(date +%s)
echo "Demo with made-up data. No real account is used."
echo "Getting the Docker images (about 500 MB to download, the first time only)..."
dc pull --quiet --policy missing 2>"$results/start.log" || { cat "$results/start.log" >&2; exit 1; }

suite=normal
start_stack ""
versions=$(read_versions)
round_1; round_2; round_3; round_4; round_5; round_6; round_7; round_8
final_checks

# Would these tests notice a broken workflow? Take one protection out, run the same checks
# again, and make sure they fail.
suite=accept-once
start_stack accept-once
round_1; round_2
must_have_failed "Ledger lines for 6 different notices"

suite=look-for-draft
start_stack look-for-draft
round_3
must_have_failed "Drafts for this notice after recovery"

verdict
