// hub: ผู้ตัดสินเพียงคนเดียวของเกม ไม่ผูกกับ WebSocket จึงรันบน server หรือในหน้าเว็บสาธิตก็ได้
import { Content, kingdomOf, type GameMap, type MapObject, type Point, type Quest, type Recipe, type Step } from './types.ts';
import * as R from './rules.ts';
import { canUse, foes, joinBattle, makeFoe, makeHero, party, resolveRound, standing, type Battle, type BattleEvent, type Command } from './battle.ts';

export type Char = {
  id: string; name: string; look: number; level: number; exp: number; gold: number;
  bag: Record<string, number>; gear: Partial<Record<'weapon' | 'armor' | 'charm', string>>;
  quests: Record<string, { step: number; n: number }>; done: string[];
  map: string; x: number; y: number; daily: { day: string; k: Record<string, { exp: number; gold: number }> };
  /** แผนที่ที่เคยไป วาร์ปกลับได้ */
  seen?: string[];
};
export type Plot = { seed: string; owner: string; ownerName: string; at: number; waters: string[] };
export type Save = { chars: Record<string, Char>; plots: Record<string, Plot>; gathered: Record<string, number> };
export type PlayerView = { id: string; name: string; look: number; level: number; x: number; y: number; to: Point | null; battle: string | null };
export type QuestView = { id: string; name: string; text: string; description: string; state: 'offer' | 'active' };
/** เหตุการณ์ที่จอเล่นเสียงให้ */
export type Cue = 'level' | 'done' | 'quest' | 'craft' | 'gather' | 'water';
export type ServerMsg =
  | { t: 'error'; text: string; fatal?: boolean }
  | { t: 'welcome'; id: string; timeScale: number; now: number }
  | { t: 'map'; map: string; x: number; y: number; players: PlayerView[]; plots: Record<string, Plot>; gathered: Record<string, number>; gone: number[]; battles: BattleMark[]; now: number }
  | { t: 'join'; p: PlayerView } | { t: 'leave'; id: string }
  | { t: 'walk'; id: string; from: Point; to: Point }
  | { t: 'place'; x: number; y: number }
  | { t: 'state'; id: string; level: number; battle: string | null }
  | { t: 'me'; me: Char; stats: ReturnType<typeof R.baseStats>; quests: QuestView[] }
  | { t: 'plot'; key: string; plot: Plot | null } | { t: 'gathered'; key: string; until: number }
  | { t: 'monster'; id: number; gone: boolean }
  | { t: 'mark'; battle: BattleMark | null; id: string }
  | { t: 'chat'; id: string; name: string; text: string }
  | { t: 'toast'; text: string; good?: boolean; cue?: Cue }
  | { t: 'talk'; npc: string; lines: string[]; offers: QuestView[]; shop: string[] }
  | { t: 'battle'; battle: Battle; left: number } | { t: 'ready'; ready: string[] }
  | { t: 'round'; events: BattleEvent[]; battle: Battle; left: number }
  | { t: 'battle-end'; result: 'win' | 'lose' | 'fled'; exp: number; gold: number; items: string[]; levelUp: number };
export type ClientMsg =
  | { t: 'hello'; token: string; name: string; look: number }
  | { t: 'go'; from: Point; to: Point }
  | { t: 'use'; id: number; seed?: string } | { t: 'gate' | 'warp'; to: string }
  | { t: 'accept'; quest: string } | { t: 'buy' | 'sell'; npc: string; item: string }
  | { t: 'equip'; item: string } | { t: 'chat'; text: string }
  | { t: 'craft'; station: number; recipe: string } | { t: 'join'; battle: string } | { t: 'command'; round: number; command: Command };
export type BattleMark = Point & { id: string; name: string; count: number };

type Live = { char: Char; send: (m: ServerMsg) => void; path: Point[]; since: number; battle: string | null; tokens: number; last: number };
type Room = { b: Battle; map: string; spot: MapObject; cmds: Map<string, Command>; offlineRounds: number };
type Opts = { now?: () => number; rng?: () => number; timeScale?: number; save?: Save; onChange?: () => void };

const add = (bag: Record<string, number>, id: string, n: number) => { const v = (bag[id] ?? 0) + n; if (v > 0) bag[id] = v; else delete bag[id]; };

