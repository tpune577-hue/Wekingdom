// UI ทั้งหมดเป็น DOM: ตัวหนังสือไทยคมชัด และอ่านด้วย screen reader ได้
import type { Battle, BattleEvent, Command, Fighter } from '../core/battle.ts';
import type { QuestView, ServerMsg } from '../core/hub.ts';
import * as R from '../core/rules.ts';
import type { Item, MapObject } from '../core/types.ts';
import { HEROES, imageUrl } from './assets.ts';
import { graduated, openGraduation } from './graduate.ts';
import { S, itemName } from './state.ts';

type Kid = Node | string | null | undefined | false;
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: Kid[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'style') e.setAttribute('style', String(v)); else if (v === true && !k.startsWith('aria-')) e.setAttribute(k, ''); else if (v != null && (v !== false || k.startsWith('aria-'))) e.setAttribute(k, String(v));
  e.append(...kids.filter((k): k is Node | string => !!k)); return e;
}
const $ = (id: string) => document.getElementById(id)!;
const icon = (it: Item, size = 32) => { const [kid] = it.id.split(':'); return h('span', { class: 'icon', style: `width:${size}px;height:${size}px;background-image:url("${imageUrl(kid, 'images/items.png')}");background-position:-${(it.icon % 8) * 32}px -${Math.floor(it.icon / 8) * 32}px`, 'aria-hidden': 'true' }); };
const statText = (s: Item['stats']) => Object.entries(s ?? {}).map(([k, v]) => `${k.toUpperCase()} +${v}`).join('  ');

// ---- หน้าเข้าเกม ----
export type Account = { required: boolean; login: string | null; char: { name: string; look: number } | null };
export function signIn(problem: string | null) {
  const why = problem === 'denied' ? 'บัญชีนี้ยังไม่อยู่ในรายชื่อผู้เล่น ให้เจ้าของเกมเพิ่มชื่อให้ก่อน' : problem ? 'ล็อกอินไม่สำเร็จ ลองอีกครั้ง' : '';
  $('login').replaceChildren(h('div', { class: 'card' }, h('h1', {}, 'แดนตะเกียง'), h('p', {}, 'หลายอาณาจักร ตัวละครเดียว เดินไปหาเพื่อนได้เลย'), ...(why ? [h('p', { class: 'why', role: 'alert' }, why)] : []), h('a', { class: 'primary', href: '/auth/login' }, 'เข้าเกมด้วย GitHub')));
}
const accountRow = (login: string) => h('div', { class: 'account' }, h('span', {}, `GitHub: ${login}`), h('button', { type: 'button', onclick: () => fetch('/auth/logout', { method: 'POST' }).then(() => location.assign('/')) }, 'ออกจากระบบ'));
export function login(saved: { name: string; look: number } | null, account: string | null, go: (name: string, look: number) => void) {
  let look = saved?.look ?? 0;
  const name = h('input', { id: 'name', maxlength: 16, autocomplete: 'off', placeholder: 'เช่น ปูน', value: saved?.name ?? '' });
  const looks = HEROES.map((u, i) => h('button', { type: 'button', class: 'look', 'aria-label': `ตัวละครแบบที่ ${i + 1}`, 'aria-pressed': i === look, onclick: () => { look = i; looks.forEach((b, j) => b.setAttribute('aria-pressed', String(i === j))); } }, h('span', { style: `background-image:url("${u}")` })));
  $('login').replaceChildren(h('form', { onsubmit: (e: Event) => { e.preventDefault(); const n = name.value.trim(); if (!n) return name.focus(); $('login').hidden = true; document.body.classList.add('playing'); go(n, look); } },
    h('h1', {}, 'แดนตะเกียง'), h('p', {}, 'หลายอาณาจักร ตัวละครเดียว เดินไปหาเพื่อนได้เลย'),
    h('label', { for: 'name' }, 'ชื่อของคุณ'), name, h('div', { class: 'looks', role: 'group', 'aria-label': 'เลือกตัวละคร' }, ...looks), h('button', { class: 'primary' }, 'เข้าเกม'), h('a', { class: 'credit', href: '/library/credits.html' }, 'เครดิตภาพและเสียง'),
    ...(account ? [accountRow(account)] : [])));
  name.focus();
}

