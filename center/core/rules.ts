// กติกากลาง: ตัวเลขทุกตัวของเกมอยู่ที่นี่ที่เดียว
import type { GameMap, Item, Monster, Point, Quest, Stats } from './types.ts';

export const CORE_VERSION = 1;
export const TILE = 32;
export const MAX_LEVEL = 30;
export const PARTY_MAX = 4;
export const ROUND_MS = 30_000;
export const RESPAWN_MS = 25_000;
export const WALK_SPEED = 5; // tile ต่อวินาที
export const MAX_KINGDOM_BYTES = 20 * 1024 * 1024;

export const expToNext = (level: number) => 100 * level;
export const baseStats = (level: number): Stats => ({
  hp: 100 + 15 * (level - 1), atk: 10 + 3 * (level - 1), def: 5 + 2 * (level - 1), spd: 10 + (level - 1),
});
export function totalStats(level: number, gear: Item[], levelCap = MAX_LEVEL): Stats {
  const lv = Math.min(level, levelCap), out = baseStats(lv);
  for (const g of gear) {
    // ของเลเวลสูงกว่าเพดานพื้นที่ถูกลดพลังลงตามสัดส่วนงบแต้ม
    const k = Math.min(1, gearBudget(lv) / gearBudget(g.level));
    for (const s of ['hp', 'atk', 'def', 'spd'] as const) out[s] += Math.floor((g.stats?.[s] ?? 0) * k);
  }
  return out;
}
export const damage = (atk: number, power: number, def: number) => Math.max(1, Math.round((atk * power * 100) / (100 + def)));
export const bossScale = (players: number) => 1 + 0.7 * (Math.max(1, players) - 1);

// ---- เพดานที่ตัวตรวจใช้ ----
export const gearBudget = (level: number) => 5 + 2 * level;
export const gearCost = (s: Partial<Stats>) => (s.atk ?? 0) + (s.def ?? 0) + (s.hp ?? 0) / 5 + (s.spd ?? 0) * 2;
export const maxPrice = (level: number) => 30 + 20 * level;
export const maxHeal = (level: number) => 40 + 15 * level;
export const maxExp = (m: Pick<Monster, 'level' | 'boss'>) => (m.boss ? 50 : 10) * m.level;
export const maxGold = (m: Pick<Monster, 'level' | 'boss'>) => (m.boss ? 60 : 12) * m.level;
export const minMonsterHp = (level: number) => 20 + 8 * level;
export const minMonsterAtk = (level: number) => 5 + 2 * level;
export const maxQuestExp = (q: Pick<Quest, 'steps'>) => 60 * q.steps.length;
export const maxQuestGold = (q: Pick<Quest, 'steps'>) => 100 * q.steps.length;

/** ของที่ทำได้ขายแพงกว่าวัตถุดิบได้ไม่เกินครึ่งหนึ่ง */
export const maxCraftValue = (inputs: number) => Math.floor(inputs * 1.5);
export const requires = (q: Pick<Quest, 'requires'>) => (q.requires === undefined ? [] : [q.requires].flat());

// ---- เพดานต่อวัน ต่อผู้เล่น ต่ออาณาจักร ----
export const dailyExp = (level: number) => 200 * level;
export const dailyGold = (level: number) => 500 * level;

// ---- ฟาร์ม ----
export const MAX_WATER = 3;
export const WATER_BONUS = 0.1; // รดน้ำ 1 ครั้ง ลดเวลาโต 10%
export const growMs = (minutes: number, waters: number) => minutes * 60_000 * (1 - WATER_BONUS * Math.min(waters, MAX_WATER));

// ---- สกิล (อาณาจักรเพิ่มเองไม่ได้ ต้องเปิด PR) ----
export type SkillId = 'attack' | 'power' | 'mend' | 'frost';
export type Skill = {
  name: string; description: string; power?: number; heal?: number; cooldown: number;
  learned?: boolean;  // ต้องเรียนจากเควสต์ที่มี rewards.skill ก่อน
  area?: boolean;     // โดนศัตรูทุกตัว
  freeze?: boolean;   // ศัตรูที่โดนข้ามตาถัดไป
  exhaust?: number;   // หลังใช้ ทุกสกิลที่ไม่ใช่โจมตีปกติพักเท่านี้รอบ
};
export const BOSS_THAW = 3; // บอสละลายแล้วแช่ซ้ำไม่ได้กี่รอบ กันตี้ผลัดกันแช่จนบอสไม่ได้เล่น
export const SKILLS: Record<SkillId, Skill> = {
  attack: { name: 'โจมตี', description: 'ฟันปกติ', power: 1, cooldown: 0 },
  power: { name: 'ฟันหนัก', description: 'แรง 1.6 เท่า พัก 2 รอบ', power: 1.6, cooldown: 2 },
  mend: { name: 'แสงเยียวยา', description: 'ฟื้น 25% ให้เพื่อนที่ HP น้อยสุด พัก 2 รอบ', heal: 0.25, cooldown: 2 },
  frost: { name: 'เยือกแข็ง', description: 'โดนศัตรูทุกตัว แรง 1.2 เท่า และแช่แข็งให้ข้ามตาถัดไป แต่ใช้สกิลอื่นไม่ได้ 3 รอบ', power: 1.2, cooldown: 0, learned: true, area: true, freeze: true, exhaust: 3 },
};

// ---- การเดิน ----
export const walkable = (m: GameMap, x: number, y: number) =>
  Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < m.w && y < m.h && !m.blocked[y * m.w + x];
export const near = (a: Point, b: Point, r = 1) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= r;

/** เส้นทางสั้นสุดแบบ 4 ทิศ ไม่รวมจุดเริ่ม; [] = อยู่ที่นั่นแล้ว, null = ไปไม่ได้ */
export function findPath(m: GameMap, from: Point, to: Point): Point[] | null {
  if (!walkable(m, from.x, from.y) || !walkable(m, to.x, to.y)) return null;
  const start = from.y * m.w + from.x, goal = to.y * m.w + to.x;
  if (start === goal) return [];
  const prev = new Int32Array(m.w * m.h).fill(-1); prev[goal] = goal;
  const queue = [goal];
  for (let i = 0; i < queue.length; i++) {
    const c = queue[i], cx = c % m.w, cy = (c / m.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cx + dx, y = cy + dy, n = y * m.w + x;
      if (!walkable(m, x, y) || prev[n] !== -1) continue;
      prev[n] = c;
      if (n === start) {
        const path: Point[] = [];
        for (let p = c; ; p = prev[p]) { path.push({ x: p % m.w, y: (p / m.w) | 0 }); if (p === goal) return path; }
      }
      queue.push(n);
    }
  }
  return null;
}
/** ช่องเดินได้ที่อยู่ติดเป้าหมาย และใกล้ผู้เล่นที่สุด */
export function pathBeside(m: GameMap, from: Point, target: Point): Point[] | null {
  if (near(from, target)) return [];
  let best: Point[] | null = null;
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const p = findPath(m, from, { x: target.x + dx, y: target.y + dy });
    if (p && (!best || p.length < best.length)) best = p;
  }
  return best;
}
