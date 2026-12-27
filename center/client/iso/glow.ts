// แสงโคมฟุ้ง: วงแสงเป็นขั้นแบบพิกเซลรอบโคม ผลึก และเตาไฟทุกดวงในฉาก กับสะเก็ดไฟที่ลอยขึ้น บวกทับภาพที่วาดเสร็จแล้ว
type Light = { x: number; y: number; near: number; o: number; cold: boolean; fire: boolean };
type Track = { t: string; f: number[][]; halo?: number[]; o?: number; s?: number; z: number };
const RADIUS = 78, STEPS = 20, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const chance = (a: number, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const discs = new Map<string, HTMLCanvasElement>();

/** วงแสงไล่เป็นขั้น ขอบแต่ละขั้นสานเป็นจุดให้เข้ากับภาพพิกเซล */
function disc(r: number, rgb: [number, number, number]) {
  const key = `${r}:${rgb}`, was = discs.get(key); if (was) return was;
  const c = document.createElement('canvas'); c.width = c.height = r * 2; const g = c.getContext('2d')!, im = g.createImageData(r * 2, r * 2);
  for (let y = 0; y < r * 2; y++) for (let x = 0; x < r * 2; x++) {
    const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r; if (d >= 1) continue;
    const v = Math.floor((1 - d) ** 2.1 * STEPS + (BAYER[(y >> 1) % 4 * 4 + (x >> 1) % 4] + 0.5) / 16) / STEPS; if (v <= 0) continue;
    const i = (y * r * 2 + x) * 4; im.data.set([...rgb, Math.round(v * 255)], i);
  }
  g.putImageData(im, 0, 0); discs.set(key, c); return c;
}

export class Glow {
  lights: Light[];
  /** hidden = จุดนั้นมีของที่อยู่ใกล้กล้องกว่าบังอยู่ไหม */
  constructor(meta: { rects: number[]; tracks: Track[] }, hidden: (x: number, y: number, near: number) => boolean) {
    this.lights = meta.tracks.filter((t) => (t.t === 'lamp' || t.t === 'fire') && t.halo?.length).map((t) => {
      const [k, x, y] = t.halo!; // ผลึกน้ำแข็งไม่มีภาพกระจกโคม จึงมีแต่วงแสง
      return { x: x + Math.round(meta.rects[k * 5 + 3] / 2), y: y + Math.round(meta.rects[k * 5 + 4] / 2), near: t.s ?? t.z, o: t.o ?? 0, cold: t.t === 'lamp' && !t.f[0]?.length, fire: t.t === 'fire' };
    }).filter((l) => !hidden(l.x, l.y, l.near));
  }
  /** lamps = โคมติดไปแค่ไหน 0–1, view = [ซ้าย บน ขวา ล่าง] ของภาพที่เห็น */
  draw(g: CanvasRenderingContext2D, T: number, lamps: number, view: number[]) {
    if (lamps <= 0.04) return;
    g.save(); g.globalCompositeOperation = 'lighter'; g.imageSmoothingEnabled = false;
    this.lights.forEach((l, i) => {
      if (l.x < view[0] - RADIUS || l.x > view[2] + RADIUS || l.y < view[1] - RADIUS - 60 || l.y > view[3] + RADIUS) return;
      const on = Math.min(1, Math.max(0, lamps - l.o * 0.9 - 0.04) * 6) * (0.4 + 0.6 * lamps); if (!on) return;
      const beat = calm.matches ? 0 : Math.floor(T * (l.cold ? 1.5 : 7)), flick = calm.matches ? 1 : l.cold ? 0.92 + 0.08 * chance(i, beat) : 0.86 + 0.14 * chance(i, beat);
      const put = (r: number, rgb: [number, number, number], a: number) => { g.globalAlpha = a * on; g.drawImage(disc(r, rgb), l.x - r, l.y - r); };
      if (l.cold) { put(RADIUS, [70, 150, 235], 0.3 * flick); put(26, [150, 225, 255], 0.34 * flick); } else { put(RADIUS, [255, 138, 42], (l.fire ? 0.36 : 0.46) * flick); put(26, [255, 206, 120], 0.5 * flick); }
      if (calm.matches) return;
      for (let k = 0; k < 4; k++) { // สะเก็ดไฟหรือละอองน้ำแข็ง
        const life = 3 + 2 * chance(i, k), n = Math.floor(T / life + chance(k, i)), u = T / life + chance(k, i) - n; if (chance(i * 9 + k, n) > 0.7) continue;
        const x = l.x + (chance(i + k, n + 3) - 0.5) * 22 + 5 * Math.sin(u * 7 + k), y = l.y + (l.cold ? 6 : 2) - u * (l.cold ? 30 : 54);
        g.globalAlpha = on * Math.ceil(Math.sin(Math.PI * u) * 3) / 3; g.fillStyle = l.cold ? '#8fd8ff' : u < 0.5 ? '#ffc46a' : '#e8762e'; const s = u < 0.6 ? 2 : 1; g.fillRect(Math.round(x), Math.round(y), s, s);
      }
    });
    g.restore();
  }
}
