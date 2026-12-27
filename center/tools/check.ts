// npm run check -- ../kingdoms/tune
import { loadKingdom } from './load.ts';
const dir = process.argv[2];
if (!dir) { console.error('ใช้: npm run check -- <โฟลเดอร์อาณาจักร>'); process.exit(2); }
const r = loadKingdom(dir);
for (const w of r.warnings) console.log('⚠', w);
for (const e of r.errors) console.log('✗', e);
if (r.bundle) console.log(`✓ ${r.bundle.kingdom.name}: ผ่าน (${r.bundle.maps.length} แผนที่ ${r.bundle.quests.length} เควสต์ ${r.bundle.monsters.length} มอนสเตอร์)`);
process.exit(r.bundle ? 0 : 1);
