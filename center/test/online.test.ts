// ระบบตอนขึ้นจริง: ล็อกอิน GitHub และเซฟลง Postgres
// ส่วนฐานข้อมูลจะรันเมื่อมี TEST_DATABASE_URL (ฐานข้อมูลเปล่าสำหรับทดสอบเท่านั้น ข้อมูลใน schema realm จะถูกลบ)
import assert from 'node:assert/strict';
import { spawn, type ChildProcess } from 'node:child_process';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { resolve } from 'node:path';
import { after, test } from 'node:test';
import pg from 'pg';
import { WebSocket } from 'ws';
import { Auth } from '../server/auth.ts';
import { PgStore } from '../server/store.ts';

const SECRET = 'x'.repeat(40), DB = process.env.TEST_DATABASE_URL, wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const auth = (o: Partial<ConstructorParameters<typeof Auth>[0]> = {}) => new Auth({ clientId: 'id', clientSecret: 's', secret: SECRET, publicUrl: 'https://game.test', ...o });
const req = (cookie = '', method = 'GET') => ({ headers: { cookie }, method }) as IncomingMessage;
async function call(a: Auth, path: string, cookie = '') {
  const out = { code: 0, location: '', cookies: [] as string[] };
  const res = { writeHead(code: number, h: Record<string, unknown>) { out.code = code; out.location = String(h.location); out.cookies = h['set-cookie'] as string[]; return res; }, end() {} };
  await a.handle(req(cookie), res as unknown as ServerResponse, new URL(path, 'https://game.test')); return out;
}
const github = (async (u: string) => new Response(JSON.stringify(String(u).includes('access_token') ? { access_token: 't' } : { id: 42, login: 'Poon' }))) as unknown as typeof fetch;

test('ล็อกอิน GitHub: ครบขั้นตอนแล้วได้ session และปลอมไม่ได้', async () => {
  const a = auth({ fetch: github }), go = await call(a, '/auth/login'), state = new URL(go.location).searchParams.get('state')!, cookie = go.cookies[0].split(';')[0];
  assert.match(go.cookies[0], /HttpOnly; SameSite=Lax; .*Secure/);
  assert.equal((await call(a, '/auth/callback?code=c&state=wrong', cookie)).location, '/?login=failed');
  assert.equal((await call(a, `/auth/callback?code=c&state=${state}`)).location, '/?login=failed', 'ไม่มีคุกกี้ state');
  const ok = await call(a, `/auth/callback?code=c&state=${state}`, cookie), session = ok.cookies[0].split(';')[0];
  assert.equal(ok.location, '/'); assert.deepEqual(a.user(req(session)), { id: 42, login: 'Poon' });
  assert.equal(auth({ secret: 'y'.repeat(40) }).user(req(session)), null, 'เซ็นด้วยรหัสอื่น');
  const [body, sig] = session.split('=')[1].split('.'), forged = Buffer.from(Buffer.from(body, 'base64url').toString().replace('42', '43')).toString('base64url');
  assert.equal(a.user(req(`realm_session=${forged}.${sig}`)), null); assert.equal(a.user(req('realm_session=junk')), null);
  assert.equal(auth({ now: () => Date.now() + 31 * 86_400_000 }).user(req(session)), null, 'หมดอายุ');
  assert.equal(auth({ allowed: ['someone'] }).user(req(session)), null, 'ถูกถอดจากรายชื่อ'); assert.ok(auth({ allowed: ['poon'] }).user(req(session)));
  assert.equal((await call(auth({ fetch: github, allowed: ['someone'] }), `/auth/callback?code=c&state=${state}`, cookie)).location, '/?login=denied');
});

