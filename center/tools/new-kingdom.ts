// npm run new-kingdom -- <id> "<ชื่อ>"  สร้างอาณาจักรใหม่จากอาณาจักรตัวอย่าง
import { cpSync, existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
const [id, name] = process.argv.slice(2), root = resolve(import.meta.dirname, '..');
if (!/^[a-z][a-z0-9-]{1,19}$/.test(id ?? '') || !name) { console.error('ใช้: npm run new-kingdom -- <id> "<ชื่ออาณาจักร>"  (id ใช้ a-z 0-9 -)'); process.exit(2); }
const to = resolve(root, '../kingdoms', id);
if (existsSync(to)) { console.error(`มี ${to} อยู่แล้ว`); process.exit(1); }
cpSync(resolve(root, '../kingdoms/tune'), to, { recursive: true, filter: (p) => !p.endsWith('.git') });
const walk = (d: string) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (/\.(json|tmj|md)$/.test(n)) writeFileSync(p, readFileSync(p, 'utf8').replaceAll('tune:', `${id}:`)); } };
walk(to);
const edit = (f: string, fn: (v: any) => any) => { const p = join(to, f); writeFileSync(p, JSON.stringify(fn(JSON.parse(readFileSync(p, 'utf8'))), null, 2) + '\n'); };
// ด่านเริ่มเกมมีที่ทุ่งตะเกียงที่เดียว: อาณาจักรใหม่ไม่ล็อกประตู และมีเควสต์ตัวอย่างอันเดียวให้แก้ต่อ
edit('kingdom.json', ({ pass, graduation, ...k }) => ({ ...k, id, name, description: 'คำอธิบายอาณาจักร', author: 'ชื่อผู้สร้าง' }));
edit('quests/quests.json', (q) => q.filter((x: any) => x.id === `${id}:slime_hunt`).map((x: any) => ({ ...x, name: 'ล่าสไลม์', steps: [{ ...x.steps[0], count: 3 }, x.steps[1]] })));
edit('recipes/recipes.json', (r) => [...r.filter((x: any) => !x.quest), { id: `${id}:brew_potion`, name: 'ปรุงยาจากเมือก', station: 'workbench', inputs: { [`${id}:slime_gel`]: 3 }, output: `${id}:potion`, count: 1 }]);
edit('items/items.json', (i) => i.filter((x: any) => x.id !== `${id}:copper_card`));
edit('npcs/npcs.json', (n) => n.map((x: any) => (x.id === `${id}:elder` ? { ...x, lines: ['ประตูหินพาไปได้ทุกอาณาจักรที่จุดตะเกียงไว้'] } : x)));
const rj = join(root, 'realm.json'), r = JSON.parse(readFileSync(rj, 'utf8'));
r.kingdoms.push({ id, repo: `../kingdoms/${id}` }); writeFileSync(rj, JSON.stringify(r, null, 2) + '\n');
console.log(`สร้าง ${to} และลงทะเบียนใน realm.json แล้ว ต่อไปรัน npm run sync`);
