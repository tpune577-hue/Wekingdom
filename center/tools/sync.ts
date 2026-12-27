// ดึงอาณาจักรจาก repo ที่ลงทะเบียนใน realm.json → ตรวจ → วางใน content/
// อาณาจักรที่ไม่ผ่านจะใช้เวอร์ชันล่าสุดที่เคยผ่านต่อไป
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { Content, type Bundle } from '../core/types.ts';
import { crossCheck, loadKingdom } from './load.ts';

const ROOT = resolve(import.meta.dirname, '..');
type Entry = { id: string; repo: string; branch?: string };
type Status = { id: string; hash: string; ok: boolean; errors: string[]; warnings: string[] };

export function sync(root = ROOT, log = console.log): Status[] {
  const reg: Entry[] = JSON.parse(readFileSync(join(root, 'realm.json'), 'utf8')).kingdoms;
  const content = join(root, 'content'), cache = join(root, '.cache'); mkdirSync(content, { recursive: true });
  const out: Status[] = [];
  for (const k of reg) {
    const live = join(content, k.id, 'bundle.json');
    const old: Bundle | null = existsSync(live) ? JSON.parse(readFileSync(live, 'utf8')) : null;
    let errors: string[] = [], warnings: string[] = [], hash = old?.hash ?? '';
    try {
      const dir = /^https:\/\//.test(k.repo) ? pull(k, cache) : resolve(root, k.repo);
      const r = loadKingdom(dir, k.id); errors = r.errors; warnings = r.warnings;
      if (r.bundle && r.bundle.hash !== old?.hash) {
        const tmp = join(content, `.${k.id}.tmp`); rmSync(tmp, { recursive: true, force: true });
        for (const f of [...r.bundle.images, ...(r.bundle.scenes ?? [])]) { mkdirSync(dirname(join(tmp, f)), { recursive: true }); cpSync(join(dir, f), join(tmp, f)); }
        writeFileSync(join(tmp, 'bundle.json'), JSON.stringify(r.bundle));
        rmSync(join(content, k.id), { recursive: true, force: true }); renameSync(tmp, join(content, k.id));
        hash = r.bundle.hash;
      }
    } catch (e) { errors = [`ดึง repo ไม่ได้: ${(e as Error).message.split('\n')[0]}`]; }
    out.push({ id: k.id, hash, ok: !errors.length, errors, warnings });
  }
  const live = out.filter((s) => s.hash);
  const bundles: Bundle[] = live.map((s) => JSON.parse(readFileSync(join(content, s.id, 'bundle.json'), 'utf8')));
  const all = new Content(bundles);
  for (const b of bundles) for (const m of crossCheck(b, all)) if (m.other) out.find((s) => s.id === b.kingdom.id)!.warnings.push(`${m.text} (อยู่คนละอาณาจักร)`);
  const index = JSON.stringify({ kingdoms: live.map((s) => ({ id: s.id, hash: s.hash })) });
  const at = join(content, 'index.json');
  if (!existsSync(at) || readFileSync(at, 'utf8') !== index) writeFileSync(at, index);
  for (const s of out) {
    log(`${s.ok ? '✓' : '✗'} ${s.id} ${s.ok ? s.hash : s.hash ? `ไม่ผ่าน ใช้เวอร์ชันเดิม ${s.hash}` : 'ไม่ผ่าน และยังไม่เคยมีเวอร์ชันที่ใช้ได้'}`);
    for (const e of s.errors) log(`    ✗ ${e}`);
    for (const w of s.warnings) log(`    ⚠ ${w}`);
  }
  return out;
}
function pull(k: Entry, cache: string) {
  const dir = join(cache, k.id), git = (...a: string[]) => execFileSync('git', a, { stdio: 'pipe', timeout: 60_000, env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } });
  const ref = k.branch ?? 'HEAD';
  if (ref.startsWith('-')) throw new Error('ชื่อ branch ไม่ถูกต้อง');
  if (!existsSync(join(dir, '.git'))) { mkdirSync(dir, { recursive: true }); git('init', '-q', dir); }
  git('-C', dir, 'fetch', '-q', '--depth', '1', '--', k.repo, ref);
  git('-C', dir, 'checkout', '-q', '-f', 'FETCH_HEAD'); git('-C', dir, 'clean', '-fdq');
  return dir;
}
if (process.argv[1] === import.meta.filename) {
  sync();
  if (process.argv.includes('--watch')) {
    console.log('กำลังเฝ้าดูการเปลี่ยนแปลงทุก 2 วินาที');
    let last = '';
    setInterval(() => { const lines: string[] = []; sync(ROOT, (l: string) => lines.push(l)); const s = lines.join('\n'); if (last && s !== last) console.log(s); last = s; }, 2000);
  }
}
