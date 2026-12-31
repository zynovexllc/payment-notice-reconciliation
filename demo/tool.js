// Small helper for ../demo.sh: sends notices and reads back the stand-in's sheet and drafts.
const fs = require('fs');
const [what, ...args] = process.argv.slice(2);
const state = async (path = '/') => (await fetch('http://127.0.0.1:8098' + path)).json();

async function post(body, secret = 'demo-only') {
  try {
    const r = await fetch('http://n8n:5678/webhook/payment-notice', { method: 'POST', body,
      headers: { 'content-type': 'application/json', 'x-notice-secret': secret }, signal: AbortSignal.timeout(30000) });
    const text = await r.text();
    let result; try { result = JSON.parse(text).result; } catch { /* not JSON */ }
    return `${r.status} ${result || 'error'}`;
  } catch (e) { return `0 ${e.cause?.code || e.name}`; }
}

const commands = {
  // samples <times>: the five sample notices, each sent <times> times at once
  async samples(times) {
    for (const f of fs.readdirSync('/repo/samples').filter(f => f.endsWith('.json')).sort()) {
      const body = fs.readFileSync('/repo/samples/' + f, 'utf8');
      (await Promise.all(Array.from({ length: +times }, () => post(body)))).forEach(r => console.log(r));
    }
  },
  // paid <number> <name> <amount> [times]: one more successful payment
  async paid(n, name, amount, times = 1) {
    const body = JSON.stringify({ notice_id: 'evt_' + n, type: 'payment.succeeded', payment_id: 'pay_' + n, customer_name: name,
      customer_email: name.toLowerCase().replace(' ', '.') + '@example.com', amount, currency: 'USD' });
    (await Promise.all(Array.from({ length: +times }, () => post(body)))).forEach(r => console.log(r));
  },
  async ready() { process.exit((await post('{}', 'wrong')).startsWith('403') ? 0 : 1); },
  async break(fault) { await state('/break?what=' + fault); },
  async broken() { (await state()).broken.forEach(b => console.log(`${b.service} ${b.how}`)); },
  async unknown() { (await state()).unknown.forEach(u => console.log(u)); },
  // rows [notice]: status | notice | type | email | amount | received | refunded | what is left
  async rows(id) {
    for (const r of (await state()).rows.slice(1)) {
      if (r.some(c => c !== '') && (!id || r[3] === id)) console.log([0, 3, 2, 6, 7, 9, 10, 1].map(i => r[i] ?? '').join('|'));
    }
  },
  // drafts [notice]: to | subject
  async drafts(id) {
    for (const d of (await state()).drafts) if (!id || d.subject.includes(`(ref ${id})`)) console.log(`${d.to}|${d.subject}`);
  },
};
commands[what](...args);
