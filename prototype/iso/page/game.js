// The prototype: a town drawn by scene.js, people by walk.js; here are the camera, the controls, snow, footprints and the townspeople.
import { Scene, LAMPS } from './scene.js';
import { Walker } from './walk.js';

const $ = (id) => document.getElementById(id), view = $('view'), out = view.getContext('2d'), hint = $('hint'), say = $('say');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const FADE = 3.2, STAY = 22, S = { mood: 'morning', from: null, since: 0, auto: false };
let T = 0, last = 0, clock = 0, scene, hero, folk = [], guards = [], cam = { x: 0, y: 0 }, zoom = 2, stick = null, moved = false;
const keys = new Set();

const buttons = [...document.querySelectorAll('[data-mood]')];
function show() { for (const b of buttons) b.setAttribute('aria-pressed', !S.auto && b.dataset.mood === S.mood); $('auto').setAttribute('aria-pressed', S.auto); }
async function light(m) { if (m === S.mood || S.from) return; await scene.light(m); S.from = S.mood; S.mood = m; S.since = T; show(); }
for (const b of buttons) b.onclick = () => { S.auto = false; light(b.dataset.mood); show(); view.focus(); };
$('auto').onclick = () => { S.auto = !S.auto; S.since = T - STAY; show(); view.focus(); };

function size() {
  const d = devicePixelRatio || 1;
  view.width = Math.round(innerWidth * d); view.height = Math.round(innerHeight * d);
  zoom = Math.max(1, Math.round(Math.max(Math.min(view.width, view.height) / 360, Math.max(view.width / 1200, view.height / 880))));
}
addEventListener('resize', size); size(); show();

// ---------------------------------------------------------------- what the townspeople say when one comes near
const WORDS = {
  villager: ['คืนนี้หิมะหนา เติมฟืนไว้ด้วยนะ', 'ถั่วในแปลงใต้ฟางยังไม่แข็งตาย โชคดีจัง', 'ซุปที่โรงเตี๊ยมร้อนอยู่ แวะสิ'],
  mage: ['ผลึกพวกนี้โตขึ้นทุกครั้งที่มีคนร่ายเวท', 'สถาบันเปิดรับศิษย์ใหม่เสมอ', 'เวทน้ำแข็งแรงก็จริง แต่ต้องพักหลังใช้'],
  hunter: ['รอยเท้าหมาป่าใหม่ ๆ อยู่ทางเหนือ', 'หนังหมีผืนเดียวกันหนาวได้ทั้งฤดู', 'อย่าลงคุกใต้ปราสาทคนเดียวล่ะ'],
  guard: ['ใต้ปราสาทมีอะไรบางอย่างตื่นแล้ว', 'ยินดีต้อนรับสู่ Wintertime'],
};

const sheets = {};
const picture = (u) => (sheets[u] ??= fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.blob(); }).then((b) => createImageBitmap(b)));
async function person(kind, p) {
  const w = Object.assign(Object.create(Walker.prototype), hero, { kind, p, way: [], seat: null, then: null, gone: 0, ghost: 0, rest: 2 + Math.random() * 5, speed: 1.25, n: 0 });
  [w.sheet, w.seats] = await Promise.all([picture(kind + '_walk.png'), picture(kind + '_sit.png')]);
  w.c = new OffscreenCanvas(64, 64); w.g = w.c.getContext('2d', { willReadFrequently: true });
  return w;
}

function live(w, dt) {                                                     // go somewhere, stay a while, now and then sit down
  if (w.way.length) { w.step(dt); return; }
  if ((w.rest -= dt) > 0) return;
  const places = Object.values(w.meta.places), taken = new Set(folk.map((f) => (f.seat ?? f.then)?.id)), free = w.meta.sitAnchors.filter((s) => !taken.has(s.id));
  const to = Math.random() < .35 && free.length ? free[Math.floor(Math.random() * free.length)] : places[Math.floor(Math.random() * places.length)];
  if (to.id) w.go(to); else { const c = w.ground.cell([to[0] + Math.random() * 2 - 1, to[1] + Math.random() * 2 - 1, to[2]], .5); if (c >= 0) w.go(w.ground.pos(c)); }
  w.rest = 5 + Math.random() * 9;
}