// ---- สถานะและเควสต์ ----
export function hud() {
  const c = S.me!, need = R.expToNext(c.level);
  $('status').replaceChildren(h('div', { class: 'who' }, h('b', {}, c.name), h('span', {}, `เลเวล ${c.level}`), h('span', { class: 'gold' }, `${c.gold} เหรียญ`)),
    h('div', { class: 'bar exp', role: 'img', 'aria-label': `EXP ${c.exp} จาก ${need}` }, h('i', { style: `width:${Math.min(100, (c.exp / need) * 100)}%` })));
  $('quests').replaceChildren(...S.quests.map((q) => h('li', {}, h('b', {}, q.name), h('span', {}, q.text))));
  if (panelKind === 'bag') openBag();
}
let toastTimer = 0;
export function toast(text: string, good = false) {
  const t = $('toasts'); t.append(h('div', { class: good ? 'good' : '' }, text)); while (t.children.length > 3) t.firstChild!.remove();
  clearTimeout(toastTimer); const clear = () => { t.firstChild?.remove(); if (t.firstChild) toastTimer = window.setTimeout(clear, 1500); }; toastTimer = window.setTimeout(clear, 3200);
}
export const place = (name: string, sub: string) => { const p = $('place'); p.replaceChildren(h('b', {}, name), h('span', {}, sub)); p.classList.remove('show'); void p.offsetWidth; p.classList.add('show'); };
export const offline = (v: boolean) => { $('offline').hidden = !v; };

// ---- แชต ----
export function chat(name: string, text: string) { const l = $('log'); l.append(h('li', {}, h('b', {}, name), ' ', text)); while (l.children.length > 5) l.firstChild!.remove(); }
export function initChat() {
  const input = $('say') as HTMLInputElement;
  $('chat').addEventListener('submit', (e) => { e.preventDefault(); if (input.value.trim()) S.net.send({ t: 'chat', text: input.value }); input.value = ''; input.blur(); });
}

