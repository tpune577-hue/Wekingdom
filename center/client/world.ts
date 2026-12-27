import Phaser from 'phaser';
import type { BattleMark, PlayerView, ServerMsg } from '../core/hub.ts';
import * as R from '../core/rules.ts';
import type { GameMap, MapObject, Point } from '../core/types.ts';
import { ROW, loadKingdomArt } from './assets.ts';
import { Iso, glowTile, type Actor } from './iso.ts';
import { LightLayer, type Lamp } from './light.ts';
import { Snow } from './snow.ts';
import { sound } from './sound.ts';
import { S, hubNow, itemName } from './state.ts';
import * as ui from './ui.ts';

const T = R.TILE;
/** ฉากมุมเฉียงของแผนที่ที่เปิดอยู่ (null = แผนที่แบบตาราง) */
let iso: Iso | null = null; const scenes = new Map<string, Iso>();
/** จุดที่เท้าแตะพื้นของช่อง (มีเศษได้) near = ลำดับหน้าหลัง */
const center = (p: Point) => (iso ? iso.at(p) : { x: p.x * T + 16, y: p.y * T + 30, near: 0 });
/** ทิศของภาพจากทิศของช่อง ในมุมเฉียง +x คือขวาล่าง +y คือซ้ายล่าง */
const face = (dx: number, dy: number, was: number) => { if (iso) [dx, dy] = [dx - dy, dx + dy]; return dx < 0 ? 1 : dx > 0 ? 2 : dy < 0 ? 3 : dy > 0 ? 0 : was; };
const DIR = ['down', 'left', 'right', 'up'] as const;

/** ตัวละครที่เดินตามเส้นทางทีละช่อง ใช้ทั้งตัวเราและเพื่อน */
class Walker {
  near = 0; sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Ellipse; tile: Point; path: Point[] = []; t = 0; dir = 0; walked = 0; view: PlayerView; say?: { text: string; until: number };
  constructor(sc: Phaser.Scene, v: PlayerView) {
    this.view = v; this.tile = { x: v.x, y: v.y }; const c = center(v);
    this.shadow = sc.add.ellipse(c.x, c.y, 20, 7, 0x0f110e, 0.55); this.sprite = sc.add.sprite(c.x, c.y, `hero${v.look}`, 18).setOrigin(0.5, 62 / 64); this.sync();
  }
  onStep?: () => void;
  get moving() { return this.path.length > 0; }
  get next() { return this.path[0] ?? this.tile; }
  update(dt: number) {
    let left = (dt / 1000) * R.WALK_SPEED;
    while (left > 0 && this.path.length) {
      const n = this.path[0], len = R.stepLen(this.tile, n); this.dir = face(n.x - this.tile.x, n.y - this.tile.y, this.dir);
      const step = Math.min(left, (1 - this.t) * len); this.t += step / len; left -= step; this.walked += step;
      if (this.t >= 0.9999) { this.tile = n; this.onStep?.(); this.path.shift(); this.t = 0; }
    }
    this.sync();
  }
  sync() {
    const a = this.tile, b = this.next, c = center({ x: a.x + (b.x - a.x) * this.t, y: a.y + (b.y - a.y) * this.t }), x = Math.round(c.x), y = Math.round(c.y); this.near = c.near;
    this.sprite.setPosition(x, y).setDepth(1000 + y).setFrame(this.moving ? ROW[this.dir] * 9 + 1 + (Math.floor(this.walked * 4) % 8) : 36 + ROW[this.dir] * 2 + (Math.floor(performance.now() / 700) % 2)); this.shadow.setPosition(x, y - 2).setDepth(999 + y - 1);
  }
  jump(p: Point) { this.tile = { x: p.x, y: p.y }; this.path = []; this.t = 0; this.sync(); }
  /** เดินเส้นใหม่จาก from; ถ้าภาพล้าหลังไม่มากให้เดินตามไป ไม่วาร์ป */
  follow(m: GameMap, from: Point, to: Point) {
    const start = this.next, path = R.near(start, from, 4) ? R.findPath(m, start, to) : null;
    if (!path) { this.jump(from); this.path = R.findPath(m, from, to) ?? []; return; }
    this.path = this.t > 0 ? [start, ...path] : path;
  }
  destroy() { this.sprite.destroy(); this.shadow.destroy(); }
}

