import Phaser from 'phaser';
import './style.css';
import './frames.css';
import type { ClientMsg, ServerMsg } from '../core/hub.ts';
import { loadContent, loadHeroes } from './assets.ts';
import { Fight } from './fight.ts';
import { checkGraduation, dialogOpen } from './graduate.ts';
import { initMini, toggleMap } from './map.ts';
import { connectWs, type Connect } from './net.ts';
import { effect, setMuted, muted, sound } from './sound.ts';
import { S } from './state.ts';
import * as ui from './ui.ts';
import { World } from './world.ts';

const CUE = { level: 'sfx/jingles/crown-up', done: 'sfx/jingles/extra-life', quest: 'sfx/jingles/quest-start', craft: 'sfx/pickups/equip', gather: 'sfx/pickups/gem-pickup', water: 'sfx/world/water-drop' };
const world = new World(), fight = new Fight();
// ความละเอียดภายในราว 640×360 แล้วขยายเป็นจำนวนเต็มเท่า ให้พิกเซลเท่ากันทุกจุด
const size = () => { const z = Math.max(1, Math.floor(Math.min(innerWidth / 600, innerHeight / 330))); return { z, w: Math.ceil(innerWidth / z), h: Math.ceil(innerHeight / z) }; };

const store = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* โหมดส่วนตัว: เล่นได้แต่ไม่จำ */ } } };

