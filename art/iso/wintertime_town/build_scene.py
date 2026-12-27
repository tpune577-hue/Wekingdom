"""Wintertime - a small complete scene to start from: a mill with a water wheel, a pond, a jetty, a garden terrace.

  blender -b --factory-startup --python-exit-code 1 --python build_scene.py -- --out DIR --name t [what]
     --px --mood morning|sunset|night        one light, everything in 3D (first looks at the model)
     --live work/place.npz --jobs ref,base:morning,small:morning,big:morning,boat:morning,wheel:morning:0:6,...     all renders of the living scene
     --walk [--live work/place.npz]          with NAV=1 in front: the walk map
     --solo jetty=Jetty,mill=Mill            single things alone in plain light (NAME=beginning of the object name): cards for a painter
     --solo banks=Yard+Bank --wall           walls and banks alone, in the morning light of this scene

../make.py calls it. For a scene of your own change plan.py and the part between the two lines of ####.
Metres. 32 px = 1 m. +X runs right and down, +Y right and up, +Z up. The camera sees walls that face S (-Y, on the left) and E (+X, on the right).
"""
import argparse, math, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.environ.get('PVKIT') or os.path.join(HERE, '..', '_kit'), HERE]
import bpy
import pvkit
from pvkit import *
import pvparts as pp
from pvparts import *
import pvlive
from pvnature import land, lip, resample
from plan import *

ap = argparse.ArgumentParser()
ap.add_argument('--out', required=True); ap.add_argument('--name', default='t'); ap.add_argument('--spp', type=int, default=24)
ap.add_argument('--mood', default='morning'); ap.add_argument('--px', action='store_true'); ap.add_argument('--walk', action='store_true')
ap.add_argument('--live', default=''); ap.add_argument('--jobs', default=''); ap.add_argument('--save', action='store_true'); ap.add_argument('--solo', default=''); ap.add_argument('--wall', action='store_true')
A = ap.parse_args(sys.argv[sys.argv.index('--') + 1:])
os.makedirs(A.out, exist_ok=True)
pvkit.PIXEL[0] = True                                   # surfaces stay plain here, pixelize.py draws brick, tile and planks on the pixel grid

V = View(W, H, CX, CY, 0)
sc = new_scene()
V.make(sc)
P = pal()
P['water'] = water('harbour', '#0f3f66', '#1d6690', '#58a9c4', rough=.06, wave=1.0, glossy=.30)
P['grass'] = flat('grass', '#dfe9f6', vary=.03)
P['snow'] = flat('snow_cap', '#eef4fc', .9, .1, vary=.02)
P['earth'] = bricks('bank_stone', '#8b95a8', '#76809a', '#565f7a', .62, .30, .026)
P['deck'] = planks('deck', '#9a7453', '#87634a', '#573c34', .24, 2.6)
P['castle'] = bricks('castle_stone', '#929db4', '#808ba4', '#626c88', .80, .36, .024)
P['castle_lt'] = flat('castle_trim', '#b9c4d8', vary=.04)
P['pave'] = bricks('paving_ice', '#b4bfd2', '#a5b0c6', '#8791ab', .95, .62, .022, big=.35)
P['way'] = bricks('paving_way', '#c3c4cd', '#b2b4c1', '#9397a9', .8, .5, .022, big=.35)
P['roof'] = slates('slate_roof', '#3f5a86', '#34496f', '#273556')
P['banner'] = flat('banner_blue', '#2c5fa8', vary=.02)
P['ice'] = flat('ice_sheet', '#bfe2f0', .3, .5, vary=.03)
P['straw'] = flat('straw', '#d9b469', vary=.08)
P['rug'] = flat('paint_wine', '#8e3146', vary=.03)


def plank(b, c, along, across, thick, m):
    """a board: its middle and three half edges"""
    c, u, v, n = Vector(c), Vector(along), Vector(across), Vector(thick)
    p = [c + u * i + v * j + n * k for i in (-1, 1) for j in (-1, 1) for k in (-1, 1)]
    for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)):
        b.face([p[i] for i in q], m)


