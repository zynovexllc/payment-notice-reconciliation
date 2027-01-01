// Real mouse and keyboard for the recording. Chrome is only asked WHERE things are; xdotool does the moving, clicking and typing.
const { execFileSync, execFile } = require('child_process');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const wait = ms => new Promise(r => setTimeout(r, ms));
const x = (...a) => execFileSync('xdotool', a.map(String), { encoding: 'utf8' }).trim();
const run = a => new Promise(r => execFile('xdotool', a.map(String), r));
const where = () => x('getmouselocation').match(/x:(\d+) y:(\d+)/).slice(1).map(Number);

async function move(tx, ty, ms) {
  const [sx, sy] = where(), dist = Math.hypot(tx - sx, ty - sy);
  const steps = Math.max(8, Math.round((ms || 350 + dist * 0.45) / 16)), bend = Math.min(60, dist * 0.08);
  const args = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2, b = Math.sin(Math.PI * e) * bend;
    args.push('mousemove', Math.round(sx + (tx - sx) * e), Math.round(sy + (ty - sy) * e + b), 'sleep', 0.014);
  }
  await run(args);
}
async function click(tx, ty) { await move(tx, ty); await wait(180); x('click', 1); await wait(250); }
async function type(text) { for (const c of text) { await run(['type', '--delay', 0, '--', c]); await wait(28 + Math.random() * 45); } }
const key = k => x('key', k);
async function wheel(button, times, mod) {
  if (mod) x('keydown', mod);
  for (let i = 0; i < times; i++) { x('click', button); await wait(70); }
  if (mod) x('keyup', mod);
}

// Screen position of an element: page position x scale + where the page starts on the screen.
async function spot(page, target) {
  const el = typeof target === 'string' ? page.locator(target).first() : target; await el.waitFor({ timeout: 15000 });
  const b = await el.boundingBox(); if (!b) throw new Error('not visible: ' + target);
  const w = await page.evaluate(() => ({ r: devicePixelRatio, x: screenX, y: screenY, side: outerWidth - innerWidth, top: outerHeight - innerHeight }));
  return [(w.x + w.side / 2 + b.x + b.width / 2) * w.r, (w.y + w.top + b.y + b.height / 2) * w.r].map(Math.round);
}
const connect = async () => (await chromium.connectOverCDP('http://127.0.0.1:9333')).contexts()[0];
module.exports = { wait, x, move, click, type, key, wheel, spot, connect };
