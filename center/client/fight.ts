import Phaser from 'phaser';
import type { Battle, BattleEvent, Fighter } from '../core/battle.ts';
import { effect, preload, sound, stand, strike } from './sound.ts';
import { Snow } from './snow.ts';
import { S } from './state.ts';
import * as ui from './ui.ts';

/** ท่าของผู้เล่น: เสียงตอนออกท่า และเอฟเฟกต์ที่เป้าหมาย */
const ICE = 'fx/ice/freeze', SHATTER = 'fx/ice/shatter';
const ACT: Record<string, { sound: string; fx?: string; self?: string }> = {
  โจมตี: { sound: 'sfx/combat/moonblade', fx: 'fx/attack/sword-slash' }, ฟันหนัก: { sound: 'sfx/combat/heavy-crit', fx: 'fx/attack/samurai-slash' }, แสงเยียวยา: { sound: 'sfx/player/heart-bloom', fx: 'fx/astral/lotus-pulse' },
  เยือกแข็ง: { sound: 'sfx/magic/ice-lance', fx: 'fx/astral/glacial-spire' },
  ป้องกัน: { sound: 'sfx/combat/iron-parry', self: 'fx/astral/aegis' }, ใช้ยา: { sound: 'sfx/pickups/potion', fx: 'fx/astral/lotus-pulse' },
};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** ฉากต่อสู้ด้านข้าง: เล่นผลที่ hub คำนวณมาแล้ว ไม่ตัดสินอะไรเอง */
export class Fight extends Phaser.Scene {
  sprites = new Map<string, Phaser.GameObjects.Sprite>(); hp = new Map<string, number>(); shown: Fighter[] = []; zoom = 2; queue: Promise<void> = Promise.resolve(); act = { foe: false, fx: '' }; busy = 0; run = 0; snow: Snow | null = null; ice = new Map<string, Phaser.GameObjects.Container>();
  constructor() { super('fight'); }
  open(b: Battle) {
    const fresh = !this.shown.length; S.battle = b;
    if (fresh) { this.run++; ui.clearTags(); ui.closePanel(); ui.newRound(); this.shown = structuredClone(b.fighters); this.build(b); }
    else for (const f of b.fighters) if (!this.shown.some((s) => s.id === f.id)) { this.shown.push(structuredClone(f)); this.layout(); } else if (!this.busy) this.shown.find((s) => s.id === f.id)!.max = f.max;
    if (!this.busy) for (const f of b.fighters) this.hp.set(f.id, f.hp);
    ui.battleUi(b, this.busy > 0);
  }
  build(b: Battle) {
    this.children.removeAll(true); this.sprites.clear(); this.down.clear(); this.hp.clear(); this.ice.clear(); const m = S.content.maps.get(b.map)!, W = this.scale.width, H = this.scale.height;
    this.add.rectangle(0, 0, W, H, 0x171a15).setOrigin(0); const key = `${m.id.split(':')[0]}/images/${m.props.battleBg}`;
    if (this.textures.exists(key)) this.add.image(W / 2, H * 0.5, key).setScale(Math.max(1, Math.ceil(Math.max(W / 800, (H * 0.8) / 450)))).setOrigin(0.5, 0.56);
    this.snow = m.props.weather === 'snow' ? new Snow(this, 60) : null;
    this.layout(); for (const f of b.fighters) if (f.frozen && f.hp > 0) this.freeze(f.id, true);
    preload(this, [ICE, SHATTER, ...Object.values(ACT).flatMap((a) => [a.fx, a.self]), ...this.shown.map((f) => f.monster && S.content.monsters.get(f.monster)?.fx || undefined), ...this.shown.flatMap((f) => (f.monster && S.content.monsters.get(f.monster)?.moves?.map((v) => v.fx)) || [])]);
  }
  /** ภาพโจมตีขยายเท่าตัวละคร ส่วนวงเวทใหญ่อยู่แล้ว */
  fx(id: string, s: Phaser.GameObjects.Sprite) { effect(this, id, s.x, s.y - Math.min(s.displayHeight, 128) / 2, { scale: id.startsWith('fx/attack/') ? 2 : 1, flip: this.act.foe }); }
  spot(f: Fighter) {
    const W = this.scale.width, H = this.scale.height, side = this.shown.filter((x) => x.side === f.side), i = side.findIndex((x) => x.id === f.id), narrow = W < 520, spread = Math.min(W, 760), mid = W / 2;
    const base = H * (narrow ? 0.4 : 0.52);
    if (f.side === 'party') return { x: Math.round(mid - spread * 0.2 - (i % 2) * spread * 0.14), y: Math.round(base + i * (narrow ? 30 : 20)) };
    return f.boss ? { x: Math.round(mid + spread * 0.23), y: Math.round(base + 44) } : { x: Math.round(mid + spread * (side.some((x) => x.boss) ? 0.04 + (i % 2) * 0.07 : side.length < 3 ? 0.15 + (i % 2) * 0.17 : [0.15, 0.31, 0.04, 0.22][i % 4])), y: Math.round(base + 10 + i * 24) };
  }
  layout() {
    for (const f of this.shown) {
      const p = this.spot(f); let s = this.sprites.get(f.id);
      if (!s) {
        if (f.side === 'party') s = this.add.sprite(p.x, p.y, `hero${f.sprite}`, 42);
        else { const key = `${f.monster!.split(':')[0]}/images/${f.sprite}`; s = this.add.sprite(p.x, p.y, key, 0); s.setInteractive().on('pointerdown', () => ui.pickTarget(f.id)); }
        this.add.ellipse(p.x, p.y - 3, f.boss ? 190 : 54, f.boss ? 28 : 14, 0x0f110e, 0.5).setDepth(p.y - 1).setData('of', f.id);
        s.setOrigin(0.5, 1).setScale(f.boss && s.width < 128 ? 3 : 2).setDepth(p.y); this.sprites.set(f.id, s); this.hp.set(f.id, f.hp); this.pose(f, f.hp > 0 ? 'idle' : 'down');
      }
      if (f.side === 'party' && f.hp > 0 && this.down.has(f.id)) this.pose(f, 'idle');
      s.setPosition(p.x, p.y).setAlpha(f.hp > 0 && !f.fled ? 1 : f.side === 'party' && !f.fled ? 0.75 : 0);
    }
  }
  /** เปลี่ยนท่า: ผู้เล่นใช้ผังภาพ LPC ส่วนมอนสเตอร์ใช้จำนวนเฟรมใน anim */
  down = new Set<string>();
  pose(f: Fighter, name: 'idle' | 'attack' | 'cast' | 'down') {
    const s = this.sprites.get(f.id); if (!s) return; let tex: string, frames: number[], rate: number, foot = 62 / 64;
    if (f.side === 'party') { tex = name === 'attack' ? `swing${f.sprite}` : `hero${f.sprite}`; if (name === 'attack') foot = 94 / 128; [frames, rate] = ({ idle: [[42, 43], 1.6], attack: [[0, 1, 2, 3, 4, 5], 14], cast: [[45, 46, 47, 48, 49, 50, 51], 12], down: [[54, 55, 56, 57, 58, 59], 10] } as Record<string, [number[], number]>)[name]; if (name === 'down') this.down.add(f.id); else this.down.delete(f.id); }
    else {
      const a = S.content.monsters.get(f.monster!)?.anim, n = Math.max(1, this.textures.get(`${f.monster!.split(':')[0]}/images/${f.sprite}`).frameTotal - 1); tex = `${f.monster!.split(':')[0]}/images/${f.sprite}`; foot = 1; if (name !== 'idle' && !(name === 'attack' && a?.attack)) return;
      frames = name === 'attack' ? Array.from({ length: a!.attack }, (_, i) => a!.idle + i) : Array.from({ length: a?.idle ?? n }, (_, i) => i); rate = name === 'attack' ? 12 : 5;
    }
    const key = `${tex}:${name}`; if (!this.anims.exists(key)) this.anims.create({ key, frames: this.anims.generateFrameNumbers(tex, { frames }), frameRate: rate, repeat: name === 'idle' ? -1 : 0 });
    s.off('animationcomplete').play(key).setOrigin(0.5, foot); if (name === 'attack' || name === 'cast') s.once('animationcomplete', () => this.pose(f, 'idle'));
  }
  /** ความสูงจริงของภาพ ไม่นับที่ว่างด้านบน ป้ายชื่อจะได้ไม่ทับหน้า */
  tops = new Map<string, number>();
  top(s: Phaser.GameObjects.Sprite) {
    const k = s.texture.key, hit = this.tops.get(k); if (hit) return hit; const f = s.texture.get(0), c = document.createElement('canvas'); c.width = f.width; c.height = f.height;
    const g = c.getContext('2d')!; g.drawImage(f.source.image as CanvasImageSource, f.cutX, f.cutY, f.width, f.height, 0, 0, f.width, f.height); const d = g.getImageData(0, 0, f.width, f.height).data; let i = 3; while (i < d.length && !d[i]) i += 4;
    const v = Math.max(60, (f.height - Math.floor(i / 4 / f.width)) * s.scaleY + 6); this.tops.set(k, v); return v;
  }
  /** น้ำแข็งเกาะตัวที่โดนแช่ ขนาดตามตัว (ก้อนในภาพสูง 52 กว้าง 34) */
  freeze(id: string, on: boolean) {
    this.ice.get(id)?.destroy(); this.ice.delete(id); const s = this.sprites.get(id); if (!s) return;
    if (!on) { s.clearTint(); s.anims.resume(); return; }
    s.setTint(0x9fd4ee); s.anims.pause(); const hold = this.add.container().setData('at', this.time.now); this.ice.set(id, hold);
    void stand(this, ICE, s.x, s.y + 4, { scale: this.iceScale(s), depth: s.depth + 1 }).then((ice) => { if (!ice) return; if (this.ice.get(id) !== hold) { ice.destroy(); return; } hold.once('destroy', () => ice.destroy()); });
  }
  iceScale(s: Phaser.GameObjects.Sprite) { const h = this.top(s) / 50; return Math.min(4, Math.max(1.5, Math.round(Math.max(h, Math.min(s.displayWidth / 40, h * 1.3)) * this.zoom) / this.zoom)); }
  /** น้ำแข็งร้าว 0.32 วินาทีแล้วแตก now = แตกทันที */
  shatter(id: string, now = false) {
    const s = this.sprites.get(id); if (!s || !this.ice.has(id)) return; const old = this.ice.get(id)!;
    void stand(this, SHATTER, s.x, s.y + 4, { scale: this.iceScale(s), depth: s.depth + 2, from: now ? 10 : 0 }).then((x) => { if (!x) return; if (this.ice.get(id) === old) { old.destroy(); this.ice.set(id, this.add.container()); } x.once('animationcomplete', () => x.destroy()); });
  }
  play(events: BattleEvent[], b: Battle) {
    S.battle = b; this.busy++; ui.newRound(); const run = this.run; ui.battleUi(b, true); const after = structuredClone(b);
    this.queue = this.queue.then(async () => {
      for (const e of events) { if (run !== this.run) break; await this.show(e); }
      this.busy--; if (run !== this.run || this.busy) return;
      this.shown = structuredClone(after.fighters); for (const f of after.fighters) { this.hp.set(f.id, f.hp); if (!!f.frozen !== this.ice.has(f.id)) this.freeze(f.id, !!f.frozen && f.hp > 0); } this.layout(); if (S.battle && !after.over) ui.battleUi(S.battle, false);
    });
  }
  async show(e: BattleEvent) {
    const at = (id: string) => { const s = this.sprites.get(id); return s ? { s, x: s.x * this.zoom, y: (s.y - (this.shown.find((f) => f.id === id)?.side === 'party' ? 66 : this.top(s) * 0.62)) * this.zoom } : null; };
    if (e.t === 'act') { const a = at(e.who); if (!a) return; const who = this.shown.find((f) => f.id === e.who)!, hit = e.label === 'โจมตี' || e.label === 'ฟันหนัก'; if (who.side === 'foe' || hit) this.pose(who, 'attack'); else if (e.label !== 'ป้องกัน') this.pose(who, 'cast'); const foe = this.shown.find((f) => f.id === e.who)?.side === 'foe', x = a.s.x, mon = foe ? S.content.monsters.get(this.shown.find((f) => f.id === e.who)?.monster ?? '') : undefined, my = ACT[e.label], move = mon?.moves?.find((v) => v.name === e.label);
      this.act = { foe, fx: foe ? move?.fx ?? mon?.fx ?? '' : my?.fx ?? '' }; sound(foe ? move?.sound ?? mon?.sound ?? 'sfx/combat/quick-jab' : my?.sound ?? 'sfx/combat/quick-jab', 0.8); if (my?.self && !foe) this.fx(my.self, a.s); if (e.label !== 'โจมตี') ui.floater(a.x, a.y - 40, e.label, 'word'); if (e.label === 'โจมตี' || e.label === 'ฟันหนัก') { this.tweens.add({ targets: a.s, x: x + (foe ? -34 : 34), duration: 110, yoyo: true, hold: 60, onComplete: () => a.s.setX(x) }); await wait(foe ? 190 : 230); } else await wait(380); }
    else if (e.t === 'hit') {
      const a = at(e.target), by = this.sprites.get(e.who), up = (s: Phaser.GameObjects.Sprite, k: number) => this.top(s) * k, lead = a && by && this.act.fx ? strike(this, this.act.fx, { x: by.x, y: by.y, up: up(by, 0.8) }, { x: a.s.x, y: a.s.y, up: up(a.s, 0.5) }) : null;
      if (lead !== null) await wait(lead); this.hp.set(e.target, e.hp); if (!a?.s.active) return; ui.floater(a.x, a.y, `${e.amount}${e.blocked ? ' กัน' : ''}`, this.shown.find((f) => f.id === e.target)?.side === 'party' ? 'hurt' : ''); if (this.act.fx && lead === null) this.fx(this.act.fx, a.s); sound(this.act.foe ? 'sfx/player/player-hit' : 'sfx/combat/ground-slam', 0.6); a.s.setTint(0xffc27a); setTimeout(() => { if (!a.s.active) return; if (this.ice.has(e.target)) a.s.setTint(0x9fd4ee); else a.s.clearTint(); }, 130); this.cameras.main.shake(90, 0.003); await wait(430);
    }
    else if (e.t === 'heal') { const a = at(e.target); this.hp.set(e.target, e.hp); if (a) { ui.floater(a.x, a.y, `+${e.amount}`, 'heal'); if (this.act.fx) this.fx(this.act.fx, a.s); } await wait(430); }
    else if (e.t === 'freeze') { const a = at(e.target); if (!a) return; if (e.resisted) ui.floater(a.x, a.y - 30, 'ต้านน้ำแข็ง', 'word'); else { await wait(120); this.freeze(e.target, true); ui.floater(a.x, a.y - 30, 'แช่แข็ง', 'word'); } await wait(180); }
    else if (e.t === 'thaw') { const a = at(e.who); if (!a) return; const age = this.time.now - (this.ice.get(e.who)?.getData('at') ?? -1e9); if (age < 900) await wait(900 - age); ui.floater(a.x, a.y + 14, 'ขยับไม่ได้', 'word'); this.shatter(e.who); await wait(320); sound('sfx/destruction/prism-break', 0.7); this.freeze(e.who, false); await wait(160); }
    else if (e.t === 'ko') { const a = at(e.target); if (this.ice.has(e.target)) { this.shatter(e.target, true); this.freeze(e.target, false); } sound(this.act.foe ? 'sfx/player/knockout' : 'sfx/creatures/enemy-pop', 0.8); const f = this.shown.find((f) => f.id === e.target); if (f?.side === 'party') { this.pose(f, 'down'); await wait(560); } else if (a) { this.tweens.add({ targets: a.s, alpha: 0, duration: 260 }); await wait(280); } }
    else if (e.t === 'flee') { const a = at(e.who); if (a) this.tweens.add({ targets: a.s, x: a.s.x - 90, alpha: 0, duration: 300 }); await wait(320); }
    else if (e.t === 'phase') { sound('sfx/creatures/boss-roar'); ui.toast(e.text); this.cameras.main.shake(260, 0.006); await wait(800); }
    else if (e.t === 'summon') { this.shown.push(e.fighter); this.layout(); await wait(350); }
  }
  /** รอแอนิเมชันรอบสุดท้ายจบก่อนปิดฉาก */
  async done() { const run = this.run; await this.queue; await wait(350); if (run !== this.run) return false; this.run++; this.shown = []; S.battle = null; ui.hideBattle(); ui.clearTags(); return true; }
  update(time: number) {
    if (!S.battle) return; this.snow?.update(time, 0, 0); ui.timer();
    for (const f of this.shown) {
      const s = this.sprites.get(f.id), hp = this.hp.get(f.id) ?? f.hp; if (!s || hp <= 0 || f.fled) { ui.untag('f' + f.id); continue; }
      const e = ui.tag('f' + f.id, this.spot(f).x * this.zoom, Math.max(f.boss ? 74 : 40, (s.y - (f.side === 'party' ? 106 : this.top(s))) * this.zoom), () => ui.h('div', {}, ui.h('span', {}, f.name), ui.h('div', { class: 'bar' }, ui.h('i'))));
      (e.querySelector('i') as HTMLElement).style.width = `${(hp / f.max) * 100}%`; e.classList.toggle('target', f.id === ui.getTarget() && this.shown.filter((x) => x.side === 'foe').length > 1);
    }
  }
}