# #################################################################################################### the place
def crown(b, x0, y0, x1, y1, z, m='castle', step=.95, w=.55, h=.55, d=.34, sides='SENW'):
    """battlements with snow on every tooth"""
    def tooth(a0, c0, a1, c1):
        b.box(a0, c0, z, a1, c1, z + h, P[m]); b.box(a0 - .04, c0 - .04, z + h, a1 + .04, c1 + .04, z + h + .13, P['snow'])
    nx, ny = max(1, int((x1 - x0) / step)), max(1, int((y1 - y0) / step))
    for i in range(nx):
        x = x0 + (x1 - x0) * (i + .5) / nx
        if 'S' in sides: tooth(x - w / 2, y0, x + w / 2, y0 + d)
        if 'N' in sides: tooth(x - w / 2, y1 - d, x + w / 2, y1)
    for i in range(ny):
        y = y0 + (y1 - y0) * (i + .5) / ny
        if 'E' in sides: tooth(x1 - d, y - w / 2, x1, y + w / 2)
        if 'W' in sides: tooth(x0, y - w / 2, x0 + d, y + w / 2)


def spire(b, x, y, z, r, h, m='roof', over=.32, snow=.62):
    """a cone roof; snow lies on its upper part and on the eaves"""
    R = r + over
    b.cyl(x, y, z - .12, z + .06, R, P['castle_lt'], n=20)
    b.lathe(x, y, [(R, z + .06), (R * .52, z + h * .5), (.03, z + h)], P[m], n=20)
    k = lambda t: R * (1 - t) + .07
    b.lathe(x, y, [(k(1 - snow), z + .06 + h * (1 - snow)), (k(.75), z + .06 + h * .75), (.04, z + h + .1)], P['snow'], n=20)
    b.lathe(x, y, [(R + .05, z + .04), (R + .02, z + .22), (R * .90, z + .30)], P['snow'], n=20)
    b.ball((x, y, z + h + .22), .13, P['brass'])


def banner(b, fr, h, z, w=.8, L=2.0):
    f = fr.sub(h, 0, z)
    b.fbox(f, -w / 2 - .1, w / 2 + .1, .05, .16, .0, .09, P['wood_dk'])
    b.fprism(f, [(-w / 2, 0), (-w / 2, -L), (0, -L + .35), (w / 2, -L), (w / 2, 0)], .07, .12, P['banner'])
    for a in (0, 60, 120):                              # a snowflake
        c, s_ = math.cos(math.radians(a)) * .27, math.sin(math.radians(a)) * .27
        b.fprism(f, [(-c - s_ * .16, -L * .42 - s_ + c * .16), (-c + s_ * .16, -L * .42 - s_ - c * .16), (c + s_ * .16, -L * .42 + s_ - c * .16), (c - s_ * .16, -L * .42 + s_ + c * .16)], .12, .14, P['white'])


def snowroof(b, x0, y0, x1, y1, z, h, axis, tile, wall, over=.38):
    gable(b, P, x0, y0, x1, y1, z, h, axis, tile, wall, over=over, ridge=False)
    # a blanket that leaves the lowest tiles free
    q = .13
    if axis == 'x':
        ym, a, c = (y0 + y1) / 2, x0 - over * .6 - .05, x1 + over * .6 + .05
        k = h / (ym - y0); e = (ym - y0) * .72
        b.fprism(face_E(c, ym, z + h + .15), [(-e, -e * k), (0, 0), (e, -e * k), (e, -e * k + q), (0, q * 1.5), (-e, -e * k + q)], -(c - a), 0, P['snow'])
    else:
        xm, a, c = (x0 + x1) / 2, y0 - over * .6 - .05, y1 + over * .6 + .05
        k = h / (xm - x0); e = (xm - x0) * .72
        b.fprism(face_S(xm, a, z + h + .15), [(-e, -e * k), (0, 0), (e, -e * k), (e, -e * k + q), (0, q * 1.5), (-e, -e * k + q)], -(c - a), 0, P['snow'])


