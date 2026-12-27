"""โมเดล 3D ของแผนที่หนึ่งใบ สร้างจาก plan.py ทั้งหมด   ../make.py เป็นผู้เรียก
กล้องเห็นผนังที่หันไปทาง S (-Y, ซ้ายจอ) กับ E (+X, ขวาจอ)   32 px = 1 เมตร"""
import argparse, math, os, random, sys
import bpy
import pvkit
from pvkit import *
import pvparts as pp
from pvparts import *
import pvlive
from pvnature import rockmat
from plan import *
from walls import cells

ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True); ap.add_argument('--name', default='t'); ap.add_argument('--spp', type=int, default=24)
ap.add_argument('--mood', default='morning'); ap.add_argument('--px', action='store_true'); ap.add_argument('--live', default=''); ap.add_argument('--jobs', default='')
A = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
pvkit.PIXEL[0] = True
V = View(W, H, CX, CY, 0)
sc = new_scene(); V.make(sc)
P = pal(); q = random.Random(7)

C = dict(tune=dict(grass='#7da954', path='#b08a5e', bank=('#8f7a5e', '#7d694f', '#5d4c3c'), water=('#145066', '#23788a', '#63b4b4')),
         mira=dict(grass='#5f8a6a', path='#8d938c', bank=('#6f7a78', '#5f6a6a', '#454f52'), water=('#123f4e', '#1f6470', '#5aa8a8')),
         wintertime=dict(grass='#dfe9f6', path='#a9a7b0', bank=('#8b95a8', '#76809a', '#565f7a'), water=('#0f3f66', '#1d6690', '#58a9c4')),
         cave=dict(grass='#8a7358', path='#7a6450', bank=('#7d6b58', '#6c5b4b', '#4c3f36'), water=('#143b48', '#1f5f6c', '#58a0a4')))
c = C.get(THEME, C['wintertime'])
P['water'] = pvkit.water('harbour', *c['water'], rough=.06, wave=1.0, glossy=.30)
import plan
WATER = plan.water                                       # ชื่อซ้ำกับวัสดุน้ำของชุดภาพ
P['grass'] = flat('grass' if THEME != 'cave' else 'cave_floor', c['grass'], vary=.05)
P['trail'] = flat('trail', c['path'], vary=.09, vs=1.6)
P['earth'] = bricks('bank_stone', *c['bank'], .62, .30, .026)
P['snow'] = flat('snow_cap', '#eef4fc', .9, .1, vary=.02)
P['deck'] = planks('deck', '#9a7453', '#87634a', '#573c34', .24, 2.6)
P['flag'] = bricks('paving_flag', *{'mira': ('#8f9c98', '#7f8d8a', '#5f6c6c')}.get(THEME, ('#b4bfd2', '#a5b0c6', '#8791ab')), .95, .62, .022, big=.35)
P['hallf'] = bricks('paving_hall', *{'dungeon': ('#6d7890', '#626c84', '#4a5269'), 'throne': ('#8393b4', '#7686a8', '#5a688c')}.get(THEME, ('#8c97b4', '#7f8aa8', '#626c8c')), 1.0, 1.0, .022, big=.35)
P['icef'] = bricks('paving_ice', '#a9d8ea', '#97cae0', '#79aeca', 1.0, 1.0, .02, big=.3)
P['wall'] = bricks('castle_stone', *{'academy': ('#5a6d98', '#4e608a', '#38476c'), 'throne': ('#6f86b4', '#6279a6', '#485c88')}.get(THEME, ('#75809a', '#69748e', '#4c556e')), .80, .36, .024)
P['wall_top'] = flat('castle_trim', {'academy': '#8fa3cc', 'throne': '#b4d4ec'}.get(THEME, '#98a4bc'), vary=.04)
P['void'] = flat('void', '#141927' if THEME != 'cave' else '#1c1512', vary=0)
P['rockw'] = rockmat('rock_cave', '#6b564a', '#8d7460', '#b69a78', crack='#4a3a38')
P['rune'] = emit('rune', '#8fe6ff', 3.0); P['portal'] = emit('portal', {'wintertime': '#8fe0ff'}.get(STYLE, '#7ff0d0'), 2.4); P['fire'] = emit('fire_hot', '#ffb04a', 6)
P['ice'] = flat('ice_sheet', '#9fd8ee', .3, .5, vary=.04); P['ice_lt'] = flat('ice_light', '#d6f3fb', .3, .5, vary=.02)
P['old'] = flat('old_stone', '#93a09c' if STYLE == 'mira' else '#a9b4c8', vary=.08); P['old_dk'] = flat('old_stone_dk', '#74827f' if STYLE == 'mira' else '#7f8ba4', vary=.08)
P['bone'] = flat('bone', '#e4dcc4', vary=.03); P['canvas'] = flat('canvas', '#8f9a72', vary=.05); P['canvas_lt'] = flat('canvas_lt', '#b9bf90', vary=.05)
P['rug'] = flat('paint_wine', '#8e3146', vary=.03); P['hall_blue'] = flat('banner_blue', '#2c5fa8', vary=.02)
SNOW = STYLE == 'wintertime' and not INDOOR