/** ตัดอักขระควบคุมและ emoji ที่ขาดครึ่ง ซึ่งฐานข้อมูลไม่รับและจะทำให้เซฟของทุกคนล้มไปด้วย */
const cleanName = (v: unknown) => [...String(v ?? '').replace(/\p{C}/gu, '').trim()].slice(0, 16).join('');

export class Hub {
  content: Content; save: Save; timeScale: number;
  live = new Map<string, Live>(); rooms = new Map<string, Room>();
  dead = new Map<string, number>(); // `${map}#${object}` → เวลาเกิดใหม่
  now: () => number; rng: () => number; changed: () => void; seq = 0;

  constructor(content: Content, o: Opts = {}) {
    this.content = content; this.save = o.save ?? { chars: {}, plots: {}, gathered: {} };
    this.now = o.now ?? Date.now; this.rng = o.rng ?? Math.random; this.timeScale = o.timeScale ?? 1; this.changed = o.onChange ?? (() => {});
  }

  /** เปิดการเชื่อมต่อใหม่ คืนตัวรับข้อความและตัวปิด */
  connect(send: (m: ServerMsg) => void) {
    let id: string | null = null;
    return {
      message: (m: ClientMsg) => {
        if (m?.t === 'hello') { if (!id) id = this.enter(m, send); return; }
        const p = id && this.live.get(id);
        if (!p || p.send !== send) return;
        const now = this.now(); p.tokens = Math.min(20, p.tokens + ((now - p.last) / 1000) * 10); p.last = now;
        if (p.tokens < 1) return; p.tokens--;
        this.handle(p, m);
      },
      close: () => { const p = id && this.live.get(id); if (p && p.send === send) this.exit(p); },
    };
  }

  private enter(m: Extract<ClientMsg, { t: 'hello' }>, send: Live['send']): string | null {
    const token = String(m.token), name = cleanName(m.name);
    if (!/^[\w-]{16,64}$/.test(token) || !name) { send({ t: 'error', text: 'ต้องตั้งชื่อก่อนเข้าเกม', fatal: true }); return null; }
    let c = this.save.chars[token];
    if (!c) {
      const home = this.content.bundles[0].kingdom, first = this.content.maps.get(home.start)!, s = this.spawn(first);
      c = { id: `p${Math.floor(this.rng() * 1e9).toString(36)}${(this.seq++).toString(36)}`, name, look: Math.abs(Math.trunc(Number(m.look) || 0)) % 4, level: 1, exp: 0, gold: 50, bag: {}, gear: {}, quests: {}, done: [], map: first.id, x: s.x, y: s.y, daily: { day: '', k: {} } };
      this.save.chars[token] = c;
    }
    c.name = name;
    const map = this.content.maps.get(c.map);
    if (!map || !R.walkable(map, c.x, c.y)) { const mm = map ?? this.content.maps.get(this.content.bundles[0].kingdom.start)!, s = this.spawn(mm); c.map = mm.id; c.x = s.x; c.y = s.y; }
    this.visit(c);
    const old = this.live.get(c.id);
    if (old) { old.send({ t: 'error', text: 'ตัวละครนี้ถูกเปิดจากหน้าต่างอื่น', fatal: true }); this.exit(old); }
    const room = [...this.rooms.values()].find((r) => r.b.fighters.some((f) => f.id === c!.id && standing(f)));
    const p: Live = { char: c, send, path: [], since: 0, battle: room?.b.id ?? null, tokens: 20, last: this.now() };
    this.live.set(c.id, p);
    send({ t: 'welcome', id: c.id, timeScale: this.timeScale, now: this.now() });
    this.sendMap(p); this.cast(c.map, { t: 'join', p: this.view(p) }, c.id); this.me(p);
    if (room) { room.b.fighters.find((f) => f.id === c!.id)!.offline = false; send({ t: 'battle', battle: room.b, left: room.b.deadline - this.now() }); }
    this.changed();
    return c.id;
  }
  private exit(p: Live) {
    const at = this.where(p); p.char.x = at.x; p.char.y = at.y;
    this.live.delete(p.char.id); this.cast(p.char.map, { t: 'leave', id: p.char.id });
    const room = p.battle && this.rooms.get(p.battle);
    if (room) { const f = room.b.fighters.find((x) => x.id === p.char.id); if (f) f.offline = true; this.maybeResolve(room); }
    this.changed();
  }

