// การต่อสู้เทิร์นเบส: ฟังก์ชันล้วน ไม่รู้จัก network หรือจอ
import type { Monster, Stats } from './types.ts';
import { BOSS_THAW, SKILLS, bossScale, damage, type SkillId } from './rules.ts';

export type Command =
  | { type: 'skill'; skill: SkillId; target?: string }
  | { type: 'item'; item: string }
  | { type: 'defend' }
  | { type: 'flee' };

export type Fighter = Stats & {
  id: string; name: string; side: 'party' | 'foe'; max: number; level: number; sprite: string;
  monster?: string; frame?: number; boss?: boolean; rage?: boolean; phasesDone: number;
  cooldowns: Partial<Record<SkillId, number>>; fled?: boolean; offline?: boolean;
  skills?: SkillId[];             // สกิลที่เรียนมา นอกจากสกิลพื้นฐาน
  frozen?: boolean; thaw?: number; // โดนแช่อยู่ / บอสแช่ซ้ำไม่ได้จนถึงรอบนี้
};
export type Battle = { id: string; map: string; round: number; fighters: Fighter[]; deadline: number; ready: string[]; over?: 'win' | 'lose' | 'fled' };
export type BattleEvent =
  | { t: 'act'; who: string; label: string }
  | { t: 'hit'; who: string; target: string; amount: number; hp: number; blocked: boolean }
  | { t: 'heal'; who: string; target: string; amount: number; hp: number }
  | { t: 'freeze'; target: string; resisted?: boolean }
  | { t: 'thaw'; who: string }
  | { t: 'ko'; target: string }
  | { t: 'flee'; who: string }
  | { t: 'phase'; who: string; text: string }
  | { t: 'summon'; fighter: Fighter }
  | { t: 'over'; result: 'win' | 'lose' | 'fled' };

export const standing = (f: Fighter) => f.hp > 0 && !f.fled;
export const party = (b: Battle) => b.fighters.filter((f) => f.side === 'party');
export const foes = (b: Battle) => b.fighters.filter((f) => f.side === 'foe');

export function makeFoe(m: Monster, id: string, players: number): Fighter {
  const hp = Math.round(m.hp * (m.boss ? bossScale(players) : 1));
  return { id, name: m.name, side: 'foe', hp, max: hp, atk: m.atk, def: m.def, spd: m.spd, level: m.level,
    sprite: m.sprite, monster: m.id, frame: m.frame, boss: m.boss, phasesDone: 0, cooldowns: {} };
}
export function makeHero(id: string, name: string, level: number, sprite: string, s: Stats, skills: SkillId[] = []): Fighter {
  return { ...s, id, name, side: 'party', max: s.hp, level, sprite, phasesDone: 0, cooldowns: {}, skills };
}
/** ใช้สกิลนี้ได้ไหมในรอบนี้ */
export const canUse = (f: Fighter, id: SkillId) => Object.hasOwn(SKILLS, id) && !f.cooldowns[id] && (!SKILLS[id].learned || !!f.skills?.includes(id));
/** เพื่อนเข้ามากลางการต่อสู้: HP บอสเพิ่มตามจำนวนคน โดยรักษาสัดส่วนที่ตีไปแล้ว */
export function joinBattle(b: Battle, hero: Fighter) {
  const before = party(b).length;
  b.fighters.push(hero);
  for (const f of foes(b)) if (f.boss) {
    const k = bossScale(before + 1) / bossScale(before);
    f.max = Math.round(f.max * k); f.hp = Math.round(f.hp * k);
  }
}