# ---------------- พื้น: แถบสี่เหลี่ยมยาวตามแนวนอน ละเอียด 1/8 เมตร
def strips(b, m, mat, z, s=1 / SUB):
    for j in range(m.shape[0]):
        r = np.flatnonzero(np.diff(np.concatenate(([0], m[j].astype(np.int8), [0]))))
        y1, y0 = PADM - j * s, PADM - (j + 1) * s
        for a, e in zip(r[::2], r[1::2]):
            x0, x1 = a * s - PADM, e * s - PADM
            b.face([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], P[mat])


b = MB('Yard', 'Ground')
if INDOOR and THEME != 'cave':
    b.face([(-90, -120, -.02), (150, -120, -.02), (150, 90, -.02), (-90, 90, -.02)], P['void'])
    for ty in range(h):
        for tx in range(w):
            if FLOOR[ty, tx]: b.face([(tx, -ty - 1, 0), (tx + 1, -ty - 1, 0), (tx + 1, -ty, 0), (tx, -ty, 0)], P['icef' if ICE[ty, tx] else 'hallf'])
else:
    if THEME == 'cave': b.face([(-90, -120, -.02), (150, -120, -.02), (150, 90, -.02), (-90, 90, -.02)], P['void'])
    dry = ~WATER
    if THEME == 'cave':                                                            # พื้นถ้ำมีแค่ในโถงกับปากทางออก นอกนั้นมืด
        room = np.zeros_like(dry); s_ = lambda t: int((t + PADM) * SUB); room[s_(-.4):s_(h + .4), s_(-.4):s_(w + .4)] = True
        for o in objs:
            if o['type'] == 'portal' and o['ty'] == 0: room[s_(-3):s_(0), s_(o['tx'] - 1):s_(o['tx'] + 2)] = True
        dry &= room
    strips(b, dry & floor, 'flag', 0); strips(b, dry & ~floor & grass, 'grass', 0); strips(b, dry & ~floor & ~grass, 'trail', 0)
b.done()
if WATER.any():
    b = MB('Water', 'Water'); b.face([(-90, -120, LOW), (150, -120, LOW), (150, 90, LOW), (-90, 90, LOW)], P['water']); b.done()
    b = MB('Shore', 'Ground'); s = 1 / SUB; n_, m_ = WATER.shape
    for j in range(n_ - 1):                                                       # ตลิ่งที่กล้องเห็น: หันไปทาง S และ E
        r = np.flatnonzero(np.diff(np.concatenate(([0], (~WATER[j] & WATER[j + 1]).astype(np.int8), [0]))))
        for a, e in zip(r[::2], r[1::2]):
            y = PADM - (j + 1) * s; b.face([(a * s - PADM, y, LOW - .3), (e * s - PADM, y, LOW - .3), (e * s - PADM, y, 0), (a * s - PADM, y, 0)], P['earth'])
    for i in range(m_ - 1):
        r = np.flatnonzero(np.diff(np.concatenate(([0], (~WATER[:, i] & WATER[:, i + 1]).astype(np.int8), [0]))))
        for a, e in zip(r[::2], r[1::2]):
            x = (i + 1) * s - PADM; b.face([(x, PADM - e * s, LOW - .3), (x, PADM - a * s, LOW - .3), (x, PADM - a * s, 0), (x, PADM - e * s, 0)], P['earth'])
    b.done()
