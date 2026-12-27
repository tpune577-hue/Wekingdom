// แผนที่ย่อมุมจอและแผนที่ใหญ่: ดูว่าใครอยู่ไหน กดเพื่อเดินไป และวาร์ปไปที่ที่เคยไปแล้ว
import * as R from '../core/rules.ts';
import type { Point } from '../core/types.ts';
import { sound } from './sound.ts';
import { S } from './state.ts';
import * as ui from './ui.ts';
import type { World } from './world.ts';

type Mark = Point & { kind: 'me' | 'player' | 'npc' | 'portal' | 'gate' | 'foe'; name?: string };
const COLOR: Record<Mark['kind'], string> = { me: '#ffffff', player: '#a9e07a', npc: '#f3b557', portal: '#7fe8d0', gate: '#b79bff', foe: '#ff7d5c' };
const FONT = '13px Chakra, system-ui, sans-serif';

export function marks(w: World): Mark[] {
  const at = (p: Point, kind: Mark['kind'], name?: string): Mark => ({ ...w.pix(p), kind, name }), out: Mark[] = [], seen = new Set<string>();
  for (const o of w.map.objects) {
    if (o.type === 'monster' && w.mons.get(o.id)?.visible) out.push(at(o, 'foe'));
    else if (o.type === 'npc') out.push(at(o, 'npc'));
    else if (o.type === 'worldgate') out.push(at(o, 'gate', 'ประตูข้ามอาณาจักร'));
    else if (o.type === 'portal') { const to = String(o.props.to); out.push(at(o, 'portal', seen.has(to) ? undefined : S.content.maps.get(to)?.name)); seen.add(to); } // ประตูกว้างสองช่องใส่ชื่อครั้งเดียว
  }
  for (const p of w.others.values()) out.push({ x: p.sprite.x, y: p.sprite.y, kind: 'player', name: p.view.name });
  return [...out, { x: w.me.sprite.x, y: w.me.sprite.y, kind: 'me' }];
}

/** วาดส่วน (x, y, w, h) ของแผนที่ให้เต็ม canvas; labels = เขียนชื่อปลายทาง */
function paint(c: HTMLCanvasElement, w: World, box: { x: number; y: number; w: number; h: number }, labels: boolean) {
  const dpr = Math.min(2, devicePixelRatio || 1), cw = c.clientWidth, ch = c.clientHeight; if (!cw || !ch) return;
  if (c.width !== Math.round(cw * dpr) || c.height !== Math.round(ch * dpr)) { c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr); }
  const g = c.getContext('2d')!, k = cw / box.w; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.fillStyle = '#12140e'; g.fillRect(0, 0, cw, ch); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.save(); g.scale(k, k); g.translate(-box.x, -box.y); w.chart(g); g.restore();
  const all = marks(w).map((m) => ({ ...m, x: (m.x - box.x) * k, y: (m.y - box.y) * k }));
  for (const m of all) {
    const me = m.kind === 'me', r = me ? 5 : m.kind === 'foe' ? 2.5 : m.kind === 'portal' || m.kind === 'gate' ? 4.5 : 3.5; if (m.x < -r || m.y < -r || m.x > cw + r || m.y > ch + r) continue;
    g.beginPath(); if (m.kind === 'portal' || m.kind === 'gate') { g.moveTo(m.x, m.y - r - 1); g.lineTo(m.x + r + 1, m.y); g.lineTo(m.x, m.y + r + 1); g.lineTo(m.x - r - 1, m.y); g.closePath(); } else g.arc(m.x, m.y, r, 0, 7);
    g.fillStyle = COLOR[m.kind]; g.strokeStyle = me ? '#c0392b' : '#10120c'; g.lineWidth = me ? 2.5 : 1.5; g.fill(); g.stroke();
  }
  if (!labels) return;
  g.font = FONT; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = '#10120cdd';
  for (const m of all) if (m.name) { const tw = g.measureText(m.name).width, x = Math.max(4, Math.min(cw - tw - 4, m.x - tw / 2)), y = m.y < 24 ? m.y + 17 : m.y - 16; g.strokeText(m.name, x, y); g.fillStyle = COLOR[m.kind]; g.fillText(m.name, x, y); }
}

