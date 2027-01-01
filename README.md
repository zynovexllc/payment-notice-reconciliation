# Payment notices, recorded once

[![test](https://github.com/zynovexllc/payment-notice-reconciliation/actions/workflows/test.yml/badge.svg)](https://github.com/zynovexllc/payment-notice-reconciliation/actions/workflows/test.yml)

> **This is an independent demo.** All data is made up. It was not built for a client and is not a client project.

Payment platforms (Stripe, PayPal and others) tell you about each payment by sending a small message, a *payment notice*. Sometimes they send the same notice twice. Sometimes your automation stops half-way. Then your books and your customer emails no longer agree.

These two [n8n](https://n8n.io) workflows fix that:

- **The same notice counts once**, however often it arrives: one line in the books, one email draft.
- **If the process is interrupted, it picks up where it stopped.** Nothing is lost and nothing is done twice.
- **Failed payments and refunds get their own lines** and are never counted as money received.
- **One Google Sheet shows every notice** and what, if anything, is still left to do.

Emails are only saved as **drafts** in Gmail. Nothing is sent until you press Send.

https://github.com/user-attachments/assets/7fd4ca63-a43c-41cc-8e74-ba0ae7c4fa89

![Demo: five payment notices arrive, rows appear in the sheet, drafts appear in Gmail](docs/demo.gif)

*Full two-minute screen recording with English captions: [video file](docs/demo.mp4). Real n8n and PostgreSQL, real Google Sheets and Gmail on a test account (shown in a simple read-only viewer). The payment platform is simulated. Waiting time is cut. [How it was recorded](docs/recording/README.md).*

![The reconciliation sheet](docs/sheet.png)

*From the recording: the live Google Sheet just after n8n and the database were stopped in the middle of the last notice. The viewer adds the colours and leaves out a few columns. All names and amounts are made up.*

## See it work with one command

You need [Docker](https://docs.docker.com/get-docker/) and nothing else. No account, no settings:

```bash
./demo.sh
```

It starts a real n8n and a real database, plus a local stand-in for Google Sheets, Gmail and the payment platform. It imports the workflows, sends sample notices, breaks things on purpose, checks the results and prints `PASSED` or `NOT PASSED`. Allow about 10 minutes the first time. Everything it started is removed afterwards. (On Windows, run it in WSL.)

It also tests the test: it takes out "accept each notice only once", then "look for an existing draft first", and makes sure the checks fail each time. Each run writes the [test report](reports/test-report.md). GitHub runs the same command on an empty machine after every change.

## What was real and what was simulated

| Part | In the test |
|---|---|
| Google Sheets and Gmail drafts | **Real** for test rounds 1 to 7 and the demo video, on a test account, through a test gateway that can also cut a connection on purpose. **A local stand-in** for `./demo.sh` and the second test series |
| n8n 2.50.21 and the PostgreSQL database | **Real**, running on one computer with Docker |
| The payment platform | **Simulated.** Scripts send made-up notices. No real payment platform has been connected or tested |
| Customers, payments, email addresses | **Made up** (`example.com`) |

## Reading the sheet

Look at the first two columns.

| Status | Meaning | What you do |
|---|---|---|
| `FINISHED` | Recorded, and the email draft is waiting in Gmail | Review the draft and send it |
| `NOT FINISHED` | Something is still left. The next column says what | Usually nothing: it tries again by itself |
| `NEEDS ATTENTION` | The notice is missing something (for example the customer's email address), or five tries have failed | Read the next column and check it |

`Money received` is filled only for successful payments. `Money refunded` is filled only for refunds. A failed payment shows 0 in both.

## How it works

1. **Receive payment notices.** Each notice is written to a database (the *ledger*) before the platform is told "OK". The database itself refuses a second line for the same notice. If saving fails, the platform gets an error, so it knows to send the notice again.
2. **Update sheet and prepare emails.** Every minute, unfinished notices are taken one at a time: mark the row `NOT FINISHED`, look in Gmail for an existing draft, write one only if there is none, then mark the row `FINISHED`. After a crash, the notice is taken again 4 to 5 minutes later.

![Workflow 1](docs/workflow-1.png)
![Workflow 2](docs/workflow-2.png)

After the power cut in the video, the second run found the draft in Gmail and went straight past *Write the email draft*:

![The run after the power cut](docs/second-run.png)

## Set it up with your own accounts

You need [Docker](https://docs.docker.com/get-docker/), a Google account, and Google sign-in credentials for n8n ([n8n's guide](https://docs.n8n.io/integrations/builtin/credentials/google/oauth-single-service/); enable the Google Sheets API and the Gmail API).

1. **Start it.** In this folder:
   ```bash
   cp .env.example .env        # then open .env and choose a password
   docker compose up -d
   ```
   Open <http://localhost:5678> and create your n8n login. The ledger tables are created automatically.

   *Already have n8n and PostgreSQL?* Skip Docker and run `database/schema.sql` in your database.
2. **Prepare the sheet.** Create a Google Sheet, name the tab `Reconciliation`, and use **File > Import** on `samples/sheet-header.csv` (choose *Replace current sheet*). Keep the column names as they are. To make open items stand out, add a colour under **Format > Conditional formatting** for `NOT FINISHED` and `NEEDS ATTENTION`.
3. **Import both files** from `workflows/` into n8n (new workflow > menu > *Import from file*).
4. **Connect the accounts.** Open the nodes marked with a warning and choose or create:

   | Credential | Values |
   |---|---|
   | Header Auth | Name `x-notice-secret`, Value: a long random text you choose |
   | Postgres | Host `postgres`, Database `ledger`, User `ledger`, your password from `.env`, SSL off |
   | Google Sheets | Sign in with Google |
   | Gmail | Sign in with Google (used by *Is the draft already in Gmail?* and *Write the email draft*) |
5. **Fill in *Your settings*** in workflow 2: the sheet ID (the long code in the sheet's web address), the tab name and your shop name.
6. **Publish** both workflows.

## Try it

```bash
export NOTICE_SECRET='the value from your Header Auth credential'
scripts/send-notice.sh samples/*.json            # five sample notices
TIMES=3 scripts/send-notice.sh samples/*.json    # the same ones again, three times each
```

(On Windows, use WSL or Git Bash.) The first command answers `saved`, the second `already recorded`. Within about a minute the sheet has five rows and Gmail has four drafts. The fifth sample has no email address on purpose, so its row says `NEEDS ATTENTION`.

## Connecting a real payment platform

This step is not included and not tested. Expect to:

- change the field names in the *Read the notice* node to your platform's names;
- convert amounts if your platform sends cents (Stripe does): this workflow expects `120.00`, not `12000`;
- replace the shared secret with your platform's own signature check;
- give n8n a public HTTPS address so the platform can reach it.

## Test results

Every interruption below was caused on purpose. "Real" means real Google Sheets and Gmail; "stand-in" means the local copy. `./demo.sh` repeats all eight rounds with the stand-in and writes the [test report](reports/test-report.md). To save time it uses shorter waits than the published workflows; the report lists them.

| Round | What happened | Result | Tested with |
|---|---|---|---|
| 1 | Five notices: three payments, one failure, one refund | 5 rows, 4 drafts (one notice has no email address) | Real, stand-in |
| 2 | The same five, 3 times each; a new one 10 times at once | 1 new row, 1 new draft | Real, stand-in |
| 3 | Gmail saved the draft but its answer was lost | Still one draft, row finished | Real, stand-in |
| 4 | Gmail refused | Row said `NOT FINISHED`, then finished by itself | Real, stand-in |
| 5 | Google Sheets refused | One row, finished by itself | Real, stand-in |
| 6 | Google Sheets saved the row but its answer was lost | One row, finished by itself | Real, stand-in |
| 7 | n8n stopped dead half-way (in the stand-in series, the database too) | Row said `NOT FINISHED`, then finished about 4 minutes later; still one draft | Real, stand-in |
| 8 | The database was down when a notice arrived | The platform was told "error", sent it again, one row | Stand-in only |

At the end: [36 successful deliveries of 12 different notices gave 12 rows and 11 drafts, with USD 670.65 received and USD 40.00 refunded](reports/test-report.md#everything-together). Records of the earlier runs, with real Google and with the full waits, are in [`evidence/`](evidence/README.md), together with the read-back from the video: 6 notices delivered 21 times, 6 rows, 5 drafts.

## Good to know

- If Google Sheets itself is down, the sheet cannot show new rows until it is back. The ledger still has them.
- Notices of other kinds (for example disputes) are kept in the `notice_log` table but do not appear in the sheet.
- If you send or delete a draft in the few minutes before its row says `FINISHED`, and n8n crashes in those same minutes, a second draft can appear. Wait for `FINISHED`.
- A second notice with the same ID but different contents is treated as a repeat. The first one stands.
- Large volumes were not tested. Each run handles up to 10 notices per minute.

## Licence

MIT. See [LICENSE](LICENSE).
