# Test evidence

These are records of runs with the full waits. For the automatic test that anyone can repeat, see the [test report](../reports/test-report.md).

All data is made up. The payment platform was simulated every time.

| Folder | What it shows |
|---|---|
| `google/` | Rounds 1 to 7 with **real Google Sheets and Gmail** on a test account. The sheet and drafts were read back directly from Google, not from n8n. `draft-texts.txt` holds the full text of three drafts |
| `recording/` | The run in the demo video, with **real Google Sheets and Gmail**: the sheet and drafts read back from Google afterwards, every call that changed something, and the ledger. This is the harder power cut: the draft existed, but nobody had noted it down |
| `stand-in/` | Rounds 1 to 8 with a **local stand-in** for Google Sheets and Gmail, using the workflow files unpacked from this repository's archive. It ends with an automatic check |

**Why two series?** The Google test account had a limit on calls, which was reached after round 7. Round 8 and the final check therefore used the stand-in. Between the two series only the explanatory notes on the n8n canvas and the made-up IDs changed.

**About round 7.** The database had already stored the draft's ID when it came back, so this round shows recovery of an unfinished notice. The harder case, where the draft exists but nobody recorded it, is round 3 here, the power cut in `recording/`, and round 7 in the automatic test.

The wording of two status lines about round 7 was corrected after the runs. Results and times are untouched. A run in the `google/` series ended after round 7 because the test script itself was being edited; the workflow was not at fault.

`SAVED_REPLY_DROPPED` and `FORWARDED_REPLY_DROPPED` mean the service saved the change but its answer was lost. `INJECTED_503` means the service refused the request. Both were caused on purpose.