  // ---- ตัวช่วย ----
  /** จุดเกิด กระจายไปช่องรอบ ๆ ไม่ให้คนยืนซ้อนกัน */
  private spawn(m: GameMap, name?: unknown): Point {
    const all = m.objects.filter((o) => o.type === 'spawn'), s = all.find((o) => o.name === name) ?? all[0], spots: Point[] = [];
    for (let y = s.y - 1; y <= s.y + 1; y++) for (let x = s.x - 1; x <= s.x + 1; x++) if ((R.findPath(m, s, { x, y })?.length ?? 9) <= 2 && !m.objects.some((o) => o.type === 'portal' && o.x === x && o.y === y)) spots.push({ x, y });
    return spots[Math.floor(this.rng() * spots.length)] ?? { x: s.x, y: s.y };
  }
  private map(p: Live) { return this.content.maps.get(p.char.map)!; }
  /** ตำแหน่งจริงตอนนี้ คิดจากเวลาที่เริ่มเดิน ไม่ต้องรับพิกัดทุกเฟรม */
  private where(p: Live): Point {
    return R.along({ x: p.char.x, y: p.char.y }, p.path, ((this.now() - p.since) / 1000) * R.WALK_SPEED);
  }
  private stop(p: Live) { const at = this.where(p); p.char.x = at.x; p.char.y = at.y; p.path = []; return at; }
  private view(p: Live): PlayerView { const at = this.where(p); return { id: p.char.id, name: p.char.name, look: p.char.look, level: p.char.level, ...at, to: p.path.at(-1) ?? null, battle: p.battle }; }
  private cast(map: string, m: ServerMsg, except?: string) { for (const p of this.live.values()) if (p.char.map === map && p.char.id !== except) p.send(m); }
  private toast(p: Live, text: string, good = false, cue?: Cue) { p.send({ t: 'toast', text, good, ...(cue && { cue }) }); }
  private key(p: Live, id: number) { return `${p.char.map}#${id}`; }
  private mark(r: Room): BattleMark { return { id: r.b.id, x: r.spot.x, y: r.spot.y, name: foes(r.b)[0].name, count: party(r.b).length }; }
  /** สกิลที่เรียนแล้ว นับจากเควสต์ที่จบ จึงไม่ต้องเก็บเพิ่มในเซฟ */
  skillsOf(c: Char) { return [...new Set(c.done.map((q) => this.content.quests.get(q)?.rewards.skill).filter((s): s is R.SkillId => !!s && Object.hasOwn(R.SKILLS, s)))]; }
  private gearOf(c: Char) { return Object.values(c.gear).map((g) => this.content.items.get(g!)).filter((g) => !!g); }

  private sendMap(p: Live) {
    const id = p.char.map, pre = id + '#', at = this.where(p);
    const only = <T>(r: Record<string, T>) => Object.fromEntries(Object.entries(r).filter(([k]) => k.startsWith(pre)));
    p.send({ t: 'map', map: id, x: at.x, y: at.y, now: this.now(), players: [...this.live.values()].filter((o) => o !== p && o.char.map === id).map((o) => this.view(o)),
      plots: only(this.save.plots), gathered: this.gatheredBy(p), gone: [...this.dead.keys()].filter((k) => k.startsWith(pre)).map((k) => +k.slice(pre.length)),
      battles: [...this.rooms.values()].filter((r) => r.map === id).map((r) => this.mark(r)) });
  }
  /** จุดเก็บของแยกเวลาเป็นรายคน เพื่อนในแผนที่เดียวกันไม่ต้องแย่งกัน */
  private gatheredBy(p: Live) { const pre = `${p.char.id}|`; return Object.fromEntries(Object.entries(this.save.gathered).filter(([k]) => k.startsWith(`${pre}${p.char.map}#`)).map(([k, v]) => [k.slice(pre.length), v])); }
  canCraft(c: Char, r: Recipe) { return !r.quest || !!c.quests[r.quest] || c.done.includes(r.quest); }
  me(p: Live) {
    const c = p.char, quests: QuestView[] = [];
    for (const [id, s] of Object.entries(c.quests)) { const q = this.content.quests.get(id); if (q?.steps[s.step]) quests.push(this.questView(q, 'active', this.stepText(c, q.steps[s.step], s.n))); }
    p.send({ t: 'me', me: c, stats: R.totalStats(c.level, this.gearOf(c)), quests }); this.changed();
  }
  private questView(q: Quest, state: 'offer' | 'active', text: string): QuestView { return { id: q.id, name: q.name, description: q.description, text, state }; }
  stepText(c: Char, s: Step, n: number): string {
    const N = (k: 'items' | 'monsters' | 'npcs' | 'maps', id: string) => this.content[k].get(id)?.name ?? id;
    switch (s.type) {
      case 'talk': return `คุยกับ ${N('npcs', s.npc)}`;
      case 'kill': return `ล้ม ${N('monsters', s.monster)} ${n}/${s.count}`;
      case 'collect': return `หา ${N('items', s.item)} ${Math.min(c.bag[s.item] ?? 0, s.count)}/${s.count}`;
      case 'deliver': return `ส่ง ${N('items', s.item)} ${Math.min(c.bag[s.item] ?? 0, s.count)}/${s.count} ให้ ${N('npcs', s.npc)}`;
      case 'harvest': return `เก็บเกี่ยว ${N('items', s.item)} ${n}/${s.count}`;
      case 'craft': return `ทำ ${N('items', s.item)} ${n}/${s.count}`;
      case 'visit': return `ไปที่ ${N('maps', s.map)}`;
    }
  }

