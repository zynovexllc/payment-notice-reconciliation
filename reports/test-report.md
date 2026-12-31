# Test report: PASSED

Written by `./demo.sh` on 2026-12-31 19:25 UTC. Do not edit by hand.

- 60 of 60 checks passed, in 6 min 53 s.
- Real: n8n 2.50.21, PostgreSQL 17.12.
- Simulated on the same computer: Google Sheets, Gmail and the payment platform. All data is made up.
- Waits shortened for the test only: timer 1 minute to 10 seconds, retry after an error 1 minute to 10 seconds, pick-up after a crash 4 minutes to 30 seconds.

## Would the test notice a broken workflow?

One protection was taken out at a time, and the same checks were run again.

| Taken out | Check that must fail | What the check found | Noticed? |
|---|---|---|---|
| The ledger accepts each notice only once | Ledger lines for 6 different notices | expected 6, got 30 | Yes |
| Look for an existing draft before writing one | Drafts for this notice after recovery | expected 1, got 2 | Yes |

## The workflows as published

### Round 1: Five notices: three payments, one failure, one refund

| Check | Expected | Found | Result |
|---|---|---|---|
| Notices accepted | 5 | 5 | PASS |
| Ledger lines | 5 | 5 | PASS |
| Sheet rows | 5 | 5 | PASS |
| Email drafts (one notice has no email address) | 4 | 4 | PASS |
| Rows marked FINISHED | 4 | 4 | PASS |
| The notice without an email address | NEEDS ATTENTION | NEEDS ATTENTION | PASS |
| Failed payment: received, refunded | 0, 0 | 0, 0 | PASS |
| Refund of 40: received, refunded | 0, 40 | 0, 40 | PASS |

### Round 2: The same five again, 3 times each; one new notice 10 times at once

| Check | Expected | Found | Result |
|---|---|---|---|
| Answers "saved", "already recorded" | 1, 24 | 1, 24 | PASS |
| Ledger lines for 6 different notices | 6 | 6 | PASS |
| Money received in the ledger | 286.50 | 286.50 | PASS |
| Sheet rows | 6 | 6 | PASS |
| Email drafts | 5 | 5 | PASS |

### Round 3: Gmail saves the draft but its answer is lost

| Check | Expected | Found | Result |
|---|---|---|---|
| The call really was broken | gmail lost_reply | gmail lost_reply | PASS |
| Status while interrupted | NOT FINISHED | NOT FINISHED | PASS |
| Ledger lines for this notice | 1 | 1 | PASS |
| Sheet rows for this notice | 1 | 1 | PASS |
| Drafts for this notice after recovery | 1 | 1 | PASS |
| Status after recovery | FINISHED | FINISHED | PASS |

### Round 4: Gmail refuses

| Check | Expected | Found | Result |
|---|---|---|---|
| The call really was broken | gmail reject | gmail reject | PASS |
| Status while interrupted | NOT FINISHED | NOT FINISHED | PASS |
| Ledger lines for this notice | 1 | 1 | PASS |
| Sheet rows for this notice | 1 | 1 | PASS |
| Drafts for this notice after recovery | 1 | 1 | PASS |
| Status after recovery | FINISHED | FINISHED | PASS |

### Round 5: Google Sheets refuses

| Check | Expected | Found | Result |
|---|---|---|---|
| The call really was broken | google_sheets reject | google_sheets reject | PASS |
| Status while interrupted | NOT FINISHED | NOT FINISHED | PASS |
| Ledger lines for this notice | 1 | 1 | PASS |
| Sheet rows for this notice | 1 | 1 | PASS |
| Drafts for this notice after recovery | 1 | 1 | PASS |
| Status after recovery | FINISHED | FINISHED | PASS |

### Round 6: Google Sheets saves the row but its answer is lost

| Check | Expected | Found | Result |
|---|---|---|---|
| The call really was broken | google_sheets lost_reply | google_sheets lost_reply | PASS |
| Status while interrupted | NOT FINISHED | NOT FINISHED | PASS |
| Ledger lines for this notice | 1 | 1 | PASS |
| Sheet rows for this notice | 1 | 1 | PASS |
| Drafts for this notice after recovery | 1 | 1 | PASS |
| Status after recovery | FINISHED | FINISHED | PASS |

### Round 7: Power cut: n8n and the database stop dead after the draft exists, before that is recorded

| Check | Expected | Found | Result |
|---|---|---|---|
| Drafts for this notice at the moment of the cut | 1 | 1 | PASS |
| Status while everything is off | NOT FINISHED | NOT FINISHED | PASS |
| Ledger after the cut: state, draft known | open, no | open, no | PASS |
| Ledger lines for this notice | 1 | 1 | PASS |
| Sheet rows for this notice | 1 | 1 | PASS |
| Drafts for this notice after recovery | 1 | 1 | PASS |
| Status after recovery | FINISHED | FINISHED | PASS |

### Round 8: The database is down when a notice arrives