if BRIDGE.any():
    b = MB('Bridge', 'Ground'); lab, n_ = ndi.label(BRIDGE)
    for sl in ndi.find_objects(lab):
        y0, y1, x0, x1 = sl[0].start, sl[0].stop, sl[1].start, sl[1].stop; along = free[y0:y1, max(0, x0 - 1)].any() and free[y0:y1, min(w - 1, x1)].any()      # ข้ามตามแกน x หรือ y
        b.box(x0 - .25, -y1 + .06, -.16, x1 + .25, -y0 - .06, .05, P['deck']) if along else b.box(x0 + .06, -y1 - .25, -.16, x1 - .06, -y0 + .25, .05, P['deck'])
        for k in (0, 1):                                                           # ราว
            if along: p, r = [(x0 - .1 + (x1 - x0 + .2) * i / 5, -y1 + .1 if k == 0 else -y0 - .1) for i in range(6)], P['wood']
            else: p, r = [(x0 + .1 if k == 0 else x1 - .1, -y1 - .1 + (y1 - y0 + .2) * i / 4) for i in range(5)], P['wood']
            for x, y in p: b.box(x - .06, y - .06, -.6, x + .06, y + .06, .72, P['wood_dk'], P['snow'] if SNOW else None)
            b.tube([(*p[0], .64), (*p[-1], .64)], .05, r, n=4)
            if SNOW: b.tube([(*p[0], .71), (*p[-1], .71)], .045, P['snow'], n=4)
    b.done()

# ---------------- ผนังในอาคารและในถ้ำ
if INDOOR:
    b = MB('Walls', 'Houses')
    for (tx, ty), z in cells.items():
        if THEME == 'cave':
            g = lambda i, j: (tx + i + .22 * math.sin(tx * 5 + i * 3 + ty * 2 + j), -(ty + j) + .22 * math.sin(ty * 7 + j * 3 + tx + i))
            b.prism([g(0, 1), g(1, 1), g(1, 0), g(0, 0)], -.1, z * (.86 + .28 * math.sin(tx * 12.9 + ty * 7.7) ** 2), P['rockw'])
        else: b.box(tx, -ty - 1, -.05, tx + 1, -ty, z, P['wall'], P['wall_top'])
    b.done()
    if THEME in ('academy', 'throne'):                                             # ธงบนผนังด้านหลัง
        b = MB('Banners', 'Houses')
        for (tx, ty), z in cells.items():
            if z > 2 and tx % 4 == 2 and 0 <= tx < w and ty + 1 < h and FLOOR[ty + 1, tx]: f = face_S(tx + .5, -ty - 1, z - .3); b.fprism(f, [(-.3, 0), (-.3, -1.5), (0, -1.25), (.3, -1.5), (.3, 0)], .02, .07, P['hall_blue']); b.fbox(f, -.38, .38, .02, .1, 0, .08, P['brass'])
        b.done()


# ---------------- สิ่งของ
def snowtop(b, x0, y0, x1, y1, z):
    if SNOW: b.box(x0, y0, z, x1, y1, z + .08, P['snow'])


def house3(n, x0, y0, x1, y1, i):
    wall, roof, dr = (('st_cream', 'tile_red', 'teal_dk'), ('st_ochre', 'tile_brown', 'green'))[i % 2]
    b, z, ft = house('House_%d' % n, P, x0, y0, x1, y1, 0, [2.35], wall, S=[[(.2, 'win', dict(w=.75, H=1.0, shut='red' if i % 2 else 'teal')), (.52, 'door', dict(m=dr, lit=False, H=1.75)), (.82, 'win', dict(w=.75, H=1.0, shut='red' if i % 2 else 'teal'))]], E=[[(.5, 'win', dict(w=.85, H=1.0))]])
    gable(b, P, x0, y0, x1, y1, z, 1.65, 'x', roof, wall, over=.34); chimney(b, P, x0 + .9, y1 - .8, z + .5, z + 2.0); b.done()


def ruin(b, x, y, H_, broken, ice=False):
    a, d = (P['ice'], P['ice_lt']) if ice else (P['old'], P['old_dk'])
    b.box(x - .42, y - .42, 0, x + .42, y + .42, .28, d); b.cyl(x, y, .28, H_, .29, a, n=12)
    if broken: b.cyl(x + .03, y, H_, H_ + .22, .27, a, r1=.1, n=7); b.ball((x + .42, y - .34, .14), .17, a, n=6)
    else: b.box(x - .4, y - .4, H_, x + .4, y + .4, H_ + .22, d)
    if SNOW or STYLE == 'mira': b.cyl(x, y, H_ + (.22 if not broken else .1), H_ + (.29 if not broken else .26), .3 if not broken else .2, P['snow' if SNOW else 'leaf_dk'], n=10)