// ---- หน้าต่าง ----
let panelKind = '';
export const panelOpen = () => !!panelKind;
export const panelIs = (kind: string) => panelKind === kind;
export function closePanel() { panelKind = ''; $('panel').hidden = true; $('panel').replaceChildren(); }
export function panel(kind: string, title: string, ...body: Kid[]) {
  const same = panelKind === kind, p = $('panel'), top = p.querySelector('.body')?.scrollTop ?? 0; panelKind = kind; p.hidden = false; p.dataset.kind = kind;
  p.replaceChildren(h('header', {}, h('h2', {}, title), h('button', { class: 'x', 'aria-label': 'ปิด', onclick: closePanel }, '✕')), h('div', { class: 'body' }, ...body));
  if (same) p.querySelector('.body')!.scrollTop = top;
}
const row = (it: Item, count: number | null, sub: string, ...actions: Kid[]) => h('li', { class: 'item' }, icon(it), h('div', {}, h('b', {}, it.name, count ? h('em', {}, ` ×${count}`) : null), h('span', {}, sub)), ...actions);
const describe = (it: Item) => it.kind === 'gear' ? `${statText(it.stats)}  ·  เลเวล ${it.level}` : it.kind === 'potion' ? `ฟื้น ${it.heal} HP ใช้ตอนต่อสู้` : it.kind === 'seed' ? `ปลูกได้ ${itemName(it.grows!)}` : it.description ?? 'วัตถุดิบ';
const bagItems = () => Object.entries(S.me!.bag).map(([id, n]) => [S.content.items.get(id), n] as const).filter((x): x is [Item, number] => !!x[0]);
export function openBag() {
  const c = S.me!, s = S.stats!, equip = (it: Item) => S.net.send({ t: 'equip', item: it.id });
  const slots = (['weapon', 'armor', 'charm'] as const).map((k) => { const it = c.gear[k] && S.content.items.get(c.gear[k]!); const nm = { weapon: 'อาวุธ', armor: 'เกราะ', charm: 'เครื่องประดับ' }[k]; return it ? row(it, null, describe(it), h('button', { onclick: () => equip(it) }, 'ถอด')) : h('li', { class: 'item empty' }, h('span', { class: 'icon' }), h('div', {}, h('span', {}, `${nm}: ว่าง`))); });
  const items = bagItems();
  panel('bag', 'กระเป๋า', h('p', { class: 'stats' }, `HP ${s.hp}   ATK ${s.atk}   DEF ${s.def}   SPD ${s.spd}`), h('ul', {}, ...slots), h('h3', {}, 'ของ'),
    items.length ? h('ul', {}, ...items.map(([it, n]) => row(it, n, describe(it), it.kind === 'gear' && h('button', { disabled: c.level < it.level, onclick: () => equip(it) }, 'ใส่')))) : h('p', {}, 'ยังไม่มีอะไร ลองคุยกับชาวบ้านดู'), S.account && accountRow(S.account));
}
export const toggleBag = () => (panelKind === 'bag' ? closePanel() : openBag());
export function openSeeds(use: (seed: string) => void) {
  const seeds = bagItems().filter(([i]) => i.kind === 'seed');
  panel('seeds', 'ปลูกอะไรดี', seeds.length ? h('ul', {}, ...seeds.map(([it, n]) => row(it, n, `โตใน ${mins(it.minutes!)}`, h('button', { class: 'primary', onclick: () => { closePanel(); use(it.id); } }, 'ปลูก')))) : h('p', {}, 'ไม่มีเมล็ดในกระเป๋า ซื้อได้จากร้านค้าในหมู่บ้าน'));
}
/** เวลาที่เหลือเป็นคำอ่าน */
export const left = (ms: number) => { const s = Math.max(1, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.ceil((s % 3600) / 60); return s < 90 ? `${s} วินาที` : s < 3600 ? `${Math.ceil(s / 60)} นาที` : s === 86400 ? '1 วัน' : m && m < 60 ? `${h} ชม. ${m} นาที` : `${m === 60 ? h + 1 : h} ชม.`; };
const mins = (m: number) => left((m * 60_000) / S.timeScale);
export function openStation(o: MapObject) {
  const c = S.me!, kid = c.map.split(':')[0];
  const list = [...S.content.recipes.values()].filter((r) => r.station === o.name && r.id.startsWith(kid + ':'));
  redraw.station = () => openStation(o);
  panel('station', String(o.props.title ?? 'โต๊ะงาน'), h('ul', {}, ...list.map((r) => {
    const locked = r.quest && !S.me!.quests[r.quest] && !S.me!.done.includes(r.quest), have = Object.entries(r.inputs).every(([i, n]) => (S.me!.bag[i] ?? 0) >= n);
    const sub = locked ? `ต้องรับเควสต์ ${S.content.quests.get(r.quest!)?.name ?? ''} ก่อน` : Object.entries(r.inputs).map(([i, n]) => `${itemName(i)} ${S.me!.bag[i] ?? 0}/${n}`).join('  ');
    return row(S.content.items.get(r.output)!, r.count > 1 ? r.count : null, sub, h('button', { class: 'primary', disabled: locked || !have, onclick: () => S.net.send({ t: 'craft', station: o.id, recipe: r.id }) }, 'ทำ'));
  })));
}
export function openGate() {
  const here = S.me!.map.split(':')[0], pass = S.content.bundles.find((b) => b.kingdom.id === here)?.kingdom.pass, locked = !!pass && !S.me!.bag[pass];
  panel('gate', 'ประตูข้ามอาณาจักร', pass && row(S.content.items.get(pass)!, null, locked ? 'ยังไม่มี ทำเควสต์ในหมู่บ้านให้ครบก่อน' : `ผู้ถือบัตร: ${S.me!.name}`), h('ul', {}, ...S.content.bundles.map(({ kingdom: k }) => h('li', { class: 'item realm', style: `--k:${/^#[0-9a-f]{6}$/i.test(k.color ?? '') ? k.color : '#888'}` }, h('div', {}, h('b', {}, k.name), h('span', {}, k.description), h('span', {}, `สร้างโดย ${k.author}`)),
    k.id === here ? h('span', { class: 'here' }, 'อยู่ที่นี่') : h('button', { class: 'primary', disabled: locked, onclick: () => { closePanel(); S.net.send({ t: 'gate', to: k.id }); } }, 'เดินทาง')))),
    graduated() && h('button', { onclick: () => { closePanel(); openGraduation(); } }, 'สร้างอาณาจักรของฉัน'));
}
export const openSign = (text: string) => panel('sign', 'ป้าย', h('p', {}, text));
export function openTalk(m: Extract<ServerMsg, { t: 'talk' }>) {
  const npc = S.content.npcs.get(m.npc)!;
  const offer = (q: QuestView) => h('li', { class: 'quest' }, h('div', {}, h('b', {}, q.name), h('span', {}, q.description), h('span', { class: 'steps' }, q.text)), h('button', { class: 'primary', onclick: (e: Event) => { S.net.send({ t: 'accept', quest: q.id }); (e.target as HTMLElement).closest('li')!.remove(); } }, 'รับ'));
  panel('talk', npc.name, ...m.lines.map((l) => h('p', { class: 'line' }, l)), m.offers.length > 0 && h('ul', {}, ...m.offers.map(offer)), m.shop.length > 0 && h('button', { onclick: () => openShop(m.npc, m.shop) }, 'ดูร้านค้า'));
}
export function openShop(npc: string, stock: string[]) {
  const draw = () => {
    const sell = bagItems().filter(([i]) => i.price > 0);
    panel('shop', `ร้านของ${S.content.npcs.get(npc)!.name}`, h('p', { class: 'stats gold' }, `มี ${S.me!.gold} เหรียญ`), h('h3', {}, 'ซื้อ'),
      h('ul', {}, ...stock.map((i) => S.content.items.get(i)!).map((it) => row(it, null, describe(it), h('button', { disabled: S.me!.gold < it.price, onclick: () => S.net.send({ t: 'buy', npc, item: it.id }) }, `ซื้อ ${it.price}`)))), h('h3', {}, 'ขาย'),
      sell.length ? h('ul', {}, ...sell.map(([it, n]) => row(it, n, describe(it), h('button', { onclick: () => S.net.send({ t: 'sell', npc, item: it.id }) }, `ขาย ${stock.includes(it.id) || it.kind === 'seed' ? Math.floor(it.price / 2) : it.price}`)))) : h('p', {}, 'ไม่มีของให้ขาย'));
  };
  redraw.shop = draw; draw();
}
const redraw: Record<string, () => void> = {};
export const refreshPanel = () => redraw[panelKind]?.();

// ---- ป้ายลอยเหนือหัว (ชื่อ, HP, ความเสียหาย) ----
const tags = new Map<string, HTMLElement>();
export function tag(key: string, x: number, y: number, make: () => HTMLElement): HTMLElement { let e = tags.get(key); if (!e) { e = make(); e.classList.add('tag'); $('tags').append(e); tags.set(key, e); } e.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-100%)`; return e; }
export const untag = (key: string) => { tags.get(key)?.remove(); tags.delete(key); };
export const clearTags = (pre = '') => { for (const k of [...tags.keys()]) if (k.startsWith(pre)) untag(k); };
export function floater(x: number, y: number, text: string, cls = '') { const e = h('div', { class: `floater ${cls}`, style: `left:${x}px;top:${y}px` }, text); $('tags').append(e); setTimeout(() => e.remove(), 1000); }

// ---- ต่อสู้ ----
let target = '', sent = false;
export function battleUi(b: Battle, playing: boolean) {
  const me = b.fighters.find((f) => f.id === S.id)!, box = $('battle'); box.hidden = false;
  const foes = b.fighters.filter((f) => f.side === 'foe' && f.hp > 0); if (!foes.some((f) => f.id === target)) target = foes[0]?.id ?? '';
  const give = (command: Command) => { if (sent) return; sent = true; S.net.send({ t: 'command', round: b.round, command }); battleUi(b, false); };
  const can = !playing && !sent && me.hp > 0 && !me.fled;
  const skill = (id: R.SkillId) => { const cd = me.cooldowns[id] ?? 0, s = R.SKILLS[id]; return h('button', { class: id === 'attack' ? 'primary' : '', title: s.description, disabled: !can || cd > 0, onclick: () => give({ type: 'skill', skill: id, target }) }, s.name, cd > 0 ? h('small', {}, `พัก ${cd}`) : s.area ? h('small', {}, 'ทุกตัว') : null); };
  const potion = bagItems().find(([i]) => i.kind === 'potion');
  const who = (f: Fighter) => h('li', { class: f.hp ? '' : 'down' }, h('b', {}, f.name), h('span', {}, f.fled ? 'หนีแล้ว' : f.offline ? 'หลุด' : !f.hp ? 'ล้ม' : b.ready.includes(f.id) ? 'พร้อม' : `${f.hp}/${f.max}`), h('div', { class: 'bar' }, h('i', { style: `width:${(f.hp / f.max) * 100}%` })));
  box.replaceChildren(h('ul', { class: 'party' }, ...b.fighters.filter((f) => f.side === 'party').map(who)),
    h('div', { class: 'cmd' }, h('p', { id: 'round' }, playing ? `รอบ ${Math.max(1, b.round - 1)}` : me.hp <= 0 ? 'คุณล้มแล้ว รอเพื่อนสู้ต่อ' : sent ? 'รอเพื่อนเลือกคำสั่ง' : `รอบ ${b.round} เลือกคำสั่ง`),
      foes.length > 1 && h('div', { class: 'targets', role: 'group', 'aria-label': 'เลือกเป้าหมาย' }, ...foes.map((f) => h('button', { 'aria-pressed': f.id === target, disabled: !can, onclick: () => { target = f.id; battleUi(b, playing); } }, f.name))),
      h('div', { class: 'acts' }, skill('attack'), skill('power'), skill('mend'), me.skills?.includes('frost') && skill('frost'), h('button', { disabled: !can || !potion, onclick: () => potion && give({ type: 'item', item: potion[0].id }) }, 'ใช้ยา', h('small', {}, potion ? `×${potion[1]}` : 'หมด')), h('button', { disabled: !can, onclick: () => give({ type: 'defend' }) }, 'ป้องกัน'), h('button', { disabled: !can, onclick: () => give({ type: 'flee' }) }, 'หนี')), h('div', { class: 'timer' }, h('i', { id: 'timer' }))));
}
export const pickTarget = (id: string) => { target = id; if (S.battle) battleUi(S.battle, false); };
export const getTarget = () => target;
export const newRound = () => { sent = false; };
export const timer = () => { const t = document.getElementById('timer'); if (t) { const left = Math.max(0, S.deadline - Date.now()); t.style.width = `${(left / R.ROUND_MS) * 100}%`; t.classList.toggle('low', left < 8000); } };
export const hideBattle = () => { $('battle').hidden = true; };
export function result(m: Extract<ServerMsg, { t: 'battle-end' }>) {
  if (m.result === 'win') toast(`ชนะ! +${m.exp} EXP  +${m.gold} เหรียญ${m.items.length ? '  ได้ ' + m.items.map(itemName).join(', ') : ''}`, true);
  else toast(m.result === 'fled' ? 'หนีออกมาได้' : 'แพ้แล้ว กลับมาตั้งหลักที่จุดเริ่ม ของไม่หาย');
}
export type { BattleEvent };
