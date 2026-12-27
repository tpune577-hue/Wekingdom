// hub ตัวจริงสำหรับรันในเครื่อง: เสิร์ฟเกม + WebSocket + เซฟลงไฟล์
import { createServer } from 'node:http';
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';
import { WebSocketServer } from 'ws';
import { Content } from '../core/types.ts';
import { Hub } from '../core/hub.ts';

const ROOT = resolve(import.meta.dirname, '..'), PORT = Number(process.env.PORT ?? 5177), DATA = process.env.DATA ?? join(ROOT, 'data');
const TIME_SCALE = Number(process.env.TIME_SCALE ?? (process.argv.includes('--fast') ? 480 : 1)); // 1 = เวลาจริง; --fast = 1 วันเหลือ 3 นาที
const read = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const load = () => new Content(read(join(ROOT, 'content/index.json')).kingdoms.map((k: { id: string }) => read(join(ROOT, 'content', k.id, 'bundle.json'))));

mkdirSync(DATA, { recursive: true });
const file = join(DATA, 'save.json'); let dirty = false;
const flush = () => { if (!dirty) return; dirty = false; writeFileSync(file + '.tmp', JSON.stringify(hub.save)); renameSync(file + '.tmp', file); };
const hub = new Hub(load(), { timeScale: TIME_SCALE, save: existsSync(file) ? read(file) : undefined, onChange: () => { dirty = true; } });
setInterval(() => hub.tick(), 250); setInterval(flush, 2000);
for (const s of ['SIGINT', 'SIGTERM'] as const) process.on(s, () => { flush(); process.exit(0); });

const TYPES: Record<string, string> = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const http = createServer((req, res) => {
  const url = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
  const [base, rel] = url.startsWith('/content/') ? [join(ROOT, 'content'), url.slice(9)] : [join(ROOT, 'dist'), url === '/' ? 'index.html' : url.slice(1)];
  const p = resolve(base, rel);
  if (!p.startsWith(base + sep) || !existsSync(p) || !statSync(p).isFile()) { res.writeHead(404).end('not found'); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(p)] ?? 'application/octet-stream', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff' }).end(readFileSync(p));
});
const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 4096 });
wss.on('connection', (ws) => {
  const c = hub.connect((m) => { if (ws.readyState === ws.OPEN) ws.send(JSON.stringify(m)); if (m.t === 'error' && m.fatal) ws.close(); });
  ws.on('message', (d) => { try { c.message(JSON.parse(String(d))); } catch (e) { console.error('ข้อความผิดรูปแบบ:', (e as Error).message); } });
  ws.on('close', c.close); ws.on('error', () => {});
});
// เนื้อหาอัปเดต → โหลดใหม่ แล้วให้ทุกจอรีเฟรช
let stamp = statSync(join(ROOT, 'content/index.json')).mtimeMs;
setInterval(() => {
  const s = statSync(join(ROOT, 'content/index.json')).mtimeMs; if (s === stamp) return; stamp = s;
  if (hub.rooms.size) { stamp = 0; return; } // รอให้ตีกันจบก่อน
  try { hub.content = load(); for (const ws of wss.clients) ws.close(4000, 'content'); console.log('โหลดเนื้อหาใหม่แล้ว'); } catch (e) { console.error('โหลดเนื้อหาใหม่ไม่ได้:', (e as Error).message); }
}, 2000);
http.listen(PORT, () => console.log(`เปิดเล่นที่ http://localhost:${PORT}\nคนที่สองในเครื่องเดียวกัน http://localhost:${PORT}/?p=2\n${TIME_SCALE === 1 ? 'เวลาฟาร์มตามจริง' : `เวลาฟาร์มเร่ง ${TIME_SCALE} เท่า`}`));