HOUSES, SOLIDS = [], 0
for n, p in enumerate(props):
    x, y, k = p['tx'] + .5, -(p['ty'] + .5), p['name']; sw, sh = p['solid']; x0 = round(p['tx'] + .5 - sw / 2); x1, yb, yt = x0 + sw, -(p['ty'] + 1), -(p['ty'] + 1 - sh)
    if k == 'house': house3(n, x0 + .12, yb + .3, x1 - .12, yt - .05, len(HOUSES)); HOUSES.append(n); continue
    b = MB('Thing_%d_%s' % (n, k), 'Things')
    if k == 'gate':
        for s_ in (-1, 1):
            X = x + s_ * .98; b.box(X - .34, y - .34, 0, X + .34, y + .34, .4, P['old_dk']); b.box(X - .25, y - .25, .4, X + .25, y + .25, 2.5, P['old']); b.box(X - .32, y - .32, 2.5, X + .32, y + .32, 2.7, P['old_dk'])
            b.box(X - .1, y - .3, 1.2, X + .1, y - .24, 1.7, P['portal'])
        f = face_S(x, y + .22, 2.7); b.fprism(f, [(-1.3, 0), (-1.15, .5), (-.6, .78), (0, .9), (.6, .78), (1.15, .5), (1.3, 0), (.75, 0), (.45, .22), (0, .3), (-.45, .22), (-.75, 0)], 0, .44, P['old'])
        f = face_S(x, y + .03, .05); b.fprism(f, [(-.72, 0), (-.72, 2.4), (-.42, 2.78), (0, 2.92), (.42, 2.78), (.72, 2.4), (.72, 0)], 0, .05, P['portal'])
        if SNOW: b.box(x - 1.2, y - .2, 3.3, x + 1.2, y + .2, 3.42, P['snow'])
    elif k == 'well':
        b.cyl(x, y, 0, .7, .62, P['stone'], n=16); b.cyl(x, y, .7, .8, .68, P['stone_lt'], n=16); b.cyl(x, y, .72, .815, .5, P['glass_dk'], n=16)
        for s_ in (-1, 1): b.box(x + s_ * .6 - .06, y - .06, .7, x + s_ * .6 + .06, y + .06, 2.0, P['wood_dk'])
        gable(b, P, x - .72, y - .5, x + .72, y + .5, 1.95, .55, 'x', 'tile_red', 'wood', over=.12); b.tube([(x, y, 1.9), (x, y, 1.15)], .02, P['wood_lt'], n=4); b.cyl(x, y, .95, 1.2, .14, P['wood'], n=8)
    elif k == 'furnace':
        b.box(x - .75, y - .42, 0, x + .75, y + .45, 1.15, P['brick_red']); b.box(x - .82, y - .48, 1.15, x + .82, y + .5, 1.27, P['stone']); b.box(x - .4, y - .2, 1.27, x + .4, y + .4, 2.5, P['brick_red']); b.box(x - .46, y - .26, 2.5, x + .46, y + .46, 2.64, P['stone'])
        f = face_S(x, y - .42, 0); b.fprism(f, [(-.36, .22), (-.36, .62), (-.18, .85), (.18, .85), (.36, .62), (.36, .22)], 0, .03, P['fire']); f2 = face_E(x + .75, y, 0); b.fprism(f2, [(-.2, .35), (-.2, .65), (0, .8), (.2, .65), (.2, .35)], 0, .03, P['fire'])
    elif k in ('bench', 'desk'):
        b.box(x - .85, y - .38, .78, x + .85, y + .38, .9, P['wood_lt' if k == 'bench' else 'wood'])
        for a in (-.76, .68):
            for d in (-.32, .24): b.box(x + a, y + d, 0, x + a + .09, y + d + .09, .78, P['wood_dk'])
        if k == 'bench': b.box(x - .55, y - .1, .9, x - .2, y + .1, .98, P['iron']); b.box(x - .45, y - .06, .98, x - .3, y + .06, 1.12, P['iron']); b.box(x + .1, y - .16, .9, x + .5, y - .02, .96, P['copper']); b.tube([(x + .55, y + .2, .93), (x + .2, y + .22, .95)], .035, P['wood'], n=5)
        else: b.box(x - .5, y - .2, .9, x - .02, y + .16, .95, P['white']); b.box(x + .28, y - .1, .9, x + .56, y + .14, 1.02, P['navy']); b.box(x + .3, y - .08, 1.02, x + .54, y + .1, 1.1, P['red']); b.cyl(x + .1, y + .2, .9, 1.06, .05, P['ice'], n=8)
    elif k == 'tent':
        a, d = 1.35, .95
        for s_, m in ((-1, 'canvas_lt'), (1, 'canvas')): b.face([(x - a, y + s_ * d, 0), (x + a, y + s_ * d, 0), (x + a, y, 1.75), (x - a, y, 1.75)][::-s_], P[m]); b.face([(x - a, y + s_ * d, 0), (x + a, y + s_ * d, 0), (x + a, y, 1.72), (x - a, y, 1.72)][::s_], P['canvas'])
        b.face([(x + a - .04, y - d, 0), (x + a - .04, y + d, 0), (x + a - .04, y, 1.74)], P['canvas_lt']); b.face([(x + a, y - .36, 0), (x + a, y + .3, 0), (x + a, y, 1.3)], P['wood_dk']); b.tube([(x + a, y, 0), (x + a, y, 1.95)], .035, P['wood'], n=5)
    elif k == 'fence':
        b.box(x - .07, y - .07, 0, x + .07, y + .07, .85, P['wood_dk'])
        for z in (.35, .64): b.box(x - .5, y - .035, z, x + .5, y + .035, z + .1, P['wood'])
    elif k in ('pillar', 'broken', 'ipillar', 'ibroken'): ruin(b, x, y, {'pillar': 2.6, 'broken': 1.15, 'ipillar': 2.5, 'ibroken': 1.1}[k] + .2 * math.sin(n), 'broken' in k, k[0] == 'i')
    elif k == 'shelf':
        from pvplus import shelf_unit
        shelf_unit(b, P, face_S(x - .95, yt - .02, 0), 1.9, 'books', H=2.1, dep=.42, lv=4, seed=n)
    elif k == 'circle':
        for r, wd in ((2.0, .10), (1.25, .07)): b.lathe(x, y, [(r, .012), (r + wd, .016)], P['rune'], n=48)
        for i in range(6):
            a, e = math.pi * i / 3 + .26, math.pi * (i + 2) / 3 + .26; u, v = (x + 1.25 * math.cos(a), y + 1.25 * math.sin(a)), (x + 1.25 * math.cos(e), y + 1.25 * math.sin(e)); L = math.dist(u, v); o = (-(v[1] - u[1]) / L * .035, (v[0] - u[0]) / L * .035)
            b.face([(u[0] - o[0], u[1] - o[1], .014), (v[0] - o[0], v[1] - o[1], .014), (v[0] + o[0], v[1] + o[1], .014), (u[0] + o[0], u[1] + o[1], .014)][::-1], P['rune'])
    elif k == 'throne':
        b.box(x - 1.45, y - .9, 0, x + 1.45, y + .95, .22, P['old_dk']); b.box(x - 1.1, y - .55, .22, x + 1.1, y + .95, .44, P['old']); b.box(x - .55, y - .2, .44, x + .55, y + .6, 1.0, P['ice']); b.box(x - .6, y + .5, .44, x + .6, y + .75, 2.7, P['ice'])
        for s_ in (-1, 1): b.box(x + s_ * .62 - .1, y - .2, .44, x + s_ * .62 + .1, y + .6, 1.35, P['ice_lt'])
        for a, z in ((-.9, 2.3), (-.45, 3.1), (0, 3.7), (.45, 3.1), (.9, 2.3)): b.cyl(x + a, y + .66, .44, z, .17, P['ice_lt' if a == 0 else 'ice'], r1=.02, n=5, smooth=False)
        b.box(x - .4, y - .1, 1.0, x + .4, y + .5, 1.06, P['rug'])
    elif k == 'bars':
        for i in range(9): X = x - .92 + i * .23; b.box(X - .035, yb + .42, 0, X + .035, yb + .49, 1.9, P['iron'])
        for z in (.25, 1.0, 1.8): b.box(x - 1, yb + .4, z, x + 1, yb + .51, z + .08, P['iron'])
    elif k == 'bones':
        b.ball((x, y, .16), .17, P['bone'], n=8); b.box(x - .06, y - .18, .08, x - .02, y - .14, .16, P['iron'])
        for a, L in ((.4, .42), (2.0, .36), (3.6, .4), (5.1, .34)): b.tube([(x + .12 * math.cos(a), y + .12 * math.sin(a), .05), (x + L * math.cos(a), y + L * math.sin(a), .05)], .035, P['bone'], n=5)
    elif k == 'icelamp': b.box(x - .26, y - .26, 0, x + .26, y + .26, .16, P['old_dk']); b.cyl(x, y, .16, .8, .16, P['old'], n=10); b.box(x - .27, y - .27, .8, x + .27, y + .27, .92, P['old_dk'])
    b.done()
