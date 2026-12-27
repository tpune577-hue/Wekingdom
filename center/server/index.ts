// hub ตัวจริง: เสิร์ฟเกม + WebSocket + เซฟ
// ในเครื่อง: เซฟลงไฟล์ ไม่ต้องล็อกอิน | ขึ้นจริง (มี DATABASE_URL): เซฟลง Postgres และบังคับล็อกอิน GitHub
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, resolve, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { Content } from '../core/types.ts';
import { Hub } from '../core/hub.ts';
import { Auth } from './auth.ts';
import { FileStore, PgStore, type Store } from './store.ts';

const env = process.env, ROOT = resolve(import.meta.dirname, '..'), PORT = Number(env.PORT ?? 5177);
const TIME_SCALE = Number(env.TIME_SCALE ?? (process.argv.includes('--fast') ? 480 : 1)); // 1 = เวลาจริง; --fast = 1 วันเหลือ 3 นาที
const PUBLIC_URL = (env.PUBLIC_URL || env.RENDER_EXTERNAL_URL || `http://localhost:${PORT}`).replace(/\/$/, '');
const online = !!(env.DATABASE_URL || env.RENDER);
if (online) { const missing = ['DATABASE_URL', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET', 'SESSION_SECRET'].filter((k) => !env[k]); if (missing.length) { console.error(`ยังไม่ได้ตั้งค่า ${missing.join(', ')} ดูวิธีใน DEPLOY.md`); process.exit(1); } }
const auth = env.GITHUB_CLIENT_ID ? new Auth({ clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET ?? '', secret: env.SESSION_SECRET ?? '', publicUrl: PUBLIC_URL, allowed: env.ALLOWED_GITHUB?.split(',') }) : null;
const store: Store = env.DATABASE_URL ? new PgStore(env.DATABASE_URL) : new FileStore(env.DATA ?? join(ROOT, 'data'));

const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const load = () => new Content(read(join(ROOT, 'content/index.json')).kingdoms.map((k: { id: string }) => read(join(ROOT, 'content', k.id, 'bundle.json'))));

// ---- เกมและการเซฟ ----
let hub: Hub | null = null, savedAt = 0, healthy = false, stopping = false;
const conns = new Map<WebSocket, () => void>(); // จอที่ต่ออยู่ → ปิดตัวละครของจอนั้น
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
/** หยุดเกม (ทุกคนถูกบันทึกตำแหน่ง) แล้วคืนเซฟสุดท้าย จอจะต่อใหม่เอง */
function halt() { const save = hub!.save; for (const [ws, close] of conns) { close(); ws.close(1012); } conns.clear(); hub = null; return save; }
async function run() {
  let ask = true;
  while (!stopping) {
    try {
      if (!healthy) { await store.init(); healthy = true; }
      const save = await store.claim(ask);
      if (!save) { await wait(1000); continue; }
      if (stopping) { await store.flush(save, true); return; }
      hub = new Hub(load(), { timeScale: TIME_SCALE, save }); console.log(`พร้อมเล่น (${Object.keys(save.chars).length} ตัวละคร)`);
    } catch (e) { console.error('ต่อที่เก็บเซฟไม่ได้ จะลองใหม่:', (e as Error).message); await wait(3000); continue; }
    while (hub && !stopping) {
      await wait(2000); if (stopping || !hub) break;
      try {
        const r = await store.flush(hub.save); savedAt = Date.now(); if (r === 'ok' || stopping) continue;
        const last = halt(); ask = false; // ตัวใหม่มาแทนแล้ว จะกลับมาถือเองก็ต่อเมื่อตัวใหม่เงียบไป
        if (r === 'lost') { console.error('สิทธิ์เขียนเซฟหลุดไปที่เซิร์ฟเวอร์ตัวอื่น'); break; }
        for (let i = 0; i < 5; i++) try { await store.flush(last, true); console.log('ส่งต่อเกมให้เซิร์ฟเวอร์ตัวใหม่แล้ว'); break; } catch (e) { console.error('ส่งต่อไม่สำเร็จ จะลองใหม่:', (e as Error).message); await wait(1000); }
      } catch (e) { console.error('เซฟไม่สำเร็จ จะลองใหม่:', (e as Error).message); }
    }
  }
}
void run();
setInterval(() => hub?.tick(), 250);
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, async () => {
  if (stopping) return; stopping = true;
  if (hub) { const last = halt(); for (let i = 0; i < 3; i++) try { await store.flush(last, true); break; } catch (e) { console.error('เซฟก่อนปิดไม่สำเร็จ:', (e as Error).message); await wait(1000); } }
  process.exit(0);
});

// ---- เว็บ ----
const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.wav': 'audio/wav', '.md': 'text/plain; charset=utf-8' };
const PACKED = new Set(['.png', '.webp', '.wav']);
type Cached = { stamp: number; body: Buffer; gz: Buffer | null; etag: string };
const cache = new Map<string, Cached>();
function file(p: string): Cached {
  const stamp = statSync(p).mtimeMs, old = cache.get(p); if (old?.stamp === stamp) return old;
  const body = readFileSync(p), f = { stamp, body, gz: PACKED.has(extname(p)) ? null : gzipSync(body), etag: `"${createHash('sha1').update(body).digest('base64url')}"` };
  cache.set(p, f); return f;
}
const http = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://x'), path = decodeURIComponent(url.pathname);
    if (path === '/healthz') { res.writeHead(healthy ? 200 : 503, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ ok: healthy, playable: !!hub, characters: hub ? Object.keys(hub.save.chars).length : null, online: conns.size, savedSecondsAgo: savedAt ? Math.round((Date.now() - savedAt) / 1000) : null })); return; }
    if (path === '/auth/me') {
      const u = auth?.user(req), c = u && hub?.save.chars[Auth.token(u)];
      res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }).end(JSON.stringify({ required: !!auth, login: u?.login ?? null, char: c ? { name: c.name, look: c.look } : null })); return;
    }
    if (path === '/library') { res.writeHead(302, { location: '/library/' }).end(); return; }
    if (auth && await auth.handle(req, res, url)) return;
    const [base, rel] = path.startsWith('/content/') ? [join(ROOT, 'content'), path.slice(9)] : path.startsWith('/library/') ? [resolve(ROOT, '../library'), path.slice(9) || 'index.html'] : [join(ROOT, 'dist'), path === '/' ? 'index.html' : path.slice(1)];
    const p = resolve(base, rel);
    if (!p.startsWith(base + sep) || !existsSync(p) || !statSync(p).isFile()) { res.writeHead(404).end('not found'); return; }
    const f = file(p), head: Record<string, string> = { 'cache-control': 'no-cache', etag: f.etag, vary: 'accept-encoding', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY' };
    if (req.headers['if-none-match']?.replace(/^W\//, '') === f.etag) { res.writeHead(304, head).end(); return; }
    const gz = f.gz && /\bgzip\b/.test(String(req.headers['accept-encoding']));
    res.writeHead(200, { ...head, 'content-type': TYPES[extname(p)] ?? 'application/octet-stream', ...(gz ? { 'content-encoding': 'gzip' } : {}) }).end(gz ? f.gz : f.body);
  } catch (e) { if (!res.headersSent) res.writeHead(400); res.end(); if (!(e instanceof URIError)) console.error('คำขอเว็บ:', (e as Error).message); }
});