/** แผนที่ย่อที่มุมจอ ตามตัวเราไปเรื่อย ๆ */
export function initMini(w: World) {
  const b = document.getElementById('mini')!, c = b.querySelector('canvas')!; b.addEventListener('click', () => toggleMap(w));
  setInterval(() => {
    if (!w.ready || S.battle || document.hidden || !c.clientWidth) return;
    const full = w.extent(), bw = Math.min(full.w, 760), bh = (bw * c.clientHeight) / c.clientWidth, clamp = (v: number, max: number) => (max < 0 ? max / 2 : Math.max(0, Math.min(max, v)));
    paint(c, w, { x: clamp(w.me.sprite.x - bw / 2, full.w - bw), y: clamp(w.me.sprite.y - bh / 2, full.h - bh), w: bw, h: bh }, false);
  }, 200);
}

export const toggleMap = (w: World) => { if (ui.panelIs('map')) ui.closePanel(); else if (w.ready && !S.battle) openMap(w); };
export function openMap(w: World) {
  const full = w.extent(), c = ui.h('canvas', { class: 'chart', role: 'img', 'aria-label': `แผนที่ ${w.map.name}`, style: `--ar:${full.w / full.h}` });
  c.addEventListener('click', (e) => { // กดใกล้ทางออกหรือคน = เดินไปหา กดที่ว่าง = เดินไปตรงนั้น
    const r = c.getBoundingClientRect(), k = full.w / r.width, x = (e.clientX - r.left) * k, y = (e.clientY - r.top) * k; ui.closePanel(); w.walkTo(x, y, 13 * k);
  });
  const me = S.me!, go = (to: string) => { ui.closePanel(); sound('sfx/magic/portal', 0.7); S.net.send({ t: 'warp', to }); };
  const here = (k: string) => +(k === me.map.split(':')[0]), places = [...S.content.bundles].sort((a, b) => here(b.kingdom.id) - here(a.kingdom.id)).map(({ kingdom, maps }) => {
    const known = maps.filter((m) => m.id === me.map || me.seen?.includes(m.id));
    return ui.h('section', { class: 'places', style: `--k:${kingdom.color}` }, ui.h('h3', {}, kingdom.name), !known.length ? ui.h('p', {}, 'ยังไม่เคยไป เดินทางผ่านประตูข้ามอาณาจักร') : ui.h('ul', {}, ...[...maps].sort((a, b) => +(b.id === kingdom.start) - +(a.id === kingdom.start)).map((m) => {
      const why = R.warpProblem(S.content, me, m.id);
      return ui.h('li', {}, ui.h('div', {}, ui.h('b', {}, m.name), why && m.id !== me.map && ui.h('span', {}, why)), m.id === me.map ? ui.h('span', { class: 'here' }, 'อยู่ที่นี่') : !why && ui.h('button', { class: 'primary', 'aria-label': `วาร์ปไป ${m.name}`, onclick: () => go(m.id) }, 'วาร์ป'));
    })));
  });
  ui.panel('map', w.map.name, c, ui.h('p', { class: 'legend' }, ...([['me', 'เรา'], ['player', 'เพื่อน'], ['npc', 'ชาวบ้าน'], ['foe', 'มอนสเตอร์'], ['portal', 'ทางออก']] as const).map(([k, t]) => ui.h('span', { style: `--c:${COLOR[k]}` }, t)), 'กดบนแผนที่เพื่อเดินไป'), ...places);
  const draw = () => { if (!c.isConnected) return clearInterval(timer); if (w.ready) paint(c, w, { x: 0, y: 0, ...full }, true); }, timer = window.setInterval(draw, 200); draw();
}
