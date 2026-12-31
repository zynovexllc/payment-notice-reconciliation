# shellcheck shell=bash
# shellcheck disable=SC2154,SC2016 # set in ../demo.sh; the backquotes are Markdown
# Writes the report and gives the verdict.
report=reports/test-report.md

read_versions() {
  printf 'n8n %s, PostgreSQL %s' "$(dc exec -T n8n n8n --version | tail -1)" "$(ledger 'SHOW server_version')"
}

rounds_table() { # rounds_table <suite>
  local s number title
  while IFS=$'\t' read -r s number title; do
    [ "$s" = "$1" ] || continue
    printf '\n### %s\n\n| Check | Expected | Found | Result |\n|---|---|---|---|\n' \
      "$([ "$number" = end ] && echo "$title" || echo "Round $number: $title")"
    awk -F'\t' -v s="$1" -v r="$number" '$1==s && $2==r {printf "| %s | %s | %s | %s |\n", $3, $4, $5, $6}' "$results/checks"
  done <"$results/rounds"
}

write_report() { # write_report <PASSED or NOT PASSED> <passed> <total>
  mkdir -p reports
  {
    printf '# Test report: %s\n\n' "$1"
    printf 'Written by `./demo.sh` on %s UTC. Do not edit by hand.\n\n' "$(date -u '+%Y-%m-%d %H:%M')"
    printf -- '- %s of %s checks passed, in %s.\n' "$2" "$3" "$duration"
    printf -- '- Real: %s.\n' "$versions"
    printf -- '- Simulated on the same computer: Google Sheets, Gmail and the payment platform. All data is made up.\n'
    printf -- '- Waits shortened for the test only: timer 1 minute to 10 seconds, retry after an error 1 minute to 10 seconds, pick-up after a crash 4 minutes to 30 seconds.\n'
    printf '\n## Would the test notice a broken workflow?\n\nOne protection was taken out at a time, and the same checks were run again.\n\n'
    printf '| Taken out | Check that must fail | What the check found | Noticed? |\n|---|---|---|---|\n'
    awk -F'\t' '{
      t = $1 == "accept-once" ? "The ledger accepts each notice only once" : "Look for an existing draft before writing one"
      printf "| %s | %s | %s | %s |\n", t, $2, $3 == "" ? "nothing wrong" : $3, $3 == "" ? "NO" : "Yes" }' "$results/caught"
    printf '\n## The workflows as published\n'
    rounds_table normal
    printf '\n## The sheet at the end\n\n| Status | Notice | Type | Amount | Received | Refunded | What is left |\n|---|---|---|---|---|---|---|\n'
    awk -F'|' '{printf "| %s | %s | %s | %.2f | %.2f | %.2f | %s |\n", $1, $2, $3, $5, $6, $7, $8}' "$results/sheet"
    printf '\n## The email drafts at the end\n\n| To | Subject |\n|---|---|\n'
    awk -F'|' '{printf "| %s | %s |\n", $1, $2}' "$results/drafts"
    printf '\n## With "accept once" taken out\n\nFAIL is the right outcome in this section and the next.\n'
    rounds_table accept-once
    printf '\n## With "look for a draft first" taken out\n'
    rounds_table look-for-draft
  } >"$report"
}

stopped_early() {
  printf '# Test report: NOT PASSED\n\nWritten by `./demo.sh` on %s UTC. The run stopped before the end, so there are no results.\n' \
    "$(date -u '+%Y-%m-%d %H:%M')" >"$report"
}

verdict() {
  local total passed missed word=PASSED seconds=$(($(date +%s) - started))
  duration="$((seconds / 60)) min $((seconds % 60)) s"
  total=$(awk -F'\t' '$1=="normal"' "$results/checks" | count)
  passed=$(awk -F'\t' '$1=="normal" && $6=="PASS"' "$results/checks" | count)
  missed=$(awk -F'\t' '$3==""' "$results/caught" | count)
  [ "$passed" = "$total" ] && [ "$missed" = 0 ] || word="NOT PASSED"
  write_report "$word" "$passed" "$total"
  touch "$results/verdict"
  echo
  echo "$word: $passed of $total checks passed; $((2 - missed)) of 2 broken versions were caught. Time: $duration."
  echo "Report: $report"
  [ "$word" = PASSED ]
}
