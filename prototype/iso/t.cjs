const { chromium, devices } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const R = __dirname + '/page', M = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp' };
http.createServer((q, r) => { const f = path.join(R, q.url === '/' ? 'index.html' : q.url.split('?')[0]); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': M[path.extname(f)], 'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:" }); r.end(fs.readFileSync(f)); }).listen(5371);
(async () => {
  const b = await chromium.launch();
  const run = async (n, opt, fn) => { const c = await b.newContext(opt), p = await c.newPage(), err = []; p.on('pageerror', (e) => err.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/fonts\.g/.test(m.text() + m.location().url) && err.push(m.text()));
    try { await p.goto('http://localhost:5371/', { waitUntil: 'domcontentloaded' }); await p.waitForFunction(() => window.GAME, null, { timeout: 25000 }); await fn(p, (k) => p.screenshot({ path: `${__dirname}/s-${n}-${k}.png` })); } catch (e) { err.push('FAIL ' + e.message.slice(0, 200)); }
    console.log(n, JSON.stringify(err)); await c.close(); };
  const put = (p, k, dx = 0, dy = 0) => p.evaluate(([k, dx, dy]) => { const h = GAME.hero, q = h.meta.places[k], c = h.ground.cell([q[0] + dx, q[1] + dy, q[2]], .8); h.p = h.ground.pos(c); h.way = []; }, [k, dx, dy]);
  await Promise.all([
    run('d', { viewport: { width: 1280, height: 760 } }, async (p, shot) => {
      await p.waitForTimeout(1500); await shot('start');
      const a = await p.evaluate(() => [...GAME.hero.p]); await p.keyboard.down('ArrowRight'); await p.waitForTimeout(900); await shot('walk'); await p.keyboard.up('ArrowRight');
      const c = await p.evaluate(() => [...GAME.hero.p]); console.log('moved', Math.hypot(c[0] - a[0], c[1] - a[1]).toFixed(2));
      await put(p, 'inn', 0, -.6); await p.waitForTimeout(1300); await shot('inn');
      await p.click('[data-mood=night]'); await put(p, 'gate', 0, -.3); await p.waitForTimeout(4800); await shot('night');
      console.log('fps', await p.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); (function f() { n++; performance.now() - t < 2000 ? requestAnimationFrame(f) : r(n / 2); })(); }))); }),
    run('p', { ...devices['iPhone 13'] }, async (p, shot) => {
      await p.waitForTimeout(1200); await shot('start');
      const a = await p.evaluate(() => [...GAME.hero.p]); await p.touchscreen.tap(250, 420); await p.waitForTimeout(1500); const c = await p.evaluate(() => [...GAME.hero.p]); console.log('tap moved', Math.hypot(c[0] - a[0], c[1] - a[1]).toFixed(2));
      await put(p, 'bridge'); await p.click('[data-mood=sunset]'); await p.waitForTimeout(4600); await shot('sunset');
      await put(p, 'academy'); await p.click('[data-mood=night]'); await p.waitForTimeout(4600); await shot('night'); }),
  ]);
  await b.close(); process.exit();
})();
