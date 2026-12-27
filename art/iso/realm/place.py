"""วางของที่เป็นภาพสำเร็จ (ต้นไม้ เสาไฟ หิน ถัง ป้าย) ลงจุดบนพื้น → work/<แผนที่>/place.npz"""
import os
import numpy as np
from PIL import Image
from pvplace import Place
import winterart as wa
from plan import *
from walls import cells

SNOW = STYLE == 'wintertime' and not INDOOR
KIT = os.environ['PVKIT']; SRC = os.path.join(KIT, 'library'); LIB = os.path.join(WORK, 'lib')
if SNOW: wa.snowlib(SRC, LIB); Image.fromarray(wa.field()).save(os.path.join(SRC, 'lawn.png'))
else:
    LIB = SRC
    if STYLE == 'mira':                                              # สนามมอสเข้มอมเขียวน้ำทะเล
        f = os.path.join(SRC, 'lawn.png'); src = os.path.join(SRC, 'lawn_0.png')
        if not os.path.exists(src): Image.open(f).save(src)
        a = np.asarray(Image.open(src).convert('RGB')).astype(float); g = a.mean(-1, keepdims=True); b = (a * .72 + g * .28) * np.array([.70, .84, .92]); Image.fromarray(np.clip(b, 0, 255).astype('u1')).save(f)
if THEME == 'cave':                                                # หินสีเดียวกับผนังถ้ำ
    for n in ('rock_a', 'rock_b'):
        f = os.path.join(SRC, n + '.png'); src = os.path.join(SRC, n + '_0.png')
        if not os.path.exists(src): Image.open(f).save(src)
        a = np.asarray(Image.open(src).convert('RGBA')).astype(float); a[..., :3] *= (.74, .60, .50); Image.fromarray(a.astype('u1')).save(f)
P = Place(W, H, CX, CY, props=LIB)
rs = np.random.RandomState(sum(map(ord, KID + MAP)))
TILE = lambda x, y: (int(np.floor(x)), int(np.floor(-y)))

# ---------------- ต้นไม้: เลือกขนาดใหญ่สุดที่ไม่บังทางเดินข้างหลัง
if STYLE == 'tune': KINDS = [('autumn_' if k else 'oak_', s) for s in 'lms' for k in (0, 1)]
snow = .55 if SNOW else 0.
SPRUCE = [(wa.spruce(hw, t, st, i + 1, snow=snow)) for i, (hw, t, st) in enumerate(((42, 7, 22), (39, 7, 21), (36, 7, 20), (32, 6, 19), (28, 6, 17), (22, 5, 14), (18, 4, 12)))]

if not SNOW:                                                       # ขอบใบสว่าง ไม่ใช่หิมะ
    for a, _, _ in SPRUCE: lit = a[..., :3].min(-1) > 150; a[..., :3][lit] = (106, 158, 134)

KEY = {(o['tx'] + i, o['ty'] + j) for o in objs if o['type'] in ('npc', 'portal', 'plot', 'gather', 'station', 'worldgate', 'sign', 'monster', 'spawn') for i, j in ((0, 0), *(((-1, 0), (1, 0), (0, -1), (0, 1)) if o['type'] == 'portal' else ()))}      # จุดที่ผู้เล่นต้องหาเจอ

def hides(x, y, h_, r):
    """ช่องที่ผู้เล่นไปถึงซึ่งถูกพุ่มสูง h_ พิกเซล กว้างข้างละ r พิกเซลบัง"""
    n = 0; tx, ty = x - .5, -y - .5
    for k in range(1, int(h_ / 22.6) + 1):
        for a, b in ((k, k), (k, k - 1), (k - 1, k)):
            u, v = int(round(tx - a)), int(round(ty - b)); side = abs((tx - u) - (ty - v)) * 22.6
            if side <= r and 0 <= u < w and 0 <= v < h and (reach[v, u] or (u, v) in KEY): n += 12 if (u, v) in KEY else 1
    return n


