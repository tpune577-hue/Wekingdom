// แสงแบบขั้น: วาดลงผืนครึ่งความละเอียด (1 จุด = 2 px) แล้วคูณทับทั้งฉาก
import type Phaser from 'phaser';
export type Lamp = { x: number; y: number; color: string; radius: number; flicker: boolean; seed: number };
const cache = new Map<string, HTMLCanvasElement>();
const hash = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function pool(color: string, r: number) {
  const key = color + r, hit = cache.get(key); if (hit) return hit;
  const c = document.createElement('canvas'); c.width = c.height = r * 2; const g = c.getContext('2d')!, im = g.createImageData(r * 2, r * 2), n = parseInt(color.slice(1), 16), STEPS = 7;
  for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) {
    const dx = x + 0.5 - r, dy = (y + 0.5 - r) * 1.25, a = Math.atan2(dy, dx);
    const wob = 1 + 0.045 * Math.sin(a * 5 + r) + 0.03 * Math.sin(a * 11), t = Math.max(0, 1 - (Math.hypot(dx, dy) / r) * wob);
    const v = Math.floor(t ** 1.25 * STEPS + (hash(x, y) - 0.5) * 0.22 + 0.12) / STEPS, i = (y * r * 2 + x) * 4;
    im.data[i] = n >> 16; im.data[i + 1] = (n >> 8) & 255; im.data[i + 2] = n & 255; im.data[i + 3] = Math.max(0, v) * 235;
  }
  g.putImageData(im, 0, 0); cache.set(key, c); return c;
}
export class LightLayer {
  tex: Phaser.Textures.CanvasTexture; img: Phaser.GameObjects.Image; glow: Phaser.GameObjects.Image; glowTex: Phaser.Textures.CanvasTexture; scene: Phaser.Scene; ambient: string;
  constructor(scene: Phaser.Scene, ambient: string) {
    this.scene = scene; this.ambient = ambient; const w = Math.ceil(scene.scale.width / 2) + 2, hh = Math.ceil(scene.scale.height / 2) + 2;
    const mk = (k: string) => { if (scene.textures.exists(k)) scene.textures.remove(k); return scene.textures.createCanvas(k, w, hh)!; };
    this.tex = mk('light'); this.glowTex = mk('glow');
    this.img = scene.add.image(0, 0, 'light').setOrigin(0).setScale(2).setScrollFactor(0).setDepth(90000).setBlendMode('MULTIPLY');
    this.glow = scene.add.image(0, 0, 'glow').setOrigin(0).setScale(2).setScrollFactor(0).setDepth(90001).setBlendMode('ADD').setAlpha(0.13);
  }
  draw(lamps: Lamp[], time: number, camX: number, camY: number) {
    const w = this.tex.width, hh = this.tex.height, ox = Math.floor(camX / 2), oy = Math.floor(camY / 2);
    // ขอบ 2 px ให้เลื่อนตรงกับ tile เสมอ
    this.img.setPosition(ox * 2 - camX, oy * 2 - camY); this.glow.setPosition(ox * 2 - camX, oy * 2 - camY);
    for (const [t, base] of [[this.tex, this.ambient], [this.glowTex, '#000000']] as const) {
      const g = t.context; g.globalCompositeOperation = 'source-over'; g.fillStyle = base; g.fillRect(0, 0, w, hh); g.globalCompositeOperation = 'lighter';
      for (const l of lamps) {
        const f = l.flicker ? [0, -1, 0, 1, 0, 0, -1, 1][Math.floor(time / 170 + l.seed) & 7] : 0, r = Math.round(l.radius * 16) + f, x = Math.round(l.x / 2) - ox - r, y = Math.round(l.y / 2) - oy - r;
        if (x < w && y < hh && x + r * 2 > 0 && y + r * 2 > 0) g.drawImage(pool(l.color, r), x, y);
      }
      t.refresh();
    }
  }
}
