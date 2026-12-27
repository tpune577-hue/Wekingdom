"""Wintertime: every finished sprite and the ground point it stands on.   python3 place.py   writes work/place.npz"""
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.environ.get('PVKIT') or os.path.join(HERE, '..', '_kit'), HERE]
import numpy as np
from PIL import Image
from pvplace import Place
from plan import *
import winterart as wa

LIB = os.path.join(HERE, 'work', 'lib')
wa.snowlib(os.path.join(sys.path[0], 'library'), LIB)
Image.fromarray(wa.field()).save(os.path.join(sys.path[0], 'library', 'lawn.png'))
P = Place(W, H, CX, CY, props=LIB)
rs = np.random.RandomState(11)

TREES = [wa.spruce(hw, t, st, i + 1) for i, (hw, t, st) in enumerate(((42, 7, 22), (39, 7, 21), (36, 7, 20), (32, 6, 19), (28, 6, 17), (22, 5, 14)))]
def tree(k, x, y, z=YARD):
    a, c, f = TREES[k]
    P.sprite(a, x, y, z, anchor=f, code=c, key=('spruce', k), name='spruce', cls='big' if a.shape[0] > 88 else 'small', foot=.5)

n = 0                                                                            # the forest behind the town, dense at the back and open towards the houses
pts = []
for _ in range(9000):
    x, y = rs.uniform(-34, 34), rs.uniform(-24, 36)
    s, d = x + y - CX - CY, x - y - CX + CY
    if abs(s) > 28 or d < -52 or d > 47: continue
    front = d > 34 and not -7 < s < 12 and (s < 14 or d > 37)                    # small trees along the lower edge: they hide nothing
    wood = (x < -15.2 and y > 1.5) or (x < -20 and y > -9) or (x < 2.2 and y > 25) or (x > 9.4 and y > 12.4) or (front and (x < 1 or x > 9.4))
    if not wood: continue
    if min((np.hypot(x - a, (y - b)) for a, b in pts), default=9) < rs.uniform(1.7, 2.7): continue
    pts.append((x, y)); tree(int(rs.choice((4, 5))) if front else int(rs.choice(6, p=(.24, .22, .2, .16, .1, .08))), x, y)
for k, x, y in ((3, -12.2, 2.6), (4, -13.6, 1.0), (5, -11.3, 1.5), (4, 1.4, 1.0), (5, .3, 2.2), (5, 1.6, -8.0), (5, 18.9, 8.4), (2, 9.4, 9.6), (5, 10.0, 7.4), (5, 8.9, -13.4), (4, -14.6, -10.6), (5, -13.6, -9.4), (5, -3.6, -15.2), (4, -.6, -14.6)):
    tree(k, x, y)
for k, x, y in ((5, -12.6, 6.2), (5, 1.75, 5.9), (4, 1.5, 11.5), (5, 1.8, 18.5)):
    tree(k, x, y, TER)

for x, y, z in LAMPS:
    P.prop('street_lamp', x, y, z)
for i, (x, y) in enumerate(CRYSTALS):
    a, c = wa.crystal((58, 46, 36)[i], 5, i + 1)
    it = P.sprite(a, x, y, YARD, anchor=(a.shape[1] / 2, a.shape[0] - 5), code=c, name='crystal', foot=.9)
    P.light(it, a.shape[1] // 2, a.shape[0] // 2, '#58c8ff', .5)
a, c = wa.crystal(30, 3, 9)                                                       # the frozen jet of the fountain
it = P.sprite(a, -5.4, -1.2, 1.48, anchor=(a.shape[1] / 2, a.shape[0] - 4), code=c, name='jet', foot=.3)
P.light(it, a.shape[1] // 2, a.shape[0] // 2, '#7fdcff', .4)

P.prop('bench_s', -8.6, .9, YARD); P.prop('bench_e', -9.6, -1.0, YARD) if False else None
P.prop('bench_w', -1.7, .6, YARD)
P.prop('bench_n', -3.6, -5.7, YARD)
P.prop('stall', -.6, -5.9, YARD)
P.prop('crates', .8, -4.8, YARD); P.prop('barrel', .95, -6.3, YARD); P.prop('sacks', -1.9, -6.6, YARD)
P.prop('signpost', -3.7, -8.0, YARD)
P.prop('cart', -6.0, -13.6, YARD)
P.prop('barrel', 11.2, 6.4, YARD); P.prop('barrel', 11.25, 5.6, YARD); P.prop('crates', 17.6, 5.4, YARD)
P.prop('bench_s', 12.7, 3.9, YARD)
P.prop('crates', 12.8, -3.4, YARD); P.prop('barrel', 13.1, -3.0, YARD); P.prop('sacks', 17.9, -5.6, YARD)
P.prop('bench_n', 11.0, -6.0, YARD)
P.prop('crates', 16.0, -10.4, YARD)
for x, y, k in ((2.4, -9.3, 'a'), (8.4, -5.6, 'b'), (8.3, 3.4, 'a'), (2.0, 3.2, 'b'), (-10.7, 3.5, 'a'), (-14.9, -7.6, 'b'), (9.0, -10.6, 'b'), (.6, -12.2, 'a'), (18.6, -8.5, 'a')):
    P.prop('rock_' + k, x, y, YARD)
for x, y in ((-13.2, -5.0), (-8.0, 4.3), (-3.0, 4.3), (11.3, 4.0), (17.4, 4.1), (13.3, -6.6), (-1.6, 2.6), (-7.0, -7.4)):
    P.prop('bush', x, y, YARD)
os.makedirs(os.path.join(HERE, 'work'), exist_ok=True)
P.save(os.path.join(HERE, 'work', 'place.npz'))
