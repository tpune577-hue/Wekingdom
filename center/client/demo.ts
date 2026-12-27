// รุ่นสาธิตไฟล์เดียว: hub ตัวจริงรันในหน้าเว็บ และมีเพื่อนบอทเดินตามกับช่วยตี
import { Hub, type ServerMsg } from '../core/hub.ts';
import { findPath, near } from '../core/rules.ts';
import type { Battle, Command } from '../core/battle.ts';
import { boot } from './main.ts';
import { S } from './state.ts';

const data = JSON.parse(document.getElementById('content')!.textContent!);
void boot((on, status, hello) => {
  const hub = new Hub(S.content, { timeScale: 480 }), copy = <T>(m: T): T => JSON.parse(JSON.stringify(m));
  const me = hub.connect((m) => { const c = copy(m); setTimeout(() => on(c), 15); });
  me.message(hello() as never); status(true); setInterval(() => hub.tick(), 250);
  setTimeout(() => {
    let battle: Battle | null = null, done = -1;
    const bot = hub.connect((m: ServerMsg) => { if (m.t === 'battle' || m.t === 'round') battle = m.battle; if (m.t === 'battle-end') { battle = null; done = -1; } });
    hub.save.chars['bot-namwan-0000000000'] = { id: 'bot', name: 'น้ำหวาน (บอท)', look: 1, level: 6, exp: 0, gold: 0, bag: { 'tune:potion': 99 }, gear: { weapon: 'tune:fire_sword' }, quests: {}, done: [], map: 'tune:town', x: 21, y: 13, daily: { day: '', k: {} } };
    bot.message({ t: 'hello', token: 'bot-namwan-0000000000', name: 'น้ำหวาน (บอท)', look: 1 });
    setTimeout(() => bot.message({ t: 'chat', text: 'มาแล้ว! รุ่นสาธิตนี้ 1 วันในเกม = 3 นาที' }), 1500);
    setInterval(() => {
      const b = hub.live.get('bot'), p = hub.live.get(S.id); if (!b || !p) return;
      if (battle) {
        if (done === battle.round) return; done = battle.round; const f = battle.fighters.find((x) => x.id === 'bot'); if (!f || f.hp <= 0) return;
        const low = battle.fighters.some((x) => x.side === 'party' && x.hp > 0 && x.hp < x.max * 0.45), foe = battle.fighters.find((x) => x.side === 'foe' && x.hp > 0);
        const command: Command = { type: 'skill', skill: low && !f.cooldowns.mend ? 'mend' : !f.cooldowns.power ? 'power' : 'attack', target: foe?.id }; const round = battle.round;
        setTimeout(() => bot.message({ t: 'command', round, command }), 700); return;
      }
      if (b.char.map !== p.char.map) { hub['travel'](b, p.char.map); return; }
      const map = S.content.maps.get(b.char.map)!, at = hub['where'](b), goal = hub['where'](p);
      if (p.battle) { const r = hub.rooms.get(p.battle)!; if (near(r.spot, at, 4)) return bot.message({ t: 'join', battle: p.battle }); }
      if (near(at, goal, 2)) return;
      const path = findPath(map, at, goal); if (path && path.length > 1) bot.message({ t: 'go', from: at, to: path.at(-2)! });
    }, 900);
  }, 1200);
  return { send: (m) => me.message(copy(m)) };
}, data);
