// สร้างเอฟเฟกต์น้ำแข็งใน library/fx/ice/ จาก pixelfx (MIT) แล้วเพิ่มใน catalog.json
// ใช้: node art/pixelfx.mjs <โฟลเดอร์ pixelfx ที่ clone มา>   (รันซ้ำได้ ใช้ commit 5294518)
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { deflateSync } from 'node:zlib';
const KIT = resolve(process.argv[2] ?? ''), LIB = resolve(import.meta.dirname, '../library'), load = (p) => import(pathToFileURL(join(KIT, p)).href);
const { createFrame, clearFrame, createFx, composite } = await load('src/core/index.js');
const mods = Object.fromEntries(await Promise.all(['freeze', 'frost-breath', 'icicle-fall', 'blizzard-vortex'].map(async (n) => [n, await load(`src/fx/ice/${n}.js`)])));
// ตัวละครว่าง: เอาเฉพาะน้ำแข็ง เพราะในเกมตัวจริงหน้าตาต่างกันทุกตัว
const actor = { mask: { data: new Uint8Array(1), w: 1, h: 1 }, pixels: new Uint32Array(1), x: 0, y: 0, w: 1, h: 1 };
// w h = ขนาดเฟรม, foot = ระดับพื้นนับจากบนเฟรม, from to = ช่วงเวลาของเอฟเฟกต์ต้นฉบับ (น้ำแข็งแตกที่วินาที 2.52)
const MADE = [
  { id: 'fx/ice/freeze', name: 'Freeze', w: 96, h: 80, foot: 68, from: 0.42, to: 1.5 },
  // hit = มิลลิวินาทีที่โดนเป้า, mouth = จุดที่พ่นออกมา [x, y] ภาพจะยืดและหมุนไปหาเป้า, fade = เฟรมที่ค่อย ๆ โผล่และหาย, top = ลบแถวบนถึงแถวนี้, dense = เพิ่มความทึบของส่วนใส
  { id: 'fx/ice/frost-breath', name: 'Frost Breath', of: 'frost-breath', w: 184, h: 104, foot: 50, x: 12, from: 0, to: 1.1, fps: 20, hit: 350, mouth: [12, 50], fade: [5, 6], dense: 1.9 },
  { id: 'fx/ice/icicle-fall', name: 'Icicle Fall', of: 'icicle-fall', w: 152, h: 120, foot: 100, from: 0.35, to: 2, hit: 600, fade: [5, 8], top: 27 },
  { id: 'fx/ice/blizzard', name: 'Blizzard', of: 'blizzard-vortex', w: 128, h: 116, foot: 102, from: 0, to: 1.5, fps: 20, hit: 500, fade: [6, 8], dense: 1.9 },
  { id: 'fx/ice/shatter', name: 'Ice Shatter', w: 160, h: 112, foot: 96, from: 2.2, to: 3.7 },
];
const COLS = 8, crcs = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const chunk = (t, d) => { const b = Buffer.concat([Buffer.from(t), d]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(d.length); let x = ~0; for (const v of b) x = crcs[(x ^ v) & 255] ^ (x >>> 8); c.writeUInt32BE(~x >>> 0); return Buffer.concat([n, b, c]); };
const png = (px, w, h) => { const raw = Buffer.alloc((w * 4 + 1) * h), head = Buffer.alloc(13); for (let y = 0; y < h; y++) px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head.set([8, 6], 8); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]); };
const entries = MADE.map(({ id, name, w, h, foot, from, to, of = 'freeze', x: ox = w / 2, fps: FPS = 30, hit, mouth, fade: [fin, fout] = [0, 0], top = 0, dense = 1 }) => {
  const n = Math.round((to - from) * FPS), fx = createFx(mods[of], { x: ox, y: foot, actor }), f = createFrame(w, h), W = w * COLS, H = h * Math.ceil(n / COLS), sheet = Buffer.alloc(W * H * 4); fx.update(from);
  for (let i = 0; i < n; i++) {
    clearFrame(f); fx.draw(f); const px = Buffer.from(composite(f, new Uint8ClampedArray(w * h * 4), null).buffer);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { // จางขอบเฟรม และจางหายในช่วงท้ายของน้ำแข็งแตก
      // และให้หิมะที่พื้นแคบพอดีก้อนก่อนแตก เนื้อน้ำแข็งใสอมฟ้า
      const wide = of !== 'freeze' ? (y < top ? 0 : 1) * Math.min(1, fin ? (i + 1) / fin : 1, fout ? (n - i) / fout : 1) : id.endsWith('freeze') || i < 10 ? Math.max(0, Math.min(1, (28 - Math.abs(x - w / 2)) / 8)) : 1;
      const flash = id.endsWith('shatter') && i >= 8 && i < 12 ? 0.5 : 1; // ลดแสงวาบ
      const e = wide * flash * Math.min(1, (Math.min(x, w - 1 - x, y, h - 1 - y) + 1) / 6) * (id.endsWith('shatter') ? Math.min(1, (n - i) / 8) : 1), j = (y * w + x) * 4 + 3; if (px[j] < 255) { px[j - 3] *= dense > 1 ? 0.5 : 0.68; px[j - 2] *= 0.86; px[j] = Math.min(255, px[j] * dense); } px[j] = Math.round(px[j] * e); if (px[j] < 6) px.fill(0, j - 3, j + 1);
    }
    for (let y = 0; y < h; y++) px.copy(sheet, ((Math.floor(i / COLS) * h + y) * W + (i % COLS) * w) * 4, y * w * 4, (y + 1) * w * 4);
    fx.update(1 / FPS);
  }
  const file = `${id}.png`, out = join(LIB, file); mkdirSync(join(out, '..'), { recursive: true }); writeFileSync(out, png(sheet, W, H)); return { id, name, file, w, h, frames: n, ms: Math.floor(1000 / FPS), ...(mouth ? { mouth } : { foot }), ...(hit && { hit }) };
});
// แก้ทีละบรรทัด รายการเดิมจะได้ไม่ขยับ
const cat = join(LIB, 'catalog.json'), idOf = (l) => JSON.parse(l).id, rows = readFileSync(cat, 'utf8').split('\n').filter((l) => /^ ?\{/.test(l)).map((l) => l.replace(/,$/, '')).filter((l) => !idOf(l).startsWith('fx/ice/'));
rows.splice(rows.findIndex((l) => idOf(l) > 'fx/ice/'), 0, ...entries.map((e) => ` {${Object.entries(e).map(([k, v]) => `"${k}": ${JSON.stringify(v)}`).join(', ')}}`)); writeFileSync(cat, `[\n${rows.join(',\n')}\n]\n`);
writeFileSync(join(LIB, 'LICENSE-pixelfx.md'), `# pixelfx\n\n\`fx/ice/\` สร้างจาก https://github.com/patch-gg/pixelfx ซึ่งดัดแปลงส่วนน้ำแข็งแตกจาก https://www.spritefusion.com/pixel-art-vfx\n\n${readFileSync(join(KIT, 'LICENSE'), 'utf8')}`);
console.log(entries.map((e) => `${e.id} ${e.frames} เฟรม`).join('\n'));
