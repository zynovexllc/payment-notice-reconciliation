# shellcheck shell=bash
# shellcheck disable=SC2154 # set in ../demo.sh
# The test rounds. Each one sends notices, sometimes breaks something, then checks the outcome.

round_1() {
  round 1 "Five notices: three payments, one failure, one refund"
  check "Notices accepted" 5 "$(tool samples 1 | grep -c '^200 saved' || true)"
  settle
  check "Ledger lines" 5 "$(ledger 'SELECT count(*) FROM payment_ledger')"
  check "Sheet rows" 5 "$(tool rows | count)"
  check "Email drafts (one notice has no email address)" 4 "$(tool drafts | count)"
  check "Rows marked FINISHED" 4 "$(tool rows | grep -c '^FINISHED' || true)"
  check "The notice without an email address" "NEEDS ATTENTION" "$(row_status evt_1305)"
  check "Failed payment: received, refunded" "0, 0" "$(tool rows evt_1303 | awk -F'|' '{print $6 ", " $7}')"
  check "Refund of 40: received, refunded" "0, 40" "$(tool rows evt_1304 | awk -F'|' '{print $6 ", " $7}')"
}

round_2() {
  round 2 "The same five again, 3 times each; one new notice 10 times at once"
  { tool samples 3; tool paid 1306 'Eli Novak' 58.00 10; } >"$results/answers"
  settle
  check "Answers \"saved\", \"already recorded\"" "1, 24" \
    "$(grep -c '^200 saved' "$results/answers" || true), $(grep -c '^200 already recorded' "$results/answers" || true)"
  check "Ledger lines for 6 different notices" 6 "$(ledger 'SELECT count(*) FROM payment_ledger')"
  check "Money received in the ledger" 286.50 "$(ledger 'SELECT sum(money_in) FROM payment_ledger')"
  check "Sheet rows" 6 "$(tool rows | count)"
  check "Email drafts" 5 "$(tool drafts | count)"
}

# interrupted <notice number> <name> <amount> <service:nth write:how>
interrupted() {
  local id=evt_$1 how=${4##*:} service=${4%%:*}
  tool break "$4"
  tool paid "$1" "$2" "$3" >/dev/null
  wait_for 60 shows_problem "$id" || true
  check "The call really was broken" "$service $how" "$(tool broken | tail -1)"
  check "Status while interrupted" "NOT FINISHED" "$(row_status "$id")"
  settle
  recovered "$id"
}

recovered() {
  check "Ledger lines for this notice" 1 "$(ledger "SELECT count(*) FROM payment_ledger WHERE notice_id = '$1'")"
  check "Sheet rows for this notice" 1 "$(tool rows "$1" | count)"
  check "Drafts for this notice after recovery" 1 "$(tool drafts "$1" | count)"
  check "Status after recovery" FINISHED "$(row_status "$1")"
}

round_3() { round 3 "Gmail saves the draft but its answer is lost"; interrupted 1307 'Fay Lindt' 64.00 gmail:1:lost_reply; }
round_4() { round 4 "Gmail refuses"; interrupted 1308 'Gus Hale' 81.00 gmail:1:reject; }
round_5() { round 5 "Google Sheets refuses"; interrupted 1309 'Hana Mori' 19.90 google_sheets:1:reject; }
round_6() { round 6 "Google Sheets saves the row but its answer is lost"; interrupted 1310 'Ivo Brandt' 47.25 google_sheets:2:lost_reply; }

draft_is_hanging() { [ "$(tool broken | tail -1)" = "gmail hang" ]; }

round_7() {
  round 7 "Power cut: n8n and the database stop dead after the draft exists, before that is recorded"
  tool break gmail:1:hang
  tool paid 1311 'June Abbot' 150.00 >/dev/null
  wait_for 60 draft_is_hanging || true
  power_cut n8n postgres
  check "Drafts for this notice at the moment of the cut" 1 "$(tool drafts evt_1311 | count)"
  check "Status while everything is off" "NOT FINISHED" "$(row_status evt_1311)"
  switch_on postgres; wait_for 60 database_up
  check "Ledger after the cut: state, draft known" "open, no" \
    "$(ledger "SELECT state || ', ' || CASE WHEN draft_id IS NULL THEN 'no' ELSE 'yes' END FROM payment_ledger WHERE notice_id = 'evt_1311'")"
  switch_on n8n; wait_for 120 tool ready
  settle
  recovered evt_1311
}

round_8() {
  round 8 "The database is down when a notice arrives"
  power_cut postgres
  check "Answer to the platform" "500 error" "$(tool paid 1312 'Kim Vance' 22.00)"
  switch_on postgres; wait_for 60 database_up
  check "The platform sends it again" "200 saved" "$(tool paid 1312 'Kim Vance' 22.00)"
  settle
  recovered evt_1312
}

final_checks() {
  round end "Everything together"
  local types="CASE type WHEN 'paid' THEN 'Payment received' WHEN 'failed' THEN 'Payment failed' ELSE 'Refund' END"
  ledger "SELECT concat_ws('|', notice_id, $types, coalesce(customer_email, ''), amount, money_in::numeric(14,2), refunded::numeric(14,2)) FROM payment_ledger" | sort >"$results/ledger"
  tool rows >"$results/sheet"
  awk -F'|' '{printf "%s|%s|%s|%.2f|%.2f|%.2f\n", $2, $3, $4, $5, $6, $7}' "$results/sheet" | sort >"$results/sheet-as-ledger"
  tool drafts >"$results/drafts"
  check "Successful deliveries" 36 "$(ledger 'SELECT count(*) FROM notice_log')"
  check "Ledger lines" 12 "$(count <"$results/ledger")"
  check "Sheet rows" 12 "$(count <"$results/sheet")"
  check "Sheet and ledger agree on every line" yes "$(cmp -s "$results/ledger" "$results/sheet-as-ledger" && echo yes || echo no)"
  check "Email drafts" 11 "$(count <"$results/drafts")"
  check "Every draft goes to the right customer, once" yes "$(drafts_match && echo yes || echo no)"
  check "Money received" 670.65 "$(ledger 'SELECT sum(money_in) FROM payment_ledger')"
  check "Money refunded" 40.00 "$(ledger 'SELECT sum(refunded) FROM payment_ledger')"
  check "Rows not FINISHED" evt_1305 "$(grep -v '^FINISHED' "$results/sheet" | cut -d'|' -f2 | paste -sd, -)"
  check "Calls the stand-in did not understand" 0 "$(tool unknown | count)"
}

drafts_match() {
  sed -E 's/^([^|]*)\|.*\(ref (.*)\)$/\2|\1/' "$results/drafts" | sort >"$results/draft-owners"
  awk -F'|' '$3 != "" {print $1 "|" $3}' "$results/ledger" | sort | cmp -s - "$results/draft-owners"
}