export async function boot(connect: Connect = connectWs, embedded?: Parameters<typeof loadContent>[0]) {
  await loadContent(embedded);
  const s = size();
  const game = new Phaser.Game({ type: Phaser.AUTO, parent: 'game', width: s.w, height: s.h, pixelArt: true, roundPixels: true, backgroundColor: '#12140e', banner: false, audio: { noAudio: true }, input: { keyboard: false }, scale: { mode: Phaser.Scale.NONE, zoom: s.z }, scene: [world, fight] });
  await new Promise<void>((ok) => game.events.once('ready', ok)); await loadHeroes(game);
  world.zoom = fight.zoom = s.z; game.scene.start('fight'); game.scene.sleep('fight');
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = window.setTimeout(() => { const n = size(); game.scale.setZoom(n.z); game.scale.resize(n.w, n.h); world.zoom = fight.zoom = n.z; ui.clearTags(); if (world.ready) { world.msg = { ...world.msg, ...world.me.tile, players: [...world.others.values()].map((o) => ({ ...o.view, ...o.next, to: null })), battles: [...world.marks.values()], gone: [...world.mons].filter(([, m]) => !m.visible).map(([id]) => id) }; world.build(); } if (S.battle) fight.build(S.battle); }, 150); });

  const slot = new URLSearchParams(location.search).get('p') ?? '1', key = `realm:${slot}`, saved = JSON.parse(store.get(key) ?? 'null') as { token: string; name: string; look: number } | null;
  ui.initChat(); initMini(world); document.getElementById('bagbtn')!.addEventListener('click', ui.toggleBag);
  const mute = document.getElementById('mute')!, showMute = () => { mute.textContent = muted() ? 'เปิดเสียง' : 'ปิดเสียง'; }; showMute(); mute.addEventListener('click', () => { setMuted(!muted()); showMute(); });
  addEventListener('click', (e) => { if ((e.target as Element).closest?.('button')) sound('sfx/interface/cursor', 0.5); });
  const KEYS: Record<string, string> = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' };
  addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) { if (e.key === 'Escape') e.target.blur(); return; }
    if (!document.body.classList.contains('playing') || dialogOpen() || e.ctrlKey || e.metaKey || e.altKey) return;
    if (KEYS[e.code]) { e.preventDefault(); if (!e.repeat) world.key(KEYS[e.code], true); }
    else if (e.code === 'KeyE') { e.preventDefault(); if (!e.repeat) world.interact(); } else if (e.code === 'KeyI' && !S.battle) ui.toggleBag(); else if (e.code === 'KeyM' && !e.repeat) toggleMap(world);
    else if (e.key === 'Escape') ui.closePanel(); else if (e.key === 'Enter' && document.activeElement === document.body) { e.preventDefault(); document.getElementById('say')!.focus(); }
  });
  addEventListener('keyup', (e) => { if (KEYS[e.code]) world.key(KEYS[e.code], false); }); addEventListener('blur', () => { world.held = []; });
  Object.assign(window, { __realm: { S, world, fight } }); // สำหรับชุดทดสอบ
  // เล่นในเครื่องไม่ต้องล็อกอิน ส่วนเซิร์ฟเวอร์จริงบังคับ และเป็นผู้กำหนดเองว่าเราคือตัวละครไหน
  const me: ui.Account | null = embedded ? null : await fetch('/auth/me').then((r) => r.json());
  if (me?.required && !me.login) return ui.signIn(new URLSearchParams(location.search).get('login'));
  S.account = me?.login ?? null;
  ui.login(me?.char ?? saved ?? (me?.login ? { name: me.login.slice(0, 16), look: 0 } : null), me?.login ?? null, (name, look) => {
    const id = { token: saved?.token ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''), name, look }; store.set(key, JSON.stringify(id));
    S.net = connect(on, (up) => ui.offline(!up), (): ClientMsg => ({ t: 'hello', ...id }));
  });

  // ภาพของแผนที่ต้องโหลดเสร็จก่อนเริ่มฉากต่อสู้ (กรณีหลุดแล้วกลับเข้ามา) จึงต่อคิวกัน
  let realm = '', ended: Promise<unknown> = Promise.resolve(), entering: Promise<unknown> = Promise.resolve();
  const toWorld = () => { game.scene.sleep('fight'); game.scene.wake('world'); };
  function on(m: ServerMsg) {
    switch (m.t) {
      case 'error': ui.toast(m.text); break;
      case 'welcome': S.id = m.id; S.timeScale = m.timeScale; S.skew = m.now - Date.now(); if (S.battle) { fight.run++; fight.shown = []; S.battle = null; ui.hideBattle(); toWorld(); } break;
      case 'map': S.skew = m.now - Date.now(); { const k = m.map.split(':')[0]; if (realm && k !== realm) sound('sfx/magic/portal', 0.7); realm = k; } entering = ended.then(() => world.enter(m)); break;
      case 'me': if (S.me && ui.panelOpen() && m.me.gold !== S.me.gold) sound('sfx/pickups/star-coin', 0.7); S.me = m.me; S.stats = m.stats; S.quests = m.quests; ui.hud(); ui.refreshPanel(); checkGraduation(); if (S.battle && !fight.busy) ui.battleUi(S.battle, false); break;
      case 'join': if (world.ready) world.addPlayer(m.p); else world.msg?.players.push(m.p); break;
      case 'leave': world.drop(m.id); break;
      case 'walk': if (world.ready) world.onWalk(m); break;
      case 'place': world.me?.jump(m); world.after = null; break;
      case 'state': { const w = world.who(m.id); if (w) { w.view.level = m.level; w.view.battle = m.battle; if (m.battle) w.path = []; } break; }
      case 'plot': if (m.plot) S.plots[m.key] = m.plot; else delete S.plots[m.key]; if (world.ready) world.drawPlot(+m.key.split('#')[1]); break;
      case 'gathered': S.gathered[m.key] = m.until; break;
      case 'monster': world.monster(m.id, m.gone); break;
      case 'mark': if (m.battle) world.marks.set(m.id, m.battle); else { world.marks.delete(m.id); ui.untag('b' + m.id); } break;
      case 'chat': { ui.chat(m.name, m.text); const w = world.who(m.id); if (w) w.say = { text: m.text, until: world.time.now + 5000 }; break; }
      case 'toast': ui.toast(m.text, m.good); if (m.cue) sound(CUE[m.cue], 0.8); if (m.cue === 'level' && world.ready && !S.battle) effect(world, 'fx/ui/rarity-pillar', world.me.sprite.x, world.me.sprite.y - 30); break;
      case 'talk': ui.openTalk(m); break;
      case 'battle': S.deadline = Date.now() + m.left; void entering.then(() => { if (world.me) world.me.path = []; world.held = []; if (!S.battle) { sound('sfx/interface/menu-open'); game.scene.sleep('world'); game.scene.wake('fight'); } fight.open(m.battle); }); break;
      case 'ready': if (S.battle) { S.battle.ready = m.ready; if (!fight.busy) ui.battleUi(S.battle, false); } break;
      case 'round': S.deadline = Date.now() + m.left; void entering.then(() => fight.play(m.events, m.battle)); break;
      case 'battle-end': ended = entering.then(() => fight.done()).then((ok) => { if (ok) { toWorld(); ui.result(m); sound(m.result === 'win' ? 'sfx/jingles/stage-clear' : m.result === 'fled' ? 'sfx/movement/landing' : 'sfx/jingles/game-over', 0.8); } }); break;
    }
  }
}
declare const DEMO: boolean;
if (!DEMO) boot().catch((e) => { document.getElementById('login')!.textContent = `เปิดเกมไม่ได้: ${e.message}`; });