export class World extends Phaser.Scene {
  map!: GameMap; me!: Walker; others = new Map<string, Walker>(); marks = new Map<string, BattleMark>();
  mons = new Map<number, Phaser.GameObjects.Sprite>(); plots = new Map<number, Phaser.GameObjects.Image>(); herbs = new Map<number, Phaser.GameObjects.Image>();
  light: LightLayer | null = null; actors: Actor[] = []; view: Phaser.Textures.CanvasTexture | null = null; mood?: string; // mood = บังคับช่วงแสง ใช้ตอนทดสอบ
  lamps: Lamp[] = []; flies: { o: Phaser.GameObjects.Rectangle; x: number; y: number; s: number }[] = []; haze: Phaser.GameObjects.TileSprite | null = null; snow: Snow | null = null;
  after: MapObject | BattleMark | null = null; held: string[] = []; run: Point | null = null; ready = false; job = 0; msg!: Extract<ServerMsg, { t: 'map' }>; zoom = 2;
  constructor() { super('world'); }

  async enter(m: Extract<ServerMsg, { t: 'map' }>) {
    const job = ++this.job, map = S.content.maps.get(m.map)!, k = S.content.bundles.find((b) => b.kingdom.id === m.map.split(':')[0])!.kingdom;
    this.ready = false; this.msg = m; S.plots = m.plots; S.gathered = m.gathered; ui.clearTags(); ui.closePanel();
    const fresh = this.map?.id !== map.id; this.map = map;
    let sc = scenes.get(map.id) ?? null;
    await Promise.all([loadKingdomArt(this.game, k.id), map.iso && !sc ? Iso.load(k.id, map.id.split(':')[1], hubNow()).then((i) => { sc = i; }, (e) => console.warn('ฉากมุมเฉียงโหลดไม่ได้ ใช้แผนที่แบบตารางแทน', e)) : null]); if (job !== this.job) return;
    iso = sc; if (sc) { scenes.delete(map.id); scenes.set(map.id, sc); if (scenes.size > 2) scenes.delete(scenes.keys().next().value!); }
    this.build(); if (fresh) ui.place(map.name, k.name);
  }
  build() {
    if (!this.msg) return;
    const m = this.map, kid = m.id.split(':')[0], msg = this.msg; this.children.removeAll(true); this.tweens.killAll();
    this.others.clear(); this.marks.clear(); this.mons.clear(); this.plots.clear(); this.herbs.clear(); this.lamps = []; this.flies = []; this.after = null; this.actors = []; this.light = null; this.haze = null; this.snow = null; this.view = null;
    if (iso) this.buildIso(); else this.buildFlat(m, kid, msg);
    // ---- คน ----
    let steps = 0;
    this.me = new Walker(this, { id: S.id, name: S.me?.name ?? '', look: S.me?.look ?? 0, level: 1, x: msg.x, y: msg.y, to: null, battle: null }); this.me.onStep = () => { if (++steps % 2) sound('sfx/movement/grass-step', 0.25); };
    for (const p of msg.players) this.addPlayer(p);
    for (const b of msg.battles) this.marks.set(b.id, b);
    for (const id of this.plots.keys()) this.drawPlot(id);
    const cam = this.cameras.main, w = iso?.w ?? m.w * T, hh = iso?.h ?? m.h * T, mx = Math.max(0, (this.scale.width - w) / 2), my = Math.max(0, (this.scale.height - hh) / 2);
    this.crowd(); cam.setBounds(-mx, -my, Math.max(w, this.scale.width), Math.max(hh, this.scale.height)).setRoundPixels(true); cam.centerOn(this.me.sprite.x, this.me.sprite.y); this.ready = true;
  }
  /** แผนที่แบบตาราง: tile จาก Tiled + ภาพวางอิสระ + ชั้นแสง */
  buildFlat(m: GameMap, kid: string, msg: Extract<ServerMsg, { t: 'map' }>) {
    // ---- ชั้น tile จาก Tiled ----
    const sets = m.tiled.tilesets.filter((t: any) => t.image);
    this.cache.tilemap.add(m.id, { format: Phaser.Tilemaps.Formats.TILED_JSON, data: { ...m.tiled, tilesets: sets, layers: m.tiled.layers.filter((l: any) => l.type === 'tilelayer') } });
    const tm = this.make.tilemap({ key: m.id }), ts = sets.map((t: any) => tm.addTilesetImage(t.name, `${kid}/${t.image}`)!);
    for (const [name, depth] of [['ground', 0], ['detail', 1], ['walls', 2], ['above', 80000]] as const) if (tm.getLayerIndex(name) !== null) tm.createLayer(name, ts)?.setDepth(depth);
    // ---- วัตถุ ----
    for (const o of m.objects) {
      const c = center(o);
      if (o.type === 'prop') { const im = this.add.image(o.x, o.y, `${kid}/${o.props.image}`).setOrigin(0, 1).setFlipX(!!o.props.flip); im.setDepth(1000 + o.y - 6); }
      else if (o.type === 'npc') { this.add.ellipse(c.x, c.y - 2, 20, 7, 0x0f110e, 0.55).setDepth(998 + c.y); this.npc(o, kid); }
      else if (o.type === 'monster') this.mon(o, msg);
      else if (o.type === 'light') this.lamps.push({ x: c.x, y: c.y - 14, color: String(o.props.color ?? '#ffb45a'), radius: Math.min(12, Number(o.props.radius ?? 4)), flicker: !!o.props.flicker, seed: o.id * 3 });
      else if (o.type === 'plot') this.plots.set(o.id, this.add.image(c.x, c.y - 14, '__DEFAULT').setDepth(1000 + c.y - 8).setVisible(false));
      else if (o.type === 'gather') this.herb(o, kid);
      else if (o.type === 'sign') { this.add.rectangle(c.x, c.y - 8, 4, 18, 0x38281c).setDepth(1000 + c.y); this.add.rectangle(c.x, c.y - 19, 24, 14, 0x6a4d32).setStrokeStyle(2, 0x241a13).setDepth(1001 + c.y); }
      else if (o.type === 'portal') for (let i = 0; i < 3; i++) this.add.rectangle(c.x - 9 + i * 9, c.y - 14, 3, 3 + i % 2 * 3, 0xf6dc84, 0.9).setDepth(90002).setData('fly', i);
    }
    // ---- บรรยากาศ ----
    this.light = new LightLayer(this, String(m.props.ambient ?? '#8a8570'));
    if (!this.textures.exists('haze')) { const t = this.textures.createCanvas('haze', 256, 128)!, g = t.context; for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const v = Math.sin((x / 128) * 6.283 * 2 + Math.sin((y / 64) * 6.283) * 1.4) + Math.sin((y / 64) * 6.283 * 2 + Math.sin((x / 128) * 6.283) * 2); const a = Math.floor(Math.max(0, v) * 2) / 4; if (a) { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x * 2, y * 2, 2, 2); } } t.refresh(); }
    this.haze = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'haze').setOrigin(0).setScrollFactor(0).setDepth(90003).setAlpha(0.075).setTint(parseInt(String(m.props.haze ?? '#c9b98a').slice(1), 16)).setTileScale(2);
    this.snow = m.props.weather === 'snow' ? new Snow(this) : null;
    if (!this.snow) for (let i = 0; i < 18; i++) this.flies.push({ o: this.add.rectangle(0, 0, 2, 2, i % 3 ? 0xf6dc84 : 0xa0d9bb).setDepth(90004), x: Math.random() * m.w * T, y: Math.random() * m.h * T, s: Math.random() * 100 });
  }
  /** แผนที่มุมเฉียง: ฉาก แสง ป้าย และแปลงดินอยู่ในภาพแล้ว วางเฉพาะสิ่งที่เปลี่ยนได้ */
  buildIso() {
    const m = this.map, kid = m.id.split(':')[0], key = 'isoview', w = this.scale.width, h = this.scale.height;
    if (this.textures.exists(key)) this.textures.remove(key); this.view = this.textures.createCanvas(key, w, h)!; this.add.image(0, 0, key).setOrigin(0).setScrollFactor(0).setDepth(0);
    for (const o of m.objects) {
      const c = center(o), put = (g: Actor['o'], shadow = 0, lift = 0, plain = false) => this.actors.push({ o: g, near: c.near + lift, shadow, plain });
      if (o.type === 'npc') put(this.npc(o, kid), 11); else if (o.type === 'monster') put(this.mon(o, this.msg), 13);
      else if (o.type === 'plot') { const im = this.add.image(c.x, c.y + 5, '__DEFAULT').setOrigin(0.5, 1).setVisible(false); this.plots.set(o.id, im); put(im, 0, 0.3); }
      else if (o.type === 'gather') put(this.herb(o, kid), 0, 0.2);
      else if (o.type === 'portal') put(this.add.image(c.x, c.y, glowTile(this.game)).setData('portal', o.id), 0, 0.8, true);
    }
    if (m.props.weather === 'snow') this.snow = new Snow(this);
  }
  /** ตัวละครในมุมเฉียงวาดผ่านฉาก (ต้องซ่อนหลังของได้) กล้องของ Phaser จึงข้ามไป */
  crowd() { if (!iso) return []; const all = [...this.actors, ...[this.me, ...this.others.values()].map((w): Actor => ({ o: w.sprite, near: w.near, shadow: 11 }))]; this.cameras.main.ignore([...all.map((a) => a.o), ...[this.me, ...this.others.values()].map((w) => w.shadow)]); return all; }
  npc(o: MapObject, kid: string) {
    const c = center(o), n = S.content.npcs.get(o.name)!, key = `${kid}/images/${n.sprite}`, lpc = this.textures.getFrame(key, 0).height === 64, s = this.add.sprite(c.x, c.y, key, lpc ? 18 : 0).setOrigin(0.5, lpc ? 62 / 64 : 1).setDepth(1000 + c.y);
    if (lpc && this.textures.get(key).has('41')) { const k = `${key}:idle`; if (!this.anims.exists(k)) this.anims.create({ key: k, frames: this.anims.generateFrameNumbers(key, { frames: [40, 41] }), frameRate: 1.4, repeat: -1 }); s.play({ key: k, startFrame: o.id % 2 }); }
    return s;
  }
  mon(o: MapObject, msg: Extract<ServerMsg, { t: 'map' }>) {
    const c = center(o), d = S.content.monsters.get(o.name)!, key = `${o.name.split(':')[0]}/images/${d.sprite}`; this.idle(key, d.anim?.idle);
    const s = this.add.sprite(c.x, c.y + 3, key, 0).setOrigin(0.5, 1).setScale(d.boss && d.frame < 128 ? 2 : 1).setDepth(1000 + c.y).play({ key, startFrame: o.id % (d.anim?.idle ?? 1) }).setVisible(!msg.gone.includes(o.id)); this.mons.set(o.id, s); return s;
  }
  herb(o: MapObject, kid: string) {
    const c = center(o), it = S.content.items.get(String(o.props.item))!, im = o.props.image ? this.add.image(c.x, c.y + 6, `${kid}/images/${o.props.image}`).setOrigin(0.5, 1).setData('node', true) : this.add.image(c.x, c.y - 10, `${it.id.split(':')[0]}/images/items.png`, it.icon);
    this.herbs.set(o.id, im.setDepth(1000 + c.y)); return im;
  }
  idle(key: string, n?: number) { if (!this.anims.exists(key)) this.anims.create({ key, frames: this.anims.generateFrameNumbers(key, n ? { start: 0, end: n - 1 } : {}), frameRate: 5, repeat: -1 }); }
  addPlayer(p: PlayerView) {
    if (!this.map || p.id === S.id) return; this.others.get(p.id)?.destroy();
    const w = new Walker(this, p); if (p.to) w.path = R.findPath(this.map, p, p.to) ?? []; this.others.set(p.id, w);
  }
  drop(id: string) { this.others.get(id)?.destroy(); this.others.delete(id); ui.untag('p' + id); ui.untag('s' + id); }
  onWalk(m: Extract<ServerMsg, { t: 'walk' }>) { this.others.get(m.id)?.follow(this.map, m.from, m.to); }
  who(id: string) { return id === S.id ? this.me : this.others.get(id); }
  monster(id: number, gone: boolean) { this.mons.get(id)?.setVisible(!gone); if (gone) ui.untag('m' + id); }
  drawPlot(id: number) {
    const im = this.plots.get(id), p = S.plots[`${this.map.id}#${id}`]; if (!im) return;
    const s = p && S.content.items.get(p.seed); if (!p || !s) { im.setVisible(false); ui.untag('g' + id); return; }
    const k = Math.min(1, (hubNow() - p.at) / (R.growMs(s.minutes!, p.waters.length) / S.timeScale));
    im.setTexture(`${s.id.split(':')[0]}/images/crops.png`, s.cropRow! * 4 + (k >= 1 ? 3 : Math.floor(k * 3))).setVisible(true).setData('k', k);
  }

  // ---- การควบคุม ----
  create() {
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.ready || S.battle) return; (document.activeElement as HTMLElement)?.blur?.(); ui.closePanel();
      this.run = null; const hit = this.hit(p.worldX, p.worldY); if (hit) return this.approach(hit);
      this.after = null; const to = this.spot(p.worldX, p.worldY), path = to && R.findPath(this.map, this.me.next, to); if (path) this.go(path);
    });
  }
  pix(p: Point) { return center(p); }
  /** ขนาดแผนที่เป็นพิกเซล และภาพแผนที่ย่อ (map.ts) */
  extent() { return iso ? { w: iso.w, h: iso.h } : { w: this.map.w * T, h: this.map.h * T }; }
  chart(g: CanvasRenderingContext2D) {
    const still = iso?.scene.lights[iso.mood]?.still; if (still) { g.filter = iso!.meta.moods.length > 1 && iso!.mood === 'night' ? 'brightness(1.35)' : 'none'; g.drawImage(still, 0, 0); g.filter = 'none'; return; }
    const m = this.map; for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) { g.fillStyle = m.blocked[y * m.w + x] ? '#2c3526' : (x + y) % 2 ? '#7d8159' : '#777b54'; g.fillRect(x * T, y * T, T + 0.5, T + 0.5); }
  }
  /** เดินไปจุดที่กดบนแผนที่ใหญ่ ใกล้ทางออก คน หรือป้ายในระยะ near ให้ไปหาสิ่งนั้น */
  walkTo(x: number, y: number, near: number) {
    if (!this.ready || S.battle) return; this.run = null;
    const d = (o: Point) => Math.hypot(center(o).x - x, center(o).y - y), o = this.things().filter((o) => 'type' in o && ['portal', 'npc', 'worldgate'].includes(o.type) && d(o) < near).sort((a, b) => d(a) - d(b))[0]; if (o) return this.approach(o);
    this.after = null; const to = this.spot(x, y), path = to && this.path(to); if (path) this.go(path); else ui.toast('เดินไปตรงนั้นไม่ได้');
  }
  path(to: Point) { return R.findPath(this.map, this.me.next, to); }
  /** ของที่อยู่ใต้จุดที่กด ถ้าซ้อนกันเอาตัวที่อยู่ใกล้กล้องกว่า */
  hit(px: number, py: number) {
    const box = (o: MapObject | BattleMark) => { const d = 'type' in o ? o.type : 'monster'; return iso ? (d === 'worldgate' ? [40, 105, 10] : d === 'monster' ? [26, 48, 10] : d === 'npc' ? [16, 58, 8] : d === 'station' ? [28, 50, 14] : [22, 22, 13]) : [d === 'worldgate' ? 48 : d === 'monster' ? 32 : 16, d === 'worldgate' ? 126 : d === 'monster' || d === 'npc' ? 62 : 30, 2]; };
    return this.things().filter((o) => { const c = center(o), [side, up, down] = box(o); return Math.abs(px - c.x) <= side && py >= c.y - up && py <= c.y + down; }).sort((a, b) => center(b).y - center(a).y)[0];
  }
  /** ช่องเดินได้ตรงจุดที่กด ในมุมเฉียงถ้ากดโดนของให้ใช้ช่องว่างที่ใกล้สุด */
  spot(px: number, py: number): Point | null {
    if (!iso) return { x: Math.floor(px / T), y: Math.floor(py / T) };
    const p = iso.tile(px, py), x = Math.round(p.x), y = Math.round(p.y); if (R.walkable(this.map, x, y)) return { x, y };
    let best: Point | null = null, d = 9; for (let j = y - 3; j <= y + 3; j++) for (let i = x - 3; i <= x + 3; i++) { const q = (i - p.x) ** 2 + (j - p.y) ** 2; if (q < d && R.walkable(this.map, i, j)) { d = q; best = { x: i, y: j }; } }
    return best;
  }
  /** ทุกอย่างในแผนที่ที่กดใช้ได้ตอนนี้ */
  things(): (MapObject | BattleMark)[] {
    const busy = new Set([...this.marks.values()].map((b) => `${b.x},${b.y}`));
    return [...this.marks.values(), ...this.map.objects.filter((o) => ['npc', 'plot', 'gather', 'worldgate', 'sign', 'portal', 'station'].includes(o.type) || (o.type === 'monster' && this.mons.get(o.id)?.visible && !busy.has(`${o.x},${o.y}`)))];
  }
  label(o: MapObject | BattleMark) {
    if (!('type' in o)) return `ช่วยตี ${o.name} (${o.count}/${R.PARTY_MAX})`;
    switch (o.type) {
      case 'npc': return `คุยกับ ${S.content.npcs.get(o.name)!.name}`;
      case 'monster': { const m = S.content.monsters.get(o.name)!; return `สู้กับ ${m.name} เลเวล ${m.level}`; }
      case 'gather': return (S.gathered[`${this.map.id}#${o.id}`] ?? 0) > hubNow() ? `รออีก ${ui.left(S.gathered[`${this.map.id}#${o.id}`] - hubNow())}` : `${o.props.verb ?? 'เก็บ'} ${itemName(String(o.props.item))}`;
      case 'station': return `ใช้${o.props.title ?? 'โต๊ะงาน'}`;
      case 'worldgate': return 'เปิดประตูข้ามอาณาจักร'; case 'sign': return 'อ่านป้าย'; case 'portal': return `ไป ${S.content.maps.get(String(o.props.to))?.name ?? '?'}`;
      case 'plot': { const p = S.plots[`${this.map.id}#${o.id}`]; if (!p) return 'ปลูก'; return this.plots.get(o.id)?.getData('k') >= 1 ? (p.owner === S.id ? 'เก็บเกี่ยว' : `ของ ${p.ownerName}`) : `รดน้ำ${p.owner === S.id ? '' : `ให้ ${p.ownerName}`} (${p.waters.length}/${R.MAX_WATER})  เหลือ ${ui.left(p.at + R.growMs(S.content.items.get(p.seed)?.minutes ?? 0, p.waters.length) / S.timeScale - hubNow())}`; }
      default: return '';
    }
  }
  approach(o: MapObject | BattleMark) {
    const path = 'type' in o && o.type === 'portal' ? R.findPath(this.map, this.me.next, o) : R.pathBeside(this.map, this.me.next, o); if (!path) return;
    this.after = o; if (path.length) this.go(path); else if (!this.me.moving) this.act(o);
  }
  act(o: MapObject | BattleMark) {
    this.after = null; if (!('type' in o)) return S.net.send({ t: 'join', battle: o.id });
    { const dx = o.x - this.me.tile.x, dy = o.y - this.me.tile.y; this.me.dir = iso ? face(dx, dy, this.me.dir) : Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : dy < 0 ? 3 : 0; }
    if (o.type === 'worldgate') return ui.openGate(); if (o.type === 'station') return ui.openStation(o); if (o.type === 'sign') return ui.openSign(String(o.props.text));
    if (o.type === 'plot' && !S.plots[`${this.map.id}#${o.id}`]) return ui.openSeeds((seed) => S.net.send({ t: 'use', id: o.id, seed }));
    S.net.send({ t: 'use', id: o.id });
  }
  go(path: Point[]) {
    const from = this.me.next, to = path.at(-1) ?? from; this.me.path = this.me.t > 0 ? [from, ...path] : path;
    S.net.send({ t: 'go', from, to }); // ส่งแค่จุดหมาย ทุกจอวาดการเดินเอง
  }
  key(dir: string, down: boolean) { this.held = this.held.filter((k) => k !== dir); if (down) this.held.unshift(dir); }
  steer() {
    const w = this.me; if (!this.held.length) { if (this.run && w.path.length > 1) this.go([]); this.run = null; return; }
    const V = { down: [0, 1], up: [0, -1], left: [-1, 0], right: [1, 0] } as Record<string, number[]>; let x = 0, y = 0; for (const k of this.held) { x += V[k][0]; y += V[k][1]; } if (!x && !y) [x, y] = V[this.held[0]];
    if (iso) [x, y] = [Math.sign(x + y), Math.sign(y - x)]; // ปุ่มคือทิศบนจอ: ขึ้น = (-1,-1) ขวา = (1,-1)
    if (this.run && this.run.x === x && this.run.y === y && w.path.length > 1) return;
    const ok = (a: Point, dx: number, dy: number) => R.walkable(this.map, a.x + dx, a.y + dy) && (!dx || !dy || (R.walkable(this.map, a.x + dx, a.y) && R.walkable(this.map, a.x, a.y + dy)));
    const line = (dx: number, dy: number) => { const path: Point[] = []; for (let a = w.next; path.length < 6 && ok(a, dx, dy); path.push(a)) a = { x: a.x + dx, y: a.y + dy }; return path; };
    let path = line(x, y); if (!path.length && x && y) path = [line(x, 0), line(0, y)].sort((a, b) => b.length - a.length)[0].slice(0, 2); // ติดมุม: ไถลไปตามขอบ
    else if (!path.length && iso) path = (x ? [line(x, 1), line(x, -1)] : [line(1, y), line(-1, y)]).sort((a, b) => b.length - a.length)[0].slice(0, 1);
    if (path.length) { this.after = null; this.run = { x, y }; ui.closePanel(); this.go(path); } else { this.run = null; if (!w.moving) w.dir = DIR.indexOf(this.held[0] as (typeof DIR)[number]); }
  }
  nearest() { const all = this.things().filter((o) => R.near(o, this.me.tile)), d = (o: Point) => Math.abs(o.x - this.me.tile.x) + Math.abs(o.y - this.me.tile.y); return all.sort((a, b) => d(a) - d(b))[0]; }
  interact() { if (ui.panelOpen()) return ui.closePanel(); const o = this.ready && !S.battle && !this.me.moving && this.nearest(); if (o) this.approach(o); }

  update(time: number, dt: number) {
    if (!this.ready) return;
    const cam = this.cameras.main, z = this.zoom;
    if (!S.battle) this.steer();
    const was = this.me.tile, moving = this.me.moving; this.me.update(Math.min(dt, 250)); for (const w of this.others.values()) w.update(Math.min(dt, 1000));
    if (moving && !this.me.moving && this.after) this.act(this.after);
    if (was !== this.me.tile && !this.me.moving) { const p = this.map.objects.find((o) => o.type === 'portal' && o.x === this.me.tile.x && o.y === this.me.tile.y); if (p) S.net.send({ t: 'use', id: p.id }); }
    cam.centerOn(this.me.sprite.x, this.me.sprite.y - 16);
    const cx = cam.worldView.x || cam.scrollX, cy = cam.worldView.y || cam.scrollY, sx = Math.round(cam.scrollX), sy = Math.round(cam.scrollY); void cx; void cy;
    if (Math.floor(time / 400) !== Math.floor((time - dt) / 400)) { for (const id of this.plots.keys()) this.drawPlot(id); for (const [id, im] of this.herbs) { const ok = (S.gathered[`${this.map.id}#${id}`] ?? 0) <= hubNow(); if (im.getData('node')) im.setAlpha(ok ? 1 : 0.4); else im.setVisible(ok); } }
    this.haze?.setTilePosition(Math.floor(time / 90) + sx / 2, sy / 2);
    this.snow?.update(time, sx, sy);
    for (const f of this.flies) { const t = time / 1000 + f.s; f.o.setPosition(Math.round((f.x + Math.sin(t * 0.7) * 26) / 2) * 2, Math.round((f.y + Math.sin(t * 1.1 + 2) * 16) / 2) * 2).setVisible(Math.sin(t * 1.9) > -0.2); }
    const walkers = [this.me, ...this.others.values()];
    if (iso && this.view) { const all = this.crowd(); for (const a of all) if (a.o.getData('portal')) a.o.setAlpha(Math.round((0.62 + 0.3 * Math.sin(time / 420)) * 12) / 12); iso.paint(this.view.context, sx, sy, hubNow(), time, all, this.mood); this.view.refresh(); }
    this.light?.draw([...this.lamps, ...walkers.map((w, i) => ({ x: w.sprite.x, y: w.sprite.y - 18, color: '#d99a55', radius: 2.7, flicker: false, seed: i }))], time, sx, sy);
    // ---- ป้าย DOM ----
    const px = (x: number) => (x - sx) * z, py = (y: number) => (y - sy) * z, mk = (cls: string, text: string) => () => ui.h('div', { class: cls }, text);
    for (const w of walkers) {
      const id = w.view.id; if (w !== this.me) ui.tag('p' + id, px(w.sprite.x), py(w.sprite.y - 48), mk('', '')).textContent = `${w.view.name} · ${w.view.level}${w.view.battle ? ' ⚔' : ''}`;
      if (w.say && w.say.until > time) ui.tag('s' + id, px(w.sprite.x), py(w.sprite.y - 58), mk('say', '')).textContent = w.say.text; else ui.untag('s' + id);
    }
    for (const o of this.map.objects) if (o.type === 'npc') ui.tag('n' + o.id, px(center(o).x), py(center(o).y - (iso ? 54 : 48)), mk('npc', S.content.npcs.get(o.name)!.name));
    for (const [id, im] of this.plots) if (im.visible && im.getData('k') >= 1) ui.tag('g' + id, px(im.x), py(im.y - 14), mk('mark', 'สุก')); else ui.untag('g' + id);
    for (const b of this.marks.values()) ui.tag('b' + b.id, px(center(b).x), py(center(b).y - 60), mk('mark', '')).textContent = `กำลังสู้ ${b.count}/${R.PARTY_MAX}`;
    const n = !S.battle && !this.me.moving && !ui.panelOpen() && this.nearest();
    if (n) { const c = center(n), t = 'type' in n ? n.type : '', lift = t === 'worldgate' ? (iso ? 112 : 148) : t === 'plot' || t === 'gather' || t === 'portal' ? 34 : 66; ui.tag('hint', px(c.x), py(c.y - lift), mk('hint', '')).textContent = `E  ${this.label(n)}`; } else ui.untag('hint');
  }
}
