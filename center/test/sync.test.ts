import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { loadKingdom } from '../tools/load.ts';
import { sync } from '../tools/sync.ts';
const K = resolve(import.meta.dirname, '../../kingdoms'), tmp = mkdtempSync(join(tmpdir(), 'realm-')); after(() => rmSync(tmp, { recursive: true, force: true }));
const fresh = (n: string) => { const d = join(tmp, n); cpSync(join(K, 'tune'), d, { recursive: true }); return d; };
const edit = (f: string, fn: (x: any) => void) => { const j = JSON.parse(readFileSync(f, 'utf8')); fn(j); writeFileSync(f, JSON.stringify(j)); };
const bad = (n: string, fn: (d: string) => void) => { const d = fresh(n); fn(d); const r = loadKingdom(d, 'tune'); assert.equal(r.bundle, null, n); assert.ok(r.errors.length); return r.errors.join('\n'); };

test('ตัวตรวจปฏิเสธไฟล์โค้ด ของเกินเพดาน และเควสต์ที่อ้างของไม่มีจริง', () => {
  assert.match(bad('code', (d) => writeFileSync(join(d, 'hack.js'), 'alert(1)')), /hack\.js/);
  assert.match(bad('sword', (d) => edit(join(d, 'items/items.json'), (x) => { x.find((i: any) => i.kind === 'gear').stats.atk = 999; })), /\d/);
  bad('mob', (d) => edit(join(d, 'monsters/monsters.json'), (x) => { x[0].exp = 99999; }));
  bad('quest', (d) => edit(join(d, 'quests/quests.json'), (x) => { x[0].steps[0].item = 'tune:nope'; }));
  assert.match(bad('recipe', (d) => edit(join(d, 'recipes/recipes.json'), (x) => { x[0].count = 9; })), /เกินเพดาน/);
  bad('png', (d) => writeFileSync(join(d, 'images/items.png'), '<svg onload=alert(1)>'));
  bad('json', (d) => writeFileSync(join(d, 'npcs/npcs.json'), '{oops'));
});
test('push เวอร์ชันพัง เกมกลางใช้เวอร์ชันเดิมต่อ แก้แล้วขึ้นเวอร์ชันใหม่ (ผ่าน git จริง)', () => {
  const root = join(tmp, 'center'), repo = fresh('repo'), url = 'https://git.test/tune.git', git = (...a: string[]) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...a], { stdio: 'pipe' });
  execFileSync('mkdir', ['-p', root]); writeFileSync(join(root, 'realm.json'), JSON.stringify({ kingdoms: [{ id: 'tune', repo: url }] }));
  Object.assign(process.env, { GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: `url.file://${repo}.insteadOf`, GIT_CONFIG_VALUE_0: url });
  git('init', '-q'); git('add', '.'); git('commit', '-qm', '1'); const [a] = sync(root, () => {}); assert.ok(a.ok, a.errors.join());
  writeFileSync(join(repo, 'x.js'), ''); git('add', '.'); git('commit', '-qm', '2'); const [b] = sync(root, () => {}); assert.equal(b.ok, false); assert.equal(b.hash, a.hash); assert.ok(existsSync(join(root, 'content/tune/bundle.json')));
  rmSync(join(repo, 'x.js')); edit(join(repo, 'kingdom.json'), (k) => { k.name = 'ชื่อใหม่'; }); git('add', '-A'); git('commit', '-qm', '3'); const [c] = sync(root, () => {}); assert.ok(c.ok); assert.notEqual(c.hash, a.hash);
});
test('new-kingdom ได้อาณาจักรที่ผ่านตัวตรวจทันที ไม่มีด่านเริ่มเกมติดมา', () => {
  const root = join(tmp, 'nk'); for (const d of ['center/tools', 'center/core', 'kingdoms/tune']) cpSync(resolve(K, '..', d), join(root, d), { recursive: true });
  writeFileSync(join(root, 'center/package.json'), '{"type":"module"}'); writeFileSync(join(root, 'center/realm.json'), '{"kingdoms":[]}');
  execFileSync('node', [join(root, 'center/tools/new-kingdom.ts'), 'kaen', 'ทดสอบ'], { stdio: 'pipe' });
  const r = loadKingdom(join(root, 'kingdoms/kaen'), 'kaen'); assert.deepEqual(r.errors, []); assert.equal(r.bundle!.kingdom.pass, undefined); assert.equal(r.bundle!.quests.length, 1);
});
