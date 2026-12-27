import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { Hub, type ServerMsg } from '../core/hub.ts';
import * as R from '../core/rules.ts';
import { Content } from '../core/types.ts';
import { loadKingdom } from '../tools/load.ts';

const K = resolve(import.meta.dirname, '../../kingdoms');
const content = new Content(['tune', 'mira'].map((k) => loadKingdom(`${K}/${k}`, k).bundle!));
function world() {
  let t = 1_700_000_000_000, s = 7; const rng = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  const hub = new Hub(content, { now: () => t, rng }), tick = (ms: number) => { t += ms; hub.tick(); };
  const player = (name: string) => {
    const log: ServerMsg[] = [], c = hub.connect((m) => log.push(structuredClone(m))), token = `token-${name}-0000000000`;
    c.message({ t: 'hello', token, name, look: 0 }); const char = hub.save.chars[token];
    const last = <T extends ServerMsg['t']>(k: T) => log.findLast((m) => m.t === k) as Extract<ServerMsg, { t: T }> | undefined;
    /** ย้ายไปยืนข้างวัตถุ (ทดสอบการเดินแยกต่างหาก) */
    const stand = (map: string, name: string, n = 0) => { const m = content.maps.get(map)!, o = m.objects.filter((x) => x.name === name || x.type === name)[n]; const at = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([x, y]) => ({ x: o.x + x, y: o.y + y })).find((q) => R.walkable(m, q.x, q.y))!; Object.assign(char, { map, ...at }); hub.live.get(char.id)!.path = []; return o; };
    return { ...c, char, log, last, stand, token };
  };
  return { hub, tick, player };
}
const slime = (w: ReturnType<typeof world>, p: ReturnType<ReturnType<typeof world>['player']>) => { const o = p.stand('tune:field', 'tune:slime'); p.message({ t: 'use', id: o.id }); w.tick(1000); return p.last('battle')!.battle; };