| Check | Expected | Found | Result |
|---|---|---|---|
| Answer to the platform | 500 error | 500 error | PASS |
| The platform sends it again | 200 saved | 200 saved | PASS |
| Ledger lines for this notice | 1 | 1 | PASS |
| Sheet rows for this notice | 1 | 1 | PASS |
| Drafts for this notice after recovery | 1 | 1 | PASS |
| Status after recovery | FINISHED | FINISHED | PASS |

### Everything together

| Check | Expected | Found | Result |
|---|---|---|---|
| Successful deliveries | 36 | 36 | PASS |
| Ledger lines | 12 | 12 | PASS |
| Sheet rows | 12 | 12 | PASS |
| Sheet and ledger agree on every line | yes | yes | PASS |
| Email drafts | 11 | 11 | PASS |
| Every draft goes to the right customer, once | yes | yes | PASS |
| Money received | 670.65 | 670.65 | PASS |
| Money refunded | 40.00 | 40.00 | PASS |
| Rows not FINISHED | evt_1305 | evt_1305 | PASS |
| Calls the stand-in did not understand | 0 | 0 | PASS |

## The sheet at the end

| Status | Notice | Type | Amount | Received | Refunded | What is left |
|---|---|---|---|---|---|---|
| FINISHED | evt_1301 | Payment received | 120.00 | 120.00 | 0.00 | Nothing |
| FINISHED | evt_1302 | Payment received | 75.50 | 75.50 | 0.00 | Nothing |
| FINISHED | evt_1303 | Payment failed | 210.00 | 0.00 | 0.00 | Nothing |
| FINISHED | evt_1304 | Refund | 40.00 | 0.00 | 40.00 | Nothing |
| NEEDS ATTENTION | evt_1305 | Payment received | 33.00 | 33.00 | 0.00 | A person must check this: no valid customer email |
| FINISHED | evt_1306 | Payment received | 58.00 | 58.00 | 0.00 | Nothing |
| FINISHED | evt_1307 | Payment received | 64.00 | 64.00 | 0.00 | Nothing |
| FINISHED | evt_1308 | Payment received | 81.00 | 81.00 | 0.00 | Nothing |
| FINISHED | evt_1309 | Payment received | 19.90 | 19.90 | 0.00 | Nothing |
| FINISHED | evt_1310 | Payment received | 47.25 | 47.25 | 0.00 | Nothing |
| FINISHED | evt_1311 | Payment received | 150.00 | 150.00 | 0.00 | Nothing |
| FINISHED | evt_1312 | Payment received | 22.00 | 22.00 | 0.00 | Nothing |

## The email drafts at the end

| To | Subject |
|---|---|
| ava.stone@example.com | Payment received - pay_1301 (ref evt_1301) |
| ben.ortiz@example.com | Payment received - pay_1302 (ref evt_1302) |
| chloe.park@example.com | Your payment did not go through - pay_1303 (ref evt_1303) |
| ava.stone@example.com | Your refund - pay_1301 (ref evt_1304) |
| eli.novak@example.com | Payment received - pay_1306 (ref evt_1306) |
| fay.lindt@example.com | Payment received - pay_1307 (ref evt_1307) |
| gus.hale@example.com | Payment received - pay_1308 (ref evt_1308) |
| hana.mori@example.com | Payment received - pay_1309 (ref evt_1309) |
| ivo.brandt@example.com | Payment received - pay_1310 (ref evt_1310) |
| june.abbot@example.com | Payment received - pay_1311 (ref evt_1311) |
| kim.vance@example.com | Payment received - pay_1312 (ref evt_1312) |

## With "accept once" taken out

FAIL is the right outcome in this section and the next.

### Round 1: Five notices: three payments, one failure, one refund

| Check | Expected | Found | Result |
|---|---|---|---|
| Notices accepted | 5 | 5 | PASS |
| Ledger lines | 5 | 5 | PASS |
| Sheet rows | 5 | 5 | PASS |
| Email drafts (one notice has no email address) | 4 | 4 | PASS |
| Rows marked FINISHED | 4 | 4 | PASS |
| The notice without an email address | NEEDS ATTENTION | NEEDS ATTENTION | PASS |
| Failed payment: received, refunded | 0, 0 | 0, 0 | PASS |
| Refund of 40: received, refunded | 0, 40 | 0, 40 | PASS |

### Round 2: The same five again, 3 times each; one new notice 10 times at once

| Check | Expected | Found | Result |
|---|---|---|---|
| Answers "saved", "already recorded" | 1, 24 | 25, 0 | FAIL |
| Ledger lines for 6 different notices | 6 | 30 | FAIL |
| Money received in the ledger | 286.50 | 1494.00 | FAIL |
| Sheet rows | 6 | 15 | FAIL |
| Email drafts | 5 | 14 | FAIL |

## With "look for a draft first" taken out

### Round 3: Gmail saves the draft but its answer is lost

| Check | Expected | Found | Result |
|---|---|---|---|
| The call really was broken | gmail lost_reply | gmail lost_reply | PASS |
| Status while interrupted | NOT FINISHED | NOT FINISHED | PASS |
| Ledger lines for this notice | 1 | 1 | PASS |
| Sheet rows for this notice | 1 | 1 | PASS |
| Drafts for this notice after recovery | 1 | 2 | FAIL |
| Status after recovery | FINISHED | FINISHED | PASS |