b = MB('Water', 'Water')
b.face([(-60, -60, LOW), (60, -60, LOW), (60, 60, LOW), (-60, 60, LOW)], P['water'])
b.done()
land('Yard', YARD_EDGE + [(-60, 40), (-60, -40)], LOW - 2, YARD, P['grass'], P['earth'])
land('Bank', BANK_EDGE + [(60, 40)], LOW - 2, YARD, P['grass'], P['earth'])
b = MB('Ice', 'Ground')                                 # sheets of ice hold on to both banks
import random
q = random.Random(4)
for line, side in ((YARD_EDGE[1:-1], 1), (BANK_EDGE[2:-1], -1)):
    p = resample(line, 1.0)
    for i in range(0, len(p) - 3, 4):
        w = q.uniform(.35, .95)
        a = [(p[i + j].x - side * .3, p[i + j].y) for j in range(4)]
        o = [(p[i + j].x + side * w * (.35 if j in (0, 3) else 1) * q.uniform(.8, 1.15), p[i + j].y + q.uniform(-.2, .2)) for j in range(4)]
        poly = a + o[::-1]
        ar = sum(poly[k][0] * poly[(k + 1) % 8][1] - poly[(k + 1) % 8][0] * poly[k][1] for k in range(8))
        b.prism(poly if ar > 0 else poly[::-1], LOW - .1, LOW + .06, P['ice'])
b.done()

b = MB('Path', 'Ground')
path_ribbon(b, [(GATE, 5.0), (GATE, 2.2)], 3.0, YARD + .03, P['pave'])
path_ribbon(b, [(-5.4, -4.6), (-5.6, -8), (-6.6, -12), (-6.8, -18), (-7.5, -40)], 2.1, YARD + .025, P['way'])
path_ribbon(b, [(-1.6, -2.5), (1, -2.7), (3.7, -2.7)], 1.9, YARD + .025, P['way'])
path_ribbon(b, [(-9.2, -2), (-11.2, -2.6), (-13.6, -3.2)], 1.6, YARD + .025, P['way'])
path_ribbon(b, [(6.9, -2.7), (9.4, -2.3), (11.6, .2), (14.3, 3.2), (14.3, 4.6)], 1.9, YARD + .025, P['way'])
path_ribbon(b, [(-5.8, -9.6), (-3.6, -11.2), (-1.5, -11.5)], 1.7, YARD + .022, P['way'])
path_ribbon(b, [(10.6, -1.0), (15, -.6), (20, -.5), (30, -.3)], 1.8, YARD + .022, P['way'])
path_ribbon(b, [(9.3, -3.3), (9.0, -6), (10.6, -8.4), (15.4, -7.6)], 1.6, YARD + .02, P['way'])
b.done()
b = MB('Plaza', 'Ground')
b.cyl(-5.4, -1.2, -.2, YARD + .035, 4.6, P['pave'], n=40)
b.done()
b = MB('Fountain', 'Ground')                            # frozen in the middle of the square
b.cyl(-5.4, -1.2, 0, .42, 1.35, P['castle_lt'], n=24)
b.cyl(-5.4, -1.2, .42, .50, 1.40, P['snow'], n=24)
b.cyl(-5.4, -1.2, .44, .53, 1.10, P['ice'], n=24)
b.cyl(-5.4, -1.2, .5, 1.25, .30, P['castle_lt'], r1=.2, n=14)
b.cyl(-5.4, -1.2, 1.25, 1.40, .72, P['castle_lt'], n=18)
b.cyl(-5.4, -1.2, 1.40, 1.48, .66, P['ice'], n=18)
b.done()

b = MB('Terrace', 'Ground')
b.box(-13.8, 5.0, -1, 2.6, 24, TER - .05, P['castle'], P['castle_lt'])
b.prism([(-13.75, 5.05), (2.55, 5.05), (2.55, 24), (-13.75, 24)], TER - .05, TER, P['grass'])
b.prism([(GATE - 1.6, 5.05), (GATE + 1.6, 5.05), (GATE + 1.6, 7.0), (GATE - 1.6, 7.0)], TER - .02, TER + .02, P['pave'])
b.done()
b = MB('Stairs', 'Ground')
stairs(b, P, GATE - 1.6, 3.7, GATE + 1.6, 5.0, YARD, TER, '+y')
for s_ in (-1, 1):
    x = GATE + s_ * 1.85
    b.box(x - .25, 3.6, 0, x + .25, 5.0, TER + .25, P['castle'], P['snow'])
b.done()