// ---- WebSocket ----
// หน้าเว็บอื่นเปิดการเชื่อมต่อโดยใช้คุกกี้ของผู้เล่นไม่ได้
const sameSite = (origin: string | undefined, host: string | undefined) => { if (!origin) return true; try { return new URL(origin).host === host; } catch { return false; } };
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 4096, verifyClient: ({ origin, req }: { origin: string; req: { headers: { host?: string } } }) => sameSite(origin, req.headers.host) });
const alive = new WeakSet<WebSocket>();
wss.on('connection', (ws, req) => {
  ws.on('error', () => {});
  const user = auth?.user(req) ?? null;
  if (auth && !user) { ws.close(4401, 'login'); return; }
  if (!hub) { ws.close(1013, 'starting'); return; } // กำลังรับช่วงต่อ จอจะลองใหม่เอง
  const c = hub.connect((m) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); if (m.t === 'error' && m.fatal) ws.close(); });
  conns.set(ws, c.close); alive.add(ws); ws.on('pong', () => alive.add(ws));
  ws.on('message', (d) => {
    if (!conns.has(ws)) return;
    try { const m = JSON.parse(String(d)); if (user && m?.t === 'hello') m.token = Auth.token(user); c.message(m); } catch (e) { console.error('ข้อความผิดรูปแบบ:', (e as Error).message); }
  });
  ws.on('close', () => { if (conns.delete(ws)) c.close(); });
});
setInterval(() => { for (const ws of conns.keys()) { if (!alive.has(ws)) ws.terminate(); else { alive.delete(ws); ws.ping(); } } }, 30_000);

// ---- เนื้อหา ----
// เนื้อหาอัปเดต → โหลดใหม่ แล้วให้ทุกจอรีเฟรช
let stamp = statSync(join(ROOT, 'content/index.json')).mtimeMs;
setInterval(() => {
  if (!hub) return;
  const s = statSync(join(ROOT, 'content/index.json')).mtimeMs; if (s === stamp) return;
  if (hub.rooms.size) return; // รอให้ตีกันจบก่อน
  stamp = s;
  try { hub.content = load(); for (const ws of conns.keys()) ws.close(4000, 'content'); console.log('โหลดเนื้อหาใหม่แล้ว'); } catch (e) { console.error('โหลดเนื้อหาใหม่ไม่ได้:', (e as Error).message); }
}, 2000);
// ขึ้นจริง: ดึงอาณาจักรจาก repo ของเพื่อนเป็นระยะ ทำในโปรเซสแยกให้เกมไม่สะดุด
const every = Number(env.SYNC_MINUTES ?? 0);
if (every > 0) {
  let last = '';
  const pull = () => execFile(process.execPath, [join(ROOT, 'tools/sync.ts')], { timeout: 300_000 }, (e, out) => { const s = e ? `ดึงอาณาจักรไม่สำเร็จ: ${e.message}` : out.trim(); if (s !== last) console.log(s); last = s; });
  pull(); setInterval(pull, every * 60_000);
}
http.listen(PORT, () => console.log(`เปิดเล่นที่ ${PUBLIC_URL}${online ? '' : `\nคนที่สองในเครื่องเดียวกัน ${PUBLIC_URL}/?p=2`}\n${TIME_SCALE === 1 ? 'เวลาฟาร์มตามจริง' : `เวลาฟาร์มเร่ง ${TIME_SCALE} เท่า`}`));
