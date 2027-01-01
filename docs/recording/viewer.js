// A small read-only page for the recording: shows the live Google Sheet tab and the live Gmail drafts.
// It never writes. Environment: SHEET_ID, SHEET_TAB, REF (only drafts whose subject contains this text).
// GOOGLE_TOKEN is optional: the recording went through a test gateway that signs requests itself.
const http = require('http'), fs = require('fs'), path = require('path');
const { SHEET_ID, SHEET_TAB, REF = '', GOOGLE_TOKEN } = process.env;
const headers = GOOGLE_TOKEN ? { authorization: `Bearer ${GOOGLE_TOKEN}` } : {};
const gmail = 'https://gmail.googleapis.com/gmail/v1/users/me/drafts';
const known = new Map(), cache = {};

async function get(url) {
  const r = await fetch(url, { headers });
  if (!r.ok) throw new Error(`${r.status} ${url.split('?')[0]}`);
  return r.json();
}
const text = p => p.body?.data ? Buffer.from(p.body.data, 'base64url').toString() : (p.parts || []).map(text).join('');

const read = {
  async sheet() {
    const v = await get(`https://sheets.googleapis.com/v4/spreadsheets/${SHEET_ID}/values/${encodeURIComponent(SHEET_TAB + '!A1:N40')}`);
    return (v.values || []).filter(r => r.some(c => c !== ''));
  },
  async drafts() {
    const list = (await get(`${gmail}?maxResults=50`)).drafts || [];
    for (const { id } of list) {
      if (known.has(id)) continue;
      const m = (await get(`${gmail}/${id}?format=full`)).message;
      const h = n => m.payload.headers.find(x => x.name.toLowerCase() === n)?.value || '';
      known.set(id, { id, at: Number(m.internalDate), to: h('to'), subject: h('subject'), body: text(m.payload).trim() });
    }
    return list.map(d => known.get(d.id)).filter(d => d.subject.includes(REF)).sort((a, b) => b.at - a.at);
  },
};

// Few reads on purpose: Google's per-minute limit is shared with the workflow.
const every = { sheet: 8000, drafts: 5000 };
async function cached(name) {
  const c = cache[name] ??= { at: 0, data: [] };
  if (Date.now() - c.at > every[name]) {
    c.at = Date.now();
    try { c.data = await read[name](); } catch (e) { console.error(e.message); }
  }
  return c.data;
}

http.createServer(async (q, s) => {
  const name = q.url.slice(1);
  if (read[name.replace('.json', '')] && name.endsWith('.json')) {
    s.setHeader('content-type', 'application/json');
    return s.end(JSON.stringify(await cached(name.replace('.json', ''))));
  }
  if (!read[name]) { s.statusCode = 404; return s.end(); }
  s.setHeader('content-type', 'text/html; charset=utf-8');
  s.end(fs.readFileSync(path.join(__dirname, name + '.html')));
}).listen(9000);
