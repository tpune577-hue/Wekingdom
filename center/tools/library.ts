// npm run library -- [คำค้น]                      ดูของในคลังกลาง
// npm run library -- add <id> <โฟลเดอร์อาณาจักร>   หยิบของใส่อาณาจักร
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { deflateSync, inflateSync } from 'node:zlib';
export type Asset = { id: string; name: string; file: string; icon?: string; map?: string; tiles?: string; w?: number; frames?: number; anim?: { idle: number; attack: number } };
const LIB = resolve(import.meta.dirname, '../../library');
/** ว่าง = ไม่มีโฟลเดอร์คลัง (เช่น คัดลอกมาเฉพาะ center) */
export const catalog = (): Asset[] => { const p = join(LIB, 'catalog.json'); return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : []; };

type Img = { w: number; h: number; px: Buffer };
/** อ่าน PNG 8 บิตต่อช่องสีแบบไม่ interlace (แบบที่โปรแกรมวาดภาพทั่วไปบันทึก) เป็น RGBA */
export function readPng(b: Buffer): Img {
  const w = b.readUInt32BE(16), h = b.readUInt32BE(20), bits = b[24], type = b[25], n = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[type]; let pal: Buffer = Buffer.alloc(0), alpha: Buffer = Buffer.alloc(0); const data: Buffer[] = [];
  if (b.readUInt32BE(0) !== 0x89504e47 || !n || b[28] || (bits !== 8 && !(type === 3 || type === 0)) || bits > 8) throw new Error('รองรับเฉพาะ PNG 8 บิตที่ไม่ได้ interlace ให้บันทึกภาพใหม่เป็น RGBA');
  for (let i = 8; i < b.length;) { const len = b.readUInt32BE(i), t = b.toString('latin1', i + 4, i + 8), d = b.subarray(i + 8, i + 8 + len); if (t === 'PLTE') pal = d; else if (t === 'tRNS') alpha = d; else if (t === 'IDAT') data.push(d); i += len + 12; }
  const raw = inflateSync(Buffer.concat(data)), row = Math.ceil((w * n * bits) / 8), bpp = Math.max(1, (n * bits) >> 3), px = Buffer.alloc(w * h * 4); let prev = Buffer.alloc(row);
  for (let y = 0, at = 0; y < h; y++) {
    const f = raw[at++], line = Buffer.from(raw.subarray(at, at + row)); at += row;
    for (let x = 0; x < row; x++) { const l = x >= bpp ? line[x - bpp] : 0, u = prev[x], c = x >= bpp ? prev[x - bpp] : 0, p = l + u - c, pa = Math.abs(p - l), pb = Math.abs(p - u), pc = Math.abs(p - c); line[x] += f === 1 ? l : f === 2 ? u : f === 3 ? (l + u) >> 1 : f === 4 ? (pa <= pb && pa <= pc ? l : pb <= pc ? u : c) : 0; }
    for (let x = 0; x < w; x++) {
      const o = (y * w + x) * 4, i = x * n, v = bits === 8 ? line[i] : (line[(x * bits) >> 3] >> (8 - bits - ((x * bits) & 7))) & ((1 << bits) - 1), g = bits === 8 ? v : (v * 255) / ((1 << bits) - 1);
      if (type === 3) px.set([pal[v * 3], pal[v * 3 + 1], pal[v * 3 + 2], alpha[v] ?? 255], o);
      else if (n < 3) px.set([g, g, g, n === 2 ? line[i + 1] : alpha.length && alpha.readUInt16BE(0) === v ? 0 : 255], o);
      else px.set([line[i], line[i + 1], line[i + 2], n === 4 ? line[i + 3] : alpha.length && [0, 1, 2].every((k) => alpha.readUInt16BE(k * 2) === line[i + k]) ? 0 : 255], o);
    }
    prev = line;
  }
  return { w, h, px };
}
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function writePng({ w, h, px }: Img): Buffer {
  const chunk = (t: string, d: Buffer) => { const body = Buffer.concat([Buffer.from(t, 'latin1'), d]), o = Buffer.alloc(d.length + 12); o.writeUInt32BE(d.length); body.copy(o, 4); let c = 0xffffffff; for (const v of body) c = CRC[(c ^ v) & 255] ^ (c >>> 8); o.writeUInt32BE(~c >>> 0, d.length + 8); return o; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w); head.writeUInt32BE(h, 4); head.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) px.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}