def tree(x, y, kind, limit):
    if STYLE == 'tune':
        for s in 'lms':
            n = kind + s; L = P.lib[n]
            if hides(x, y, L['h'] - 8, 26 if s == 'l' else 18) <= limit: P.prop(n, x, y, 0, sway='' if s == 'l' else 'tree', foot=.5); return
    else:
        for k in range(int(rs.choice(4)), len(SPRUCE)):
            a, c, f = SPRUCE[k]
            if hides(x, y, a.shape[0] - 14, 16) <= limit: P.sprite(a, x, y, 0, anchor=f, code=c, key=('spruce', k), name='spruce', cls='big' if a.shape[0] > 88 else 'small', foot=.5); return
    P.prop('bush' if rs.rand() < .8 or SNOW else 'bush_pink', x, y, 0, foot=.6)


TREE = dict(oak='oak_', oak2='oak_', autumn='autumn_', pine='', pine2='', snowpine='', snowpine2='')
NAMES = dict(lamp='street_lamp', barrel='barrel', crate='crates', bush='bush', snowbush='bush', rock='rock_a', snowrock='rock_a')
spots = []
for p in props:
    x, y, n = p['tx'] + .5, -(p['ty'] + .5), p['name']
    if THEME == 'cave' and (n == 'bush' or n in TREE or n == 'rock'):
        if not any((int(np.floor(p['tx'] + d)), p['ty']) in cells for d in (0, .5)): P.prop('rock_b' if n == 'bush' else 'rock_a', x, y, 0)
        continue
    if n in TREE:
        edge = p['tx'] < 1 or p['ty'] < 2 or p['tx'] > w - 2 or p['ty'] > h - 2; jx, jy = rs.uniform(-.18, .18, 2); spots.append((x, y))
        if INDOOR: P.prop('rock_a' if rs.rand() < .6 else 'rock_b', x, y, 0)
        elif edge: tree(x + jx, y + jy, TREE[n], 2)
        else: tree(x, y, TREE[n], 9)
    elif n in NAMES: P.prop(NAMES[n], x, y, 0); spots.append((x, y))
    elif n == 'crystal': a, c = wa.crystal(44, 5, 1 + int(p['tx']) % 4); it = P.sprite(a, x, y, 0, anchor=(a.shape[1] / 2, a.shape[0] - 5), code=c, name='crystal', foot=.7); P.light(it, a.shape[1] // 2, a.shape[0] // 2, '#58c8ff', .4)
    elif n == 'icelamp': a, c = wa.crystal(24, 3, 5); it = P.sprite(a, x, y, .92, anchor=(a.shape[1] / 2, a.shape[0] - 4), code=c, name='icelamp', foot=.4); P.light(it, a.shape[1] // 2, a.shape[0] // 2, '#7fdcff', .5)
for o in objs:
    if o['type'] == 'sign': P.prop('signpost', o['tx'] + .5, -o['ty'] - .5, 0)

# ---------------- ป่านอกแผนที่ เติมมุมภาพให้เต็ม
if not INDOOR:
    pts = []; lines = [(o['tx'] + .5, -o['ty'] - .5) for o in objs if o['type'] == 'portal']
    lines = [(x + dx * k, y + dy * k) for x, y in lines for dx, dy in [min(((x, (-1, 0)), (w - x, (1, 0)), (-y, (0, 1)), (h + y, (0, -1))))[1]] for k in range(0, 14)]      # ถนนที่ออกไปนอกแผนที่ ห้ามบัง
    for _ in range(16000):
        x, y = rs.uniform(-PADM + 1, w + PADM - 1), rs.uniform(-h - PADM + 1, PADM - 1); u, v = P.scr(x, y, 0)
        if u < -40 or u > W + 40 or v < 10 or v > H + 120: continue
        if -.4 < x < w + .4 and -h - .4 < y < .4: continue
        if any(at(water, x + a, y + b) for a, b in ((0, 0), (.6, 0), (-.6, 0), (0, .6), (0, -.6))) or (not at(grass, x, y)): continue
        if min((np.hypot(x - a, y - b) for a, b in pts), default=9) < rs.uniform(1.5, 2.3): continue
        if any(np.hypot(x - a, y - b) < 1.6 for a, b in lines): continue
        low = any(0 < (x - a) < 5.5 and abs((x - a) - (b - y)) < 1.9 and 0 < b - y < 5.5 for a, b in lines); pts.append((x, y))
        if low: P.prop('bush', x, y, 0, foot=.6)
        else: tree(x, y, 'autumn_' if np.sin(x * .55 + 1.3) + np.sin(y * .47 - x * .2) + rs.uniform(-.9, .9) > .35 else 'oak_', 1)
P.save(os.path.join(WORK, 'place.npz'))
