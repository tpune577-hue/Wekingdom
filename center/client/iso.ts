// ฉากมุมเฉียง 2:1 ของแผนที่: วาดภาพฉาก (iso/scene.js) แล้วแทรกตัวละครตามความลึก ซ่อนหลังของที่บัง และย้อมแสงของจุดที่ยืน
import type Phaser from 'phaser';
import type { Point } from '../core/types.ts';
import { imageUrl } from './assets.ts';
import { Glow } from './iso/glow.ts';
import { LAMPS, Scene } from './iso/scene.js';

const KX = 22.627417, KY = 11.313708, KZ = 27.712813, R2 = Math.SQRT1_2, BIAS = 0.16, GHOST = 0.27, FADE = 3000;
type Grid = { cell: number; w: number; h: number; data: string };
type Meta = { view: [number, number, number, number]; org: [number, number]; moods: string[]; light: Grid; ground?: Grid & { g: number } };
type Obj = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;
/** สิ่งที่ยืนในฉาก: near = ระยะเข้าหากล้อง, shadow = ครึ่งความกว้างของเงา, plain = ไม่ย้อมแสง */
export type Actor = { o: Obj; near: number; shadow?: number; plain?: boolean };
const bytes = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/** ช่วงของวันจากเวลาเซิร์ฟเวอร์ ทุกคนเห็นตรงกัน: เช้า 10 นาที เย็น 4 นาที กลางคืน 8 นาที */
export function moodAt(now: number, moods: string[]) { const t = (now / 60_000) % 22, m = t < 10 ? 'morning' : t < 14 ? 'sunset' : 'night'; return moods.includes(m) ? m : moods[0]; }