// ---------------------------------------------------------------- footprints, breath, snow: all on the pixel grid of the scene
const prints = []; let odd = 0, lastFoot = null;
function tread(w) {
  if (lastFoot && Math.hypot(w.p[0] - lastFoot[0], w.p[1] - lastFoot[1]) < .42) return;
  lastFoot = [...w.p]; odd ^= 1;
  const [u, v] = w.px(w.p), a = w.dir * Math.PI / 4, side = odd ? 3 : -3;
  const x = Math.round(u + Math.cos(a) * side), y = Math.round(v - Math.sin(a) * side * .5), W = scene.w;
  if (x < 1 || y < 1 || x >= W - 2 || y >= scene.h - 2) return;
  const seen = w.depth[y * W + x] / 100 - 64 - ((w.p[0] - w.p[1]) * Math.sqrt(3 / 8) + w.p[2] * .5);
  if (Math.abs(seen) < .35) prints.push([x, y, T]);
  if (prints.length > 260) prints.shift();
}
function drawPrints(g, mood) {
  g.fillStyle = mood === 'night' ? '#182a5c' : mood === 'sunset' ? '#7a5fa8' : '#6f8fc4';
  for (const [x, y, t] of prints) { const age = (T - t) / 40; if (age < 1) { g.globalAlpha = .55 * (1 - age); g.fillRect(x, y, 3, 1); g.fillRect(x + 1, y + 1, 2, 1); } }
  g.globalAlpha = 1;
}
const chance = (i, k) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
function snow(g, x0, y0, w, h) {
  const t = calm ? 0 : T, n = Math.min(420, Math.round(w * h / 620));
  for (let i = 0; i < n; i++) {
    const near = i % 7 === 0, k = near ? 1.25 : i % 3 === 0 ? 1 : .8, W = w + 40, H = h + 20;      // k: how much it moves along with the ground
    const x = (((chance(i, 1) * W + t * (9 + 8 * chance(i, 2)) + 9 * Math.sin(t * .7 + i) - x0 * k) % W) + W) % W - 20;
    const y = (((chance(i, 3) * H + t * (near ? 44 : 24 + 10 * chance(i, 4)) - y0 * k) % H) + H) % H - 10;
    g.globalAlpha = near ? .95 : .7; g.fillStyle = '#fff';
    const q = near ? 2 : 1; g.fillRect(Math.round(x), Math.round(y), q, q);
  }
  g.globalAlpha = 1;
}
function breath(g, w) {
  const u = (T * .33 + (w.n0 ?? 0)) % 1; if (u > .4) return;
  const [x, y] = w.px(w.p), d = Math.sin(w.dir * Math.PI / 4), k = u / .4;
  if (w.dir > 2 && w.dir < 6) return;
  g.globalAlpha = .6 * (1 - k); g.fillStyle = '#fff'; const r = 1 + Math.round(k * 2);
  g.fillRect(Math.round(x + d * (8 + k * 6)), Math.round(y - 34 - k * 5), r + 1, r); g.globalAlpha = 1;
}

// ---------------------------------------------------------------- pictures
let work, second, screen;
const layers = (mood) => [[-900, (g) => drawPrints(g, mood)], ...[...folk, ...guards, hero].map((w) => [w.near, (g) => { w.paint(g, mood); if (!w.seat) breath(g, w); }])];
function paint(v) {
  const u = S.from ? Math.min(1, (T - S.since) / FADE) : 1, lamps = (LAMPS[S.from ?? S.mood]) * (1 - u) + LAMPS[S.mood] * u;
  scene.draw(work, T, S.from ?? S.mood, { lamps, view: v, between: layers(S.from ?? S.mood) });
  if (S.from) {
    scene.draw(second, T, S.mood, { lamps, view: v, between: layers(S.mood) });
    work.globalAlpha = u; work.drawImage(second.canvas, 0, 0); work.globalAlpha = 1;
    if (u >= 1) S.from = null;
  }
}
function frame(dt) {
  const w = Math.ceil(view.width / zoom), h = Math.ceil(view.height / zoom), [u, v] = hero.px(hero.p), k = calm ? 1 : Math.min(1, dt * 5);
  cam.x += (u - cam.x) * k; cam.y += (v - 24 - cam.y) * k;
  const fit = (c, n, s) => (n >= s ? Math.round((s - n) / 2) : Math.round(Math.min(s - n, Math.max(0, c - n / 2))));
  const x = fit(cam.x, w, scene.w), y = fit(cam.y, h, scene.h);
  cam.x0 = x; cam.y0 = y;
  paint([x, y, x + w, y + h]);
  if (screen.canvas.width !== w || screen.canvas.height !== h) { screen.canvas.width = w; screen.canvas.height = h; }
  screen.fillStyle = '#141a2c'; screen.fillRect(0, 0, w, h);
  screen.drawImage(work.canvas, -x, -y); snow(screen, x, y, w, h);
  out.imageSmoothingEnabled = false; out.drawImage(screen.canvas, 0, 0, w * zoom, h * zoom);
  talk();
}
const css = () => view.width / view.clientWidth;
function talk() {
  let best = null, d = 1.7;
  for (const f of [...folk, ...guards]) { const q = Math.hypot(f.p[0] - hero.p[0], f.p[1] - hero.p[1]); if (q < d) { d = q; best = f; } }
  if (best !== talk.who) { talk.who = best; if (best) { const l = WORDS[best.kind]; say.textContent = l[best.n++ % l.length]; } }
  say.hidden = !best;
  if (best) {
    const [u, v] = best.seat ? [best.seat.cushion_u, best.seat.cushion_v] : best.px(best.p), k = zoom / css(), w = say.offsetWidth;
    const x = Math.min(innerWidth - w - 8, Math.max(8, (u - cam.x0) * k - w / 2)), y = Math.max(118, (v - cam.y0 - (best.seat ? 50 : 62)) * k - say.offsetHeight);
    say.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
  }
}