b = MB('Castle_wall', 'Houses')
x0, y0, x1, y1 = WALL
b.box(x0, y0, TER, x1, y1, TER + 4.3, P['castle'], P['snow'])
crown(b, x0, y0, x1, y1, TER + 4.3, sides='SE')
b.box(x0, y0 - .10, TER + 3.75, x1 + .10, y1, TER + 3.95, P['castle_lt'])
f = face_S(0, y0, TER)
for x in (x0 + 2.6, x1 - 2.6):
    window(b, P, f, x, 1.6, w=.55, H=1.35, arch=True, trim='castle_lt', frame='iron')
f = face_E(x1, 0, TER)
for y in (9.6, 11.4, 13.2):
    window(b, P, f, y, 1.6, w=.55, H=1.35, arch=True, trim='castle_lt', frame='iron')
b.done()
b = MB('Castle_gate', 'Houses')                         # the gatehouse steps out of the wall
g0, g1, gy = GATE - 1.9, GATE + 1.9, y0 - .7
b.box(g0, gy, TER, g1, y0 + 2, TER + 5.4, P['castle'], P['snow'])
crown(b, g0, gy, g1, y0 + 2, TER + 5.4)
f = face_S(0, gy, TER)
door(b, P, f, GATE, 0, w=1.9, H=2.9, arch=True, m='wood_dk', lit=False, double=True, step=False, trim='castle_lt')
window(b, P, f, GATE, 3.75, w=.8, H=1.0, arch=True, trim='castle_lt', frame='iron')
for s_ in (-1, 1):
    banner(b, f, GATE + s_ * 1.42, 3.7)
b.done()
b = MB('Castle_hall', 'Houses')
hx0, hy0, hx1, hy1 = HALL
b.box(hx0, hy0, TER + 3, hx1, hy1, TER + 7.4, P['castle'], P['snow'])
f = face_S(0, hy0, TER)
for x in (-7.8, -5.6, -3.4):
    window(b, P, f, x, 5.0, w=.75, H=1.7, arch=True, trim='castle_lt', frame='iron')
f = face_E(hx1, 0, TER)
for y in (12.4, 14.4):
    window(b, P, f, y, 5.0, w=.75, H=1.7, arch=True, trim='castle_lt', frame='iron')
snowroof(b, hx0, hy0, hx1, hy1, TER + 7.4, 2.5, 'y', 'roof', 'castle')
b.done()
b = MB('Castle_towers', 'Houses')
for x, y, r, h in TOWERS:
    b.cyl(x, y, TER, TER + h, r, P['castle'], n=22)
    b.cyl(x, y, TER, TER + .5, r + .12, P['castle_lt'], n=22)
    b.cyl(x, y, TER + h - 1.5, TER + h, r + .18, P['castle'], n=22)
    b.cyl(x, y, TER + h - 1.6, TER + h - 1.45, r + .24, P['castle_lt'], n=22)
    for a in (-90, -45, 0):
        window(b, P, face_rot(x, y, TER + h - 1.2, r + .18, a), 0, 0, w=.36, H=.8, arch=True, trim='castle_lt', frame='iron', sill=False)
    window(b, P, face_rot(x, y, TER + 2.2, r, -45), 0, 0, w=.4, H=1.0, arch=True, trim='castle_lt', frame='iron')
    spire(b, x, y, TER + h, r + .18, 2.7)
b.done()

b = MB('Academy', 'Houses')                             # the school of ice magic
x, y, r, h = ACADEMY
b.cyl(x, y, 0, h, r, P['castle'], n=26); b.cyl(x, y, 0, .5, r + .16, P['castle_lt'], n=26)
b.cyl(x, y, h - 1.7, h - 1.5, r + .16, P['castle_lt'], n=26)
door(b, P, face_rot(x, y, 0, r, 0), 0, 0, w=1.1, H=2.2, arch=True, m='navy', lit=False, trim='castle_lt')
for a in (-95, -45, 5):
    window(b, P, face_rot(x, y, h - 1.35, r, a), 0, 0, w=.5, H=1.0, arch=True, trim='castle_lt', frame='navy', sill=False)
window(b, P, face_rot(x, y, 2.3, r, -60), 0, 0, w=.55, H=1.2, arch=True, trim='castle_lt', frame='navy')
banner(b, face_rot(x, y, 0, r + .02, -22), 0, 4.1, w=.7, L=1.5)
spire(b, x, y, h, r, 3.1)
b.done()