  /** แจก EXP/เงินโดยหักเพดานต่อวันของอาณาจักรที่เป็นต้นทาง */
  private grant(p: Live, kid: string, exp: number, gold: number, items: string[] = []) {
    const c = p.char, day = new Date(this.now()).toISOString().slice(0, 10);
    if (c.daily.day !== day) c.daily = { day, k: {} };
    const u = (c.daily.k[kid] ??= { exp: 0, gold: 0 });
    exp = Math.max(0, Math.min(exp, R.dailyExp(c.level) - u.exp)); gold = Math.max(0, Math.min(gold, R.dailyGold(c.level) - u.gold));
    u.exp += exp; u.gold += gold; c.gold += gold;
    for (const i of items) add(c.bag, i, 1);
    const from = c.level;
    if (c.level < R.MAX_LEVEL) c.exp += exp;
    while (c.level < R.MAX_LEVEL && c.exp >= R.expToNext(c.level)) { c.exp -= R.expToNext(c.level); c.level++; }
    if (c.level > from) { this.toast(p, `เลเวลอัป! ตอนนี้เลเวล ${c.level}`, true, 'level'); this.cast(c.map, { t: 'state', id: c.id, level: c.level, battle: p.battle }); }
    return { exp, gold, levelUp: c.level > from ? c.level : 0 };
  }

  /** เดินเควสต์ทุกอันที่ขั้นปัจจุบันตรงกับเหตุการณ์ คืนบทพูดถ้ามี */
  private progress(p: Live, on: { type: Step['type']; id: string; n?: number }): string[] {
    const c = p.char, lines: string[] = [];
    for (const id of Object.keys(c.quests)) {
      const q = this.content.quests.get(id), s = c.quests[id]; if (!q) continue;
      const step = q.steps[s.step]; let done = false;
      if (step?.type === on.type) {
        if (step.type === 'talk') done = step.npc === on.id;
        else if (step.type === 'visit') done = step.map === on.id;
        else if (step.type === 'kill' || step.type === 'harvest' || step.type === 'craft') { if ((step.type === 'kill' ? step.monster : step.item) === on.id) { s.n += on.n ?? 1; done = s.n >= step.count; } }
        else if (step.type === 'deliver' && step.npc === on.id && (c.bag[step.item] ?? 0) >= step.count) { add(c.bag, step.item, -step.count); done = true; }
        if (done && 'text' in step && step.text) lines.push(step.text);
      }
      if (done) this.advance(p, q);
      this.autoCollect(p, q);
    }
    return lines;
  }
  private autoCollect(p: Live, q: Quest) {
    for (let s; (s = p.char.quests[q.id]);) { const st = q.steps[s.step]; if (st?.type === 'collect' && (p.char.bag[st.item] ?? 0) >= st.count) this.advance(p, q); else break; }
  }
  private advance(p: Live, q: Quest) {
    const c = p.char, s = c.quests[q.id]; s.step++; s.n = 0;
    if (s.step < q.steps.length) return this.toast(p, `${q.name}: ${this.stepText(c, q.steps[s.step], 0)}`);
    delete c.quests[q.id]; c.done.push(q.id);
    const g = this.grant(p, kingdomOf(q.id), q.rewards.exp, q.rewards.gold, (q.rewards.items ?? []).filter((i) => this.content.items.has(i)));
    this.toast(p, `สำเร็จ: ${q.name}  +${g.exp} EXP  +${g.gold} เหรียญ`, true, 'done');
    const sk = q.rewards.skill && Object.hasOwn(R.SKILLS, q.rewards.skill) ? R.SKILLS[q.rewards.skill as R.SkillId] : null;
    if (sk) this.toast(p, `เรียนสกิลใหม่: ${sk.name} กดใช้ได้ตอนต่อสู้`, true);
  }

