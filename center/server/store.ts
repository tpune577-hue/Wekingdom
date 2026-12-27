// ที่เก็บเซฟ: ไฟล์ (เล่นในเครื่อง) หรือ Postgres/Supabase (ขึ้นจริง)
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import type { Hub } from '../core/hub.ts';
type Save = Hub['save'];

export interface Store {
  /** ต่อที่เก็บครั้งแรก ผิดพลาดให้ลองใหม่ได้ */
  init(): Promise<void>;
  /** ขอสิทธิ์เขียน ได้แล้วคืนเซฟล่าสุด ยังไม่ได้คืน null; ask = ขอให้ตัวที่ถืออยู่ส่งต่อ */
  claim(ask: boolean): Promise<Save | null>;
  /** บันทึก: ok = ถือต่อ, asked = บันทึกแล้วและมีตัวใหม่รอรับช่วง, lost = สิทธิ์หลุดไปแล้ว ไม่ได้เขียน */
  flush(save: Save, release?: boolean): Promise<'ok' | 'asked' | 'lost'>;
}

export class FileStore implements Store {
  file: string; last = '';
  constructor(dir: string) { mkdirSync(dir, { recursive: true }); this.file = join(dir, 'save.json'); }
  async init() {}
  async claim() { return existsSync(this.file) ? JSON.parse(readFileSync(this.file, 'utf8')) as Save : { chars: {}, plots: {}, gathered: {} }; }
  async flush(save: Save) {
    const s = JSON.stringify(save); if (s === this.last) return 'ok' as const;
    writeFileSync(this.file + '.tmp', s); renameSync(this.file + '.tmp', this.file); this.last = s; return 'ok' as const;
  }
}

const KINDS = ['chars', 'plots', 'gathered'] as const, SEP = '\n';
/** เซิร์ฟเวอร์ที่ไม่ส่งสัญญาณนานเกินนี้ถือว่าตายแล้ว */
export const STALE_SECONDS = 15;

export class PgStore implements Store {
  me = randomUUID(); pool: pg.Pool; known = new Map<string, string>();
  constructor(url: string) {
    const u = new URL(url), local = ['localhost', '127.0.0.1'].includes(u.hostname); u.search = '';
    // ตรวจใบรับรองของ Supabase จริง ไม่ใช่แค่เข้ารหัส
    const ssl = local ? false : { ca: readFileSync(join(import.meta.dirname, 'supabase-ca.crt'), 'utf8') };
    this.pool = new pg.Pool({ connectionString: u.href, ssl, max: 2, connectionTimeoutMillis: 10_000, query_timeout: 10_000, keepAlive: true });
    this.pool.on('error', (e) => console.error('ฐานข้อมูล:', e.message));
  }
  async init() { await this.pool.query(readFileSync(join(import.meta.dirname, 'schema.sql'), 'utf8')); }

  private async tx<T>(run: (c: pg.PoolClient) => Promise<T>): Promise<T> {
    const c = await this.pool.connect(); let bad: Error | undefined;
    try { await c.query('begin'); const r = await run(c); await c.query('commit'); return r; }
    catch (e) { bad = e as Error; throw e; }
    finally { c.release(bad); } // พังกลางทาง: ทิ้ง connection ฐานข้อมูลยกเลิกให้เอง
  }
  claim(ask: boolean) {
    return this.tx(async (c) => {
      const { rows: [s] } = await c.query(`select owner, beat < now() - make_interval(secs => $1) as stale from realm.server where id = 1 for update`, [STALE_SECONDS]);
      if (s.owner && s.owner !== this.me && !s.stale) { if (ask) await c.query('update realm.server set next = $1 where id = 1', [this.me]); return null; }
      await c.query('update realm.server set owner = $1, next = null, beat = now() where id = 1', [this.me]);
      const save: Save = { chars: {}, plots: {}, gathered: {} }; this.known.clear();
      for (const r of (await c.query('select kind, key, data from realm.saves')).rows) { (save[r.kind as keyof Save] as Record<string, unknown>)[r.key] = r.data; this.known.set(r.kind + SEP + r.key, JSON.stringify(r.data)); }
      return save;
    });
  }
  async flush(save: Save, release = false) {
    // เก็บภาพ ณ ตอนนี้ให้ครบก่อน await ตัวแรก แล้วส่งเฉพาะแถวที่เปลี่ยน
    const put: [string, string, string][] = [], seen = new Set<string>();
    for (const kind of KINDS) for (const [key, v] of Object.entries(save[kind])) { const id = kind + SEP + key, s = JSON.stringify(v); seen.add(id); if (this.known.get(id) !== s) put.push([kind, key, s]); }
    const gone = [...this.known.keys()].filter((id) => !seen.has(id)).map((id) => id.split(SEP));
    const r = await this.tx(async (c) => {
      const { rows: [s] } = await c.query('select owner, next from realm.server where id = 1 for update');
      if (s.owner !== this.me) return 'lost' as const;
      if (put.length) await c.query('insert into realm.saves (kind, key, data) select * from unnest($1::text[], $2::text[], $3::jsonb[]) on conflict (kind, key) do update set data = excluded.data, updated_at = now()', [put.map((p) => p[0]), put.map((p) => p[1]), put.map((p) => p[2])]);
      if (gone.length) await c.query('delete from realm.saves s using unnest($1::text[], $2::text[]) as g(kind, key) where s.kind = g.kind and s.key = g.key', [gone.map((g) => g[0]), gone.map((g) => g[1])]);
      await c.query(release ? 'update realm.server set owner = next, next = null, beat = now() where id = 1' : 'update realm.server set beat = now() where id = 1');
      return s.next ? 'asked' as const : 'ok' as const;
    });
    if (r !== 'lost') { for (const [k, key, s] of put) this.known.set(k + SEP + key, s); for (const g of gone) this.known.delete(g.join(SEP)); }
    return r;
  }
}
