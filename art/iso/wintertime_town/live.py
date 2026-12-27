"""Wintertime comes alive:   python3 live.py RUN_DIR NAME        (after make.sh ... pixels)

Writes ../live/THIS_FOLDER/: still_MOOD.webp, move_MOOD_n.webp, scene.json, depth.png
Order matters: first what travels (its way must be known), then water, then small loops, last the leaves in the wind.
"""
import os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__))
KIT = os.environ.get('PVKIT') or os.path.join(HERE, '..', '_kit')
sys.path[:0] = [KIT, HERE]
import pvdrawn
import pvtiny as T
import pvwater as water
from pvlivekit import Live, R2
from pvplace import KX, KY, KZ
from plan import *

ID = 'town'
OUT = os.path.join(WORK, 'live')


def bed(K):
    """the ground of the water goes into the stills before anything is painted over it: a few clear tones from shallow to deep"""
    K.low = K.land(K.mat('harbour'), LOW)                                       # what the water washes: all that lies less than .9 m above it
    K.bed(K.mat('harbour'), K.low)


K = Live(os.path.join(WORK, 'place.npz'), sys.argv[1], sys.argv[2], dict(morning='day', sunset='sunset', night='night'), OUT, bed)
B, M = K.B, K.moods
K.way = np.zeros((H, W), bool)                                                  # pixels some mover passes: no leaf is cut there
scr = lambda x, y, z=0.0: (W / 2 + KX * ((x - CX) + (y - CY)), H / 2 + KY * ((x - CX) - (y - CY)) - KZ * z)
same = lambda a: K.each(lambda m: a)                                            # a picture that looks alike in every mood (light itself)
near = lambda i: (K.items[i]['x'] - K.items[i]['y']) * R2                       # depth of an item: larger = nearer to us
wet = K.mat('harbour') & (K.own < 0)                                            # open water that no sprite covers

# ---------------- the water: one surface, one track. What is added first lies lowest
S = K.surface()
S.loop(water.reflect(wet, K.low, K.still[M[0]].astype(np.float32) @ [.30, .59, .11] / 255, K.c.hit & ~wet), every=2)      # banks and house, seen broken in it
print('ripples', K.ripples(wet), 'crests', K.crests(wet))
K.wash(wet, K.low)                                                              # foam lace along the land
print('glints', K.glints(wet & ~np.logical_or.reduce([K.shade[m] for m in M]) & (K.shore > 14), n=60))
K.close()
brook = [scr(x, y, LOW) for x, y in ((6.6, 34), (6.0, 18), (6.1, 12), (5.6, 8), (5.8, 4), (5.2, 0), (5.2, -5), (5.4, -8), (4.6, -11), (5.0, -15), (4.8, -22), (5.4, -34))]
K.stream(wet, brook, 40, -997)

# ---------------- smoke from the chimney, birds, the heron, a dragonfly
for px_, py_, pz_ in ((INN[0] + 1.3, INN[3] - 1.4, 2.5 + 2.1 + 2.95), (SMITHY[0] + 1.0, SMITHY[3] - .9, 2.5 + 2.5)):
    cx, cy = (int(q) for q in scr(px_, py_, pz_))
    puff = []
    for a in T.smoke():
        r = a.shape[0] // 2
        v = B.frame(K.lit(a, cx, cy, {m: np.clip(K.C[m].tint(cx, cy), .2, 1.1) for m in M}), whole=True)
        puff.append([v[0], v[1] - r, v[2] - r])
    B.track('smoke', 60, f=puff, x=cx, y=cy, dx=20, dy=66, life=5.2, every=.85, b=[cx - 60, cy - 110, cx + 50, cy])