x0, y0, x1, y1 = INN
b, z, ft = house('Inn', P, x0, y0, x1, y1, YARD, [2.5, 2.1], 'st_cream', wall0='ashlar',
                 S=[[(.20, 'win', dict(w=.85, H=1.1, shut='red')), (.52, 'door', dict(m='red', lit=False)), (.82, 'win', dict(w=.85, H=1.1, shut='red'))], [(.22, 'win', dict(w=.8, H=1.1, shut='red')), (.5, 'win', dict(w=.8, H=1.1, shut='red')), (.78, 'win', dict(w=.8, H=1.1, shut='red'))]],
                 E=[[(.3, 'win', dict(w=.8, H=1.0)), (.72, 'win', dict(w=.8, H=1.0))], [(.3, 'win', dict(w=.8, H=1.0)), (.72, 'win', dict(w=.8, H=1.0))]])
snowroof(b, x0, y0, x1, y1, z, 2.1, 'y', 'tile_red', 'st_cream')
window(b, P, face_S(0, y0, 0), (x0 + x1) / 2, z + .35, w=.65, H=.8, arch=True)
chimney(b, P, x0 + 1.3, y1 - 1.4, z + .8, z + 2.7)
b.box(x0 + .85, y1 - 1.75, z + 2.7, x0 + 1.75, y1 - 1.05, z + 2.78, P['snow'])
b.done()
x0, y0, x1, y1 = SMITHY
b, z2, ft = house('Smithy', P, x0, y0, x1, y1, YARD, [2.5], 'ashlar',
                  S=[[(.3, 'door', dict(m='wood', lit=False, arch=False)), (.74, 'win', dict(w=.9, H=1.0))]], E=[[(.5, 'win', dict(w=1.1, H=1.0))]])
snowroof(b, x0, y0, x1, y1, z2, 1.5, 'x', 'slate', 'ashlar')
chimney(b, P, x0 + 1.0, y1 - .9, z2 + .5, z2 + 2.3, m='ashlar')
b.done()

b = MB('Bridge', 'Ground')
n = 9
for i in range(n):
    xa, xb, h = 3.2 + 4.2 * i / n, 3.2 + 4.2 * (i + 1) / n, .05 + .40 * math.sin(math.pi * (i + .5) / n)
    b.box(xa, -3.7, h - .2, xb, -1.7, h, P['deck'])
b.done()
b = MB('Bridge_rail', 'Ground')
for y in (-3.66, -1.74):
    p = [(3.2 + 4.2 * t, y, .05 + .40 * math.sin(math.pi * t)) for t in (0, .25, .5, .75, 1)]
    for u, v in zip(p, p[1:]):
        b.tube([(u[0], u[1], u[2] + .78), (v[0], v[1], v[2] + .78)], .055, P['wood'], n=4)
        b.tube([(u[0], u[1], u[2] + .87), (v[0], v[1], v[2] + .87)], .05, P['snow'], n=4)
    for u in p:
        b.box(u[0] - .06, y - .06, u[2] - .1, u[0] + .06, y + .06, u[2] + .86, P['wood_dk'], P['snow'])
b.done()

b = MB('Fields', 'Ground')                              # little land to farm: three small beds
for x, y in FIELDS:
    b.box(x - .72, y - .72, 0, x + .72, y + .72, .12, P['wood_dk']); b.box(x - .63, y - .63, .1, x + .63, y + .63, .15, P['soil'])
    for i in range(4):
        b.box(x - .58, y - .54 + i * .3, .14, x + .58, y - .38 + i * .3, .2, P['soil'])
b.done()
b = MB('Fence', 'Ground')
def fence(p, q):
    L = math.dist(p, q); n = max(1, round(L / 1.2))
    for i in range(n + 1):
        x, y = p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n
        b.box(x - .07, y - .07, 0, x + .07, y + .07, .85, P['wood_dk'], P['snow'])
    d = (.04, .0) if p[0] == q[0] else (0, .04)
    for z in (.35, .66):
        b.box(min(p[0], q[0]) - d[0], min(p[1], q[1]) - d[1], z, max(p[0], q[0]) + d[0], max(p[1], q[1]) + d[1], z + .10, P['wood'], P['snow'])
