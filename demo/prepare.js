// Makes the demo's own copy of the workflows. The originals are only read, never changed.
// The copy differs in: the sheet ID, shorter waits, and (only when asked) one protection removed.
const fs = require('fs');

const receive = fs.readFileSync('/repo/workflows/1-receive-payment-notices.json', 'utf8');
let process2 = fs.readFileSync('/repo/workflows/2-update-sheet-and-prepare-emails.json', 'utf8');
let schema = fs.readFileSync('/repo/database/schema.sql', 'utf8');

// Stops if the text is not there exactly once, so a changed workflow cannot slip past the test.
function swap(text, from, to) {
  const parts = text.split(from);
  if (parts.length !== 2) throw new Error(`Expected exactly one "${from}", found ${parts.length - 1}`);
  return parts.join(to);
}

process2 = swap(process2, 'PUT-YOUR-GOOGLE-SHEET-ID-HERE', 'local-stand-in-sheet');
process2 = swap(process2, "interval '4 minutes'", "interval '30 seconds'");
process2 = swap(process2, "attempts * interval '1 minute'", "attempts * interval '10 seconds'");
const flow = JSON.parse(process2);
const timer = flow.nodes.find(n => n.name === 'Every minute');
if (timer.parameters.rule.interval[0].minutesInterval !== 1) throw new Error('The timer is no longer 1 minute');
timer.parameters.rule.interval = [{ field: 'seconds', secondsInterval: 10 }];

const remove = process.env.REMOVE_PROTECTION;
if (remove === 'accept-once') {
  schema = swap(schema, 'notice_id      text PRIMARY KEY', 'notice_id      text');
  schema = swap(schema, 'money_key      text NOT NULL UNIQUE', 'money_key      text NOT NULL');
} else if (remove === 'look-for-draft') {
  const next = flow.connections['Sheet: NOT FINISHED'].main[0][0];
  if (next.node !== 'Is the draft already in Gmail?') throw new Error('The draft check has moved');
  next.node = 'Write the email draft';
} else if (remove) throw new Error('Unknown protection: ' + remove);

const google = (id, name, type, scope) => ({ id, name, type, data: {
  clientId: 'demo', clientSecret: 'demo',
  oauthTokenData: { access_token: 'demo', refresh_token: 'demo', token_type: 'Bearer', expires_in: 3599,
    scope: 'https://www.googleapis.com/auth/' + scope },
} });
const credentials = [
  google('reconSheets00001', 'Google Sheets account', 'googleSheetsOAuth2Api', 'spreadsheets'),
  google('draftsGmail00001', 'Gmail account', 'gmailOAuth2', 'gmail.compose'),
  { id: 'ledgerPostgres01', name: 'Ledger database', type: 'postgres',
    data: { host: 'postgres', port: 5432, database: 'ledger', user: 'ledger', password: 'demo-only', ssl: 'disable' } },
  { id: 'noticeSecret0001', name: 'Payment notice secret', type: 'httpHeaderAuth',
    data: { name: 'x-notice-secret', value: 'demo-only' } },
];

fs.mkdirSync('/work/workflows', { recursive: true });
fs.writeFileSync('/work/workflows/1.json', receive);
fs.writeFileSync('/work/workflows/2.json', JSON.stringify(flow));
fs.writeFileSync('/work/schema.sql', schema);
fs.writeFileSync('/work/credentials.json', JSON.stringify(credentials));
