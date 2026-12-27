// หิมะตก: จุดสี่เหลี่ยม 2 ชั้น วนรอบจอ ชั้นใกล้ใหญ่และเร็วกว่า
import type Phaser from 'phaser';
type Flake = { o: Phaser.GameObjects.Rectangle; x: number; y: number; near: boolean; s: number };
const wrap = (v: number, n: number) => ((v % n) + n) % n;
export class Snow {
  flakes: Flake[]; w: number; h: number;
  constructor(scene: Phaser.Scene, depth = 90004) {
    this.w = scene.scale.width + 16; this.h = scene.scale.height + 16;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, n = Math.min(110, Math.round((this.w * this.h) / 2600)) >> (calm ? 2 : 0);
    this.flakes = Array.from({ length: n }, (_, i) => { const near = i % 3 === 0; return { o: scene.add.rectangle(0, 0, near ? 3 : 2, near ? 3 : 2, 0xeaf4fb, near ? 0.85 : 0.5).setScrollFactor(0).setDepth(depth), x: Math.random() * this.w, y: Math.random() * this.h, near, s: Math.random() * 7 }; });
  }
  update(time: number, camX: number, camY: number) {
    const t = time / 1000;
    for (const f of this.flakes) { const k = f.near ? 1 : 0.6; f.o.setPosition(Math.round(wrap(f.x - t * 11 * k + Math.sin(t * 0.9 + f.s) * 9 - camX * k, this.w) - 8), Math.round(wrap(f.y + t * 34 * k - camY * k, this.h) - 8)); }
  }
}