test('สองคนตีตัวเดียวกันจนชนะ และได้รางวัลแยกกัน', () => {
  const w = world(), a = w.player('a'), b = w.player('b'), id = slime(w, a).id;
  b.stand('tune:field', 'tune:slime'); b.message({ t: 'join', battle: id });
  assert.equal(b.last('battle')!.battle.fighters.filter((f) => f.side === 'party').length, 2);
  for (let i = 0; i < 40 && !a.last('battle-end'); i++) { const bt = w.hub.rooms.get(id)!.b, target = bt.fighters.find((f) => f.side === 'foe' && f.hp > 0)!.id; for (const p of [a, b]) p.message({ t: 'command', round: bt.round, command: { type: 'skill', skill: 'attack', target } }); w.tick(1000); }
  assert.equal(a.last('battle-end')!.result, 'win'); assert.equal(b.last('battle-end')!.result, 'win');
  assert.ok(a.char.exp > 0 && a.char.exp === b.char.exp); assert.deepEqual(a.log.filter((m) => m.t === 'round').map((m) => m.t === 'round' && m.events), b.log.filter((m) => m.t === 'round').map((m) => m.t === 'round' && m.events));
});
test('หลุดกลางคัน: รอบเดินต่อ กลับเข้ามาแล้วยังอยู่ในการต่อสู้เดิม', () => {
  const w = world(), a = w.player('a'), b = w.player('b'), id = slime(w, a).id; b.stand('tune:field', 'tune:slime'); b.message({ t: 'join', battle: id });
  b.close(); const r = w.hub.rooms.get(id)!; const round = r.b.round; a.message({ t: 'command', round, command: { type: 'defend' } }); w.tick(100);
  assert.equal(r.b.round, round + 1, 'ไม่ต้องรอคนที่หลุด');
  const b2 = w.player('b'); assert.equal(b2.last('battle')?.battle.id, id); assert.equal(r.b.fighters.find((f) => f.id === b2.char.id)!.offline, false);
});
test('หมดเวลา 30 วินาที รอบเดินเองและป้องกันให้อัตโนมัติ', () => {
  const w = world(), a = w.player('a'), b = slime(w, a); w.tick(R.ROUND_MS + 100); const e = a.last('round')!.events;
  assert.ok(e.some((x) => x.t === 'hit' && x.target === a.char.id && x.blocked)); assert.equal(a.last('round')!.battle.id, b.id);
});
test('ข้ามอาณาจักรแล้วเลเวล เงิน และของยังอยู่ครบ', () => {
  const w = world(), a = w.player('a'); Object.assign(a.char, { level: 4, gold: 321, bag: { 'tune:wheat': 3, 'tune:copper_card': 1 } }); a.stand('tune:town', 'worldgate'); a.message({ t: 'gate', to: 'mira' });
  assert.equal(a.char.map, 'mira:woods'); assert.deepEqual([a.char.level, a.char.gold, a.char.bag], [4, 321, { 'tune:wheat': 3, 'tune:copper_card': 1 }]);
  const far = w.player('far'); far.char.bag['tune:copper_card'] = 1; far.message({ t: 'gate', to: 'mira' }); assert.equal(far.char.map, 'tune:town', 'ไม่ได้ยืนที่ประตูต้องข้ามไม่ได้');
});
test('ฟาร์ม: เพื่อนรดน้ำให้โตเร็วขึ้นได้ แต่เก็บเกี่ยวแทนไม่ได้', () => {
  const w = world(), a = w.player('a'), b = w.player('b'); a.char.bag['tune:wheat_seed'] = 1; const o = a.stand('tune:town', 'plot'); b.stand('tune:town', 'plot');
  a.message({ t: 'use', id: o.id, seed: 'tune:wheat_seed' }); b.message({ t: 'use', id: o.id }); assert.equal(Object.values(w.hub.save.plots)[0].waters.length, 1);
  w.tick(4.6 * 60_000); b.message({ t: 'use', id: o.id }); assert.equal(b.char.bag['tune:wheat'], undefined);
  a.message({ t: 'use', id: o.id }); assert.ok(a.char.bag['tune:wheat'] > 0, 'โตใน 4.5 นาทีหลังรดน้ำ 1 ครั้ง (ปกติ 5 นาที)');
});
test('โกงไม่ได้: วาร์ป ซื้อโดยเงินไม่พอ ขายของที่ไม่มี ใส่ของเลเวลเกิน', () => {
  const w = world(), a = w.player('a'), from = { x: a.char.x, y: a.char.y }, npc = 'tune:malee';
  const far = content.maps.get('tune:town')!.objects.find((o) => o.type === 'plot')!; a.message({ t: 'go', from: { x: far.x, y: far.y }, to: { x: far.x, y: far.y } }); w.tick(50); a.close(); assert.ok(R.near({ x: a.char.x, y: a.char.y }, from, 1));
  const b = w.player('b'); b.stand('tune:town', npc); b.char.gold = 1; b.message({ t: 'buy', npc, item: 'tune:potion' }); b.message({ t: 'sell', npc, item: 'tune:wheat' }); assert.deepEqual([b.char.gold, b.char.bag], [1, {}]);
  b.char.bag['tune:fire_sword'] = 1; b.message({ t: 'equip', item: 'tune:fire_sword' }); assert.equal(b.char.gear.weapon, undefined);
});
test('เพดาน EXP ต่อวันต่ออาณาจักร', () => { assert.equal(R.dailyExp(5), 1000); });
test('วาร์ปจากแผนที่ย่อ: ไปได้เฉพาะที่เคยเดินถึง ห้ามข้ามประตูที่ต้องมีบัตร ห้องบอส และระหว่างต่อสู้', () => {
  const w = world(), a = w.player('warp'), at = () => a.char.map, go = (to: string) => a.message({ t: 'warp', to });
  assert.deepEqual(a.char.seen, ['tune:town']); go('tune:mine'); assert.equal(at(), 'tune:town'); assert.match(a.last('toast')!.text, /ยังไม่เคยไป/);
  for (const bad of ['tune:nope', '__proto__', null, {}] as any[]) { go(bad); assert.equal(at(), 'tune:town'); }
  const o = a.stand('tune:town', 'portal'); a.message({ t: 'use', id: o.id }); assert.equal(at(), 'tune:field'); assert.deepEqual(a.char.seen, ['tune:town', 'tune:field']);
  go('tune:town'); assert.equal(at(), 'tune:town'); assert.ok(R.walkable(content.maps.get('tune:town')!, a.char.x, a.char.y)); go('tune:field'); assert.equal(at(), 'tune:field');
  a.char.seen!.push('mira:shrine'); go('mira:shrine'); assert.equal(at(), 'tune:field', 'ไม่มีบัตรข้ามไม่ได้'); a.char.bag['tune:copper_card'] = 1; go('mira:shrine'); assert.equal(at(), 'mira:shrine');
  go('tune:field'); assert.equal(at(), 'tune:field'); slime(w, a); go('tune:town'); assert.equal(at(), 'tune:field', 'ต่อสู้อยู่');
  const cold = new Content([loadKingdom(`${K}/wintertime`, 'wintertime').bundle!]), c = { map: 'wintertime:town', bag: {}, seen: [...cold.maps.keys()] };
  assert.equal(R.warpProblem(cold, c, 'wintertime:throne'), 'ต้องเดินไปเอง'); assert.equal(R.warpProblem(cold, c, 'wintertime:dungeon'), null);
});
test('เซฟเก่าที่ยังไม่มีรายการแผนที่ที่เคยไป ใช้ต่อได้', () => {
  const w = world(), a = w.player('old'); a.close(); delete a.char.seen; a.char.map = 'tune:field'; a.char.x = 1; a.char.y = 12; const b = w.player('old'); assert.deepEqual(b.char.seen, ['tune:field']); assert.deepEqual(b.last('me')!.me.seen, ['tune:field']);
});