b = MB('Beds', 'Ground')                                                          # แปลงปลูก
for o in objs:
    if o['type'] == 'plot':
        x, y = o['tx'], -o['ty'] - 1; b.box(x + .04, y + .04, 0, x + .96, y + .96, .1, P['wood_dk']); b.box(x + .1, y + .1, .05, x + .9, y + .9, .13, P['soil'])
        for i in range(3): b.box(x + .14, y + .17 + i * .26, .12, x + .86, y + .29 + i * .26, .18, P['soil'])
b.done()


def light(mood):
    pvlive.clear_lights()
    if INDOOR:
        warm = THEME == 'cave'
        world_gradient('#5c6fae' if not warm else '#8d7460', '#46548e' if not warm else '#5b4a44', .75 if THEME != 'dungeon' else .62)
        sun('Top', (-.55, -.80, 1.25), '#c3d2ff' if not warm else '#ffdcae', 1.35 if THEME != 'dungeon' else 1.05, 1.5); sun('Bounce', (.8, -.6, .35), '#7f8fd0' if not warm else '#c9a07a', .30, 60)
    elif mood == 'morning':
        world_gradient('#86b4f2', '#dbe4ff', .55 if STYLE != 'mira' else .72)
        sun('Morning_sun', (-.70, -.92, 1.02), '#ffecc8' if STYLE != 'mira' else '#f4f3d8', 3.6 if STYLE != 'mira' else 2.9, 1.0); sun('Bounce', (.9, -.5, .35), '#bfe3f2', .40, 60); sun('Water_bounce', (.75, -.62, -.42), '#a9dcf0', .75, 50)
    elif mood == 'sunset':
        world_gradient('#a3a0e6', '#ffd0b0', .80)
        sun('Low_sun', (.90, -.42, .44), '#ffab6a', 3.5, 1.6); sun('Bounce', (-.6, -.75, .55), '#b9b2f2', .62, 60); sun('Water_bounce', (.75, -.62, -.42), '#ffb48e', .45, 50)
    else:
        world_gradient('#4260b8', '#31458c', .42)
        sun('Moon', (-.55, -.80, 1.25), '#a9c0ff', .95, 1.5); sun('Bounce', (.8, -.6, .35), '#5a6cc0', .16, 60)
    if mood == 'night':
        for i, o in enumerate(objs):                                                # แสงที่วางไว้ในแผนที่ ยกเว้นของเสาไฟซึ่งมีแสงของตัวเอง
            if o['type'] == 'light' and not any(p['name'] in ('lamp', 'icelamp', 'crystal') and abs(p['tx'] - o['tx']) < 1 and 0 <= p['ty'] - o['ty'] <= 1 for p in props):
                r = float(o['p'].get('radius', 3)); point('Map_light_%d' % i, (o['tx'] + .5, -o['ty'] - .9, 1.0), o['p'].get('color', '#ffb45a'), 7 * r, .2)
        for n in HOUSES: p = props[n]; point('Door_%d' % n, (p['tx'] + .6, -p['ty'] - 1.6, 1.7), '#ffb861', 26, .2)


GONE, CAST = ('Nothing_gone',), ('Nothing_cast',)
setup_cycles(W, H, A.spp, transparent=True, exposure=-.05)
if A.px and not A.live:
    from pvpix import render_px
    light(A.mood); render_px(os.path.join(A.out, '%s_%s.npz' % (A.name, A.mood)), W, H, A.spp)
if A.live:
    from pvjobs import run
    run(A, globals(), dict(gone=GONE, cast=CAST, afloat=(), solo={}, poses={}, houses=('House',), dark=.15))