  // ---- คำสั่งจากผู้เล่น ----
  private handle(p: Live, m: ClientMsg) {
    const c = p.char, map = this.map(p);
    if (m.t === 'chat') { const text = String(m.text ?? '').trim().slice(0, 120); if (text) this.cast(c.map, { t: 'chat', id: c.id, name: c.name, text }); return; }
    if (m.t === 'command') return this.command(p, m);
    if (p.battle) return;
    if (m.t === 'go') {
      const at = this.where(p), from = m.from;
      const path = from && m.to && R.near(at, from, 2) ? R.findPath(map, from, m.to) : null;
      if (!path) { this.stop(p); p.send({ t: 'place', ...at }); return this.cast(c.map, { t: 'walk', id: c.id, from: at, to: at }, c.id); }
      c.x = from.x; c.y = from.y; p.path = path; p.since = this.now();
      return this.cast(c.map, { t: 'walk', id: c.id, from: { x: from.x, y: from.y }, to: { x: m.to.x, y: m.to.y } }, c.id);
    }
    if (m.t === 'accept') {
      const q = this.content.quests.get(m.quest);
      if (!q || !this.canOffer(c, q) || !map.objects.some((o) => o.type === 'npc' && o.name === q.giver && R.near(o, this.where(p), 2))) return;
      c.quests[q.id] = { step: 0, n: 0 }; this.toast(p, `รับเควสต์: ${q.name}`, true, 'quest'); this.autoCollect(p, q); return this.me(p);
    }
    if (m.t === 'buy' || m.t === 'sell') {
      const npc = this.content.npcs.get(m.npc), it = this.content.items.get(m.item);
      if (!npc?.shop || !it || !map.objects.some((o) => o.type === 'npc' && o.name === npc.id && R.near(o, this.where(p), 2))) return;
      if (m.t === 'buy') {
        if (!npc.shop.includes(it.id)) return;
        if (c.gold < it.price) return this.toast(p, 'เงินไม่พอ');
        c.gold -= it.price; add(c.bag, it.id, 1); for (const id of Object.keys(c.quests)) { const q = this.content.quests.get(id); if (q) this.autoCollect(p, q); }
      } else {
        if (!c.bag[it.id] || !it.price) return;
        // ของที่ร้านขายอยู่รับซื้อครึ่งราคา กันการซื้อมาขายไป
        const price = npc.shop.includes(it.id) || it.kind === 'seed' ? Math.floor(it.price / 2) : it.price;
        const { gold } = this.grant(p, map.id.split(':')[0], 0, price);
        if (price && !gold) return this.toast(p, 'วันนี้ขายในอาณาจักรนี้เต็มโควตาแล้ว');
        add(c.bag, it.id, -1);
      }
      return this.me(p);
    }
    if (m.t === 'equip') {
      const it = this.content.items.get(m.item); if (!it?.slot) return;
      if (c.gear[it.slot] === it.id) { delete c.gear[it.slot]; add(c.bag, it.id, 1); return this.me(p); }
      if (!c.bag[it.id]) return;
      if (c.level < it.level) return this.toast(p, `ต้องเลเวล ${it.level} ขึ้นไป`);
      const old = c.gear[it.slot]; if (old) add(c.bag, old, 1);
      add(c.bag, it.id, -1); c.gear[it.slot] = it.id; return this.me(p);
    }
    if (m.t === 'gate') {
      const k = this.content.bundles.find((b) => b.kingdom.id === m.to);
      if (!k || !map.objects.some((o) => o.type === 'worldgate' && R.near(o, this.where(p), 2))) return;
      const pass = this.content.bundles.find((b) => b.kingdom.id === map.id.split(':')[0])?.kingdom.pass;
      if (pass && !c.bag[pass]) return this.toast(p, `ต้องมี${this.content.items.get(pass)?.name}ก่อน`);
      return this.travel(p, k.kingdom.start);
    }
    if (m.t === 'warp') {
      const why = R.warpProblem(this.content, c, String(m.to)); if (why) return this.toast(p, why);
      return this.travel(p, m.to);
    }
    if (m.t === 'craft') {
      const r = this.content.recipes.get(m.recipe), o = map.objects.find((x) => x.id === m.station);
      if (!r || o?.type !== 'station' || o.name !== r.station || kingdomOf(r.id) !== kingdomOf(map.id) || !R.near(o, this.where(p), 2) || !this.canCraft(c, r)) return;
      if (Object.entries(r.inputs).some(([i, n]) => (c.bag[i] ?? 0) < n)) return this.toast(p, 'วัตถุดิบไม่พอ');
      for (const [i, n] of Object.entries(r.inputs)) add(c.bag, i, -n);
      add(c.bag, r.output, r.count); this.toast(p, `ได้ ${this.content.items.get(r.output)?.name} ×${r.count}`, true, 'craft');
      this.progress(p, { type: 'craft', id: r.output, n: r.count }); return this.me(p);
    }
    if (m.t === 'join') {
      const r = this.rooms.get(m.battle); if (!r || r.map !== c.map) return;
      if (!R.near(r.spot, this.where(p), 4)) return this.toast(p, 'เดินเข้าไปใกล้กว่านี้ก่อน');
      if (party(r.b).length >= R.PARTY_MAX) return this.toast(p, 'ตี้เต็มแล้ว');
      if (r.b.fighters.some((f) => f.id === c.id)) return this.toast(p, 'ออกจากการต่อสู้นี้ไปแล้ว');
      return this.enterBattle(p, r);
    }
    if (m.t === 'use') { const o = map.objects.find((x) => x.id === m.id); if (o) this.use(p, map, o, m.seed); }
  }
  private canOffer(c: Char, q: Quest) { return !c.quests[q.id] && !c.done.includes(q.id) && R.requires(q).every((r) => c.done.includes(r)); }
  /** จำว่าเคยมาแผนที่นี้ */
  private visit(c: Char) { c.seen = [...new Set([...(c.seen ?? []), c.map])].filter((m) => this.content.maps.has(m)); }
  private travel(p: Live, to: string, spawn?: unknown) {
    const next = this.content.maps.get(to); if (!next) return this.toast(p, 'ปลายทางยังไม่เปิด');
    const c = p.char; this.stop(p); this.cast(c.map, { t: 'leave', id: c.id }, c.id);
    const s = this.spawn(next, spawn); c.map = to; c.x = s.x; c.y = s.y; this.visit(c);
    this.sendMap(p); this.cast(to, { t: 'join', p: this.view(p) }, c.id); this.progress(p, { type: 'visit', id: to }); this.me(p);
  }
  private use(p: Live, map: GameMap, o: MapObject, seed?: string) {
    const c = p.char, key = this.key(p, o.id), now = this.now();
    if (!R.near(o, this.where(p), 2)) return;
    if (o.type === 'portal') return this.travel(p, String(o.props.to), o.props.spawn);
    if (o.type === 'npc') {
      const n = this.content.npcs.get(o.name)!;
      const said = [...this.progress(p, { type: 'deliver', id: n.id }), ...this.progress(p, { type: 'talk', id: n.id })];
      const offers = [...this.content.quests.values()].filter((q) => q.giver === n.id && this.canOffer(c, q)).map((q) => this.questView(q, 'offer', q.steps.map((s) => this.stepText(c, s, 0)).join(' → ')));
      p.send({ t: 'talk', npc: n.id, lines: said.length ? said : n.lines, offers, shop: n.shop ?? [] }); return this.me(p);
    }
    if (o.type === 'gather') {
      const mine = `${c.id}|${key}`; for (const [k, v] of Object.entries(this.save.gathered)) if (v <= now) delete this.save.gathered[k];
      if (this.save.gathered[mine]) return this.toast(p, 'ตรงนี้เพิ่งเก็บไป รออีกสักพัก');
      const it = String(o.props.item); add(c.bag, it, 1);
      const until = (this.save.gathered[mine] = now + (Number(o.props.minutes) * 60_000) / this.timeScale);
      p.send({ t: 'gathered', key, until }); this.toast(p, `ได้ ${this.content.items.get(it)?.name}`, true, 'gather');
      for (const id of Object.keys(c.quests)) { const q = this.content.quests.get(id); if (q) this.autoCollect(p, q); }
      return this.me(p);
    }
    if (o.type === 'plot') {
      const plot = this.save.plots[key];
      if (!plot) {
        const s = seed ? this.content.items.get(seed) : undefined;
        if (!s || s.kind !== 'seed' || !c.bag[s.id]) return this.toast(p, 'เลือกเมล็ดที่จะปลูกก่อน');
        add(c.bag, s.id, -1); const v = (this.save.plots[key] = { seed: s.id, owner: c.id, ownerName: c.name, at: now, waters: [] });
        this.cast(c.map, { t: 'plot', key, plot: v }); return this.me(p);
      }
      const s = this.content.items.get(plot.seed);
      if (!s) { delete this.save.plots[key]; return this.cast(c.map, { t: 'plot', key, plot: null }); }
      const ripe = now >= plot.at + R.growMs(s.minutes!, plot.waters.length) / this.timeScale;
      if (ripe) {
        if (plot.owner !== c.id) return this.toast(p, `แปลงนี้เป็นของ ${plot.ownerName} เก็บแทนไม่ได้`);
        add(c.bag, s.grows!, 2); delete this.save.plots[key]; this.cast(c.map, { t: 'plot', key, plot: null });
        this.toast(p, `เก็บเกี่ยว ${this.content.items.get(s.grows!)?.name} ×2`, true, 'gather'); this.progress(p, { type: 'harvest', id: s.grows!, n: 2 }); return this.me(p);
      }
      if (plot.waters.includes(c.id)) return this.toast(p, 'รดน้ำต้นนี้ไปแล้ว');
      if (plot.waters.length >= R.MAX_WATER) return this.toast(p, 'ดินชุ่มเต็มที่แล้ว');
      plot.waters.push(c.id); this.cast(c.map, { t: 'plot', key, plot }); this.changed();
      return this.toast(p, plot.owner === c.id ? 'รดน้ำแล้ว โตเร็วขึ้น 10%' : `ช่วย ${plot.ownerName} รดน้ำแล้ว`, true, 'water');
    }
    if (o.type === 'monster') {
      if (this.dead.has(key)) return;
      const on = [...this.rooms.values()].find((r) => r.map === c.map && r.spot.id === o.id);
      if (on) return this.handle(p, { t: 'join', battle: on.b.id });
      const mon = this.content.monsters.get(o.name)!, id = `b${++this.seq}`;
      const n = mon.boss ? 1 : Math.max(1, Math.min(3, Number(o.props.count ?? 1)));
      const r: Room = { map: c.map, spot: o, cmds: new Map(), offlineRounds: 0, b: { id, map: c.map, round: 1, fighters: Array.from({ length: n }, (_, i) => makeFoe(mon, `foe${i + 1}`, 1)), deadline: now + R.ROUND_MS, ready: [] } };
      if (n > 1) r.b.fighters.forEach((f, i) => { f.name += ` ${'กขค'[i]}`; });
      this.rooms.set(id, r); this.enterBattle(p, r);
    }
  }

