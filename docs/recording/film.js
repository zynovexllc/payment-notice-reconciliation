// Plays the whole demo once on the real screen and writes marks.json (what happened at which second).
// record.sh starts this together with ffmpeg; edit.py cuts the waiting time afterwards.
const fs = require('fs'), { execFileSync } = require('child_process');
const { wait, x, move, click, type, key, wheel, spot, connect } = require('./human.js');
const start = Number(process.env.START_MS), marks = {}, out = process.env.OUT || '.';
const mark = n => { marks[n] = (Date.now() - start) / 1000; console.log(n, marks[n].toFixed(1)); fs.writeFileSync(`${out}/marks.json`, JSON.stringify(marks, null, 1)); };
const sh = (c, ...a) => execFileSync(c, a, { encoding: 'utf8' }).trim();
const db = q => sh('docker', 'exec', 'postgres', 'psql', '-U', 'ledger', '-d', 'ledger', '-Atc', q);
const view = async n => (await fetch(`http://localhost:9000/${n}.json`)).json();
const until = async (f, ms = 400, max = 420000) => { const t = Date.now(); while (!(await f())) { if (Date.now() - t > max) throw new Error('waited too long: ' + f); await wait(ms); } };
const second = s => until(() => new Date().getSeconds() === s, 100);
const win = t => x('search', '--onlyvisible', '--name', t).split('\n')[0];
const node = n => `[data-test-id="canvas-node"][data-node-name="${n}"]`;
let p1, p2, sheet, drafts, chrome, term;

// Windows: Chrome alone, or Chrome left and terminal right. The change itself is cut from the video.
function full() { sh('wmctrl', '-i', '-a', chrome); sh('wmctrl', '-i', '-r', chrome, '-b', 'add,maximized_vert,maximized_horz'); }
function split() {
  sh('wmctrl', '-i', '-r', chrome, '-b', 'remove,maximized_vert,maximized_horz'); sh('wmctrl', '-i', '-r', chrome, '-e', '0,0,0,1130,1080');
  sh('wmctrl', '-i', '-r', term, '-e', '0,1130,0,786,1052'); sh('wmctrl', '-i', '-a', term);
}
async function tab(page, i, wide) { await click(wide ? [200, 498, 796, 1094][i] : [160, 390, 610, 840][i], 24); await page.bringToFront(); await wait(500); }
async function command(text, enter = true) { await click(1500, 760); await wait(300); await type(text); await wait(500); if (enter) { key('Return'); await wait(300); } }
const clear = async () => { await click(1500, 760); await type('clear'); key('Return'); await wait(400); };
async function look(page, name, times) { const s = await spot(page, node(name)); await move(...s); await wait(200); await wheel(4, times, 'ctrl'); await wait(900); }
async function fit(page) { await click(...await spot(page, '[data-test-id="zoom-to-fit"]')); await wait(900); }
async function execution(page, pick) {
  const id = await page.evaluate(async wf => {
    const r = await fetch('/rest/executions?limit=20&filter=' + encodeURIComponent(JSON.stringify({ workflowId: wf })), { headers: { 'browser-id': localStorage.getItem('n8n-browserId') } });
    return (await r.json()).data.results.map(e => ({ id: e.id, status: e.status, at: +new Date(e.startedAt), ms: new Date(e.stoppedAt) - new Date(e.startedAt) }));
  }, 'payNoticeProcess');
  console.log(JSON.stringify(id.slice(0, 10))); return pick(id).id;
}