fence((-12.4, -14.0), (-7.0, -14.0)); fence((-12.4, -14.0), (-12.4, -8.7)); fence((-12.4, -8.7), (-9.6, -8.7))
b.done()

b = MB('Worldgate', 'Things')                            # the gate to the other kingdoms
x, y = WORLDGATE; P['portal'] = emit('portal', '#8fe0ff', 2.4); P['fire'] = emit('fire_hot', '#ffb04a', 6)
for s_ in (-1, 1):
    X = x + s_ * .98; b.box(X - .34, y - .34, 0, X + .34, y + .34, .4, P['castle_lt']); b.box(X - .25, y - .25, .4, X + .25, y + .25, 2.5, P['castle']); b.box(X - .32, y - .32, 2.5, X + .32, y + .32, 2.7, P['castle_lt']); b.box(X - .1, y - .3, 1.2, X + .1, y - .24, 1.7, P['portal'])
b.fprism(face_S(x, y + .22, 2.7), [(-1.3, 0), (-1.15, .5), (-.6, .78), (0, .9), (.6, .78), (1.15, .5), (1.3, 0), (.75, 0), (.45, .22), (0, .3), (-.45, .22), (-.75, 0)], 0, .44, P['castle'])
b.fprism(face_S(x, y + .03, .05), [(-.72, 0), (-.72, 2.4), (-.42, 2.78), (0, 2.92), (.42, 2.78), (.72, 2.4), (.72, 0)], 0, .05, P['portal'])
b.box(x - .62, y - .22, 3.46, x + .62, y + .22, 3.62, P['snow'])
b.done()
b = MB('Forge', 'Things')                                # the smith works outside: furnace, bench, and the pot of the hunters
x, y = FURNACE
b.box(x - .75, y - .42, 0, x + .75, y + .45, 1.15, P['brick_red']); b.box(x - .82, y - .48, 1.15, x + .82, y + .5, 1.27, P['stone'], P['snow']); b.box(x - .4, y - .2, 1.27, x + .4, y + .4, 2.5, P['brick_red']); b.box(x - .46, y - .26, 2.5, x + .46, y + .46, 2.64, P['stone'], P['snow'])
b.fprism(face_S(x, y - .42, 0), [(-.36, .22), (-.36, .62), (-.18, .85), (.18, .85), (.36, .62), (.36, .22)], 0, .03, P['fire'])
x, y = BENCH
b.box(x - .85, y - .38, .78, x + .85, y + .38, .9, P['wood_lt'])
for a in (-.76, .68):
    for d in (-.32, .24): b.box(x + a, y + d, 0, x + a + .09, y + d + .09, .78, P['wood_dk'])
b.box(x - .55, y - .1, .9, x - .2, y + .1, .98, P['iron']); b.box(x - .45, y - .06, .98, x - .3, y + .06, 1.12, P['iron']); b.box(x + .05, y - .22, .9, x + .6, y + .2, .97, P['rug']); b.tube([(x + .7, y + .25, .93), (x + .3, y + .28, .95)], .035, P['wood'], n=5)
x, y = POT
for a in (.5, 2.6, 4.7): b.tube([(x + .5 * math.cos(a), y + .5 * math.sin(a), 0), (x, y, 1.65)], .04, P['wood_dk'], n=5)
b.cyl(x, y, .3, .72, .30, P['iron'], r1=.40, n=14); b.cyl(x, y, .72, .78, .43, P['iron'], n=14); b.cyl(x, y, .74, .80, .35, P['straw'], n=14)
for i in range(6): b.ball((x + .42 * math.cos(i * 1.05), y + .42 * math.sin(i * 1.05), .06), .12, P['stone_dk'], n=6)
b.cyl(x, y, .02, .2, .2, P['fire'], n=8)
b.done()

b = MB('Training', 'Ground')                            # the soldiers' ground on the other bank
for x, y in ((11.2, -11.6), (13.0, -11.9), (14.8, -11.6)):
    b.box(x - .06, y - .06, 0, x + .06, y + .06, 1.55, P['wood_dk'])
    b.box(x - .5, y - .05, 1.12, x + .5, y + .05, 1.22, P['wood'])
    b.cyl(x, y, .62, 1.3, .24, P['straw'], r1=.28, n=10)
    b.ball((x, y, 1.55), .19, P['straw']); b.ball((x, y, 1.70), .16, P['snow'])
