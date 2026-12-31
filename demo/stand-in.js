// A local stand-in for the few Google Sheets and Gmail calls the workflows make.
// It keeps everything in memory and can break a chosen call on purpose:
//   reject      answer "service unavailable" and save nothing
//   lost_reply  save the change, then cut the connection before answering
//   hang        save the change, then never answer
const https = require('https'), http = require('http'), fs = require('fs');

const rows = [fs.readFileSync('/repo/samples/sheet-header.csv', 'utf8').trim().split(',')];
const drafts = [];
const broken = [];            // every call that was broken on purpose
const unknown = [];           // calls this stand-in does not understand; must stay empty
const writes = {};            // writes per service since the last "break"
let fault = null;             // { service, nth, how }

const column = letters => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;

function writeCells(range, values) {
  const [, letters, first] = /!([A-Z]*)(\d+)/.exec(range);
  const left = letters ? column(letters) : 0;
  values.forEach((cells, i) => {
    const y = Number(first) - 1 + i;
    while (rows.length <= y) rows.push([]);
    cells.forEach((value, j) => {
      while (rows[y].length <= left + j) rows[y].push('');
      if (value !== null) rows[y][left + j] = value;
    });
  });
}

function readCells(path) {
  const m = /!([A-Z]+)(\d*):([A-Z]+)(\d*)$/.exec(path);
  let part = rows;
  if (m) part = rows.slice(m[2] ? m[2] - 1 : 0, m[4] ? Number(m[4]) : undefined)
    .map(r => r.slice(column(m[1]), column(m[3]) + 1));
  part = part.map(r => { r = [...r]; while (r.length && r.at(-1) === '') r.pop(); return r; });
  while (part.length && !part.at(-1).length) part.pop();
  return { range: path, majorDimension: 'ROWS', values: part };
}

const decode = text => text
  .replace(/=\?UTF-8\?B\?(.*?)\?=/gi, (_, b) => Buffer.from(b, 'base64').toString())
  .replace(/=\?UTF-8\?Q\?(.*?)\?=/gi, (_, q) => q.replace(/_/g, ' ')
    .replace(/=([0-9A-F]{2})/g, (_, h) => String.fromCharCode(parseInt(h, 16))));

function saveDraft(body) {
  const head = Buffer.from(body.message.raw, 'base64url').toString().split(/\r?\n\r?\n/)[0].replace(/\r?\n[ \t]+/g, ' ');
  const header = name => (new RegExp(`^${name}: *(.*)$`, 'im').exec(head) || [])[1] || '';
  const id = 'draft-' + (drafts.length + 1);
  drafts.push({ id, to: header('To').replace(/[<>]/g, '').trim(), subject: decode(header('Subject')).trim() });
  return { id, message: { id: 'message-' + id } };
}

function findDrafts(query) {
  const wanted = (query || '').replace(/"/g, '');
  const found = drafts.filter(d => d.subject.split(/\W+/).includes(wanted));
  return found.length ? { drafts: found.map(d => ({ id: d.id })) } : { resultSizeEstimate: 0 };
}

// Returns { write, run } for a known call, or null.
function route(method, service, url, body) {
  const path = decodeURIComponent(url.pathname);
  if (service === 'gmail') {
    if (!path.endsWith('/drafts')) return null;
    if (method === 'GET') return { run: () => findDrafts(url.searchParams.get('q')) };
    return method === 'POST' ? { write: true, run: () => saveDraft(body) } : null;
  }
  if (method === 'GET' && /\/spreadsheets\/[^/]+$/.test(path)) return { run: () => ({ sheets: [{ properties: {
    sheetId: 1, title: 'Reconciliation', index: 0, gridProperties: { rowCount: 1000, columnCount: 26 } } }] }) };
  if (method === 'GET' && path.includes('/values/')) return { run: () => readCells(path) };
  if (method === 'PUT') return { write: true, run: () => {
    writeCells(body.range, body.values); return { updatedRows: body.values.length }; } };
  if (method === 'POST' && path.endsWith('/values:batchUpdate')) return { write: true, run: () => {
    body.data.forEach(d => writeCells(d.range, d.values)); return { responses: [] }; } };
  if (method === 'POST' && path.endsWith(':batchUpdate')) return { write: true, run: () => ({ replies: [{}] }) };
  return null;
}

const keys = { key: fs.readFileSync('/work/server.key'), cert: fs.readFileSync('/work/server.crt') };
https.createServer(keys, (req, res) => {
  let text = '';
  req.on('data', d => { text += d; });
  req.on('end', () => {
    const service = req.headers.host.startsWith('sheets') ? 'google_sheets' : 'gmail';
    const url = new URL(req.url, 'https://' + req.headers.host);
    const answer = (code, body) => {
      res.writeHead(code, { 'content-type': 'application/json' });
      res.end(JSON.stringify(body));
    };
    const call = route(req.method, service, url, text ? JSON.parse(text) : {});
    if (!call) { unknown.push(`${req.method} ${url.pathname}`); answer(501, {}); return; }
    if (call.write) {
      writes[service] = (writes[service] || 0) + 1;
      if (fault && fault.service === service && fault.nth === writes[service]) {
        const { how } = fault;
        if (how !== 'reject') call.run();
        broken.push({ service, how });
        if (how === 'reject') answer(503, { error: { code: 503, message: 'The service is currently unavailable.' } });
        if (how === 'lost_reply') req.socket.destroy();
        return;
      }
    }
    setTimeout(() => answer(200, call.run()), 100);
  });
}).listen(443);

// Used by tool.js only, inside this container.
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/break') {
    const [service, nth, how] = url.searchParams.get('what').split(':');
    fault = { service, nth: Number(nth), how };
    Object.keys(writes).forEach(key => delete writes[key]);
  }
  res.end(JSON.stringify({ rows, drafts, broken, unknown }));
}).listen(8098, '127.0.0.1');
