"""What stays in the video and what the captions say. Marks come from film.js."""
TITLE = [('Every payment recorded once,', 76, 'white', 385, 'Bold'), ('even after a crash', 76, 'white', 475, 'Bold'),
         ('n8n  ·  PostgreSQL  ·  Google Sheets  ·  Gmail', 40, '0xc9d1d9', 595, 'Medium'),
         ('Independent demo. All names and payments are made up.', 32, '0x8b949e', 700, 'Regular')]
END = [('One notice. One row. One draft.', 76, 'white', 385, 'Bold'),
       ('Even when it is sent four times, or the power goes out.', 40, '0xc9d1d9', 500, 'Medium'),
       ('Google Sheets and Gmail: real test account, shown in a simple viewer.', 32, '0x8b949e', 620, 'Regular'),
       ('Payment platform: simulated. Waiting time is cut.', 32, '0x8b949e', 668, 'Regular')]
REPEAT = 'The same five again, three times each: already recorded'
CUTS = [
    ('wf1', 0, 'wf1-zoom', 0, 'Workflow 1 receives each payment notice and saves it'),
    ('wf1-zoom', 0, 'wf1-end', -1, 'The database accepts each notice only once'),
    ('wf2-go', 0, 'wf2-zoom', 0, 'Every minute, workflow 2 updates a sheet and prepares emails'),
    ('wf2-zoom', 0, 'wf2-end', -1.5, 'Before writing an email, it checks Gmail for an existing draft'),
    ('send', 0.5, 'sent', 0.5, 'Five made-up notices arrive (simulated payment platform)'),
    ('first-row', -0.5, 'first-row', 2, 'Each one gets a row in Google Sheets (real test account)'),
    ('five', -1.5, 'five', 0, 'Each one gets a row in Google Sheets (real test account)'),
    ('five', 0, 'five-person', 0, 'A failed payment or a refund never counts as money received'),
    ('five-person', 0, 'five-end', 0, 'No email address? It is marked for a person to check'),
    ('drafts', 0, 'drafts-end', -2, 'Four drafts are waiting in Gmail. Nothing is sent by itself'),
    ('exec', 0.5, 'exec-open', 0, 'Back in n8n: this is the run that did it'),
    ('exec-open', 0, 'exec-end', -1, 'Green means done: row added, draft written, row finished'),
    ('repeat', 0, 'repeat-end', -1.5, REPEAT),
    ('same', 0, 'same-end', -1.2, 'A minute later: still five rows and four drafts'),
    ('six', 0, 'six-sent', -0.5, 'A sixth notice arrives, and work on it begins'),
    ('cut', -1, 'cut-sheet', 0, 'Power cut! n8n and the database both stop'),
    ('cut-sheet', 0, 'cut-end', -1.5, 'The draft was just written, but the sheet says NOT FINISHED'),
    ('up', 0, 'up', 4.2, 'The power is back'),
    ('healed', -2, 'healed-end', -4.2, 'Five minutes later (wait cut): finished by itself, one draft'),
    ('second', 0, 'second-open', 0, 'The second run found the draft in Gmail...'),
    ('second-open', 0, 'end', -1, '...so it skipped writing another one'),
]
GIF = (4, 7)