// ---------------------------------------------------------------- controls: tap to go there, drag for a stick, or the keys
const CODE = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd' };
addEventListener('keydown', (e) => { if (CODE[e.code]) { keys.add(CODE[e.code]); e.preventDefault(); } });
addEventListener('keyup', (e) => keys.delete(CODE[e.code]));
addEventListener('blur', () => { keys.clear(); stick = null; $('stick').hidden = true; });
view.addEventListener('pointerdown', (e) => { if (stick) return; view.setPointerCapture(e.pointerId); stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0, on: false }; });
view.addEventListener('pointermove', (e) => {
  if (stick?.id !== e.pointerId) return;
  let dx = e.clientX - stick.x, dy = e.clientY - stick.y; const l = Math.hypot(dx, dy);
  if (l > 12) stick.on = true;
  if (!stick.on) return;
  if (l > 40) { dx *= 40 / l; dy *= 40 / l; }
  Object.assign(stick, { dx, dy });
  const s = $('stick'); s.hidden = false; s.style.left = stick.x + 'px'; s.style.top = stick.y + 'px'; s.firstChild.style.transform = `translate(${dx}px,${dy}px)`;
});
const lift = (e) => {
  if (stick?.id !== e.pointerId) return;
  if (!stick.on && e.type === 'pointerup' && hero) { const k = css() / zoom, p = hero.under(e.clientX * k + cam.x0, e.clientY * k + cam.y0); if (p) hero.go(p); }
  stick = null; $('stick').hidden = true;
};
view.addEventListener('pointerup', lift); view.addEventListener('pointercancel', lift);

function step(dt) {
  T += dt;
  let kx = keys.has('r') - keys.has('l'), ky = keys.has('u') - keys.has('d');
  if (stick?.on && Math.hypot(stick.dx, stick.dy) > 8) { kx = stick.dx; ky = -stick.dy; }
  hero.step(dt, [kx, ky]);
  if (hero.gone) { tread(hero); if (!moved) { moved = true; setTimeout(() => { hint.style.opacity = 0; }, 2500); } }
  for (const f of folk) live(f, dt);
  if (S.auto && !S.from && T - S.since > STAY) { const m = scene.meta.moods; light(m[(m.indexOf(S.mood) + 1) % m.length]); }
}
function tick(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  if ((clock += dt) >= 1 / 32) { step(clock); frame(clock); clock = 0; }
  requestAnimationFrame(tick);
}

try {
  scene = await Scene.load('town/');
  await scene.light(S.mood);
  const canvas = () => new OffscreenCanvas(scene.w, scene.h).getContext('2d');
  work = canvas(); second = canvas(); screen = new OffscreenCanvas(1, 1).getContext('2d');
  hero = await Walker.load('town/walk/', { walk: 'hero.png' });
  hero.ghost = 70; hero.kind = 'hero';
  [cam.x, cam.y] = hero.px(hero.p);
  const P = hero.meta.places, at = (p, dx, dy) => { const c = hero.ground.cell([p[0] + dx, p[1] + dy, p[2]], .8); return hero.ground.pos(c); };
  folk = await Promise.all([person('villager', at(P.inn, 0, -1)), person('mage', at(P.academy, .5, 0)), person('hunter', at(P.training, 0, 0)), person('villager', at(P.fountain, 1.5, 0))]);
  folk.forEach((f, i) => { f.n0 = i * .27; f.dir = [1, 1, 7, 7][i]; });
  const g = await picture('guard.png');                                    // two knights keep watch at the gate
  for (const [dx, k] of [[-1.6, 1], [2.5, 0]]) guards.push(Object.assign(Object.create(Walker.prototype), hero, { kind: 'guard', still: g, col: k, dir: k ? 7 : 1, p: at(P.gate, dx, -.2), way: [], gone: 0, ghost: 0, n: 0, n0: k * .5, c: new OffscreenCanvas(64, 64) }));
  for (const q of guards) q.g = q.c.getContext('2d', { willReadFrequently: true });
  hint.textContent = matchMedia('(pointer:coarse)').matches ? 'แตะพื้นเพื่อเดินไป หรือลากนิ้วเพื่อบังคับ' : 'คลิกพื้น กดลูกศร หรือ WASD เพื่อเดิน';
  for (const m of scene.meta.moods) scene.light(m);
  window.GAME = { S, light, get hero() { return hero; }, get folk() { return folk; }, get guards() { return guards; }, get zoom() { return zoom; }, get cam() { return cam; } };
  requestAnimationFrame((t) => { last = t; tick(t); });
} catch (e) {
  hint.textContent = 'โหลดเมืองไม่สำเร็จ ลองเปิดหน้านี้ใหม่'; console.error(e);
}
