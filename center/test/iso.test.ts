import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { after, test } from 'node:test';
import * as R from '../core/rules.ts';
import type { GameMap } from '../core/types.ts';
import { loadKingdom } from '../tools/load.ts';
const K = resolve(import.meta.dirname, '../../kingdoms'), tmp = mkdtempSync(join(tmpdir(), 'iso-')); after(() => rmSync(tmp, { recursive: true, force: true }));
const grid = (...rows: string[]) => ({ w: rows[0].length, h: rows.length, blocked: rows.flatMap((r) => [...r].map((c) => (c === '#' ? 1 : 0))) }) as unknown as GameMap;

test('เดิน 8 ทิศ: ทแยงได้ แต่ไม่ลอดมุมสิ่งกีดขวาง และเลือกทางสั้นจริง', () => {
  const open = grid('.....', '.....', '.....'); assert.deepEqual(R.findPath(open, { x: 0, y: 0 }, { x: 2, y: 2 }), [{ x: 1, y: 1 }, { x: 2, y: 2 }]);
  assert.equal(R.findPath(open, { x: 0, y: 0 }, { x: 4, y: 1 })!.length, 4);
  const corner = grid('.#', '..'); assert.deepEqual(R.findPath(corner, { x: 0, y: 0 }, { x: 1, y: 1 }), [{ x: 0, y: 1 }, { x: 1, y: 1 }]);
  assert.equal(R.findPath(grid('.#', '#.'), { x: 0, y: 0 }, { x: 1, y: 1 }), null);
  const p = [{ x: 1, y: 1 }, { x: 2, y: 1 }], at = (d: number) => R.along({ x: 0, y: 0 }, p, d); // ก้าวทแยงใช้เวลา 1.41 ช่อง
  assert.deepEqual([at(0.6), at(0.8), at(1.8), at(2), at(9)], [{ x: 0, y: 0 }, p[0], p[0], p[1], p[1]]); assert.ok(Math.abs(R.pathLen({ x: 0, y: 0 }, p) - 2.414) < 0.001);
});
test('ทุกแผนที่ของทั้งสามอาณาจักรมีฉากมุมเฉียงที่ตรงกับแผนที่', () => {
  for (const k of ['tune', 'mira', 'wintertime']) { const r = loadKingdom(join(K, k), k); assert.deepEqual([r.errors, r.warnings], [[], []]); for (const m of r.bundle!.maps) assert.ok(m.iso, m.id); }
});
test('ฉากไม่ครบหรือปลอมไม่ผ่าน ส่วนฉากที่เก่ากว่าแผนที่แค่เตือนแล้วไม่ใช้', () => {
  let n = 0; const run = (fn: (d: string) => void) => { const d = join(tmp, `w${n++}`); cpSync(join(K, 'wintertime'), d, { recursive: true }); fn(d); return loadKingdom(d, 'wintertime'); };
  const bad = (re: RegExp, fn: (d: string) => void) => { const r = run(fn); assert.equal(r.bundle, null); assert.match(r.errors.join('\n'), re); };
  bad(/still_night\.webp/, (d) => rmSync(join(d, 'iso/town/still_night.webp')));
  bad(/WebP/, (d) => writeFileSync(join(d, 'iso/town/still_night.webp'), '<svg>'));
  bad(/x\.js/, (d) => writeFileSync(join(d, 'iso/town/x.js'), ''));
  bad(/scene\.json/, (d) => { const f = join(d, 'iso/town/scene.json'), s = JSON.parse(readFileSync(f, 'utf8')); s.tracks.find((t: any) => t.t === 'sea').bits = 'https://example.com/a.png'; writeFileSync(f, JSON.stringify(s)); });
  const r = run((d) => { const f = join(d, 'maps/town.tmj'), t = JSON.parse(readFileSync(f, 'utf8')); t.layers[0].data[0]++; writeFileSync(f, JSON.stringify(t)); });
  assert.deepEqual(r.errors, []); assert.match(r.warnings.join('\n'), /iso\/town/); assert.ok(!r.bundle!.maps.find((m) => m.id === 'wintertime:town')!.iso);
});