b.done()
b = MB('Campfire', 'Ground')
for i in range(8):
    a = math.pi * i / 4
    b.ball((CAMP[0] + .48 * math.cos(a), CAMP[1] + .48 * math.sin(a), .07), .14, P['stone_dk'], n=6)
b.done()
# ####################################################################################################


def light(mood):
    """the three lights every scene shares. Only the light changes: never move a thing between two moods"""
    pvlive.clear_lights()
    if mood == 'morning':
        world_gradient('#86b4f2', '#dbe4ff', .55)
        sun('Morning_sun', (-.70, -.92, 1.02), '#ffecc8', 3.6, 1.0)
        sun('Bounce', (.9, -.5, .35), '#bfe3f2', .40, 60)
        sun('Water_bounce', (.75, -.62, -.42), '#a9dcf0', .75, 50)         # light thrown up by the water
    elif mood == 'sunset':
        world_gradient('#a3a0e6', '#ffd0b0', .80)
        sun('Low_sun', (.90, -.42, .44), '#ffab6a', 3.5, 1.6)
        sun('Bounce', (-.6, -.75, .55), '#b9b2f2', .62, 60)                # violet sky fills the shade
        sun('Water_bounce', (.75, -.62, -.42), '#ffb48e', .45, 50)
    else:
        world_gradient('#4260b8', '#31458c', .42)
        sun('Moon', (-.55, -.80, 1.25), '#a9c0ff', .95, 1.5)
        sun('Bounce', (.8, -.6, .35), '#5a6cc0', .16, 60)
        point('Inn_glow', (14.4, 3.9, 1.6), '#ffb861', 34, .25); point('Gate_glow', (GATE, 5.6, TER + 2.2), '#ffb861', 30, .25); point('Camp', (CAMP[0], CAMP[1], .7), '#ff9a45', 40, .2); point('Forge', (FURNACE[0], FURNACE[1] - 1.0, .7), '#ff9a45', 26, .2); point('Worldgate', (WORLDGATE[0], WORLDGATE[1] - 1.0, 1.4), '#6fdcff', 26, .3); point('Magic', (-13.0, -3.6, 1.6), '#5fd0ff', 26, .3)           # what falls out of the lit house


GONE, CAST = ('Nothing_gone',), ('Nothing_cast',)       # GONE: 3D stand-ins a finished sprite replaces. CAST: shapes a sprite is painted exactly over (they keep throwing the shadow)
if A.walk:
    from pvwalk import walkcheck
    if A.live:
        pvlive.stage(GONE, CAST)
    walkcheck(V, [(-6.4, -6.4, YARD)], {'gate': (GATE, 5.9, TER), 'fountain': (-5.4, -3.2, YARD), 'academy': (-12.8, -3.4, YARD), 'bridge': (5.3, -2.7, .45), 'inn': (14.4, 3.7, YARD), 'smithy': (14.6, -7.0, YARD), 'training': (13, -9.8, YARD), 'fields': (-7.5, -11.5, YARD), 'worldgate': (-1.5, -12.0, YARD), 'hunt': (20.5, -.5, YARD)},
              (-26, -24, 26, 24), os.path.join(A.out, A.name + '_walk.json'), wet=('Water', 'Ice'), items=A.live or None)
    sys.exit(0)

if A.solo:                                              # everything else is taken away, no shadow of a neighbour falls on it
    from pvsolo import run_solo, card_light
    run_solo(A, V, W, H, (lambda: light('morning')) if A.wall else card_light)
    sys.exit(0)

setup_cycles(W, H, A.spp, transparent=True, exposure=-.05)
if A.save:
    light(A.mood)
    save_blend(os.path.join(WORK, 'scene.blend'))
if A.px and not A.live:
    from pvpix import render_px
    light(A.mood)
    render_px(os.path.join(A.out, '%s_%s.npz' % (A.name, A.mood)), W, H, A.spp)
if A.live:
    from pvjobs import run, spin
    run(A, globals(), dict(gone=GONE, cast=CAST, afloat=(), solo={}, poses={}, houses=('Castle', 'Inn', 'Academy', 'Smithy'), dark=.15))
