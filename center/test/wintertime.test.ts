import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { foes, joinBattle, makeFoe, makeHero, resolveRound, type Battle, type Command } from '../core/battle.ts';
import { Hub, type Char, type ServerMsg } from '../core/hub.ts';
import * as R from '../core/rules.ts';
import { Content, type Monster } from '../core/types.ts';
import { loadKingdom } from '../tools/load.ts';

const K = resolve(import.meta.dirname, '../../kingdoms'), W = (s: string) => `wintertime:${s}`;
const content = new Content(['tune', 'mira', 'wintertime'].map((k) => loadKingdom(`${K}/${k}`, k).bundle!));
const dummy = (o: Partial<Monster> = {}): Monster => ({ id: 'x:d', name: 'd', level: 1, hp: 9999, atk: 20, def: 0, spd: 1, exp: 0, gold: 0, sprite: '', frame: 64, ...o });
function fight(m: Monster, count: number, heroes = 1) {
  const b: Battle = { id: 'b', map: '', round: 1, fighters: Array.from({ length: count }, (_, i) => makeFoe(m, `f${i}`, 1)), deadline: 0, ready: [] };
  for (let i = 0; i < heroes; i++) joinBattle(b, makeHero(`h${i}`, 'h', 10, '0', { ...R.baseStats(10), hp: 9999 }, ['frost']));
  return { b, go: (...c: Command[]) => resolveRound(b, new Map(c.map((x, i) => [`h${i}`, x])), new Map([[m.id, m]]), () => 1, () => 0.5) };
}
const frost: Command = { type: 'skill', skill: 'frost' }, hits = (ev: ReturnType<typeof resolveRound>, by: string) => ev.filter((e) => e.t === 'hit' && e.who === by).length;

