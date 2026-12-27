"""ภาพนิ่งสามช่วงแสงและสิ่งที่ขยับ (น้ำ ใบไม้ ควัน ไฟ นก หิ่งห้อย ตะเกียง)   python live.py RUN t"""
import os, sys
import numpy as np
from PIL import Image
import pvdrawn, pvtiny as T, pvwater as water_
from pvlivekit import Live, R2
from pvplace import KX, KY, KZ
from plan import *

OUT = os.path.join(WORK, 'live'); LOOKS = dict(morning='day', sunset='sunset', night='night')
WET = bool(water.any())


def bed(K): K.low = K.land(K.mat('harbour'), LOW); K.bed(K.mat('harbour'), K.low)


K = Live(os.path.join(WORK, 'place.npz'), sys.argv[1], sys.argv[2], {m: LOOKS[m] for m in MOODS}, OUT, bed if WET else None)
B, M = K.B, K.moods
scr = lambda x, y, z=0.0: (W / 2 + KX * ((x - CX) + (y - CY)), H / 2 + KY * ((x - CX) - (y - CY)) - KZ * z)
same = lambda a: K.each(lambda m: a)
near = lambda i: (K.items[i]['x'] - K.items[i]['y']) * R2
if WET:
    wet = K.mat('harbour') & (K.own < 0); S = K.surface()
    S.loop(water_.reflect(wet, K.low, K.still[M[0]].astype(np.float32) @ [.30, .59, .11] / 255, K.c.hit & ~wet), every=2)
    K.ripples(wet); K.crests(wet); K.wash(wet, K.low); K.glints(wet & ~np.logical_or.reduce([K.shade[m] for m in M]) & (K.shore > 14), n=40); K.close()

for p in props:                                                                    # ควันจากปล่องไฟ
    if p['name'] != 'house': continue
    sw, sh = p['solid']; x0 = round(p['tx'] + .5 - sw / 2); cx, cy = (int(q) for q in scr(x0 + 1.42, -(p['ty'] + 1 - sh) - 1.1, 4.5)); puff = []
    for a in T.smoke():
        r = a.shape[0] // 2; v = B.frame(K.lit(a, cx, cy, {m: np.clip(K.C[m].tint(cx, cy), .2, 1.1) for m in M}), whole=True); puff.append([v[0], v[1] - r, v[2] - r])
    B.track('smoke', 60, f=puff, x=cx, y=cy, dx=18, dy=60, life=5.2, every=.85, b=[cx - 60, cy - 110, cx + 50, cy])

if not INDOOR:
    F = {m: np.clip(K.C[m].tint(W * .8, H * .3), .12, 1.15) for m in M}; fl = []
    for a in pvdrawn.bird(light='#4a5270', shade='#343a55', tip='#20243a'): v = B.frame(K.lit(a, 0, 0, F), whole=True); fl.append([v[0], v[1] - a.shape[1] // 2, v[2] - a.shape[0] // 2])
    for k, (gx, gy, rx, ry, per, way) in enumerate(((.62, .24, 300, 90, 29, 1), (.34, .5, 280, 80, 37, -1))):
        gx, gy = int(gx * W), int(gy * H); B.track('bird', 955 + k * .1, m=['morning', 'sunset'], f=fl, dirs=16, wings=3, cx=gx, cy=gy, rx=rx, ry=ry, per=per, ph=round(.17 + .37 * k, 2), dir=way, glide=2, b=[gx - rx - 20, gy - ry - 20, gx + rx + 20, gy + ry + 20])
ice = STYLE != 'tune'                                                                # ประกายเวทหรือหิ่งห้อย
glow = [B.frame(same(T.art(r, {'a': ('#7fdcff' if ice else '#ffd36a', 150), 'b': ('#effdff' if ice else '#fff3c0', 255)})), whole=True) for r in (['a'], ['.a.', 'aba', '.a.'])]
src = [(p['tx'] + .5, -(p['ty'] + .5)) for p in props if p['name'] in ('gate', 'crystal', 'icelamp', 'throne', 'circle')] if ice else []
rng = np.random.RandomState(4)
if not INDOOR: src += [(rng.uniform(1, w - 1), -rng.uniform(1, h - 1)) for _ in range(max(6, w * h // 70))]
at_ = [[int(q) for q in scr(x + dx, y + dy, z)] for x, y in src for dx, dy, z in ((.4, -.4, .5), (-.3, -.5, 1.4), (.5, .2, 1.9))]
if at_: B.track('firefly', 941, f=glow, at=at_, **({} if ice else dict(m=['sunset', 'night'])))
for p in props:                                                                    # ไฟในเตา
    if p['name'] != 'furnace': continue
    x, y = p['tx'] + .5, -(p['ty'] + .5); fx, fy = (int(q) for q in scr(x, y - .46, .28)); fire = []; fr_, (ax, ay) = T.campfire()
    for a in fr_: fire.append(B.frame(same(a), fx - int(ax), fy - int(ay), whole=True))
    hl = T.halo(30, '#ff9a45'); B.track('fire', (x - y) * R2 + .5, f=fire, fps=9, halo=B.frame(same(hl), fx - hl.shape[1] // 2, fy - 6 - hl.shape[0] // 2, whole=True))
if not INDOOR and STYLE == 'tune': K.leaves()

o = rng.permutation(len(K.c.lights)); big, small = T.halo(27, '#ffc070'), T.halo(17, '#ffb45c'); cold = T.halo(24, '#7fdcff')
for k, l in enumerate(K.c.lights):
    it = K.items[l['item']]; x, y, w_, h_ = it['rect']; a = K.c.lit[y:y + h_, x:x + w_]; seen = np.zeros((h_, w_), bool)
    ys, xs = np.mgrid[it['Y0']:it['Y0'] + h_, it['X0']:it['X0'] + w_]; ok = (ys >= 0) & (ys < H) & (xs >= 0) & (xs < W); seen[ok] = K.own[ys[ok], xs[ok]] == l['item']
    a = np.where((seen & (a[..., 3] > 0))[..., None], a, 0).astype(np.uint8)
    if a.any() or it['name'] in ('crystal', 'icelamp'):
        hl = cold if it['name'] in ('crystal', 'icelamp') else big; r = hl.shape[0] // 2
        B.track('lamp', 1000, f=[B.frame(same(a), it['X0'], it['Y0'], whole=True)] if a.any() else [[]], halo=B.frame(same(hl), l['px'][0] - r, l['px'][1] - r, whole=True), o=round(float(o[k] / len(o)), 3), s=round(near(l['item']), 2))
dep = np.clip((K.dep + 60) * 50, 0, 65535).astype(np.uint16)
Image.fromarray(np.dstack([dep >> 8, dep & 255, np.where(K.c.hit, 0, 255)]).astype(np.uint8)).save(os.path.join(OUT, 'depth.png'), optimize=True)
B.save(dict(id=MAP, name=NAME))
