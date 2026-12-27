// เสียงและเอฟเฟกต์จากคลังกลาง library/ โหลดเมื่อใช้ครั้งแรก โหลดไม่ได้ก็เล่นต่อแบบเงียบ
import type Phaser from 'phaser';
const KEY = 'realm:mute', buffers = new Map<string, Promise<AudioBuffer | null>>(), last = new Map<string, number>();
let ctx: AudioContext | null = null, out: GainNode | null = null, mute = false;
try { mute = localStorage.getItem(KEY) === '1'; } catch { /* โหมดส่วนตัว */ }
export const muted = () => mute;
export function setMuted(v: boolean) { mute = v; try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* โหมดส่วนตัว */ } if (out) out.gain.value = v ? 0 : 0.5; }
// เบราว์เซอร์ให้เปิดเสียงได้หลังผู้เล่นแตะครั้งแรกเท่านั้น
const unlock = () => { if (typeof AudioContext === 'undefined') return; if (!ctx) { ctx = new AudioContext(); out = ctx.createGain(); out.gain.value = mute ? 0 : 0.5; out.connect(ctx.destination); } if (ctx.state === 'suspended') void ctx.resume(); };
for (const e of ['pointerup', 'keydown']) addEventListener(e, unlock, true);
export function sound(id: string, volume = 1) {
  const now = performance.now(); if (mute || !ctx || !out || document.hidden || now - (last.get(id) ?? -1e9) < 70) return; last.set(id, now);
  const c = ctx, to = out; let b = buffers.get(id);
  if (!b) { b = fetch(`/library/${id}.wav`).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject())).then((a) => c.decodeAudioData(a)).catch(() => null); buffers.set(id, b); }
  void b.then((buf) => { if (!buf || mute || performance.now() - now > 1500) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = buf; g.gain.value = volume; s.connect(g).connect(to); s.start(); });
}

type Fx = { id: string; w: number; h: number; frames: number; ms: number; foot?: number; hit?: number; mouth?: [number, number] };
let list: Promise<Map<string, Fx>> | null = null; const loads = new Map<string, Promise<string | null>>();
/** ข้อมูลของเอฟเฟกต์ที่โหลดแล้ว: foot = ระดับพื้นในเฟรม, mouth = จุดที่พ่นออกมา, hit = มิลลิวินาทีที่โดนเป้า */
const info = new Map<string, Fx>();
const sheet = (scene: Phaser.Scene, id: string) => {
  let p = loads.get(id); if (p) return p;
  list ??= fetch('/library/catalog.json').then((r) => (r.ok ? r.json() : [])).catch(() => []).then((a: Fx[]) => new Map(a.map((x) => [x.id, x])));
  p = list.then((m) => new Promise<string | null>((ok) => {
    const f = m.get(id), im = new Image(); if (!f?.frames || !id.startsWith('fx/')) return ok(null);
    im.onerror = () => ok(null); im.onload = () => { const key = `lib/${id}`; scene.textures.addSpriteSheet(key, im, { frameWidth: f.w, frameHeight: f.h }); scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(key, { start: 0, end: f.frames - 1 }), frameRate: 1000 / f.ms }); info.set(id, f); ok(key); };
    im.src = `/library/${id}.png`;
  }));
  loads.set(id, p); return p;
};
export const preload = (scene: Phaser.Scene, ids: (string | undefined)[]) => { for (const i of ids) if (i) void sheet(scene, i); };
const footOf = (id: string) => { const f = info.get(id); return f?.foot === undefined ? 0.5 : f.foot / f.h; };
/** เล่นเอฟเฟกต์ครั้งเดียว (x, y = กึ่งกลาง) ถ้าภาพยังมาไม่ถึงใน 0.4 วินาทีก็ข้าม */
export function effect(scene: Phaser.Scene, id: string, x: number, y: number, o: { scale?: number; flip?: boolean; depth?: number } = {}) {
  const t = performance.now();
  void sheet(scene, id).then((key) => { if (!key || performance.now() - t > 400 || !scene.scene.isActive()) return; const s = scene.add.sprite(x, y, key).setScale(o.scale ?? 1).setFlipX(!!o.flip).setDepth(o.depth ?? 5000).play(key); s.once('animationcomplete', () => s.destroy()); });
}
/** เอฟเฟกต์ที่ยืนบนพื้น (x, y = เท้า) และค้างเฟรมสุดท้ายไว้ ผู้เรียกลบเอง คืน null ถ้าไม่มีภาพ */
export async function stand(scene: Phaser.Scene, id: string, x: number, y: number, o: { scale: number; depth: number; from?: number }) {
  const key = await sheet(scene, id); if (!key || !scene.scene.isActive()) return null;
  return scene.add.sprite(x, y, key).setOrigin(0.5, footOf(id)).setScale(o.scale).setDepth(o.depth).play({ key, startFrame: o.from ?? 0 });
}
type Spot = { x: number; y: number }; // y = เท้า
/** ท่าที่มีจังหวะโดน (มี hit ใน catalog): พ่นจากปากไปหาเป้า หรือลงที่เท้าเป้า คืนเวลาที่ต้องรอจนโดน หรือ null ถ้าเป็นเอฟเฟกต์ธรรมดาหรือยังโหลดไม่เสร็จ */
export function strike(scene: Phaser.Scene, id: string, from: Spot & { up: number }, to: Spot & { up: number }): number | null {
  const f = info.get(id); if (!f?.hit) return null;
  const s = scene.add.sprite(to.x, to.y + 4, `lib/${id}`).setDepth(5000).play(`lib/${id}`); s.once('animationcomplete', () => s.destroy());
  if (f.mouth) { const a = { x: from.x, y: from.y - from.up }, b = { x: to.x, y: to.y - to.up }, d = Math.hypot(b.x - a.x, b.y - a.y); s.setPosition(a.x, a.y).setOrigin(f.mouth[0] / f.w, f.mouth[1] / f.h).setRotation(Math.atan2(b.y - a.y, b.x - a.x)).setScale(Math.max(1, d / (f.w * 0.72)), Math.max(1.5, Math.min(2.5, d / (f.w * 0.72)))); }
  else s.setOrigin(0.5, footOf(id)).setScale(id === 'fx/ice/blizzard' ? 2.5 : 2);
  return f.hit;
}
