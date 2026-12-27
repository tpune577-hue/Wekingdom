// ล็อกอินด้วย GitHub: ขอแค่ข้อมูลสาธารณะ ไม่เก็บ access token และจำผู้เล่นด้วยคุกกี้ที่เซ็นไว้
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export type User = { id: number; login: string };
type Opts = { clientId: string; clientSecret: string; secret: string; publicUrl: string; allowed?: string[]; fetch?: typeof fetch; now?: () => number };
const DAYS = 30, SESSION = 'realm_session', STATE = 'realm_state';

export class Auth {
  o: Opts; secure: string; allowed: Set<string>; now: () => number;
  constructor(o: Opts) {
    if (o.secret.length < 32) throw new Error('SESSION_SECRET ต้องยาวอย่างน้อย 32 ตัวอักษร');
    this.o = o; this.now = o.now ?? Date.now; this.secure = o.publicUrl.startsWith('https:') ? '; Secure' : '';
    this.allowed = new Set((o.allowed ?? []).map((x) => x.trim().toLowerCase()).filter(Boolean));
  }
  /** ID ของตัวละครในเซฟ ผูกกับเลขบัญชี GitHub ซึ่งไม่เปลี่ยนแม้เปลี่ยนชื่อผู้ใช้ */
  static token = (u: User) => `github-${String(u.id).padStart(12, '0')}`;

  private sign = (s: string) => createHmac('sha256', this.o.secret).update(s).digest('base64url');
  private cookies(req: IncomingMessage) { return Object.fromEntries((req.headers.cookie ?? '').split(';').map((c) => { const i = c.indexOf('='); return [c.slice(0, i).trim(), c.slice(i + 1).trim()]; })) as Record<string, string | undefined>; }
  private cookie = (name: string, value: string, age: number) => `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${age}${this.secure}`;
  private same(a: string, b: string) { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); }
  private ok = (u: User) => !this.allowed.size || this.allowed.has(u.login.toLowerCase());

  session(u: User) { const body = Buffer.from(JSON.stringify({ id: u.id, login: u.login, exp: this.now() + DAYS * 86_400_000 })).toString('base64url'); return `${body}.${this.sign(body)}`; }
  user(req: IncomingMessage): User | null {
    const [body, sig] = (this.cookies(req)[SESSION] ?? '').split('.');
    if (!body || !sig || !this.same(sig, this.sign(body))) return null;
    const u = JSON.parse(Buffer.from(body, 'base64url').toString()) as User & { exp: number };
    return u.exp > this.now() && this.ok(u) ? { id: u.id, login: u.login } : null;
  }

  /** จัดการ /auth/* คืน true ถ้าตอบไปแล้ว */
  async handle(req: IncomingMessage, res: ServerResponse, url: URL): Promise<boolean> {
    const go = (to: string, cookies: string[] = []) => { res.writeHead(302, { location: to, 'set-cookie': cookies, 'cache-control': 'no-store' }).end(); return true; };
    const fail = (why: string) => go(`/?login=${why}`, [this.cookie(STATE, '', 0)]);
    if (url.pathname === '/auth/login' && req.method === 'GET') {
      const state = randomBytes(24).toString('base64url');
      return go(`https://github.com/login/oauth/authorize?${new URLSearchParams({ client_id: this.o.clientId, redirect_uri: `${this.o.publicUrl}/auth/callback`, state })}`, [this.cookie(STATE, state, 600)]);
    }
    if (url.pathname === '/auth/callback' && req.method === 'GET') {
      const code = url.searchParams.get('code'), want = this.cookies(req)[STATE];
      if (!code || !want || !this.same(url.searchParams.get('state') ?? '', want)) return fail('failed');
      try {
        const f = this.o.fetch ?? fetch, signal = AbortSignal.timeout(10_000);
        const t = await (await f('https://github.com/login/oauth/access_token', { method: 'POST', signal, headers: { accept: 'application/json', 'content-type': 'application/json' }, body: JSON.stringify({ client_id: this.o.clientId, client_secret: this.o.clientSecret, code, redirect_uri: `${this.o.publicUrl}/auth/callback` }) })).json() as { access_token?: string; error?: string };
        if (!t.access_token) throw new Error(t.error ?? 'ไม่ได้ access token');
        const r = await f('https://api.github.com/user', { signal, headers: { authorization: `Bearer ${t.access_token}`, accept: 'application/vnd.github+json', 'user-agent': 'realm-center' } });
        const u = await r.json() as User;
        if (!r.ok || !Number.isSafeInteger(u.id) || typeof u.login !== 'string') throw new Error(`อ่านบัญชีไม่ได้ (${r.status})`);
        if (!this.ok(u)) return fail('denied');
        return go('/', [this.cookie(SESSION, this.session(u), DAYS * 86_400), this.cookie(STATE, '', 0)]);
      } catch (e) { console.error('ล็อกอิน GitHub ไม่สำเร็จ:', (e as Error).message); return fail('failed'); }
    }
    if (url.pathname === '/auth/logout' && req.method === 'POST') { res.writeHead(204, { 'set-cookie': this.cookie(SESSION, '', 0) }).end(); return true; }
    return false;
  }
}
