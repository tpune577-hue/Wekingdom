import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';
import { add, catalog, readPng } from '../tools/library.ts';
import { loadKingdom } from '../tools/load.ts';
const ROOT = resolve(import.meta.dirname, '../..'), tmp = mkdtempSync(join(tmpdir(), 'lib-')); after(() => rmSync(tmp, { recursive: true, force: true }));
const mob = (d: string, v: object) => { const f = join(d, 'monsters/monsters.json'), j = JSON.parse(readFileSync(f, 'utf8')); Object.assign(j[0], v); writeFileSync(f, JSON.stringify(j)); };

test('ทุกชิ้นในคลังมีไฟล์จริง และไม่มีตัวละครที่ห้ามแจกต่อ', () => {
  const c = catalog(); assert.ok(c.length > 200); assert.equal(new Set(c.map((a) => a.id)).size, c.length);
  for (const a of c) { for (const f of [a.file, a.icon, a.map]) if (f) assert.ok(existsSync(join(ROOT, 'library', f)), f); assert.doesNotMatch(a.id, /\/(onyx|sky|ruby)$/); }
});
test('หยิบของทุกแบบใส่อาณาจักรแล้วยังผ่านตัวตรวจ', () => {
  const d = join(tmp, 'tune'); cpSync(join(ROOT, 'kingdoms/tune'), d, { recursive: true }); const before = readPng(readFileSync(join(d, 'images/items.png')));
  const icons = ['weapons/winter-oath', 'weapons/briar-song'].map((i) => Number(/"icon": (\d+)/.exec(add(i, d).join())![1])); assert.equal(icons[1], icons[0] + 1);
  const now = readPng(readFileSync(join(d, 'images/items.png'))); assert.ok(now.px.subarray(0, icons[0] >> 3 << 15).equals(before.px.subarray(0, icons[0] >> 3 << 15)), 'ไอคอนเดิมต้องไม่เปลี่ยน');
  for (const a of catalog()) if (/^(tiles|maps|animals|people|monsters)\//.test(a.id)) add(a.id, d);
  mob(d, { sprite: 'fox.png', frame: 96, sound: 'sfx/creatures/goblin', fx: 'fx/attack/fireball' });
  const r = loadKingdom(d, 'tune'); assert.deepEqual(r.errors, []); assert.equal(r.bundle!.maps.length, loadKingdom(join(ROOT, 'kingdoms/tune')).bundle!.maps.length + 4);
  assert.match(readFileSync(join(d, 'CREDITS.md'), 'utf8'), /weapons\/winter-oath.*MIT/);
  assert.match(readFileSync(join(d, 'CREDITS.md'), 'utf8'), /monsters\/polar-bear.*CC-BY-SA/);
  const npc = (v: string) => { const f = join(d, 'npcs/npcs.json'), j = JSON.parse(readFileSync(f, 'utf8')); j[0].sprite = v; writeFileSync(f, JSON.stringify(j)); };
  mob(d, { sprite: 'polar-bear.png', frame: 64, anim: catalog().find((a) => a.id === 'monsters/polar-bear')!.anim }); npc('student.png'); assert.deepEqual(loadKingdom(d, 'tune').errors, []);
  mob(d, { anim: { idle: 6, attack: 30 } }); assert.match(loadKingdom(d, 'tune').errors.join(), /anim รวม 36 เฟรม/); mob(d, { anim: undefined });
  npc('wild.png'); assert.match(loadKingdom(d, 'tune').errors.join(), /ไม่พบภาพ/); npc('student.png');
  mob(d, { sound: 'sfx/nope' }); assert.match(loadKingdom(d, 'tune').errors.join(), /ไม่มีในคลัง/);
  assert.throws(() => add('weapons/nope', d)); assert.throws(() => add('tiles/forest', tmp));
});