const procs: ChildProcess[] = []; after(() => { for (const p of procs) p.kill('SIGKILL'); });
function server(port: number) {
  const p = spawn('node', [resolve(import.meta.dirname, '../server/index.ts')], { env: { ...process.env, PORT: String(port), DATABASE_URL: DB, GITHUB_CLIENT_ID: 'id', GITHUB_CLIENT_SECRET: 's', SESSION_SECRET: SECRET, SYNC_MINUTES: '0' } }); procs.push(p);
  let log = ''; p.stdout.on('data', (d) => log += d); p.stderr.on('data', (d) => log += d);
  return { p, log: () => log, until: async (s: string, ms = 25_000) => { for (let t = 0; t < ms; t += 100) { if (log.includes(s)) return; await wait(100); } throw new Error(`รอ "${s}" ไม่เจอ: ${log}`); } };
}
const cookie = (id: number) => `realm_session=${auth().session({ id, login: `u${id}` })}`;
function join(port: number, headers: Record<string, string>, name = 'ปูน') {
  const ws = new WebSocket(`ws://localhost:${port}/ws`, { headers }), msgs: any[] = [];
  const closed = new Promise<number>((ok) => { ws.on('close', ok); ws.on('error', () => ok(-1)); });
  ws.on('open', () => ws.send(JSON.stringify({ t: 'hello', token: 'github-000000000001', name, look: 1 }))); ws.on('message', (d) => msgs.push(JSON.parse(String(d))));
  return { ws, closed, msgs, me: async () => { for (let i = 0; i < 50; i++) { const m = msgs.find((x) => x.t === 'me'); if (m) return m.me; await wait(100); } throw new Error('เข้าเกมไม่ได้'); } };
}
test('Postgres: เซฟ รีสตาร์ต ส่งต่อตอน deploy และกันตัวเก่าเขียนทับ', { skip: !DB && 'ไม่มี TEST_DATABASE_URL', timeout: 90_000 }, async () => {
  const db = new pg.Client(DB); await db.connect(); await db.query('drop schema if exists realm cascade');
  const row = async (id: number) => (await db.query("select data from realm.saves where kind = 'chars' and key = $1", [Auth.token({ id, login: '' })])).rows[0]?.data;
  const a = server(5311); await a.until('พร้อมเล่น');

  assert.equal(await join(5311, {}).closed, 4401, 'ไม่ล็อกอินเข้าไม่ได้');
  assert.equal(await join(5311, { cookie: cookie(7), origin: 'https://evil.test' }).closed, -1, 'เว็บอื่นใช้คุกกี้เราไม่ได้');
  const one = join(5311, { cookie: cookie(7) }, 'ปูน\u0000\ud83d'), id = (await one.me()).id;
  await wait(2600); assert.equal((await row(7)).name, 'ปูน', 'อักขระเสียต้องไม่ทำให้เซฟล้ม'); assert.equal(await row(1), undefined, 'ปลอมเป็นคนอื่นผ่าน token ไม่ได้');

  // deploy: ตัวใหม่ขึ้นมาขณะตัวเก่ายังรันอยู่
  await db.query("update realm.saves set updated_at = updated_at"); const b = server(5312); await b.until('พร้อมเล่น'); await a.until('ส่งต่อเกม');
  assert.equal(await one.closed, 1012); assert.equal(await join(5311, { cookie: cookie(7) }).closed, 1013, 'ตัวเก่าไม่รับคนแล้ว');
  const two = join(5312, { cookie: cookie(7) }); assert.equal((await two.me()).id, id, 'ตัวละครเดิม');

  // เซิร์ฟเวอร์ที่เสียสิทธิ์ไปแล้วเขียนไม่ได้ แม้ถือเซฟเก่าอยู่
  const stale = new PgStore(DB!); assert.equal(await stale.claim(false), null); assert.equal(await stale.flush({ chars: {}, plots: {}, gathered: {} }), 'lost'); assert.ok(await row(7));

  // ปิดปกติ (Render ส่ง SIGTERM) เซฟล่าสุดต้องลงก่อนปิด และตัวถัดไปเริ่มได้ทันที
  join(5312, { cookie: cookie(8) }, 'มะลิ'); await wait(400); b.p.kill('SIGTERM'); await new Promise((ok) => b.p.on('exit', ok)); assert.equal((await row(8)).name, 'มะลิ');
  a.p.kill('SIGTERM'); const s = await stale.claim(false); assert.equal(Object.keys(s!.chars).length, 2);
  // ลบแถว + เขียนซ้ำ
  s!.gathered['p|m#1'] = 5; assert.equal(await stale.flush(s!), 'ok'); delete s!.gathered['p|m#1']; assert.equal(await stale.flush(s!), 'ok'); assert.equal((await db.query("select 1 from realm.saves where kind = 'gathered'")).rowCount, 0);
  // ล่มโดยไม่ได้คืนสิทธิ์: อีกตัวรับช่วงได้เมื่อเงียบเกินกำหนด
  const next = new PgStore(DB!); assert.equal(await next.claim(true), null); await db.query("update realm.server set beat = now() - interval '16 seconds'"); assert.ok(await next.claim(true)); assert.equal(await stale.flush(s!), 'lost');
  await Promise.all([stale.pool.end(), next.pool.end(), db.end()]);
});