export class Iso {
  glow: Glow; scene: Scene; meta: Meta; depth: Uint16Array; shine: Uint8Array; ground: Uint8Array | null; mood = ''; from: string | null = null; since = 0; loading = '';
  stamps = new WeakMap<Obj, Map<string, { key: string; c: HTMLCanvasElement; x: number; y: number }>>(); second: HTMLCanvasElement | null = null;
  constructor(scene: Scene, meta: Meta, depth: Uint16Array) { this.scene = scene; this.meta = meta; this.depth = depth; this.shine = bytes(meta.light.data); this.ground = meta.ground ? bytes(meta.ground.data) : null;
    this.glow = new Glow(scene.meta, (x, y, near) => x >= 0 && y >= 0 && x < scene.w && y < scene.h && depth[y * scene.w + x] > (near + 1.2 + 60) * 50);
  }
  static async load(kid: string, map: string, now: number) {
    const url = (f: string) => imageUrl(kid, `iso/${map}/${f}`);
    const [scene, meta, d] = await Promise.all([Scene.load(url), fetch(url('iso.json')).then((r) => r.json() as Promise<Meta>), fetch(url('depth.png')).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }))]);
    const c = canvas(d.width, d.height), g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(d, 0, 0);
    const a = g.getImageData(0, 0, d.width, d.height).data, depth = new Uint16Array(d.width * d.height); for (let i = 0; i < depth.length; i++) depth[i] = a[i * 4 + 2] ? 0 : (a[i * 4] << 8) | a[i * 4 + 1];
    const iso = new Iso(scene, meta, depth); iso.mood = moodAt(now, meta.moods); await scene.light(iso.mood); return iso;
  }
  get w() { return this.scene.w; } get h() { return this.scene.h; }
  height(X: number, Y: number) { const q = this.meta.ground; if (!q) return 0; const i = Math.floor((X - this.meta.org[0]) / q.g), j = Math.floor((this.meta.org[1] - Y) / q.g); return i < 0 || j < 0 || i >= q.w || j >= q.h ? 0 : this.ground![j * q.w + i] / 100 - 1; }
  /** ช่อง (มีเศษได้) → พิกเซลในภาพ และระยะเข้าหากล้อง */
  at(p: Point) { const [W, H, cx, cy] = this.meta.view, X = this.meta.org[0] + p.x + 0.5, Y = this.meta.org[1] - p.y - 0.5; return { x: W / 2 + KX * (X - cx + (Y - cy)), y: H / 2 + KY * (X - cx - (Y - cy)) - KZ * this.height(X, Y), near: (X - Y) * R2 }; }
  /** พิกเซลในภาพ → ช่อง (มีเศษ) */
  tile(u: number, v: number): Point {
    const [W, H, cx, cy] = this.meta.view; let X = 0, Y = 0, z = 0;
    for (let i = 0; i < 4; i++) { const a = (u - W / 2) / KX, b = (v - H / 2 + KZ * z) / KY; X = cx + (a + b) / 2; Y = cy + (a - b) / 2; z = this.height(X, Y); }
    return { x: X - this.meta.org[0] - 0.5, y: this.meta.org[1] - Y - 0.5 };
  }

  /** ตัดส่วนที่ถูกบังและย้อมแสง แล้วเก็บไว้ใช้ซ้ำจนกว่าจะขยับ */
  stamp(a: Actor, mood: string) {
    const o = a.o, f = o.frame, x = Math.round(o.x), y = Math.round(o.y), key = `${o.texture.key} ${f.name} ${x} ${y} ${o.flipX} ${o.scaleX}`;
    let all = this.stamps.get(o); if (!all) this.stamps.set(o, (all = new Map())); const hit = all.get(mood); if (hit?.key === key) return hit;
    const w = Math.ceil(f.cutWidth * o.scaleX), h = Math.ceil(f.cutHeight * o.scaleY), s = a.shadow ?? 0, x0 = Math.min(x - Math.round(w * o.originX), x - s), x1 = Math.max(x0 + w, x + s), y0 = y - Math.round(h * o.originY), y1 = Math.max(y0 + h, y + Math.ceil(s / 2) + 1);
    const c = hit && hit.c.width === x1 - x0 && hit.c.height === y1 - y0 ? hit.c : canvas(x1 - x0, y1 - y0), g = c.getContext('2d', { willReadFrequently: true })!; g.clearRect(0, 0, c.width, c.height); g.imageSmoothingEnabled = false;
    if (s) { g.fillStyle = 'rgba(12,14,30,.42)'; for (let j = -Math.floor(s / 2); j <= Math.floor(s / 2); j++) { const r = Math.round(s * Math.sqrt(1 - (j / (s / 2 + 0.5)) ** 2)); g.fillRect(x - x0 - r, y - y0 + j - 1, r * 2, 1); } }
    g.save(); g.translate(x - Math.round(w * o.originX) - x0 + (o.flipX ? w : 0), 0); if (o.flipX) g.scale(-1, 1); g.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.cutWidth, f.cutHeight, 0, 0, w, h); g.restore();
    const im = g.getImageData(0, 0, c.width, c.height), d = im.data, W = this.w, H = this.h, lim = (a.near + BIAS + 60) * 50, L = this.meta.light, m = this.meta.moods.indexOf(mood);
    const k = (m * L.w * L.h + Math.min(L.h - 1, Math.max(0, Math.floor((y - 8) / L.cell))) * L.w + Math.min(L.w - 1, Math.max(0, Math.floor(x / L.cell)))) * 3, [r, gg, b] = a.plain ? [1, 1, 1] : [0, 1, 2].map((i) => this.shine[k + i] / 128);
    for (let j = 0, i = 0; j < c.height; j++) for (let q = 0; q < c.width; q++, i += 4) {
      if (!d[i + 3]) continue; d[i] *= r; d[i + 1] *= gg; d[i + 2] *= b;
      const u = x0 + q, v = y0 + j; if (u >= 0 && v >= 0 && u < W && v < H && this.depth[v * W + u] > lim) d[i + 3] *= GHOST;
    }
    g.putImageData(im, 0, 0); const out = { key, c, x: x0, y: y0 }; all.set(mood, out); return out;
  }
  layers(actors: Actor[], v: number[], mood: string) {
    return actors.filter(({ o }) => o.visible && o.alpha > 0 && o.x > v[0] - 90 && o.x < v[2] + 90 && o.y > v[1] - 20 && o.y < v[3] + 130).map((a): [number, (g: CanvasRenderingContext2D) => void] => [a.near, (g) => { const s = this.stamp(a, mood); g.globalAlpha = a.o.alpha; g.drawImage(s.c, s.x, s.y); g.globalAlpha = 1; }]);
  }
  /** วาดส่วนที่กล้องเห็น (x, y = มุมซ้ายบน) */
  paint(g: CanvasRenderingContext2D, x: number, y: number, now: number, time: number, actors: Actor[], want?: string) {
    const w = g.canvas.width, h = g.canvas.height, v = [x, y, x + w, y + h], T = time / 1000, to = want && this.meta.moods.includes(want) ? want : moodAt(now, this.meta.moods);
    if (to !== this.mood && !this.from && this.loading !== to) { this.loading = to; Promise.resolve(this.scene.light(to)).then(() => { this.from = this.mood; this.mood = to; this.since = -1; }, () => 0).finally(() => { this.loading = ''; }); }
    if (this.from && this.since < 0) this.since = time;
    const u = this.from ? Math.min(1, (time - this.since) / FADE) : 1, old = this.from ?? this.mood, lamps = (LAMPS[old] ?? 1) * (1 - u) + (LAMPS[this.mood] ?? 1) * u;
    const one = (g: CanvasRenderingContext2D, mood: string) => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#12140e'; g.fillRect(0, 0, w, h); g.setTransform(1, 0, 0, 1, -x, -y); this.scene.draw(g, T, mood, { lamps, view: v, between: this.layers(actors, v, mood) }); g.setTransform(1, 0, 0, 1, 0, 0); };
    one(g, old);
    if (this.from) {
      if (!this.second || this.second.width !== w || this.second.height !== h) this.second = canvas(w, h);
      one(this.second.getContext('2d')!, this.mood); g.globalAlpha = u; g.drawImage(this.second, 0, 0); g.globalAlpha = 1; if (u >= 1) this.from = null;
    }
    g.setTransform(1, 0, 0, 1, -x, -y); this.glow.draw(g, T, lamps, v); g.setTransform(1, 0, 0, 1, 0, 0);
  }
}

/** แผ่นพื้นเรืองแสงของจุดเปลี่ยนแผนที่ */
export function glowTile(game: Phaser.Game) {
  if (game.textures.exists('iso:portal')) return 'iso:portal'; const c = canvas(46, 24), g = c.getContext('2d')!;
  for (let y = 0; y < 24; y++) { const r = Math.round(23 * (1 - Math.abs(y - 11.5) / 12)); g.fillStyle = 'rgba(246,220,132,.30)'; g.fillRect(23 - r, y, r * 2, 1); g.fillStyle = 'rgba(255,240,180,.95)'; if (r > 2) { g.fillRect(23 - r, y, 3, 1); g.fillRect(20 + r, y, 3, 1); } else g.fillRect(23 - r, y, r * 2, 1); }
  game.textures.addCanvas('iso:portal', c); return 'iso:portal';
}
