import Phaser from 'phaser';
import type { BattleMark, PlayerView, ServerMsg } from '../core/hub.ts';
import * as R from '../core/rules.ts';
import type { GameMap, MapObject, Point } from '../core/types.ts';
import { ROW, loadKingdomArt } from './assets.ts';
import { LightLayer, type Lamp } from './light.ts';
import { Snow } from './snow.ts';
import { sound } from './sound.ts';
import { S, hubNow, itemName } from './state.ts';
import * as ui from './ui.ts';

const T = R.TILE, center = (p: Point) => ({ x: p.x * T + 16, y: p.y * T + 30 });
const DIR = ['down', 'left', 'right', 'up'] as const;

/** ตัวละครที่เดินตามเส้นทางทีละช่อง ใช้ทั้งตัวเราและเพื่อน */
class Walker {
  sprite: Phaser.GameObjects.Sprite; shadow: Phaser.GameObjects.Ellipse; tile: Point; path: Point[] = []; t = 0; dir = 0; walked = 0; view: PlayerView; say?: { text: string; until: number };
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
      const n = this.path[0]; this.dir = n.x < this.tile.x ? 1 : n.x > this.tile.x ? 2 : n.y < this.tile.y ? 3 : 0;
      const step = Math.min(left, 1 - this.t); this.t += step; left -= step; this.walked += step;
      if (this.t >= 0.9999) { this.tile = n; this.onStep?.(); this.path.shift(); this.t = 0; }
    }
    this.sync();
  }
  sync() {
    const a = center(this.tile), b = center(this.next), x = Math.round(a.x + (b.x - a.x) * this.t), y = Math.round(a.y + (b.y - a.y) * this.t);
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
  light!: LightLayer; lamps: Lamp[] = []; flies: { o: Phaser.GameObjects.Rectangle; x: number; y: number; s: number }[] = []; haze!: Phaser.GameObjects.TileSprite; snow: Snow | null = null;
  after: MapObject | BattleMark | null = null; held: string[] = []; run: Point | null = null; ready = false; job = 0; msg!: Extract<ServerMsg, { t: 'map' }>; zoom = 2;
  constructor() { super('world'); }

  async enter(m: Extract<ServerMsg, { t: 'map' }>) {
    const job = ++this.job, map = S.content.maps.get(m.map)!, k = S.content.bundles.find((b) => b.kingdom.id === m.map.split(':')[0])!.kingdom;
    this.ready = false; this.msg = m; S.plots = m.plots; S.gathered = m.gathered; ui.clearTags(); ui.closePanel();
    const fresh = this.map?.id !== map.id; this.map = map;
    await loadKingdomArt(this.game, k.id); if (job !== this.job) return;
    this.build(); if (fresh) ui.place(map.name, k.name);
  }
  build() {
    if (!this.msg) return;
    const m = this.map, kid = m.id.split(':')[0], msg = this.msg; this.children.removeAll(true); this.tweens.killAll();
    this.others.clear(); this.marks.clear(); this.mons.clear(); this.plots.clear(); this.herbs.clear(); this.lamps = []; this.flies = []; this.after = null;
    // ---- ชั้น tile จาก Tiled ----
    const sets = m.tiled.tilesets.filter((t: any) => t.image);
    this.cache.tilemap.add(m.id, { format: Phaser.Tilemaps.Formats.TILED_JSON, data: { ...m.tiled, tilesets: sets, layers: m.tiled.layers.filter((l: any) => l.type === 'tilelayer') } });
    const tm = this.make.tilemap({ key: m.id }), ts = sets.map((t: any) => tm.addTilesetImage(t.name, `${kid}/${t.image}`)!);
    for (const [name, depth] of [['ground', 0], ['detail', 1], ['walls', 2], ['above', 80000]] as const) if (tm.getLayerIndex(name) !== null) tm.createLayer(name, ts)?.setDepth(depth);
    // ---- วัตถุ ----
    for (const o of m.objects) {
      const c = center(o);
      if (o.type === 'prop') { const im = this.add.image(o.x, o.y, `${kid}/${o.props.image}`).setOrigin(0, 1).setFlipX(!!o.props.flip); im.setDepth(1000 + o.y - 6); }
      else if (o.type === 'npc') { const n = S.content.npcs.get(o.name)!; this.add.ellipse(c.x, c.y - 2, 20, 7, 0x0f110e, 0.55).setDepth(998 + c.y); const key = `${kid}/images/${n.sprite}`, lpc = this.textures.getFrame(key, 0).height === 64, s = this.add.sprite(c.x, c.y, key, lpc ? 18 : 0).setOrigin(0.5, lpc ? 62 / 64 : 1).setDepth(1000 + c.y);
        if (lpc && this.textures.get(key).has('41')) { const k = `${key}:idle`; if (!this.anims.exists(k)) this.anims.create({ key: k, frames: this.anims.generateFrameNumbers(key, { frames: [40, 41] }), frameRate: 1.4, repeat: -1 }); s.play({ key: k, startFrame: o.id % 2 }); } }
      else if (o.type === 'monster') { const d = S.content.monsters.get(o.name)!, key = `${o.name.split(':')[0]}/images/${d.sprite}`; this.idle(key, d.anim?.idle); const s = this.add.sprite(c.x, c.y + 3, key, 0).setOrigin(0.5, 1).setScale(d.boss && d.frame < 128 ? 2 : 1).setDepth(1000 + c.y).play({ key, startFrame: o.id % (d.anim?.idle ?? 1) }).setVisible(!msg.gone.includes(o.id)); this.mons.set(o.id, s); }
      else if (o.type === 'light') this.lamps.push({ x: c.x, y: c.y - 14, color: String(o.props.color ?? '#ffb45a'), radius: Math.min(12, Number(o.props.radius ?? 4)), flicker: !!o.props.flicker, seed: o.id * 3 });
      else if (o.type === 'plot') this.plots.set(o.id, this.add.image(c.x, c.y - 14, '__DEFAULT').setDepth(1000 + c.y - 8).setVisible(false));
      else if (o.type === 'gather') { const it = S.content.items.get(String(o.props.item))!; const im = o.props.image ? this.add.image(c.x, c.y + 6, `${kid}/images/${o.props.image}`).setOrigin(0.5, 1).setData('node', true) : this.add.image(c.x, c.y - 10, `${it.id.split(':')[0]}/images/items.png`, it.icon); this.herbs.set(o.id, im.setDepth(1000 + c.y)); }
      else if (o.type === 'sign') { this.add.rectangle(c.x, c.y - 8, 4, 18, 0x38281c).setDepth(1000 + c.y); this.add.rectangle(c.x, c.y - 19, 24, 14, 0x6a4d32).setStrokeStyle(2, 0x241a13).setDepth(1001 + c.y); }
      else if (o.type === 'portal') for (let i = 0; i < 3; i++) this.add.rectangle(c.x - 9 + i * 9, c.y - 14, 3, 3 + i % 2 * 3, 0xf6dc84, 0.9).setDepth(90002).setData('fly', i);
    }
    // ---- คน ----
    let steps = 0;
    this.me = new Walker(this, { id: S.id, name: S.me?.name ?? '', look: S.me?.look ?? 0, level: 1, x: msg.x, y: msg.y, to: null, battle: null }); this.me.onStep = () => { if (++steps % 2) sound('sfx/movement/grass-step', 0.25); };
    for (const p of msg.players) this.addPlayer(p);
    for (const b of msg.battles) this.marks.set(b.id, b);
    // ---- บรรยากาศ ----
    this.light = new LightLayer(this, String(m.props.ambient ?? '#8a8570'));
    if (!this.textures.exists('haze')) { const t = this.textures.createCanvas('haze', 256, 128)!, g = t.context; for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const v = Math.sin((x / 128) * 6.283 * 2 + Math.sin((y / 64) * 6.283) * 1.4) + Math.sin((y / 64) * 6.283 * 2 + Math.sin((x / 128) * 6.283) * 2); const a = Math.floor(Math.max(0, v) * 2) / 4; if (a) { g.fillStyle = `rgba(255,255,255,${a})`; g.fillRect(x * 2, y * 2, 2, 2); } } t.refresh(); }
    this.haze = this.add.tileSprite(0, 0, this.scale.width, this.scale.height, 'haze').setOrigin(0).setScrollFactor(0).setDepth(90003).setAlpha(0.075).setTint(parseInt(String(m.props.haze ?? '#c9b98a').slice(1), 16)).setTileScale(2);
    this.snow = m.props.weather === 'snow' ? new Snow(this) : null;
    if (!this.snow) for (let i = 0; i < 18; i++) this.flies.push({ o: this.add.rectangle(0, 0, 2, 2, i % 3 ? 0xf6dc84 : 0xa0d9bb).setDepth(90004), x: Math.random() * m.w * T, y: Math.random() * m.h * T, s: Math.random() * 100 });
    for (const id of this.plots.keys()) this.drawPlot(id);
    const cam = this.cameras.main, w = m.w * T, hh = m.h * T, mx = Math.max(0, (this.scale.width - w) / 2), my = Math.max(0, (this.scale.height - hh) / 2);
    cam.setBounds(-mx, -my, Math.max(w, this.scale.width), Math.max(hh, this.scale.height)).setRoundPixels(true); cam.centerOn(this.me.sprite.x, this.me.sprite.y); this.ready = true;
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
      const x = Math.floor(p.worldX / T), y = Math.floor(p.worldY / T), at = { x, y }; this.run = null;
      const hit = this.things().filter((o) => { const d = 'type' in o ? o.type : 'mark'; const up = d === 'worldgate' ? 3 : d === 'monster' ? 1 : d === 'npc' ? 1 : 0, side = d === 'worldgate' ? 1 : d === 'monster' ? 0.5 : 0; const fx = p.worldX / T - 0.5 - o.x; return Math.abs(fx) <= side + 0.5 && y <= o.y && y >= o.y - up; })[0];
      if (hit) this.approach(hit); else { this.after = null; const path = R.findPath(this.map, this.me.next, at); if (path) this.go(path); }
    });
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
    this.me.dir = Math.abs(o.x - this.me.tile.x) > Math.abs(o.y - this.me.tile.y) ? (o.x < this.me.tile.x ? 1 : 2) : o.y < this.me.tile.y ? 3 : 0;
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
    const d = this.held[0], w = this.me; if (!d) { if (this.run && w.path.length > 1) this.go([]); this.run = null; return; }
    const v = { down: { x: 0, y: 1 }, up: { x: 0, y: -1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 } }[d]!;
    if (this.run && this.run.x === v.x && this.run.y === v.y && w.path.length > 1) return;
    const path: Point[] = []; for (let i = 1, s = w.next; i <= 6 && R.walkable(this.map, s.x + v.x * i, s.y + v.y * i); i++) path.push({ x: s.x + v.x * i, y: s.y + v.y * i });
    if (path.length) { this.after = null; this.run = v; ui.closePanel(); this.go(path); } else { this.run = null; if (!w.moving) w.dir = DIR.indexOf(d as (typeof DIR)[number]); }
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
    this.haze.setTilePosition(Math.floor(time / 90) + sx / 2, sy / 2);
    this.snow?.update(time, sx, sy);
    for (const f of this.flies) { const t = time / 1000 + f.s; f.o.setPosition(Math.round((f.x + Math.sin(t * 0.7) * 26) / 2) * 2, Math.round((f.y + Math.sin(t * 1.1 + 2) * 16) / 2) * 2).setVisible(Math.sin(t * 1.9) > -0.2); }
    const walkers = [this.me, ...this.others.values()];
    this.light.draw([...this.lamps, ...walkers.map((w, i) => ({ x: w.sprite.x, y: w.sprite.y - 18, color: '#d99a55', radius: 2.7, flicker: false, seed: i }))], time, sx, sy);
    // ---- ป้าย DOM ----
    const px = (x: number) => (x - sx) * z, py = (y: number) => (y - sy) * z, mk = (cls: string, text: string) => () => ui.h('div', { class: cls }, text);
    for (const w of walkers) {
      const id = w.view.id; if (w !== this.me) ui.tag('p' + id, px(w.sprite.x), py(w.sprite.y - 48), mk('', '')).textContent = `${w.view.name} · ${w.view.level}${w.view.battle ? ' ⚔' : ''}`;
      if (w.say && w.say.until > time) ui.tag('s' + id, px(w.sprite.x), py(w.sprite.y - 58), mk('say', '')).textContent = w.say.text; else ui.untag('s' + id);
    }
    for (const o of this.map.objects) if (o.type === 'npc') ui.tag('n' + o.id, px(o.x * T + 16), py(o.y * T - 18), mk('npc', S.content.npcs.get(o.name)!.name));
    for (const [id, im] of this.plots) if (im.visible && im.getData('k') >= 1) ui.tag('g' + id, px(im.x), py(im.y - 14), mk('mark', 'สุก')); else ui.untag('g' + id);
    for (const b of this.marks.values()) ui.tag('b' + b.id, px(b.x * T + 16), py(b.y * T - 30), mk('mark', '')).textContent = `กำลังสู้ ${b.count}/${R.PARTY_MAX}`;
    const n = !S.battle && !this.me.moving && !ui.panelOpen() && this.nearest();
    if (n) { const lift = 'type' in n && n.type === 'worldgate' ? 118 : 'type' in n && (n.type === 'plot' || n.type === 'gather' || n.type === 'portal') ? 4 : 36; ui.tag('hint', px(n.x * T + 16), py(n.y * T - lift), mk('hint', '')).textContent = `E  ${this.label(n)}`; } else ui.untag('hint');
  }
}