  // ---- การต่อสู้ ----
  private enterBattle(p: Live, r: Room) {
    const c = p.char; this.stop(p); p.battle = r.b.id;
    joinBattle(r.b, makeHero(c.id, c.name, c.level, String(c.look), R.totalStats(c.level, this.gearOf(c), this.map(p).levelCap), this.skillsOf(c)));
    this.toRoom(r, { t: 'battle', battle: r.b, left: r.b.deadline - this.now() });
    this.cast(c.map, { t: 'state', id: c.id, level: c.level, battle: p.battle }); this.cast(c.map, { t: 'mark', id: r.b.id, battle: this.mark(r) });
  }
  private toRoom(r: Room, m: ServerMsg) { for (const f of party(r.b)) { const p = this.live.get(f.id); if (p?.battle === r.b.id) p.send(m); } }
  private command(p: Live, m: Extract<ClientMsg, { t: 'command' }>) {
    const r = p.battle ? this.rooms.get(p.battle) : undefined, f = r?.b.fighters.find((x) => x.id === p.char.id), cmd = m.command;
    if (!r || !f || !standing(f) || m.round !== r.b.round || r.cmds.has(f.id)) return;
    if (cmd?.type === 'skill') { if (!canUse(f, cmd.skill)) return; }
    else if (cmd?.type === 'item') {
      if (this.content.items.get(cmd.item)?.kind !== 'potion' || !p.char.bag[cmd.item]) return;
      add(p.char.bag, cmd.item, -1); this.me(p);
    } else if (cmd?.type !== 'defend' && cmd?.type !== 'flee') return;
    r.cmds.set(f.id, cmd); r.b.ready = [...r.cmds.keys()]; this.toRoom(r, { t: 'ready', ready: r.b.ready }); this.maybeResolve(r);
  }
  private maybeResolve(r: Room) {
    const waiting = party(r.b).filter((f) => standing(f) && !f.offline && !r.cmds.has(f.id));
    const online = party(r.b).some((f) => standing(f) && !f.offline);
    if (online && !waiting.length) this.resolve(r);
  }
  private resolve(r: Room) {
    const b = r.b, events = resolveRound(b, r.cmds, this.content.monsters, (i) => this.content.items.get(i)?.heal ?? 0, this.rng);
    r.cmds.clear(); b.ready = []; b.deadline = this.now() + R.ROUND_MS;
    r.offlineRounds = party(b).some((f) => standing(f) && !f.offline) ? 0 : r.offlineRounds + 1;
    this.toRoom(r, { t: 'round', events, battle: b, left: R.ROUND_MS });
    for (const f of party(b)) if (f.fled) { const p = this.live.get(f.id); if (p?.battle === b.id) this.leaveBattle(p, 'fled'); }
    if (b.over || r.offlineRounds >= 3) this.finish(r);
  }
  private leaveBattle(p: Live, result: 'win' | 'lose' | 'fled', got = { exp: 0, gold: 0, levelUp: 0 }, items: string[] = []) {
    p.battle = null; p.send({ t: 'battle-end', result, items, ...got });
    this.cast(p.char.map, { t: 'state', id: p.char.id, level: p.char.level, battle: null });
    if (result === 'lose') { const k = this.content.bundles.find((b) => b.kingdom.id === kingdomOf(p.char.map))!; this.travel(p, k.kingdom.start); } else this.me(p);
  }
  private finish(r: Room) {
    const b = r.b, key = `${r.map}#${r.spot.id}`; this.rooms.delete(b.id);
    if (b.over === 'win') { this.dead.set(key, this.now() + R.RESPAWN_MS); this.cast(r.map, { t: 'monster', id: r.spot.id, gone: true }); }
    this.cast(r.map, { t: 'mark', id: b.id, battle: null });
    const down = foes(b).map((f) => this.content.monsters.get(f.monster!)!).filter(Boolean);
    for (const f of party(b)) {
      const p = this.live.get(f.id); if (!p || p.battle !== b.id) continue;
      if (b.over !== 'win') { this.leaveBattle(p, 'lose'); continue; }
      // ของดรอปสุ่มแยกคน ไม่ต้องแย่งกัน; คนที่ล้มไปแล้วได้ครึ่งหนึ่ง
      const k = f.hp > 0 ? 1 : 0.5, sum = (g: 'exp' | 'gold') => Math.round(down.reduce((s, m) => s + m[g], 0) * k);
      const items = down.flatMap((m) => (m.drops ?? []).filter((d) => this.content.items.has(d.item) && this.rng() < d.chance).map((d) => d.item));
      const got = this.grant(p, kingdomOf(r.map), sum('exp'), sum('gold'), items);
      for (const m of down) this.progress(p, { type: 'kill', id: m.id });
      this.leaveBattle(p, 'win', got, items);
    }
  }
  /** เรียกเป็นระยะ: หมดเวลารอบ และมอนสเตอร์เกิดใหม่ */
  tick() {
    const now = this.now();
    for (const r of [...this.rooms.values()]) if (now >= r.b.deadline) this.resolve(r);
    for (const [k, at] of this.dead) if (now >= at) { this.dead.delete(k); const [map, id] = k.split('#'); this.cast(map, { t: 'monster', id: +id, gone: false }); }
  }
}