(async () => {
  setTimeout(() => { console.error('Stopped: took longer than 20 minutes'); process.exit(1); }, 1200000);
  const c = await connect(), at = s => c.pages().find(p => p.url().includes(s));
  [p1, p2, sheet, drafts] = ['payNoticeReceive', 'payNoticeProcess', '/sheet', '/drafts'].map(at); chrome = win('Google Chrome'); term = win('Terminal:');
  if (!process.env.LAST_SCENE) {
  full(); x('mousemove', 1500, 640); await p1.bringToFront(); await wait(1500);
  await p1.locator('[data-test-id="zoom-to-fit"]').click(); await wait(800);

  // 1. Both workflows
  mark('wf1'); await move(430, 760, 900); await wait(700); await move(1390, 760, 2200); await wait(500);
  mark('wf1-zoom'); await look(p1, 'Save it once in the ledger', 2); await wait(3500);
  mark('wf1-end'); await p2.bringToFront(); await wait(1200); await p2.locator('[data-test-id="zoom-to-fit"]').click(); await p1.bringToFront(); await wait(800);
  mark('wf2-go'); await tab(p2, 1, true); await wait(1000); mark('wf2'); await move(500, 480, 900); await move(1500, 480, 2400); await wait(500);
  mark('wf2-zoom'); await look(p2, 'Is the draft already in Gmail?', 7); await wait(2200);
  await move(...await spot(p2, node('Write the email draft'))); await wait(2500); mark('wf2-end'); await fit(p2);

  // 2. Five notices
  await sheet.bringToFront(); split(); await wait(1500); await second(44);
  mark('send'); await command('scripts/send-notice.sh samples/*.json'); await until(() => db('select count(*) from payment_ledger') === '5'); await wait(1500); mark('sent');
  await move(560, 620); await until(async () => (await view('sheet')).length > 1); mark('first-row');
  await until(async () => { const r = (await view('sheet')).slice(1); return r.length === 5 && !r.some(a => a[0] === 'NOT FINISHED'); }); await wait(1800);
  mark('five'); await move(822, 368); await wait(1900); await move(890, 410); await wait(2200); mark('five-person'); await move(190, 462); await wait(3500); mark('five-end');
  await wait(3000); mark('drafts'); await tab(drafts, 3); await until(async () => (await view('drafts')).length === 4); await wait(1500);
  await click(...await spot(drafts, '#list div:last-child')); await wait(4200); mark('drafts-end');

  // 3. The same run in n8n
  full(); await p2.bringToFront(); await wait(1500); const big = await execution(p2, l => l.filter(e => e.at > start && e.status === 'success').reduce((a, b) => b.ms > a.ms ? b : a));
  mark('exec'); await click(...await spot(p2, p2.getByText('Executions', { exact: true }))); await wait(1500);
  await click(...await spot(p2, `a[href*="/executions/${big}"]`)); await wait(1800); mark('exec-open');
  await look(p2, 'Draft found?', 6); await move(...await spot(p2, node('Write the email draft'))); await wait(3000); mark('exec-end');

  // 4. The same five again, three times each
  await sheet.bringToFront(); split(); await clear(); await wait(800);
  mark('repeat'); await command('TIMES=3 scripts/send-notice.sh samples/*.json'); await until(() => db('select count(*) from notice_log') === '20'); await wait(3500); mark('repeat-end');
  await second(20); await wait(61000); mark('same'); await move(560, 560); await wait(2600); await tab(drafts, 3); await wait(2600); mark('same-end');

  // 5. Power cut. The database is held still for a moment so the cut lands right after the draft is written.
  await sheet.bringToFront(); await clear(); await second(42);
  mark('six'); await command('scripts/send-notice.sh next-notice.json'); await until(() => db('select count(*) from payment_ledger') === '6'); await wait(1200); mark('six-sent');
  await command('docker compose kill', false); await until(() => db("select attempts from payment_ledger where state='open'") === '1', 20); sh('docker', 'pause', 'postgres');
  await until(async () => (await view('sheet')).length === 7 && (await view('drafts')).length === 5); await wait(1500);
  mark('cut'); key('Return'); await wait(3500); mark('cut-sheet'); await move(150, 520); await wait(3500); await tab(drafts, 3); await wait(3200); mark('cut-end');
  await sheet.bringToFront(); await wait(500);
  mark('up'); await command('docker compose up -d'); await until(() => { try { return sh('curl', '-sf', 'localhost:5678/healthz'); } catch { return false; } }); await wait(2500); mark('up-end');
  await move(150, 620); await until(async () => (await view('sheet'))[6][0] === 'FINISHED'); await wait(300); mark('healed'); await wait(5500); await tab(drafts, 3); await wait(3800); mark('healed-end');

  }

  // 6. What the second run did. LAST_SCENE=1 films only this part, after a finished take.
  full(); await p2.goto('http://localhost:5678/workflow/payNoticeProcess/executions'); await p2.bringToFront(); await wait(3500);
  const last = await execution(p2, l => l.find(e => e.status === 'success' && e.ms > 1000));
  await p2.locator(`a[href*="/executions/${last}"]`).first().evaluate(e => e.scrollIntoView({ block: 'center' })); x('mousemove', 900, 620); await wait(1200);
  mark('second'); await click(...await spot(p2, `a[href*="/executions/${last}"]`)); await wait(2200); mark('second-open');
  await look(p2, 'Draft found?', 6); await move(...await spot(p2, node('Write the email draft'))); await wait(3500); mark('end'); await wait(1500);
  console.log('rows', (await view('sheet')).length - 1, 'drafts', (await view('drafts')).length); process.exit(0);
})().catch(e => { console.error(e); try { sh('docker', 'unpause', 'postgres'); } catch {} process.exit(1); });