F = {m: np.clip(K.C[m].tint(W * .8, H * .3), .12, 1.15) for m in M}
fl = []
for a in pvdrawn.bird(light='#4a5270', shade='#343a55', tip='#20243a'):
    v = B.frame(K.lit(a, 0, 0, F), whole=True)
    fl.append([v[0], v[1] - a.shape[1] // 2, v[2] - a.shape[0] // 2])
for k, (gx, gy, rx, ry, per, way) in enumerate(((760, 190, 300, 90, 29, 1), (380, 150, 260, 70, 37, -1), (700, 330, 380, 110, 41, 1))):
    B.track('bird', 955 + k * .1, m=['morning', 'sunset'], f=fl, dirs=16, wings=3, cx=gx, cy=gy, rx=rx, ry=ry, per=per, ph=round(.17 + .37 * k, 2), dir=way, glide=2, b=[gx - rx - 20, gy - ry - 20, gx + rx + 20, gy + ry + 20])

# blue sparks of magic around the crystals and the school, at every hour, more to be seen at night
glow = [B.frame(same(T.art(r, {'a': ('#7fdcff', 150), 'b': ('#effdff', 255)})), whole=True) for r in (['a'], ['.a.', 'aba', '.a.'])]
at = [[int(q) for q in scr(x + dx, y + dy, z)] for x, y in CRYSTALS + [ACADEMY[:2], (-5.4, -1.2)] for dx, dy, z in ((.5, -.4, .6), (-.3, -.6, 1.5), (.7, .2, 1.9), (0, -.5, 2.6))]
B.track('firefly', 941, f=glow, at=at)

fx, fy = (int(q) for q in scr(*CAMP, .05))
fire = []
fr_, (ax, ay) = T.campfire()
for a in fr_:                                                                    # twice as large, still on the pixel grid
    a = np.kron(a, np.ones((2, 2, 1), np.uint8))
    fire.append(B.frame(same(a), fx - int(ax * 2), fy - int(ay * 2), whole=True))
hl = T.halo(34, '#ff9a45')
gx, gy = (int(q) for q in scr(FURNACE[0], FURNACE[1] - .46, .28)); small_fire = [B.frame(same(a), gx - int(ax), gy - int(ay), whole=True) for a in fr_]
B.track('fire', (FURNACE[0] - FURNACE[1]) * R2 + .5, f=small_fire, fps=9, halo=B.frame(same(hl), gx - hl.shape[1] // 2, gy - 6 - hl.shape[0] // 2, whole=True))
at2 = [[int(q) for q in scr(WORLDGATE[0] + dx, WORLDGATE[1] - .3, z)] for dx, z in ((-.6, .6), (.5, 1.4), (0, 2.2), (-.3, 1.7))]; B.track('firefly', 942, f=glow, at=at2)
B.track('fire', (CAMP[0] - CAMP[1]) * R2, f=fire, fps=9, halo=B.frame(same(hl), fx - hl.shape[1] // 2, fy - 12 - hl.shape[0] // 2, whole=True))

# ---------------- lamps: the player lights them one after the other in the evening
rng = np.random.RandomState(3)
o = rng.permutation(len(K.c.lights))
big, small = T.halo(27, '#ffc070'), T.halo(17, '#ffb45c')
for k, l in enumerate(K.c.lights):
    it = K.items[l['item']]
    x, y, w, h = it['rect']
    a = K.c.lit[y:y + h, x:x + w]
    seen = np.zeros((h, w), bool)
    ys, xs = np.mgrid[it['Y0']:it['Y0'] + h, it['X0']:it['X0'] + w]
    ok = (ys >= 0) & (ys < H) & (xs >= 0) & (xs < W)
    seen[ok] = K.own[ys[ok], xs[ok]] == l['item']
    a = np.where((seen & (a[..., 3] > 0))[..., None], a, 0).astype(np.uint8)
    if a.any():
        hl = big if it['plane'] == 'V' else small
        r = hl.shape[0] // 2
        B.track('lamp', 1000, f=[B.frame(same(a), it['X0'], it['Y0'], whole=True)], halo=B.frame(same(hl), l['px'][0] - r, l['px'][1] - r, whole=True), o=round(float(o[k] / len(o)), 3), s=round(near(l['item']), 2))      # s: how near it stands

dep = np.clip((K.dep + 60) * 50, 0, 65535).astype(np.uint16)                    # 2 cm steps
Image.fromarray(np.dstack([dep >> 8, dep & 255, np.where(K.c.hit, 0, 255)]).astype(np.uint8)).save(os.path.join(OUT, 'depth.png'), optimize=True)
B.save(dict(id=ID, name=NAME, focus=[int(q) for q in scr(-5.9, -6.6)], depth=dict(file='depth.png', unit='(x - y) / sqrt(2) in metres = (R * 256 + G) / 50 - 60; larger is nearer to the viewer')))
