import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { test } from 'node:test';
import { Hub, type ServerMsg } from '../core/hub.ts';
import { Content } from '../core/types.ts';
import * as R from '../core/rules.ts';
import { loadKingdom } from '../tools/load.ts';
const K = resolve(import.meta.dirname, '../../kingdoms'), content = new Content(['tune', 'mira'].map((k) => loadKingdom(`${K}/${k}`, k).bundle!));
const GROW = 5 * 60_000;

test('ด่านเริ่มเกม 5 ขั้น ทำครบแล้วประตูจึงเปิด', () => {
  let t = 1_800_000_000_000; const log: ServerMsg[] = [], hub = new Hub(content, { now: () => t, rng: () => 0.5 }), c = hub.connect((m) => log.push(structuredClone(m))), token = 'token-starter-00000000';
  c.message({ t: 'hello', token, name: 'ก', look: 0 }); const me = hub.save.chars[token];
  const at = (map: string, name: string, n = 0) => { const m = content.maps.get(map)!, o = m.objects.filter((x) => x.name === name || x.type === name)[n]; Object.assign(me, { map, ...[[0, 1], [0, -1], [1, 0], [-1, 0]].map(([x, y]) => ({ x: o.x + x, y: o.y + y })).find((q) => R.walkable(m, q.x, q.y))! }); hub.live.get(me.id)!.path = []; t += 1000; return o; };
  const talk = (n: string) => c.message({ t: 'use', id: at('tune:town', n).id }), take = (n: string, q: string) => { talk(n); c.message({ t: 'accept', quest: `tune:${q}` }); };
  const gate = () => { at('tune:town', 'worldgate'); c.message({ t: 'gate', to: 'mira' }); return me.map; };
  const craft = (station: string, recipe: string) => { const o = at('tune:town', station); c.message({ t: 'craft', station: o.id, recipe }); };

  assert.equal(gate(), 'tune:town', 'ไม่มีบัตร ข้ามไม่ได้');
  take('tune:elder', 'copper_card'); assert.equal(me.quests['tune:copper_card'], undefined, 'ยังทำไม่ครบ รับเควสต์บัตรไม่ได้');
  me.bag['tune:copper_bar'] = 2; craft('workbench', 'tune:make_card'); assert.equal(me.bag['tune:copper_card'], undefined, 'มีแท่งก็ยังทำบัตรก่อนเวลาไม่ได้'); delete me.bag['tune:copper_bar'];
  // 1 ถั่วงอก
  take('tune:somchai', 'sprout'); at('tune:town', 'tune:malee'); c.message({ t: 'buy', npc: 'tune:malee', item: 'tune:bean_seed' }); const plot = at('tune:town', 'plot'); c.message({ t: 'use', id: plot.id, seed: 'tune:bean_seed' }); const planted = t;
  // 2 สไลม์ (ให้การต่อสู้จบเร็วด้วยเลเวลสูง)
  take('tune:somchai', 'slime_hunt'); me.level = 20;
  for (let i = 0; i < 9 && me.quests['tune:slime_hunt'].step === 0; i++) { const o = at('tune:field', 'tune:slime'); c.message({ t: 'use', id: o.id }); const room = [...hub.rooms.values()][0]; assert.ok(room); for (let r = 0; r < 20 && hub.rooms.size; r++) { const target = room.b.fighters.find((f) => f.side === 'foe' && f.hp > 0)?.id; c.message({ t: 'command', round: room.b.round, command: { type: 'skill', skill: 'attack', target } }); t += 6000; hub.tick(); } t += 30_000; hub.tick(); }
  assert.equal(me.quests['tune:slime_hunt'].step, 1); talk('tune:somchai');
  // 3–4 แร่และแท่ง
  take('tune:krit', 'mine_copper'); for (let i = 0; i < 6; i++) c.message({ t: 'use', id: at('tune:mine', 'gather', i).id });
  assert.equal(me.bag['tune:copper_ore'], 6); c.message({ t: 'use', id: at('tune:mine', 'gather', 0).id }); assert.equal(me.bag['tune:copper_ore'], 6, 'จุดเดิมต้องรอ');
  talk('tune:krit'); c.message({ t: 'accept', quest: 'tune:smelt_copper' }); craft('furnace', 'tune:smelt_copper'); craft('furnace', 'tune:smelt_copper'); craft('furnace', 'tune:smelt_copper'); assert.equal(me.bag['tune:copper_bar'], 2, 'แร่ 6 ได้ 2 แท่ง ไม่เกินนั้น'); talk('tune:krit');
  // รอถั่วโตครบ 5 นาที
  t = planted + GROW - 60_000; at('tune:town', 'plot'); c.message({ t: 'use', id: plot.id }); assert.equal(me.bag['tune:bean_sprout'], undefined, 'ยังไม่ครบเวลา เก็บไม่ได้');
  t = planted + GROW + 1000; at('tune:town', 'plot'); c.message({ t: 'use', id: plot.id }); assert.equal(me.bag['tune:bean_sprout'], 2); talk('tune:somchai');
  // 5 บัตร
  take('tune:elder', 'copper_card'); craft('workbench', 'tune:make_card'); assert.equal(me.bag['tune:copper_card'], 1); talk('tune:elder');
  at('tune:town', 'tune:malee'); c.message({ t: 'sell', npc: 'tune:malee', item: 'tune:copper_card' }); assert.equal(me.bag['tune:copper_card'], 1, 'บัตรขายทิ้งไม่ได้');
  assert.equal(gate(), 'mira:woods'); assert.equal(me.done.length, 5);
});
test('สองคนขุดจุดเดียวกันได้ทั้งคู่', () => {
  const hub = new Hub(content, { now: () => 1e12 }), o = content.maps.get('tune:mine')!.objects.find((x) => x.type === 'gather')!;
  for (const n of ['a', 'b']) { const tk = `token-${n}-0000000000000`, c = hub.connect(() => {}); c.message({ t: 'hello', token: tk, name: n, look: 0 }); Object.assign(hub.save.chars[tk], { map: 'tune:mine', x: o.x, y: o.y + 1 }); c.message({ t: 'use', id: o.id }); assert.equal(hub.save.chars[tk].bag['tune:copper_ore'], 1); }
});
