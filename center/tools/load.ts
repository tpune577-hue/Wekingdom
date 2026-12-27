// อ่านโฟลเดอร์อาณาจักร ตรวจทุกอย่าง แล้วคืน bundle ที่เกมใช้ได้
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, posix, relative, sep } from 'node:path';
import type { Bundle, GameMap, Item, Kingdom, MapObject, Monster, Npc, Quest, Recipe } from '../core/types.ts';
import { Content } from '../core/types.ts';
import * as R from '../core/rules.ts';
import { catalog } from './library.ts';

export type Loaded = { bundle: Bundle | null; errors: string[]; warnings: string[] };
const ALLOWED = /\.(json|tmj|tsj|png|md)$/i, SCENE = /^iso\/([a-z0-9_]+)\/(iso\.json|scene\.json|depth\.png|(?:still|move)_[a-z]+(?:_\d+)?\.webp)$/;
const IGNORED = new Set(['.git', '.github', 'node_modules', '.DS_Store', '.gitignore', '.gitattributes', 'LICENSE']);
const OBJECT_TYPES = new Set(['spawn', 'portal', 'worldgate', 'npc', 'monster', 'plot', 'light', 'sign', 'gather', 'station', 'prop', '']);
const TILE_LAYERS = new Set(['ground', 'detail', 'walls', 'above']);
const GID = 0x0fffffff;

/** ลายนิ้วมือของส่วนที่ถูกวาดลงฉากมุมเฉียง คิดเหมือน art/iso/stamp.py */
export function sceneStamp(t: any) {
  const a = [`${t.width},${t.height}`], n = (v: number) => Math.floor(v * 100 + 0.5);
  for (const l of t.layers) if (l.type === 'tilelayer') a.push(`${l.name}:${l.data.join(',')}`);
  else if (l.type === 'objectgroup') for (const o of l.objects) if (o.gid || ['sign', 'worldgate', 'plot', 'station'].includes(o.type)) a.push(`${o.gid ?? 0}|${o.gid ? '' : o.type}|${n(o.x)}|${n(o.y)}`);
  return createHash('sha256').update(a.join('\n')).digest('hex').slice(0, 16);
}