test('เยือกแข็ง: โดนทุกตัว ข้ามตาหนึ่งครั้ง และสกิลอื่นพัก 3 รอบพอดี', () => {
  const { b, go } = fight(dummy(), 3), cd = () => b.fighters.at(-1)!.cooldowns;
  const ev = go(frost); assert.equal(hits(ev, 'h0'), 3); assert.equal(ev.filter((e) => e.t === 'thaw').length, 3); assert.equal(['f0', 'f1', 'f2'].reduce((n, f) => n + hits(ev, f), 0), 0);
  for (const left of [3, 2, 1, 0]) { for (const k of ['power', 'mend', 'frost'] as const) assert.equal(cd()[k], left, `${k} เหลือ ${left}`); assert.ok(!cd().attack, 'โจมตีปกติใช้ได้ตลอด'); const e = go({ type: 'skill', skill: 'attack', target: 'f0' }); assert.equal(hits(e, 'f0'), 1, 'ละลายแล้วกลับมาตี'); }
});
test('ศัตรูที่เร็วกว่า ตีก่อนในรอบที่โดนแช่ แล้วข้ามตาในรอบถัดไป', () => {
  const { go } = fight(dummy({ spd: 99 }), 1); assert.equal(hits(go(frost), 'f0'), 1); assert.equal(hits(go({ type: 'defend' }), 'f0'), 0); assert.equal(hits(go({ type: 'defend' }), 'f0'), 1);
});
test('บอสละลายแล้วแช่ซ้ำไม่ได้ 3 รอบ แม้ตี้ผลัดกันใช้', () => {
  const { b, go } = fight(dummy({ boss: true }), 1, 4), wait: Command = { type: 'defend' }, acted: number[] = [];
  for (let r = 0; r < 8; r++) { const c = [0, 1, 2, 3].map((i) => (r % 4 === i ? frost : wait)); acted.push(['f0'].reduce((n, f) => n + hits(go(...c), f), 0)); }
  assert.deepEqual(acted, [0, 1, 1, 1, 0, 1, 1, 1]); assert.equal(foes(b).length, 1);
});
test('ตัวตรวจไม่รับสกิลที่ไม่มีให้สอน และ weather ที่ไม่รู้จัก', () => {
  const d = join(mkdtempSync(join(tmpdir(), 'winter-')), 'k'); cpSync(`${K}/wintertime`, d, { recursive: true });
  const q = join(d, 'quests/quests.json'), m = join(d, 'maps/town.tmj');
  writeFileSync(q, readFileSync(q, 'utf8').replace('"skill": "frost"', '"skill": "power"')); writeFileSync(m, readFileSync(m, 'utf8').replace('"value":"snow"', '"value":"meteor"'));
  const e = loadKingdom(d, 'wintertime').errors.join('\n'); assert.match(e, /rewards\.skill "power"/); assert.match(e, /weather "meteor"/);
});
test('เล่น Wintertime จบทุกเควสต์ ทำของได้ทุกสูตร และได้เวทเมื่อสอบผ่านเท่านั้น', () => {
  let t = 1_700_000_000_000, s = 7; const rng = () => ((s = (s * 48271) % 2147483647) / 2147483647), hub = new Hub(content, { now: () => t, rng }), log: ServerMsg[] = [];
  const c = hub.connect((m) => log.push(m)), token = 'token-winter-000000'; c.message({ t: 'hello', token, name: 'w', look: 0 }); const me: Char = hub.save.chars[token];
  const say = (m: Parameters<typeof c.message>[0]) => { t += 1000; c.message(m); hub.tick(); }, map = () => content.maps.get(me.map)!;
  const at = (name: string) => { const o = map().objects.find((x) => (x.name === name || x.props.to === name || x.type === name) && !hub.dead.has(`${me.map}#${x.id}`))!; const p = o.type === 'portal' ? o : R.pathBeside(map(), map().objects.find((x) => x.type === 'spawn')!, o)!.at(-1)!; Object.assign(me, { x: p.x, y: p.y }); hub.live.get(me.id)!.path = []; return o; };
  const use = (n: string) => say({ t: 'use', id: at(n).id }), known = () => hub.skillsOf(me);
  const portal = (to: string) => { use(W(to)); assert.equal(me.map, W(to)); };
  me.bag['tune:copper_card'] = 1; at('worldgate'); say({ t: 'gate', to: 'wintertime' }); assert.equal(me.map, W('town'));
  const accept = (npc: string, q: string) => { use(W(npc)); say({ t: 'accept', quest: W(q) }); assert.ok(me.quests[W(q)], `รับ ${q}`); }, done = (q: string) => assert.ok(me.done.includes(W(q)), `จบ ${q}`);
  const kill = (id: string, n: number) => { for (let k = 0; k < n;) { t += R.RESPAWN_MS; hub.tick(); me.level = 30; use(W(id)); const room = [...hub.rooms.values()][0], all = foes(room.b).length; if (id === 'king') room.b.fighters.at(-1)!.atk = 400; /* บอสตั้งใจให้ไปหลายคน เทสต์นี้ดูเส้นทางเควสต์ ไม่ใช่ความยาก */ let tried = known().length > 0;
    for (let i = 0; i < 60 && hub.rooms.size; i++) { const target = foes(room.b).find((f) => f.hp > 0)!.id; const r = room.b.round; if (!tried) { say({ t: 'command', round: r, command: { type: 'skill', skill: 'frost', target } }); assert.equal(room.cmds.size, 0, 'ยังไม่เรียน ใช้ไม่ได้'); assert.equal(room.b.round, r); tried = true; } say({ t: 'command', round: r, command: { type: 'skill', skill: 'attack', target } }); }
    assert.equal(log.findLast((m) => m.t === 'battle-end')?.result, 'win', id); k += all; } };
  accept('oon', 'provisions'); accept('sila', 'patrol'); accept('heman', 'coat'); portal('academy'); accept('hima', 'ice_class'); me.bag[W('ice_shard')] = 5; use(W('hima')); done('ice_class'); accept('hima', 'ice_exam'); assert.deepEqual(known(), []);
  portal('town'); portal('hunt'); kill('wolf', 8); kill('elk', 4); kill('ice_slime', 5); kill('bear', 1); assert.deepEqual(known(), []); Object.assign(me.bag, { [W('pelt')]: 9, [W('meat')]: 20 });
  portal('town'); use(W('sila')); done('patrol'); const craft = (r: string) => { const x = content.recipes.get(W(r))!; for (const [i, n] of Object.entries(x.inputs)) me.bag[i] = Math.max(me.bag[i] ?? 0, n); const had = me.bag[x.output] ?? 0, o = at(x.station); say({ t: 'craft', station: o.id, recipe: x.id }); assert.equal(me.bag[x.output], had + 1, r); };
  craft('cook_roast'); craft('cook_roast'); use(W('sila')); done('provisions'); accept('oon', 'cabbage'); const plot = at('plot'); say({ t: 'use', id: plot.id, seed: W('cabbage_seed') }); t += 20 * 60_000; say({ t: 'use', id: plot.id }); use(W('oon')); done('cabbage');
  craft('make_coat'); use(W('heman')); done('coat'); for (const r of content.recipes.keys()) if (r.startsWith('wintertime:')) craft(r.slice(11));
  portal('academy'); use(W('hima')); done('ice_exam'); assert.deepEqual(known(), ['frost']); portal('town'); accept('win', 'dungeon'); portal('dungeon'); kill('guard', 6); portal('town'); use(W('win')); done('dungeon'); accept('win', 'king'); portal('dungeon'); portal('throne');
  me.gear.weapon = W('king_blade'); kill('king', 1); portal('dungeon'); portal('town'); use(W('win')); done('king'); assert.equal(me.done.length, 8);
  at('worldgate'); say({ t: 'gate', to: 'tune' }); assert.equal(me.map, 'tune:town');
});
test('บอสสลับท่าตามรอบ ท่าเดือดดาลใช้ได้หลังโกรธ และแรงเท่าเดิม', () => {
  const king = loadKingdom(resolve(import.meta.dirname, '../../kingdoms/wintertime'), 'wintertime').bundle!.monsters.find((m) => m.id === 'wintertime:king')!, run = (m: typeof king, rage: boolean) => {
    const foe = makeFoe(m, 'foe1', 1), b: Battle = { id: 'x', map: '', round: 1, deadline: 0, ready: [], fighters: [foe, makeHero('h', 'h', 20, '0', { hp: 9999, atk: 1, def: 1, spd: 1 })] }; foe.rage = rage; if (rage) foe.phasesDone = 2;
    return [1, 2, 3].flatMap(() => resolveRound(b, new Map(), new Map([[m.id, m]]), () => 0, () => 0.5)).filter((e) => (e.t === 'act' || e.t === 'hit') && e.who === 'foe1');
  };
  const labels = (rage: boolean) => new Set(run(king, rage).flatMap((e) => (e.t === 'act' ? [e.label] : []))), dmg = (m: typeof king) => run(m, true).flatMap((e) => (e.t === 'hit' ? [e.amount] : []));
  assert.deepEqual([...labels(false)].sort(), ['ลมหายใจเหมันต์', 'แท่งน้ำแข็งถล่ม'].sort()); assert.equal(labels(true).size, 3); assert.deepEqual(dmg(king), dmg({ ...king, moves: undefined }));
});
test('ตัวตรวจไม่รับท่ามอนสเตอร์ที่ผิดรูปแบบ', () => {
  const d = join(mkdtempSync(join(tmpdir(), 'winter-')), 'k'); cpSync(`${K}/wintertime`, d, { recursive: true }); const f = join(d, 'monsters/monsters.json'), j = JSON.parse(readFileSync(f, 'utf8')), err = (moves: unknown) => { j[0].moves = moves; writeFileSync(f, JSON.stringify(j)); return loadKingdom(d, 'wintertime').errors.join('\n'); };
  assert.equal(err([{ name: 'พ่น', fx: 'fx/ice/frost-breath' }]), ''); assert.match(err([{ name: 'พ่น', fx: 'fx/ice/nope' }]), /ไม่มีในคลัง/); assert.match(err([{ name: '' }]), /ต้องมี name/); assert.match(err([{ name: 'ก', rage: 1 }]), /rage/); for (const bad of ['x', {}, [null], null]) assert.match(err(bad), /moves/);
});