/** ต่อไอคอน 32×32 ท้าย items.png (แถวละ 8 ช่อง) คืนเลข icon */
function addIcon(sheet: string, icon: string): number {
  const s = existsSync(sheet) ? readPng(readFileSync(sheet)) : { w: 256, h: 0, px: Buffer.alloc(0) }, i = readPng(readFileSync(icon)); if (s.w !== 256) throw new Error('items.png ต้องกว้าง 256 (8 ช่อง)');
  let last = -1; for (let p = 3; p < s.px.length; p += 4) if (s.px[p]) { const x = (p >> 2) % 256, y = (p >> 2) >> 8; last = Math.max(last, (y >> 5) * 8 + (x >> 5)); }
  const at = last + 1, h = Math.max(s.h, ((at >> 3) + 1) * 32), px = Buffer.alloc(256 * h * 4); s.px.copy(px);
  for (let y = 0; y < 32; y++) i.px.copy(px, (((at >> 3) * 32 + y) * 256 + (at & 7) * 32) * 4, y * 128, (y + 1) * 128);
  writeFileSync(sheet, writePng({ w: 256, h, px })); return at;
}
/** คืนคำแนะนำว่าต้องใส่อะไรต่อ */
export function add(id: string, dir: string): string[] {
  const a = catalog().find((x) => x.id === id); if (!a) throw new Error(`ไม่มี ${id} ในคลัง ลองค้นด้วย npm run library -- <คำค้น>`);
  if (!existsSync(join(dir, 'kingdom.json'))) throw new Error(`${dir} ไม่ใช่โฟลเดอร์อาณาจักร (ไม่มี kingdom.json)`);
  const kingdom = JSON.parse(readFileSync(join(dir, 'kingdom.json'), 'utf8')), name = id.split('/').pop()!, out: string[] = [];
  const put = (from: string | Buffer, to: string) => { const p = join(dir, to); if (existsSync(p)) { out.push(`ใช้ ${to} ที่มีอยู่แล้ว`); return; } mkdirSync(dirname(p), { recursive: true }); if (typeof from === 'string') copyFileSync(join(LIB, from), p); else writeFileSync(p, from); out.push(`เพิ่ม ${to}`); };
  const tiles = (t: string) => { const n = t.split('/').pop()!; put(`${t}.png`, `images/${n}.png`); put(Buffer.from(JSON.stringify({ type: 'tileset', version: '1.10', name: n, image: `../images/${n}.png`, imagewidth: 256, imageheight: 288, tilewidth: 32, tileheight: 32, tilecount: 72, columns: 8, margin: 0, spacing: 0 }, null, 2) + '\n'), `tilesets/${n}.tsj`); };
  if (id.startsWith('sfx/')) return [`ไม่ต้องคัดลอกไฟล์ ใส่ "sound": "${id}" ให้มอนสเตอร์ใน monsters/*.json ได้เลย`];
  if (id.startsWith('fx/')) return [`ไม่ต้องคัดลอกไฟล์ ใส่ "fx": "${id}" ให้มอนสเตอร์ใน monsters/*.json ได้เลย`];
  if (id.startsWith('ui/')) return ['ของหมวด ui ใช้ได้เฉพาะหน้าจอของ center ใส่ในอาณาจักรไม่ได้'];
  if (a.icon) { mkdirSync(join(dir, 'images'), { recursive: true }); out.push(`เพิ่มไอคอนใน images/items.png แล้ว ใส่ "icon": ${addIcon(join(dir, 'images/items.png'), join(LIB, a.icon))} ให้ไอเทมใน items/*.json`); }
  else if (a.map) {
    const file = name.replaceAll('-', '_'), m = JSON.parse(readFileSync(join(LIB, a.map), 'utf8')), o = m.layers[3].objects, s = o[0], solid = m.layers[2].data, x = s.x / 32, y = s.y / 32;
    const [ex, ey] = [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([i, j]) => [x + i, y + j]).find(([i, j]) => !solid[j * m.width + i])!;
    o.push({ ...s, id: 2, type: 'portal', x: ex * 32, y: ey * 32, properties: [{ name: 'to', type: 'string', value: kingdom.start }] }); m.nextobjectid = 3;
    tiles(a.tiles!); put(Buffer.from(JSON.stringify(m)), `maps/${file}.tmj`); out.push(`มีทางออกกลับไป ${kingdom.start} แล้ว ให้วาง portal ในแผนที่เดิมโดยตั้ง to เป็น "${kingdom.id}:${file}" เพื่อเดินเข้ามา`);
  } else if (id.startsWith('tiles/')) { tiles(id); out.push(`เปิดใน Tiled ด้วย tilesets/${name}.tsj`); }
  else if (id.startsWith('people/')) { put(a.file, `images/${name}.png`); out.push(`ใส่ "sprite": "${name}.png" ให้คนใน npcs/*.json`); }
  else { put(a.file, `images/${name}.png`); out.push(`ใส่ "sprite": "${name}.png", "frame": ${a.w}${a.anim ? `, "anim": ${JSON.stringify(a.anim)}` : ''} ให้มอนสเตอร์ใน monsters/*.json`); }
  const credit = join(dir, 'CREDITS.md'), old = existsSync(credit) ? readFileSync(credit, 'utf8') : '# ที่มาของภาพ\n', line = /^(people|monsters)\//.test(id) ? `- \`${id}\` จาก Liberated Pixel Cup และ OpenGameArt.org สัญญา CC-BY-SA 3.0 รายชื่อผู้วาด https://wekingdom.onrender.com/library/credits.html\n` : id.startsWith('fx/ice/') ? `- \`${id}\` จาก pixelfx © 2026 Patch และ Hugo Duprez สัญญา MIT (https://github.com/patch-gg/pixelfx)\n` : `- \`${id}\` จาก OpenGameKit © 2026 Selim.py สัญญา MIT (https://github.com/selimagirel/OpenGameKit)\n`;
  if (!old.includes(line)) { writeFileSync(credit, `${old.replace(/\n*$/, '\n')}${/^- `/m.test(old) ? '' : '\n'}${line}`); out.push('จดที่มาใน CREDITS.md แล้ว'); }
  return out;
}
if (process.argv[1] === import.meta.filename) {
  const [cmd = '', id, dir] = process.argv.slice(2);
  try {
    if (cmd === 'add') { if (!id || !dir) throw new Error('ใช้: npm run library -- add <id> <โฟลเดอร์อาณาจักร>'); for (const l of add(id, resolve(dir))) console.log('•', l); }
    else { const hit = catalog().filter((a) => `${a.id} ${a.name}`.toLowerCase().includes(cmd.toLowerCase())); for (const a of hit) console.log(a.id.padEnd(34), a.name); console.log(`${hit.length} ชิ้น  ดูภาพและฟังเสียงที่ http://localhost:5177/library/ ตอนเปิดเกม`); }
  } catch (e) { console.error('✗', (e as Error).message); process.exit(1); }
}