export function resolveRound(
  b: Battle, commands: Map<string, Command>, monsters: Map<string, Monster>, healOf: (item: string) => number, rng: () => number,
): BattleEvent[] {
  const ev: BattleEvent[] = [];
  const pick = <T>(a: T[]) => a[Math.floor(rng() * a.length)];
  const cmd = (f: Fighter): Command => commands.get(f.id) ?? { type: 'defend' };
  const defending = new Set(party(b).filter((f) => standing(f) && cmd(f).type === 'defend').map((f) => f.id));

  const finish = () => {
    if (!foes(b).some(standing)) b.over = 'win';
    else if (!party(b).some(standing)) b.over = party(b).some((f) => f.fled) && !party(b).some((f) => f.hp <= 0) ? 'fled' : 'lose';
    if (b.over) ev.push({ t: 'over', result: b.over });
    return !!b.over;
  };
  const hit = (src: Fighter, dst: Fighter, power: number) => {
    const blocked = defending.has(dst.id);
    const amount = Math.max(1, Math.round(damage(src.atk * (src.rage ? 1.3 : 1), power, dst.def) * (blocked ? 0.5 : 1)));
    dst.hp = Math.max(0, dst.hp - amount);
    ev.push({ t: 'hit', who: src.id, target: dst.id, amount, hp: dst.hp, blocked });
    if (!dst.hp) ev.push({ t: 'ko', target: dst.id });
  };
  const freeze = (dst: Fighter) => {
    const resisted = !!dst.boss && (dst.thaw ?? 0) >= b.round;
    if (!resisted) dst.frozen = true;
    ev.push({ t: 'freeze', target: dst.id, ...(resisted && { resisted }) });
  };
  const heal = (src: Fighter, dst: Fighter, amount: number) => {
    const n = Math.min(amount, dst.max - dst.hp); dst.hp += n;
    ev.push({ t: 'heal', who: src.id, target: dst.id, amount: n, hp: dst.hp });
  };

  const order = b.fighters.filter(standing).map((f) => ({ f, tie: rng() })).sort((x, y) => y.f.spd - x.f.spd || x.tie - y.tie);
  for (const { f } of order) {
    if (!standing(f)) continue;
    if (f.frozen) { f.frozen = false; f.thaw = b.round + BOSS_THAW; ev.push({ t: 'thaw', who: f.id }); continue; }
    if (f.side === 'foe') {
      const next = monsters.get(f.monster!)?.phases?.[f.phasesDone];
      if (next && f.hp / f.max < next.below) {
        f.phasesDone++;
        ev.push({ t: 'phase', who: f.id, text: next.text ?? `${f.name} เปลี่ยนท่าที!` });
        if (next.action === 'rage') f.rage = true;
        const extra = next.action === 'summon' && next.monster ? monsters.get(next.monster) : undefined;
        if (extra && foes(b).length < 5) {
          const add = makeFoe(extra, `foe${foes(b).length + 1}`, 1);
          b.fighters.push(add); ev.push({ t: 'summon', fighter: structuredClone(add) });
        }
      }
      const moves = monsters.get(f.monster!)?.moves?.filter((v) => !v.rage || f.rage) ?? [];
      ev.push({ t: 'act', who: f.id, label: moves.length ? moves[b.round % moves.length].name : 'โจมตี' });
      hit(f, pick(party(b).filter(standing)), 1);
    } else {
      const c = cmd(f);
      if (c.type === 'defend') ev.push({ t: 'act', who: f.id, label: 'ป้องกัน' });
      else if (c.type === 'flee') { f.fled = true; ev.push({ t: 'flee', who: f.id }); }
      else if (c.type === 'item') { ev.push({ t: 'act', who: f.id, label: 'ใช้ยา' }); heal(f, f, healOf(c.item)); }
      else {
        const s = SKILLS[c.skill];
        ev.push({ t: 'act', who: f.id, label: s.name });
        if (s.cooldown) f.cooldowns[c.skill] = s.cooldown + 1;
        if (s.exhaust) for (const k of Object.keys(SKILLS) as SkillId[]) if (k !== 'attack') f.cooldowns[k] = Math.max(f.cooldowns[k] ?? 0, s.exhaust + 1);
        if (s.heal) {
          const t = party(b).filter(standing).sort((x, y) => x.hp / x.max - y.hp / y.max)[0];
          heal(f, t, Math.round(t.max * s.heal));
        } else if (s.area) {
          for (const x of foes(b).filter(standing)) { hit(f, x, s.power!); if (s.freeze && standing(x)) freeze(x); }
        } else hit(f, foes(b).find((x) => x.id === c.target && standing(x)) ?? pick(foes(b).filter(standing)), s.power!);
      }
    }
    if (finish()) break;
  }
  for (const f of b.fighters) for (const k of Object.keys(f.cooldowns) as SkillId[]) f.cooldowns[k] = Math.max(0, f.cooldowns[k]! - 1);
  b.round++;
  return ev;
}
