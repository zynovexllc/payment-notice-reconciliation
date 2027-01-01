# How the demo video was recorded

The video shows one real run on one real screen: a normal Chrome window, a terminal and the mouse pointer. Only waiting time was cut, and captions and title cards were added.

- **Real:** n8n 2.50.21, PostgreSQL, Google Sheets and Gmail drafts (a test account, reached through a test gateway).
- **Simulated:** the payment platform. Its part is played by `scripts/send-notice.sh` in the terminal.
- **Viewer:** the test account cannot be opened in the recorded browser, so `viewer.js` shows its sheet tab and drafts in a plain page. It reads them from Google every few seconds and never writes.
- **Power cut:** `docker compose kill` stops n8n and the database at once. The database was held still for a few seconds beforehand, so the cut lands right after the draft is written and before anyone notes it down. That is the worst moment for a duplicate.
- **Last scene:** filmed again a few minutes later, because the first time the wrong run was opened in n8n. It shows the same run that finished the sixth notice.

| File | What it does |
|---|---|
| `film.js`, `human.js` | Play the demo with a real mouse and keyboard (xdotool) |
| `viewer.js`, `sheet.html`, `drafts.html` | The read-only viewer |
| `record.sh` | Records the screen with ffmpeg while `film.js` runs |
| `edit.py`, `cuts.py` | Cut the waiting time, add captions and title cards |

To run it yourself you need a Linux desktop of 1920 x 1080 (Xvfb works), Chrome started with `--remote-debugging-port=9333` and signed in to n8n, Playwright, xdotool, wmctrl, ffmpeg and the Inter font. Name the containers `n8n` and `postgres`. Open the two workflows, `localhost:9000/sheet` and `localhost:9000/drafts` as four tabs in that order, plus a terminal whose title starts with `Terminal:` in this folder's repository. Put a sixth notice in `next-notice.json`. Screen positions in `film.js` match the recording machine and may need changing.