export function loadKingdom(dir: string, expectId?: string): Loaded {
  const errors: string[] = [], warnings: string[] = [];
  const err = (f: string, m: string) => void errors.push(`${f}: ${m}`);
  const files: string[] = []; let bytes = 0;
  const hash = createHash('sha256');
  const walk = (d: string) => {
    for (const n of readdirSync(d).sort()) {
      if (IGNORED.has(n)) continue;
      const p = join(d, n), rel = relative(dir, p).split(sep).join('/'), st = lstatSync(p);
      if (st.isSymbolicLink()) err(rel, 'ห้ามใช้ symlink');
      else if (st.isDirectory()) walk(p);
      else if (rel.startsWith('iso/') ? !SCENE.test(rel) : !ALLOWED.test(n)) {
        if (/\.(js|ts|mjs|cjs|html|svg|wasm)$/i.test(n)) err(rel, 'อาณาจักรส่งได้เฉพาะข้อมูลและภาพ PNG ห้ามมีโค้ด');
        else warnings.push(`${rel}: ข้ามไฟล์ชนิดนี้`);
      } else { files.push(rel); bytes += st.size; if (bytes <= R.MAX_KINGDOM_BYTES) hash.update(rel).update(readFileSync(p)); }
    }
  };
  if (!existsSync(dir)) return { bundle: null, errors: [`ไม่พบโฟลเดอร์ ${dir}`], warnings };
  walk(dir);
  if (bytes > R.MAX_KINGDOM_BYTES) err('ขนาดรวม', `${(bytes / 1048576).toFixed(1)} MB เกิน 20 MB`);
  if (errors.length) return { bundle: null, errors, warnings };

  const json = (f: string): any => {
    try { return JSON.parse(readFileSync(join(dir, f), 'utf8')); } catch (e) { err(f, `อ่าน JSON ไม่ได้: ${(e as Error).message}`); return null; }
  };
  const images = new Map<string, { w: number; h: number }>();
  for (const f of files.filter((f) => /\.png$/i.test(f) && !SCENE.test(f))) {
    const b = readFileSync(join(dir, f));
    if (b.length < 24 || b.readUInt32BE(0) !== 0x89504e47) err(f, 'ไม่ใช่ไฟล์ PNG จริง');
    else images.set(f, { w: b.readUInt32BE(16), h: b.readUInt32BE(20) });
  }

  const kingdom = json('kingdom.json') as Kingdom | null;
  if (!kingdom) return { bundle: null, errors, warnings };
  const kid = kingdom.id;
  if (!/^[a-z][a-z0-9-]{1,19}$/.test(kid ?? '')) { err('kingdom.json', 'id ต้องเป็น a-z 0-9 - ยาว 2–20 ตัว'); return { bundle: null, errors, warnings }; }
  if (expectId && kid !== expectId) err('kingdom.json', `id "${kid}" ไม่ตรงกับที่ลงทะเบียนไว้ "${expectId}"`);
  if (kingdom.core !== R.CORE_VERSION) err('kingdom.json', `core ต้องเป็น ${R.CORE_VERSION}`);
  for (const k of ['name', 'description', 'author', 'start'] as const) if (typeof kingdom[k] !== 'string') err('kingdom.json', `ต้องมี ${k}`);

  // ---- ตัวช่วยตรวจ ----
  const ids = new Set<string>();
  const list = <T extends { id: string; name: string }>(folder: string): [T, string][] => {
    const out: [T, string][] = [];
    for (const f of files.filter((f) => f.startsWith(folder + '/') && f.endsWith('.json'))) {
      const v = json(f); if (!v) continue;
      for (const x of Array.isArray(v) ? v : [v]) {
        const at = `${f} › ${x?.id ?? '?'}`;
        if (typeof x?.id !== 'string' || !new RegExp(`^${kid}:[a-z0-9_]+$`).test(x.id)) { err(at, `id ต้องขึ้นต้นด้วย "${kid}:" ตามด้วย a-z 0-9 _`); continue; }
        if (ids.has(folder + x.id)) { err(at, 'id ซ้ำ'); continue; }
        ids.add(folder + x.id);
        if (typeof x.name !== 'string' || !x.name) err(at, 'ต้องมี name');
        out.push([x, at]);
      }
    }
    return out;
  };
  const num = (at: string, o: any, k: string, min: number, max: number, int = true) => {
    const v = o?.[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || (int && !Number.isInteger(v))) err(at, `${k} ต้องเป็นตัวเลข${int ? 'จำนวนเต็ม' : ''}`);
    else if (v < min) err(at, `${k} = ${v} ต่ำกว่าขั้นต่ำ ${min}`);
    else if (v > max) err(at, `${k} = ${v} เกินเพดาน ${max}`);
  };
  const sheet = (at: string, name: unknown, fw: number, fh: number) => {
    const im = typeof name === 'string' ? images.get(`images/${name}`) : undefined;
    if (!im) err(at, `ไม่พบภาพ images/${name}`);
    else if (im.w % fw || im.h % fh) err(at, `images/${name} ขนาด ${im.w}×${im.h} ต้องหารด้วยเฟรม ${fw}×${fh} ลงตัว`);
    return im;
  };

  // ---- เนื้อหา ----
  const items = list<Item>('items').map(([it, at]) => {
    num(at, it, 'level', 1, R.MAX_LEVEL); num(at, it, 'price', 0, R.maxPrice(it.level)); num(at, it, 'icon', 0, 999);
    if (!['material', 'seed', 'gear', 'potion'].includes(it.kind)) err(at, 'kind ต้องเป็น material, seed, gear หรือ potion');
    if (it.kind === 'gear') {
      if (!['weapon', 'armor', 'charm'].includes(it.slot!)) err(at, 'slot ต้องเป็น weapon, armor หรือ charm');
      for (const [k, v] of Object.entries(it.stats ?? {})) if (!['hp', 'atk', 'def', 'spd'].includes(k) || !Number.isInteger(v) || (v as number) < 0) err(at, `stats.${k} ไม่ถูกต้อง`);
      const c = R.gearCost(it.stats ?? {}), max = R.gearBudget(it.level);
      if (c > max) err(at, `ใช้แต้มพลัง ${c} เกินงบ ${max} ของเลเวล ${it.level}`);
    }
    if (it.kind === 'potion') num(at, it, 'heal', 1, R.maxHeal(it.level));
    if (it.kind === 'seed') { num(at, it, 'minutes', 5, 1440); num(at, it, 'cropRow', 0, 99); if (!it.grows) err(at, 'seed ต้องมี grows'); }
    return it;
  });
  if (items.length) sheet('items', 'items.png', 32, 32);
  if (items.some((i) => i.kind === 'seed')) sheet('items', 'crops.png', 32, 32);

  const lib = new Set(catalog().map((a) => a.id));
  const monsters = list<Monster>('monsters').map(([m, at]) => {
    num(at, m, 'level', 1, R.MAX_LEVEL); num(at, m, 'frame', 32, 256);
    num(at, m, 'hp', R.minMonsterHp(m.level), 100_000); num(at, m, 'atk', R.minMonsterAtk(m.level), 1000);
    num(at, m, 'def', 0, 500); num(at, m, 'spd', 1, 200);
    num(at, m, 'exp', 0, R.maxExp(m)); num(at, m, 'gold', 0, R.maxGold(m));
    sheet(at, m.sprite, m.frame, m.frame);
    if (m.anim) { const im = images.get(`images/${m.sprite}`), n = im ? (im.w / m.frame) * (im.h / m.frame) : 0; num(at, m.anim, 'idle', 1, 60); num(at, m.anim, 'attack', 0, 60); if (im && m.anim.idle + m.anim.attack > n) err(at, `anim รวม ${m.anim.idle + m.anim.attack} เฟรม แต่ภาพมี ${n} เฟรม`); }
    const moves = m.moves === undefined ? [] : Array.isArray(m.moves) && m.moves.length <= 6 && m.moves.every((v) => v && typeof v === 'object') ? m.moves : (err(at, 'moves ต้องเป็นรายการท่า ไม่เกิน 6 ท่า'), []);
    for (const v of moves) { if (typeof v.name !== 'string' || !v.name.trim() || v.name.length > 30) err(at, 'ท่าใน moves ต้องมี name ไม่เกิน 30 ตัวอักษร'); if (v.rage !== undefined && typeof v.rage !== 'boolean') err(at, 'rage ใน moves ต้องเป็น true หรือ false'); }
    for (const x of [m, ...moves]) for (const [k, pre] of [['sound', 'sfx/'], ['fx', 'fx/']] as const) if (x[k] !== undefined && (typeof x[k] !== 'string' || !x[k].startsWith(pre) || (lib.size && !lib.has(x[k])))) err(at, `${k} "${x[k]}" ไม่มีในคลัง ดู ID ที่ขึ้นต้นด้วย ${pre} ด้วย npm run library`);
    for (const d of m.drops ?? []) num(at, d, 'chance', 0, 1, false);
    for (const p of m.phases ?? []) {
      num(at, p, 'below', 0, 1, false);
      if (!['rage', 'summon'].includes(p.action)) err(at, `ไม่รู้จัก phase action "${p.action}" (มี rage, summon)`);
      if (p.action === 'summon' && !p.monster) err(at, 'summon ต้องมี monster');
    }
    return m;
  });
  const npcs = list<Npc>('npcs').map(([n, at]) => {
    const im = images.get(`images/${n.sprite}`); if (im && im.w === 576) { if (im.h !== 256 && im.h !== 320) err(at, `images/${n.sprite} แบบ LPC ต้องเป็น 576×256 (ไฟล์ walk) หรือ 576×320 (มีแถวยืนต่อท้าย)`); } else sheet(at, n.sprite, 32, 48);
    if (!Array.isArray(n.lines) || !n.lines.length || n.lines.some((l) => typeof l !== 'string' || l.length > 200)) err(at, 'lines ต้องเป็นข้อความอย่างน้อย 1 บรรทัด บรรทัดละไม่เกิน 200 ตัวอักษร');
    return n;
  });
  const STEP: Record<string, string[]> = { talk: ['npc'], kill: ['monster', 'count'], collect: ['item', 'count'], deliver: ['npc', 'item', 'count'], harvest: ['item', 'count'], craft: ['item', 'count'], visit: ['map'] };
  const quests = list<Quest>('quests').map(([q, at]) => {
    if (typeof q.description !== 'string') err(at, 'ต้องมี description');
    if (!Array.isArray(q.steps) || !q.steps.length || q.steps.length > 10) { err(at, 'steps ต้องมี 1–10 ขั้น'); q.steps = []; }
    q.steps.forEach((s: any, i) => {
      const need = STEP[s.type];
      if (!need) err(at, `ขั้นที่ ${i + 1}: ไม่รู้จัก type "${s.type}" (มี ${Object.keys(STEP).join(', ')})`);
      else for (const k of need) if (k === 'count') num(`${at} ขั้นที่ ${i + 1}`, s, 'count', 1, 99); else if (typeof s[k] !== 'string') err(at, `ขั้นที่ ${i + 1}: ต้องมี ${k}`);
    });
    if (!q.rewards) err(at, 'ต้องมี rewards');
    else {
      num(at, q.rewards, 'exp', 0, R.maxQuestExp(q)); num(at, q.rewards, 'gold', 0, R.maxQuestGold(q));
      const sk = q.rewards.skill;
      if (sk !== undefined && !(Object.hasOwn(R.SKILLS, sk) && R.SKILLS[sk as R.SkillId].learned)) err(at, `rewards.skill "${sk}" ไม่มีให้สอน (มี ${Object.entries(R.SKILLS).filter(([, s]) => s.learned).map(([k]) => k).join(', ')})`);
      if ((q.rewards.items?.length ?? 0) > 3) err(at, 'ให้ไอเทมได้ไม่เกิน 3 ชิ้น');
    }
    return q;
  });
  const recipes = list<Recipe>('recipes').map(([r, at]) => {
    if (typeof r.station !== 'string' || !/^[a-z0-9_]+$/.test(r.station)) err(at, 'station ต้องเป็น a-z 0-9 _ ตรงกับช่อง Name ของวัตถุ station');
    num(at, r, 'count', 1, 99); if (typeof r.output !== 'string') err(at, 'ต้องมี output');
    const need = r.inputs && typeof r.inputs === 'object' ? Object.entries(r.inputs) : [];
    if (!need.length) err(at, 'inputs ต้องมีวัตถุดิบอย่างน้อย 1 อย่าง');
    for (const [i] of need) num(at, r.inputs, i, 1, 99);
    // ราคาของที่มาจากอาณาจักรอื่นไม่รู้ในตอนนี้ จึงนับเป็น 0
    const price = (i: string) => items.find((x) => x.id === i)?.price ?? 0, max = R.maxCraftValue(need.reduce((n, [i, c]) => n + price(i) * c, 0)), out = price(r.output) * r.count;
    if (out > max) err(at, `ของที่ได้ราคารวม ${out} เกินเพดาน ${max} (1.5 เท่าของวัตถุดิบ)`);
    return r;
  });
  const maps = files.filter((f) => /^maps\/[^/]+\.tmj$/.test(f)).map((f) => loadMap(f)).filter((m) => !!m);
  if (!maps.length) err('maps/', 'ต้องมีแผนที่ .tmj อย่างน้อย 1 ไฟล์');

  // ---- ฉากมุมเฉียง (ไม่บังคับ) ----
  const scenes = files.filter((f) => SCENE.test(f));
  for (const name of new Set(scenes.map((f) => f.match(SCENE)![1]))) {
    const at = `iso/${name}`, m = maps.find((x) => x.id === `${kid}:${name}`), has = (f: string) => { const ok = scenes.includes(`${at}/${f}`); if (!ok) err(at, `ไม่มีไฟล์ ${f}`); return ok; };
    if (!m) { err(at, `ไม่มีแผนที่ maps/${name}.tmj คู่กัน`); continue; }
    if (!has('iso.json') || !has('scene.json') || !has('depth.png')) continue;
    const i = json(`${at}/iso.json`), s = json(`${at}/scene.json`); if (!i || !s) continue;
    const nums = (a: unknown, n: number) => Array.isArray(a) && a.length === n && a.every(Number.isFinite);
    const grid = (g: any, per: number) => Number.isInteger(g?.w) && Number.isInteger(g?.h) && typeof g.data === 'string' && Buffer.from(g.data, 'base64').length === g.w * g.h * per;
    if (i.v !== 1 || !nums(i.view, 4) || !nums(i.org, 2) || !Array.isArray(i.moods) || !i.moods.length || i.moods.some((x: unknown) => !['morning', 'sunset', 'night'].includes(x as string)) || !grid(i.light, 3 * i.moods.length) || (i.ground && !grid(i.ground, 1))) { err(`${at}/iso.json`, 'รูปแบบไม่ถูกต้อง สร้างใหม่ด้วย art/iso/make.py'); continue; }
    if (i.src !== sceneStamp(m.tiled)) { warnings.push(`${at}: แผนที่ถูกแก้หลังสร้างฉาก เกมจะใช้แผนที่แบบตารางไปก่อน สร้างฉากใหม่ด้วย art/iso/make.py`); continue; }
    if (s.w !== i.view[0] || s.h !== i.view[1] || !(s.w * s.h <= 8_000_000) || !Array.isArray(s.tracks) || !Array.isArray(s.rects) || !(s.sheets >= 0 && s.sheets <= 8) || s.tracks.some((t: any) => t.t === 'sea' && !(String(t.bits).startsWith('data:image/png;base64,') && String(t.bed).startsWith('data:image/png;base64,')))) { err(`${at}/scene.json`, 'รูปแบบไม่ถูกต้อง'); continue; }
    const d = readFileSync(join(dir, at, 'depth.png')); if (d.length < 24 || d.readUInt32BE(0) !== 0x89504e47 || d.readUInt32BE(16) !== s.w || d.readUInt32BE(20) !== s.h) err(`${at}/depth.png`, `ต้องเป็น PNG ขนาด ${s.w}×${s.h}`);
    let ok = true;
    for (const mood of i.moods) for (const f of [`still_${mood}.webp`, ...Array.from({ length: s.sheets }, (_, k) => `move_${mood}_${k}.webp`)]) if (!has(f)) ok = false; else { const b = readFileSync(join(dir, at, f)); if (b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WEBP') { err(`${at}/${f}`, 'ไม่ใช่ไฟล์ WebP จริง'); ok = false; } }
    if (ok) m.iso = true;
  }

  function loadMap(f: string): GameMap | null {
    const t = json(f); if (!t) return null;
    const name = posix.basename(f, '.tmj');
    if (!/^[a-z0-9_]+$/.test(name)) err(f, 'ชื่อไฟล์แผนที่ใช้ได้แค่ a-z 0-9 _');
    if (t.orientation !== 'orthogonal' || t.infinite) { err(f, 'ต้องเป็นแผนที่ Orthogonal และไม่ติ๊ก Infinite'); return null; }
    if (t.tilewidth !== R.TILE || t.tileheight !== R.TILE) { err(f, `tile ต้องเป็น ${R.TILE}×${R.TILE}`); return null; }
    if (!(t.width >= 12 && t.height >= 8 && t.width * t.height <= 20_000)) { err(f, 'แผนที่ต้องไม่เล็กกว่า 12×8 และไม่เกิน 20,000 ช่อง'); return null; }
    const props = Object.fromEntries((t.properties ?? []).map((p: any) => [p.name, p.value]));
    const useImage = (from: string, img: string) => {
      const p = posix.normalize(posix.join(posix.dirname(from), String(img)));
      if (!images.has(p)) err(f, `ไม่พบภาพ ${p}`);
      return p;
    };
    const tileInfo = new Map<number, any>();
    t.tilesets = (t.tilesets ?? []).map((ts: any) => {
      let src = f;
      if (ts.source) {
        src = posix.normalize(posix.join('maps', ts.source));
        if (!src.endsWith('.tsj') || !files.includes(src)) { err(f, `tileset ${ts.source}: ให้บันทึกเป็น .tsj หรือฝังในแผนที่ (Embed Tileset)`); return null; }
        ts = { ...json(src), firstgid: ts.firstgid };
      }
      const out = { ...ts };
      if (ts.image) out.image = useImage(src, ts.image);
      out.tiles = (ts.tiles ?? []).map((x: any) => {
        const y = { ...x, ...(x.image && { image: useImage(src, x.image) }) };
        const p = Object.fromEntries((x.properties ?? []).map((q: any) => [q.name, q.value]));
        tileInfo.set(ts.firstgid + x.id, { ...p, image: y.image, w: x.imagewidth, h: x.imageheight });
        return y;
      });
      return out;
    }).filter(Boolean);
    const blocked = new Array<number>(t.width * t.height).fill(0);
    const objects: MapObject[] = [];
    for (const l of t.layers ?? []) {
      if (l.type === 'tilelayer') {
        if (!TILE_LAYERS.has(l.name)) err(f, `ไม่รู้จักชั้น "${l.name}" (ใช้ ground, detail, walls, above)`);
        if (!Array.isArray(l.data) || l.data.length !== blocked.length) { err(f, `ชั้น ${l.name}: ตั้ง Tile Layer Format เป็น CSV`); continue; }
        if (l.name === 'walls') l.data.forEach((g: number, i: number) => { if (g) blocked[i] = 1; });
      } else if (l.type === 'objectgroup') for (const o of l.objects) {
        const p = Object.fromEntries((o.properties ?? []).map((q: any) => [q.name, q.value]));
        const type = o.gid ? (o.type || 'prop') : o.type || o.class || '';
        if (!OBJECT_TYPES.has(type)) { err(f, `วัตถุ #${o.id}: ไม่รู้จักชนิด "${type}"`); continue; }
        if (o.gid) { // ภาพวางอิสระ: จุดอ้างอิงคือมุมล่างซ้าย
          const info = tileInfo.get(o.gid & GID);
          if (!info?.image) { err(f, `วัตถุ #${o.id}: ใช้ tileset แบบ Collection of Images`); continue; }
          objects.push({ id: o.id, type: 'prop', name: o.name ?? '', x: o.x, y: o.y, props: { image: info.image, flip: !!(o.gid & 0x80000000), glow: info.glow ?? 0 } });
          const sw = info.solidW ?? 0, sh = info.solidH ?? 0;
          const x0 = Math.round((o.x + o.width / 2) / R.TILE - sw / 2), y1 = Math.round(o.y / R.TILE);
          for (let y = y1 - sh; y < y1; y++) for (let x = x0; x < x0 + sw; x++) if (x >= 0 && y >= 0 && x < t.width && y < t.height) blocked[y * t.width + x] = 1;
        } else objects.push({
          id: o.id, type, name: o.name ?? '', props: p,
          x: Math.floor((o.x + (o.width ?? 0) / 2) / R.TILE), y: Math.floor((o.y + (o.height ?? 0) / 2) / R.TILE),
        });
      } else warnings.push(`${f}: ข้ามชั้นชนิด ${l.type}`);
    }
    for (const o of objects) if (['npc', 'sign', 'worldgate', 'plot', 'gather', 'station'].includes(o.type)) blocked[o.y * t.width + o.x] = 1;
    const m: GameMap = { id: `${kid}:${name}`, name: String(props.title ?? name), w: t.width, h: t.height, levelCap: Number(props.levelCap ?? R.MAX_LEVEL), blocked, objects, props, tiled: t };
    for (const o of objects) {
      const at = `${f} › ${o.type} #${o.id} (${o.x},${o.y})`;
      if (o.type !== 'prop' && (o.x < 0 || o.y < 0 || o.x >= m.w || o.y >= m.h)) err(at, 'อยู่นอกแผนที่');
      if (['spawn', 'portal', 'monster'].includes(o.type) && !R.walkable(m, o.x, o.y)) err(at, 'วางทับช่องที่เดินไม่ได้');
      if (o.type === 'portal' && (typeof o.props.to !== 'string' || !o.props.to)) err(at, 'ต้องมี property "to" เช่น "tune:forest"');
      if (o.type === 'gather' && (typeof o.props.item !== 'string' || !(Number(o.props.minutes) >= 5))) err(at, 'ต้องมี item และ minutes ตั้งแต่ 5 ขึ้นไป');
      if (o.type === 'gather' && o.props.image !== undefined && !images.has(`images/${o.props.image}`)) err(at, `ไม่พบภาพ images/${o.props.image}`);
      if (o.type === 'station' && !recipes.some((r) => r.station === o.name)) err(at, `ไม่มีสูตรของ station "${o.name}" ใน recipes/`);
      if (o.type === 'sign' && typeof o.props.text !== 'string') err(at, 'ต้องมี property "text"');
    }
    const spawn = objects.find((o) => o.type === 'spawn');
    if (!spawn) err(f, 'ต้องมีวัตถุชนิด spawn อย่างน้อย 1 จุด');
    else for (const o of objects) {
      if (['portal', 'monster', 'spawn'].includes(o.type) ? !R.findPath(m, spawn, o) : ['npc', 'worldgate', 'plot', 'gather', 'station'].includes(o.type) && !R.pathBeside(m, spawn, o))
        err(`${f} › ${o.type} ${o.name} (${o.x},${o.y})`, 'เดินจากจุดเกิดไปไม่ถึง');
    }
    if (props.weather !== undefined && props.weather !== 'snow') err(f, `weather "${props.weather}" ยังไม่มี (มี snow)`);
    if (props.warp !== undefined && typeof props.warp !== 'boolean') err(f, 'warp ต้องเป็น true หรือ false');
    if (props.battleBg && !images.has(`images/${props.battleBg}`)) err(f, `ไม่พบภาพ images/${props.battleBg}`);
    return m;
  }

  if (!maps.some((m) => m.id === kingdom.start)) err('kingdom.json', `start "${kingdom.start}" ไม่ใช่แผนที่ในอาณาจักรนี้`);
  const bundle: Bundle = { kingdom, hash: hash.digest('hex').slice(0, 12), images: [...images.keys()], ...(scenes.length && { scenes }), items, monsters, npcs, quests, maps, recipes };
  // อ้างอิงภายในอาณาจักรตัวเองต้องครบ
  for (const m of crossCheck(bundle, new Content([bundle]))) if (!m.other) errors.push(m.text);
  return { bundle: errors.length ? null : bundle, errors, warnings };
}

/** ตรวจการอ้างอิงทั้งหมด; other = ชี้ไปอาณาจักรอื่น */
export function crossCheck(b: Bundle, c: Content): { text: string; other: boolean }[] {
  const out: { text: string; other: boolean }[] = [];
  const need = (at: string, kind: 'items' | 'monsters' | 'npcs' | 'quests' | 'maps', id: string | undefined) => {
    if (id !== undefined && !c[kind].has(id)) out.push({ text: `${at}: ไม่พบ ${id}`, other: String(id).split(':')[0] !== b.kingdom.id });
  };
  for (const i of b.items) need(i.id, 'items', i.grows);
  for (const m of b.monsters) { m.drops?.forEach((d) => need(m.id, 'items', d.item)); m.phases?.forEach((p) => need(m.id, 'monsters', p.monster)); }
  for (const n of b.npcs) n.shop?.forEach((s) => need(n.id, 'items', s));
  for (const q of b.quests) {
    need(q.id, 'npcs', q.giver); R.requires(q).forEach((r) => need(q.id, 'quests', r)); q.rewards?.items?.forEach((i) => need(q.id, 'items', i));
    for (const s of q.steps) for (const [k, kind] of [['npc', 'npcs'], ['monster', 'monsters'], ['item', 'items'], ['map', 'maps']] as const) if (k in s) need(q.id, kind, (s as any)[k]);
  }
  for (const r of b.recipes ?? []) { need(r.id, 'items', r.output); need(r.id, 'quests', r.quest); Object.keys(r.inputs ?? {}).forEach((i) => need(r.id, 'items', i)); }
  need('kingdom.json', 'items', b.kingdom.pass); need('kingdom.json', 'quests', b.kingdom.graduation);
  for (const m of b.maps) for (const o of m.objects) {
    if (o.type === 'npc') need(m.id, 'npcs', o.name);
    if (o.type === 'monster') need(m.id, 'monsters', o.name);
    if (o.type === 'gather') need(m.id, 'items', String(o.props.item));
    if (o.type === 'portal') need(m.id, 'maps', String(o.props.to));
  }
  return out;
}
