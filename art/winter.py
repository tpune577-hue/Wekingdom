# ================= Wintertime: เมืองเหนือใต้หิมะ (เรียกจาก make.py) =================
R.update(snow=hexs('566a80 768fa4 98afc0 b9cbd6 d6e2e8 f2f8f9'), ice=hexs('1b3850 285673 3b7899 5fa2bf 92cbdc d4f1f5'), frost=hexs('1a212b 29333f 3d4a58 566574 748598 a2b2c1'),
  trail=hexs('2f2c2e 45413f 5e5954 78726a 959085 b5b0a4'), navy=hexs('131829 1d2742 2c3c60 425d86 6482aa 95afcb'), void=hexs('0b0e14 10141c 151b25 1b222e 222b38 2b3645'))
if 'kingdom' not in globals():  # วาดเฉพาะเมืองนี้ ยืมตัวช่วยจาก worlds.py ส่วนก่อนถึงอาณาจักรแรก
    exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'worlds.py')).read().split('# ================= ทุ่งตะเกียง')[0])
I = lambda id, name, icon, price, level, kind, **k: dict(id='wintertime:'+id, name=name, icon=icon, price=price, level=level, kind=kind, **k)

def snowcap(b, depth, seed=0, ramp='snow'):
    """หิมะเกาะผิวบนของทุกคอลัมน์ หนาไม่เท่ากัน"""
    n = vnoise(b.w, b.h, 8, seed+40)[0]
    for x in range(b.w):
        c = np.flatnonzero(b.a[:, x])
        if len(c):
            top = c[0]; k = int(depth*(.45+n[x])); ys = np.arange(top, min(b.h-8, top+k)); ys = ys[b.a[ys, x]]
            b.c[ys, x] = R[ramp][np.where(ys < top+2, 5, np.where(ys < top+k-2, 4, 2))]
    return b
def snowpine(seed, w=80, h=144):
    b = Buf(w, h); cx = w/2; shadow_base(b, cx, h-7, 19, 5); b.rect(cx-4, h-34, 8, 28, 'wood', lambda x, y: .5-x*.05)
    for i in range(6, -1, -1):
        top, hw = 8+i*15, 10+i*4.2; t = b.y-top; n = vnoise(w, h, 4, seed+i); m = (t >= 0) & (t < 27) & (abs(b.x-cx+.5) < hw*(t/27)*(.86+.28*n)+1)
        b.put(m, tone('pine', np.clip(.6-(b.x-cx+hw)/(2*hw)*.4-t/27*.2+(n-.5)*.3, 0, .99))); cap = m & (t < 9+n*13-(b.x-cx)/hw*3); b.put(cap, tone('snow', np.clip(.86-(b.x-cx+hw)/(2*hw)*.42-t/27*.2+(n-.5)*.2, 0, .99)))
    return b
def crystal(seed, w=48, h=72):
    b = Buf(w, h); shadow_base(b, w/2, h-6, w*.42, 4)
    for x, hh, r, lean in ((w*.26, h*.5, 6, -5), (w*.76, h*.44, 6, 5), (w*.5, h*.86, 9, 1)):
        y0 = h-6; y1 = y0-hh; b.poly([(x-r, y0), (x-r+lean, y1+r*1.6), (x+lean, y1), (x+r+lean, y1+r*1.6), (x+r, y0)], 'ice', lambda X, Y: np.where(X-lean*(y0-Y)/hh < x-r*.2, .95, np.where(X-lean*(y0-Y)/hh < x+r*.4, .66, .4)), .06, seed)
    return b
def window(b, x, y, ramp='gold', w=8, h=14): b.rect(x-2, y-2, w+4, h+4, 'frost', .1, 0); b.rect(x, y, w, h, ramp, lambda X, Y: .97-Y*.02, .04); b.rect(x+w//2-1, y, 2, h, 'frost', .15, 0); b.rect(x, y+h//2, w, 1, 'frost', .15, 0)
def crenel(b, x, y, w, ramp='frost'):
    b.rect(x-3, y, w+6, 7, ramp, lambda X, Y: .8-Y*.05)
    for i in range(0, w+4, 12): b.rect(x-3+i, y-7, 7, 8, ramp, .7); b.rect(x-3+i, y-9, 7, 3, 'snow', .95, 0)
def spire(b, x, y, w, h, ramp='navy'): b.poly([(x+w/2, y-h), (x+w+5, y), (x-5, y)], ramp, lambda X, Y: shingles(X, Y, 8, 7)+.1-.3*(X > x+w*.55), .1); b.poly([(x+w/2, y-h), (x+w/2+5+h*.06, y-h*.55), (x+w/2-2, y-h*.42), (x+w/2-8-h*.05, y-h*.3)], 'snow', .9)
def banner(b, x, y, h=44):
    b.rect(x, y, 14, h, 'navy', lambda X, Y: .75-X*.03, .06); b.poly([(x, y+h), (x+14, y+h), (x+7, y+h-8)], 'frost', .3); b.rect(x-2, y-2, 18, 3, 'gold', .7, 0)
    for dx, dy in ((0, -5), (0, 5), (-4, 0), (4, 0), (0, 0), (-3, -3), (3, 3), (-3, 3), (3, -3)): b.rect(x+6+dx, y+h*.4+dy, 2, 2, 'snow', .97, 0)
def castle():
    b = Buf(304, 264); shadow_base(b, 152, 255, 148, 7); wall = lambda X, Y: bricks(X, Y, 18, 9)-.1*(X > 140)
    b.rect(92, 74, 120, 120, 'frost', bricks, .1); crenel(b, 92, 72, 120); spire(b, 128, 66, 48, 58); b.rect(128, 64, 48, 12, 'frost', .6)
    for X in (108, 148, 188): window(b, X, 96, 'gold')
    b.rect(30, 140, 244, 116, 'frost', wall, .1); crenel(b, 30, 138, 244)
    for X in (4, 244):
        b.rect(X, 92, 56, 164, 'frost', lambda x, y: bricks(x, y, 14, 9)+.1-x*.005, .1); crenel(b, X, 90, 56); spire(b, X+2, 84, 52, 62); window(b, X+24, 116, 'gold'); window(b, X+24, 170, 'ice')
    d = np.hypot(b.x-151.5, b.y-196); arch = ((d < 34) & (b.y < 196)) | ((abs(b.x-151.5) < 34) & (b.y >= 196) & (b.y < 256)); b.put(arch, R['frost'][4]); inner = ((d < 26) & (b.y < 196)) | ((abs(b.x-151.5) < 26) & (b.y >= 196) & (b.y < 256))
    b.put(inner, tone('void', np.clip(.9-(b.y-170)/110, 0, .99)))
    for i in range(5): b.rect(126, 226+i*6, 52, 5, 'frost', .6-i*.1, .05)
    for x in range(128, 178, 8): b.rect(x, 172, 2, 22, 'slate', .3, 0, mask=inner)
    banner(b, 82, 160); banner(b, 208, 160); return snowcap(b, 6, 3)
def academy():
    b = Buf(208, 224); shadow_base(b, 104, 216, 98, 6)
    b.rect(14, 124, 180, 92, 'navy', lambda x, y: bricks(x, y, 16, 8)+.12, .1); b.rect(14, 118, 180, 8, 'frost', .8); b.rect(14, 208, 180, 8, 'frost', .5)
    b.rect(66, 60, 76, 60, 'navy', lambda x, y: bricks(x, y, 14, 8)+.14, .1); b.rect(62, 58, 84, 6, 'frost', .85)
    b.blob(104, 58, 42, 38, 'ice', amp=.06, rough=0, seed=4, clip=b.y < 58); [b.rect(X, 24, 2, 34, 'navy', .4, 0, mask=b.a & (b.y < 58)) for X in (84, 103, 122)]
    b.poly([(104, 0), (112, 12), (104, 26), (96, 12)], 'ice', lambda X, Y: np.where(X < 104, .97, .6), 0)
    for X in (20, 52, 146, 178): b.rect(X, 126, 8, 84, 'frost', lambda x, y: .85-x*.07)
    for X in (32, 164): window(b, X, 146, 'ice', 12, 26)
    for X in (78, 100, 122): window(b, X, 78, 'ice', 8, 22)
    d = np.hypot(b.x-103.5, b.y-172); inner = ((d < 20) & (b.y < 172)) | ((abs(b.x-103.5) < 20) & (b.y >= 172) & (b.y < 216)); ring = ((d < 26) & (b.y < 172)) | ((abs(b.x-103.5) < 26) & (b.y >= 172) & (b.y < 216))
    b.put(ring, R['frost'][5]); b.put(inner, tone('ice', np.clip(.2+(b.y-150)/110, 0, .8))); b.rect(102, 154, 3, 62, 'navy', .2, 0)
    return snowcap(b, 6, 9)
def barracks():
    b = house('wood', 'navy', 7)
    for X in (32, 116):
        b.blob(X+6, 132, 9, 10, 'red', rough=0, amp=.04); b.blob(X+6, 132, 4, 4, 'gold', rough=0, amp=0, bias=.2)
    return snowcap(b, 13, 5)
def lodge(seed): return snowcap(house('cloth', 'roof', seed), 15, seed)
def dummy():
    b = Buf(40, 56); shadow_base(b, 20, 50, 12, 3); b.rect(18, 24, 4, 26, 'wood', .5); b.rect(5, 20, 30, 4, 'wood', .65); b.blob(20, 26, 9, 11, 'cloth', rough=.05); b.blob(20, 10, 7, 8, 'cloth', bias=.1, rough=.05); b.rect(12, 24, 16, 2, 'red', .5, 0); return b
def rack():
    b = Buf(64, 48); shadow_base(b, 32, 43, 28, 4); b.rect(4, 12, 4, 32, 'wood', .5); b.rect(56, 12, 4, 32, 'wood', .4); b.rect(4, 16, 56, 4, 'wood', .7); b.rect(4, 34, 56, 4, 'wood', .55)
    for i, X in enumerate((14, 26, 38, 50)): b.rect(X, 4+i % 2*3, 3, 34, 'slate' if i % 2 else 'wood', .8); b.poly([(X-2, 8+i % 2*3), (X+1, 0+i % 2*3), (X+5, 8+i % 2*3)], 'slate', .95, 0)
    return b
def cookpot():
    b = Buf(64, 60); shadow_base(b, 32, 54, 26, 4); [b.blob(X, 50, 6, 4, 'stone', seed=X) for X in (12, 24, 40, 52)]; b.blob(32, 46, 13, 7, 'autumn', bias=.25, rough=.3, seed=2); b.blob(32, 46, 7, 5, 'gold', bias=.35, rough=.3, seed=4)
    b.poly([(8, 52), (11, 52), (34, 6), (31, 6)], 'wood', .6); b.poly([(56, 52), (53, 52), (30, 6), (33, 6)], 'wood', .4); b.blob(32, 32, 14, 11, 'slate', rough=0, amp=.05); b.blob(32, 25, 13, 4, 'autumn', bias=.1, rough=0); return b
def bookshelf():
    b = Buf(64, 76); shadow_base(b, 32, 71, 29, 3); b.rect(2, 4, 60, 68, 'wood', .35); b.rect(0, 2, 64, 5, 'wood', .8); g = np.random.default_rng(5)
    for r in range(4):
        b.rect(5, 9+r*15, 54, 13, 'ink', .2, 0); X = 6
        while X < 55: w, h = int(g.integers(3, 6)), int(g.integers(8, 13)); b.rect(X, 22+r*15-h, w, h, ('red', 'navy', 'ice', 'gold', 'leaf')[int(g.integers(5))], .65, .05); X += w+(g.random() < .15)*3
        b.rect(3, 22+r*15, 58, 2, 'wood', .7)
    return b
def desk(): b = Buf(64, 48); shadow_base(b, 32, 43, 27, 4); [b.rect(X, 22, 5, 22, 'wood', .4) for X in (6, 53)]; b.rect(2, 14, 60, 10, 'wood', hplanks(5)); b.rect(12, 8, 16, 8, 'bone', .85, .04); b.rect(19, 8, 2, 8, 'bone', .4, 0); b.rect(44, 6, 5, 10, 'ice', .9, .05); b.rect(43, 4, 7, 2, 'slate', .6, 0); return b
def circle(): b = Buf(128, 80); d = np.hypot((b.x-63.5)/60, (b.y-40)/36); a = np.arctan2((b.y-40)/36, (b.x-63.5)/60); b.put((d < 1) & (d > .92) | (d < .62) & (d > .56), R['ice'][4]); b.put((d < .9) & (d > .64) & (np.abs(np.sin(a*4)) < .12), R['ice'][3]); b.put((d < .52) & (np.abs(np.sin(a*3)) < .1), R['ice'][5]); return b
def throne(): b = Buf(96, 132); shadow_base(b, 48, 126, 42, 5); [b.poly([(48+s*x-5, 100), (48+s*x-3, y+12), (48+s*x+s*4, y), (48+s*x+5, y+12), (48+s*x+6, 100)], 'ice', lambda X, Y: np.where(X < 48+s*x, .92, .55), .06) for s in (-1, 1) for x, y in ((34, 40), (24, 22), (12, 6))]; b.rect(20, 40, 56, 66, 'navy', lambda x, y: .6-x*.004); b.rect(12, 78, 72, 14, 'frost', .75); b.rect(12, 92, 72, 34, 'frost', bricks, .1); b.rect(30, 48, 36, 30, 'ice', .35); return b
def bars(): b = Buf(64, 72); [b.rect(X, 6, 4, 62, 'slate', lambda x, y: .75-x*.12) for X in range(4, 62, 10)]; [b.rect(0, Y, 64, 4, 'slate', .5) for Y in (4, 34, 64)]; return b
def bonepile(): b = Buf(48, 36); shadow_base(b, 24, 30, 20, 4); [b.rect(x, y, 14, 3, 'bone', t, .05) for x, y, t in ((5, 24, .6), (22, 27, .7), (28, 21, .5), (12, 19, .7))]; b.blob(24, 14, 7, 7, 'bone', rough=0); [b.rect(x, 13, 3, 3, 'ink', .1, 0) for x in (20, 26)]; return b
def icepillar(broken, seed): b = pillar(broken, seed); b.c = np.clip(b.c*np.array([.86, .98, 1.22]), 0, 255); return snowcap(b, 5, seed)
def icetorch():
    b = lamp(); m = (b.x >= 11) & (b.x < 21) & (b.y >= 9) & (b.y < 22); b.put(m, tone('ice', np.clip(.99-abs(b.x-16)*.03, 0, .99))); return b

# ---------- มอนสเตอร์ (หันซ้าย) ----------
def wolf():
    def fr(f):
        b = Buf(64, 64); k = (0, 1, 0, -1)[f]
        for x, s in ((18, k), (25, -k), (43, k), (49, -k)): b.rect(x+s, 44, 4, 15, 'frost', .4)
        b.poly([(50, 36), (62, 24+k), (60, 34+k), (52, 42)], 'frost', .7); b.blob(37, 38, 18, 10, 'frost', bias=.12, amp=.2, rough=.14, seed=2); b.blob(22, 37, 11, 12, 'snow', bias=-.12, rough=.2, seed=4); b.blob(37, 45, 13, 4, 'snow', bias=-.14, rough=.2)
        b.blob(15, 28+k, 9, 8, 'frost', bias=.16, rough=.06, seed=5); b.rect(3, 29+k, 10, 5, 'snow', lambda x, y: .75-y*.08); b.rect(2, 29+k, 3, 3, 'ink', .2, 0); b.rect(4, 34+k, 7, 2, 'bone', .95, 0)
        b.poly([(12, 23+k), (15, 13+k), (19, 22+k)], 'frost', .7); b.poly([(18, 23+k), (23, 14+k), (24, 25+k)], 'frost', .5); b.rect(11, 26+k, 3, 2, 'ice', .99, 0); return b
    return strip(64, fr)
def bear():
    def fr(f):
        b = Buf(64, 64); k = (0, 1, 1, 0)[f]
        for x in (15, 26, 42, 51): b.blob(x, 53, 6, 8, 'snow', bias=-.24, seed=x)
        b.a[61:] = False; b.blob(38, 35, 23, 18+k, 'snow', bias=-.06, amp=.14, rough=.1, seed=2); b.blob(24, 28, 12, 12, 'snow', bias=0, rough=.1, seed=8); b.blob(14, 31+k, 11, 10, 'snow', bias=.02, rough=.06, seed=3)
        for x in (10, 21): b.blob(x, 21+k, 3.5, 3.5, 'snow', bias=-.1, rough=0)
        b.blob(6, 35+k, 5, 4, 'snow', bias=.06, rough=0); b.rect(1, 32+k, 4, 3, 'ink', .1, 0); b.rect(9, 28+k, 2, 3, 'ink', .05, 0); b.rect(4, 38+k, 7, 2, 'red', .5, 0); [b.rect(x, 59, 2, 3, 'ink', .4, 0) for x in (11, 15, 19, 38, 42)]; return b
    return strip(64, fr)
def elk():
    def fr(f):
        b = Buf(64, 64); k = (0, 1, 0, -1)[f]
        for x, s in ((22, k), (28, -k), (45, k), (50, -k)): b.rect(x+s, 42, 3, 18, 'dirt', .35)
        b.blob(37, 37, 17, 9, 'dirt', bias=.06, rough=.1, seed=2); b.blob(53, 34, 3, 4, 'snow', rough=0); b.poly([(20, 40), (29, 34), (20, 18+k), (13, 22+k)], 'dirt', .6); b.blob(21, 34, 6, 9, 'snow', bias=-.1, rough=.2, seed=3); b.blob(13, 22+k, 8, 5, 'dirt', bias=.12, rough=0); b.rect(4, 22+k, 4, 3, 'ink', .4, 0); b.rect(12, 20+k, 2, 2, 'ink', .05, 0); b.rect(20, 17+k, 6, 3, 'dirt', .5)
        for x0, s in ((14, -1), (19, 1)):
            for i in range(7): b.rect(x0+s*i*(1 if i < 4 else .4), 16+k-i*2, 2, 3, 'bone', .8, 0)
            b.rect(x0+s*3-(3 if s < 0 else 0), 8+k, 5, 2, 'bone', .7, 0); b.rect(x0+s*4-(4 if s < 0 else 0), 3+k, 6, 2, 'bone', .9, 0)
        return b
    return strip(64, fr)
def bat():
    def fr(f):
        b = Buf(64, 64); w = (-10, -2, 8, -2)[f]; y = 28+(0, -2, -4, -2)[f]
        for s in (-1, 1): b.poly([(32, y-2), (32+s*13, y-9+w*.5), (32+s*29, y-3+w), (32+s*24, y+6+w*.7), (32+s*18, y+3+w*.5), (32+s*13, y+11+w*.3), (32+s*7, y+6), (32, y+10)], 'navy', lambda X, Y: .7-abs(X-32)*.013, .08)
        b.blob(32, y+3, 8, 10, 'frost', bias=.05, rough=.15); [b.poly([(32+s*7-2, y-3), (32+s*8, y-12), (32+s*2, y-6)], 'frost', .6) for s in (-1, 1)]; [b.rect(x, y-1, 3, 3, 'ice', .99, 0) for x in (27, 33)]; [b.rect(x, y+6, 1, 4, 'bone', .95, 0) for x in (29, 33)]; return b
    return strip(64, fr)
def guard():
    def fr(f):
        b = Buf(64, 64); k = (0, 1, 1, 0)[f]
        for x in (24, 34): b.rect(x, 44, 4, 15, 'bone', .55); b.rect(x-2, 57, 7, 4, 'slate', .4)
        b.poly([(19, 26+k), (44, 26+k), (41, 47), (22, 47)], 'navy', lambda X, Y: .72-(X-19)*.013, .08); [b.rect(24, 31+k+i*4, 15, 2, 'bone', .75-i*.1, 0) for i in range(3)]; b.rect(21, 45, 21, 3, 'wood', .5, 0)
        b.blob(20, 28+k, 6, 5, 'slate', bias=.1, rough=0); b.blob(43, 28+k, 6, 5, 'slate', rough=0); b.blob(31, 17+k, 9, 9, 'bone', rough=0, amp=.05); b.rect(26, 23+k, 9, 4, 'bone', .6, 0); [b.rect(x, 24+k, 1, 3, 'ink', .2, 0) for x in (28, 31, 34)]
        b.poly([(21, 14+k), (24, 6+k), (38, 6+k), (42, 14+k)], 'slate', .75); b.rect(30, 3+k, 3, 6, 'ice', .8, 0)
        for x in (25, 32): b.rect(x, 16+k, 5, 4, 'ink', .05, 0); b.rect(x+1, 17+k, 2, 2, 'ice', .99, 0)
        b.poly([(13, 38+k), (10, 40+k), (3, 8+k), (6, 5+k), (9, 8+k)], 'slate', lambda X, Y: np.where(X < 8, .9, .65), 0); b.rect(8, 37+k, 11, 3, 'gold', .6, 0); b.rect(12, 34+k, 6, 5, 'bone', .7, 0); b.blob(47, 40+k, 8, 11, 'navy', bias=.1, rough=0); b.blob(47, 40+k, 3, 4, 'ice', bias=.2, rough=0); return b
    return strip(64, fr)
def wraith():
    def fr(f):
        b = Buf(64, 64); y = (0, -2, -3, -1)[f]
        for i in range(7): b.blob(32+np.sin(i*.9+f*1.57)*i*.9, 32+y+i*4.4, 15-i*1.8, 7, 'ice', bias=-.14-i*.04, rough=.24, seed=i+f)
        b.blob(32, 22+y, 13, 15, 'ice', bias=-.02, rough=.08); b.blob(30, 24+y, 8, 9, 'void', rough=0, amp=0); [b.rect(x, 22+y, 3, 4, 'snow', .99, 0) for x in (25, 32)]
        for s in (-1, 1): b.poly([(32+s*10, 32+y), (32+s*24, 30+y*1.5), (32+s*27, 36+y*1.5), (32+s*13, 42+y)], 'ice', .5); [b.rect(32+s*25+j*2-2, 34+y*1.5, 1, 6, 'snow', .9, 0) for j in range(3)]
        for x, h in ((22, 9), (28, 13), (35, 13), (41, 9)): b.poly([(x-3, 13+y), (x, 13+y-h), (x+3, 13+y)], 'ice', .95, 0)
        return b
    return strip(64, fr)
def iceking():
    def fr(f):
        b = Buf(128, 128); k = (0, 1, 2, 1)[f]
        b.poly([(38, 48+k), (90, 48+k), (112, 121), (18, 121)], 'navy', lambda X, Y: .72-(X-20)/92*.4-.14*(((X*2+Y) % 23) < 3), .1, 3); b.poly([(54, 56+k), (74, 56+k), (82, 121), (46, 121)], 'frost', lambda X, Y: .8-(X-46)*.01, .1); b.rect(40, 80+k, 48, 5, 'gold', .65, .1); b.blob(64, 83+k, 6, 6, 'ice', bias=.25, rough=0)
        for s in (-1, 1):
            b.blob(64+s*31, 55+k, 17, 13, 'frost', bias=.1-s*.06, rough=.06, seed=s+3)
            for i, (dx, h) in enumerate(((22, 16), (31, 26), (41, 18))): b.poly([(64+s*dx-5, 50+k), (64+s*(dx+4), 50+k-h), (64+s*dx+5, 50+k)], 'ice', .9-i*.12, .04)
        b.blob(27, 78+k, 10, 20, 'navy', bias=.1, seed=8); b.blob(101, 78+k, 10, 20, 'navy', bias=-.05, seed=9); b.blob(24, 94+k, 8, 7, 'slate', bias=.1, rough=0); b.blob(104, 94+k, 8, 7, 'slate', rough=0)
        b.blob(64, 36+k, 16, 18, 'bone', rough=.03, amp=.06); b.poly([(52, 46+k), (76, 46+k), (71, 72+k), (64, 80+k), (57, 72+k)], 'snow', lambda X, Y: .9-(Y-46)*.012-.2*((X//3) % 2), .06)
        for x in (52, 67): b.rect(x, 33+k, 9, 7, 'ink', .05, 0); b.rect(x+3, 35+k, 4, 4, 'ice', .99, 0)
        b.rect(46, 20+k, 36, 7, 'gold', lambda x, y: .85-y*.06)
        for x, h in ((49, 11), (56, 15), (64, 20), (72, 15), (79, 11)): b.poly([(x-4, 21+k), (x, 21+k-h), (x+4, 21+k)], 'ice', lambda X, Y: np.where(X < x, .98, .7), 0)
        b.poly([(20, 92+k), (26, 90+k), (17, 14+k), (10, 4+k), (7, 16+k)], 'ice', lambda X, Y: np.where(X < 13+(Y-4)*.1, .97, .62), .05); b.rect(10, 88+k, 26, 5, 'gold', .7, .05); b.rect(21, 93+k, 5, 14, 'wood', .5); return b
    return strip(128, fr)

# ---------- ไอคอน ----------
cabbage = lambda b: b.blob(16, 18, 11, 10, 'leaf', bias=.12, rough=.12).blob(16, 17, 7, 7, 'lime', bias=.12, rough=.1).blob(16, 16, 3, 3, 'snow', bias=.1, rough=0)
meat = lambda b: b.poly([(20, 18), (27, 25), (25, 28), (17, 21)], 'bone', .85).blob(13, 14, 10, 9, 'red', bias=.12, rough=.06).blob(11, 12, 4, 3, 'red', bias=.35, rough=0)
pelt = lambda b: b.poly([(6, 4), (12, 7), (20, 7), (26, 4), (28, 10), (24, 14), (25, 22), (29, 27), (22, 28), (16, 25), (10, 28), (3, 27), (7, 22), (8, 14), (4, 10)], 'frost', lambda X, Y: .85-(X-4)*.014, .14).rect(15, 9, 2, 14, 'snow', .7, 0)
antler = lambda b: [b.poly(p, 'bone', .85, .05) for p in ([(9, 28), (13, 28), (15, 14), (12, 4), (10, 14)], [(12, 18), (14, 21), (22, 13), (24, 5), (20, 11)], [(13, 23), (14, 26), (24, 21), (28, 15), (22, 19)])] and b
shard = lambda b: b.poly([(8, 26), (10, 12), (15, 3), (20, 12), (19, 27)], 'ice', lambda X, Y: np.where(X < 14, .97, .6), .03).poly([(19, 27), (21, 18), (25, 13), (28, 20), (26, 27)], 'ice', lambda X, Y: np.where(X < 24, .9, .5), .03)
bone = lambda b: b.poly([(8, 21), (21, 8), (24, 11), (11, 24)], 'bone', .8, .05).blob(7, 21, 4, 3, 'bone', bias=.2, rough=0).blob(11, 25, 3, 4, 'bone', rough=0).blob(21, 7, 3, 4, 'bone', bias=.2, rough=0).blob(25, 11, 4, 3, 'bone', rough=0)
steel = lambda b: b.poly([(5, 10), (16, 5), (19, 14), (13, 26), (6, 22)], 'slate', lambda X, Y: .9-(X-5)*.03, .06).poly([(19, 9), (27, 12), (25, 26), (17, 24)], 'navy', .7, .08).rect(9, 12, 2, 2, 'gold', .8, 0)
roast = lambda b: b.rect(3, 15, 26, 2, 'wood', .7, 0).blob(10, 16, 6, 6, 'autumn', bias=.05, rough=.06).blob(21, 16, 6, 6, 'autumn', bias=.05, rough=.06).rect(7, 12, 4, 2, 'gold', .8, 0).rect(18, 12, 4, 2, 'gold', .8, 0)
stew = lambda b: b.blob(16, 18, 13, 10, 'wood', bias=.05, rough=0, clip=b.y > 15).blob(16, 15, 12, 5, 'autumn', bias=.1, rough=0).blob(12, 14, 3, 2, 'red', bias=.2, rough=0).blob(19, 15, 3, 2, 'lime', bias=.1, rough=0).rect(11, 4, 1, 5, 'snow', .8, 0).rect(18, 3, 1, 6, 'snow', .8, 0)
crown = lambda b: b.poly([(4, 25), (3, 9), (10, 16), (16, 4), (22, 16), (29, 9), (28, 25)], 'ice', lambda X, Y: .97-(X-3)*.014, .06).rect(4, 22, 25, 4, 'gold', .8, .05).blob(16, 21, 3, 3, 'red', bias=.2, rough=0)
heart = lambda b: b.poly([(16, 28), (4, 14), (6, 7), (12, 5), (16, 10), (20, 5), (26, 7), (28, 14)], 'ice', lambda X, Y: np.where(X+Y < 30, .95, np.where(X < 18, .7, .45)), .05).blob(16, 15, 4, 4, 'snow', bias=.3, rough=0)

# ---------- พื้นในอาคาร ----------
def indoor():
    """แถวละ 16: พื้นหิน 4x4 | พรมหรือพื้นน้ำแข็ง 4x4 | ผนัง 4x2 สองแบบ | ความมืดหลังผนัง 4x4"""
    b = Buf(512, 128); y, x = np.mgrid[0:128, 0:128]; n = fbm(128, 128, 77); row = y//32; sl = (y % 32 < 1) | ((x+row % 2*16) % 32 < 1); hi = (y % 32 == 1) | ((x+row % 2*16) % 32 == 1)
    fl = np.where(sl, .1, np.where(hi, .66, .34+n*.24+(((x+row % 2*16)//32*7+row*3) % 4-1.5)*.05)); b.c[:, :128] = tone('frost', np.clip(fl, 0, .99))
    ic = np.where((x+y) % 64 < 1, .9, np.where((x-y) % 64 < 1, .75, .3+n*.4)); b.c[:, 128:256] = tone('ice', np.clip(ic, 0, .99))
    for k, rp in enumerate(('frost', 'navy')):
        yy, xx = np.mgrid[0:64, 0:128]; t = bricks(xx, yy, 16, 8)+.08-(yy/64)*.22+.14*(yy < 5); t[yy > 59] = .05; b.c[k*64:k*64+64, 256:384] = tone(rp, np.clip(t+(vnoise(128, 64, 8, 5+k)-.5)*.2, 0, .99))
    b.c[:, 384:] = tone('void', np.clip(.15+n*.45, 0, .99)); b.a[:] = True; return b
class Hall(Map):
    """แผนที่ในอาคาร: ขุดห้องจากความมืด ผนังสูงสองช่องขึ้นเองด้านเหนือของพื้น"""
    def __init__(s, w, h, title, props, face=0): super().__init__(w, h, title, props, 'wintertime'); s.fl = np.zeros((h+2, w), bool); s.ice = s.fl.copy(); s.face = face
    def room(s, x0, y0, x1, y1, ice=False): (s.ice if ice else s.fl)[y0:y1+1, x0:x1+1] = True; s.fl[y0:y1+1, x0:x1+1] = True
    def save(s, path):
        super().save(path); t = json.load(open(path)); W, H = s.w, s.h; g, wl = np.zeros((H, W), int), np.zeros((H, W), int)
        for y in range(H):
            for x in range(W):
                if s.fl[y, x]: g[y, x] = G(x % 4+(4 if s.ice[y, x] else 0), y % 4); continue
                v = G(8+x % 4, 1+s.face*2) if s.fl[y+1, x] else G(8+x % 4, s.face*2) if s.fl[y+2, x] else G(12+x % 4, y % 4); g[y, x] = wl[y, x] = v
        for l in t['layers']:
            if l['type'] == 'tilelayer': l['data'] = {'ground': g, 'walls': wl}.get(l['name'], np.zeros((H, W), int)).ravel().tolist()
        t['tilesets'][0] = dict(firstgid=1, name='indoor', image='../images/indoor.png', imagewidth=512, imageheight=128, tilewidth=32, tileheight=32, columns=16, tilecount=64, margin=0, spacing=0)
        json.dump(t, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
def hallbg(wall, floor, glow, seed, pillars):
    """ฉากต่อสู้ในอาคาร: กำแพงอิฐ เสา พื้นหินเงา"""
    W, H = 400, 225; y, x = np.mgrid[0:H, 0:W]; hz = 138; n = vnoise(W, H, 16, seed); lit = sum(np.clip(1-np.hypot(x-p, (y-84)*1.1)/92, 0, 1) for p in pillars)
    img = tone(wall, np.clip(bricks(x, y, 28, 13)*.5+lit*.5+(n-.5)*.16-.1, 0, .99)).astype(float); d = np.clip((y-hz)/(H-hz), 0, 1); ln = (((x-W/2)/(1+d*2.2)) % 26 < 1) | (np.isin(y, [148, 161, 178, 200])); pool = np.clip(1-np.hypot((x-W/2)/220, (y-180)/56), 0, 1)
    fl = tone(floor, np.clip(np.where(ln, .1, .18+pool*.55+(n-.5)*.18), 0, .99)); img[y >= hz] = fl[y >= hz]; img[(y >= hz-6) & (y < hz)] = R[wall][1]; c = np.array(hexs(glow)[0])
    for p in pillars:
        s = 1 if p < W/2 else -1; q = p-s*34; m = (abs(x-q) < 11) & (y < hz+10); img[m] = tone(wall, np.clip(.75-(x-q+11)/22*.55+(n-.5)*.2, 0, .99))[m]; img[(abs(x-q) < 15) & (y > hz+2) & (y < hz+12)] = R[wall][4]
        img[(abs(x-p) < 2) & (y > 86) & (y < 104)] = R['wood'][2]; img += c*(.4*np.floor(np.clip(1-np.hypot(x-p, y-80)/58, 0, 1)**1.6*12)/12)[..., None]; img[np.hypot((x-p)/1., (y-80)/1.7) < 5] = np.clip(c*1.25, 0, 255)
    edge = np.minimum(x, W-1-x); n2 = vnoise(W, H, 8, seed+3); img[(edge < 6+n2*12) | (y < 6+n2*8) | (y > H-7-n2*9)] = R['ink'][0]
    return Image.fromarray(np.clip(img, 0, 255).astype('uint8')).quantize(56, dither=Image.Dither.NONE).convert('RGB').resize((800, 450), 0)

SOLID.update(castle=(9, 3), academy=(6, 3), barracks=(4, 2), lodge=(4, 2), snowpine=(1, 1), snowpine2=(1, 1), crystal=(1, 1), dummy=(1, 1), rack=(2, 1), cookpot=(2, 1), shelf=(2, 1), desk=(2, 1), circle=(0, 0), throne=(3, 2), bars=(2, 1), bones=(1, 1), ipillar=(1, 1), ibroken=(1, 1), icelamp=(1, 1), snowrock=(2, 1), snowbush=(1, 1))
wprops = dict(castle=castle(), academy=academy(), barracks=barracks(), lodge=lodge(4), snowpine=snowpine(3), snowpine2=snowpine(14, 68, 118), crystal=crystal(2), dummy=dummy(), rack=rack(), cookpot=cookpot(), shelf=bookshelf(), desk=desk(), circle=circle(), throne=throne(), bars=bars(), bones=bonepile(),
  ipillar=icepillar(False, 3), ibroken=icepillar(True, 8), icelamp=icetorch(), lamp=lamp(), gate=gate('frost', 'ice'), snowrock=snowcap(rock('frost', 5), 12, 2), snowbush=snowcap(bush('pine', 9), 11, 3), crate=snowcap(crate(), 5, 1), barrel=snowcap(barrel(), 5, 2), fence=snowcap(fence(), 4, 3), furnace=snowcap(furnace(), 5, 4), bench=workbench())
d = kingdom('wintertime', tileset('trail', 'snow', 'ice', 'frost', 51, ('ice', 'red')), wprops,
  dict(sila=person('red', 'beard', 'slate', 'slate'), oon=person('autumn', 'long', 'bone', 'red'), heman=person('wood', 'beard', 'gold', 'autumn'), hima=person('ice', 'beard', 'gold', 'snow'), prim=person('navy', 'long', 'ice', 'violet'), win=person('violet', 'long', 'gold', 'bone'), kong=person('navy', 'plain', 'gold', 'slate'), guardsman=person('navy', 'plain', 'red', 'slate')),
  dict(ice_slime=slime('ice'), elk=elk(), wolf=wolf(), bear=bear(), bat=bat(), guard=guard(), wraith=wraith(), king=iceking(), frost_node=orenode('ice', 6), shard_node=crystal(7, 40, 48)),
  icons([bag('leaf'), cabbage, meat, pelt, tusk, antler, shard, bone, steel, roast, stew, ore('ice'), sword('frost'), sword('ice'), armor('frost'), armor('snow'), charm('bone'), crown, heart, sword('snow')]), crops([('lime', 'round')]),
  dict(indoor=indoor().img(), snowfield=backdrop('24344c a8bccb', '8ea6b8 6d8799 4c6678 2c4152', 'snow', 'ffb45a', 21, 'pine', (92, 318)), crypt=hallbg('frost', 'frost', '6cc4e6', 5, (120, 280)), hall=hallbg('navy', 'ice', '8fdcf4', 9, (110, 290))))
E_ = {}
warm = lambda m, x, y, r=4.6: m.o('light', '', x, y, color='#ffb45a', radius=r, flicker=True)
cold = lambda m, x, y, r=3.: m.o('light', '', x, y, color='#7fd0f0', radius=float(r), flicker=True)
snow = dict(weather='snow', battleBg='snowfield.png')

# ---------- เมือง ----------
m = Map(46, 32, 'เมือง Wintertime', dict(ambient='#8093a8', haze='#dcebf5', levelCap=30, **snow), 'wintertime'); m.hi[:] = True
m.hi &= ~(lambda y, x: seg([(23, 9), (23, 27)], 1.7)(x, y) | (np.hypot((x-23)/7.5, (y-15.5)/3.6) < 1) | seg([(9, 15), (23, 15.5), (36, 15), (47, 15)], 1.35)(x, y) | seg([(9, 10), (9, 16)], 1.2)(x, y) | seg([(37, 9), (37, 15)], 1.2)(x, y) | seg([(12, 15), (11, 22)], 1.1)(x, y) | seg([(34, 15), (33, 22)], 1.1)(x, y) | (np.hypot((x-34)/4.6, (y-22.5)/2.2) < 1) | (np.hypot((x-37.5)/4.5, (y-10.8)/1.8) < 1))(*np.mgrid[0:33, 0:47])
m.area(m.wa, lambda x, y: np.hypot((x-17)/3.2, (y-26)/2.2) < 1)
m.put('castle', 23, 8); m.put('academy', 9, 9); m.put('barracks', 37, 8); m.put('gate', 23, 23); m.put('lodge', 5, 20); m.scatter(4, .1)
m.o('portal', '', 23, 9, to='wintertime:dungeon', spawn='gate'); m.o('portal', '', 9, 10, to='wintertime:academy', spawn='door'); m.o('portal', '', 45, 15, to='wintertime:hunt', spawn='west')
m.o('spawn', 'start', 23, 14); m.o('spawn', 'castle', 23, 11); m.o('spawn', 'academy', 9, 12); m.o('spawn', 'east', 43, 15); m.o('worldgate', '', 23, 23); cold(m, 23, 21, 4)
for x, y in ((19, 11), (27, 11), (15, 13), (31, 13), (20, 20), (27, 20), (5, 13), (41, 13), (30, 24)): m.put('lamp', x, y); warm(m, x, y-1)
for x, y in ((19, 5), (27, 5), (36, 7), (39, 7), (5, 19)): warm(m, x, y, 2.6)
cold(m, 6, 7, 2.6); cold(m, 12, 7, 2.6); cold(m, 9, 4, 3.4)
for x, y in ((4, 11), (14, 10)): m.put('crystal', x, y); cold(m, x, y, 2.6)
for x in (34, 36): m.put('dummy', x, 11)
m.put('rack', 41, 10); m.put('dummy', 40, 12)
m.o('npc', 'wintertime:sila', 38, 12); m.o('npc', 'wintertime:guard_a', 21, 9); m.o('npc', 'wintertime:guard_b', 25, 9); m.o('npc', 'wintertime:win', 26, 14)
m.put('furnace', 32, 20); m.o('station', 'forge', 32, 20, title='เตาตีเหล็ก'); warm(m, 32, 20, 3.6); m.put('bench', 35, 20); m.o('station', 'forge', 35, 20, title='โต๊ะช่างหนังและเกราะ'); m.o('npc', 'wintertime:heman', 34, 22); m.put('crate', 37, 21); m.put('barrel', 38, 21)
m.put('cookpot', 9, 21); m.o('station', 'kitchen', 9, 21, title='หม้อไฟกลางเมือง'); warm(m, 9, 21, 4.2); m.o('npc', 'wintertime:oon', 13, 20); m.put('barrel', 8, 20); m.put('crate', 7, 20)
for x in (6, 8, 10): m.o('plot', '', x, 25); m.dec[25, x] = G(11, 6)
for x in (4, 5, 7, 9, 11, 12): m.put('fence', x, 27)
m.o('sign', '', 12, 24, text='ดินไม่แข็งมีแค่ 3 แปลงนี้ ที่เหลือต้องออกไปล่าเอา'); m.o('sign', '', 42, 13, text='ทุ่งล่าสัตว์อยู่ทางตะวันออก หมาป่ามากันเป็นฝูง หมีอยู่ลึกเข้าไป'); m.o('sign', '', 20, 12, text='ใต้ปราสาทคือคุกเก่า ทหารที่ตายแล้วยังเดินยามอยู่ เลเวล 7 ขึ้นไปค่อยลง')
for x, y, n in ((15, 6, 'snowpine'), (31, 6, 'snowpine2'), (43, 8, 'snowpine'), (3, 16, 'snowpine2'), (28, 28, 'snowpine'), (40, 26, 'snowpine2'), (43, 21, 'snowpine'), (13, 28, 'snowpine2'), (36, 28, 'snowpine'), (20, 28, 'snowrock'), (30, 17, 'snowbush'), (16, 18, 'snowbush'), (40, 18, 'snowrock'), (17, 20, 'snowbush')): m.put(n, x, y)
border(m, ['snowpine', 'snowpine2'], 4, lambda x, y: x > 42 and 12 <= y <= 20)
m.save(d+'/maps/town.tmj')

# ---------- ทุ่งล่าสัตว์ ----------
m = Map(52, 36, 'ทุ่งล่าสัตว์เหมันต์', dict(ambient='#74879d', haze='#dcebf5', levelCap=15, **snow), 'wintertime'); m.hi[:] = True
m.hi &= ~(lambda y, x: seg([(-1, 18), (9, 18), (16, 14), (25, 15), (33, 11), (43, 10)], 1.25)(x, y) | seg([(16, 14), (15, 26), (24, 29)], 1.)(x, y) | seg([(33, 11), (37, 20), (43, 27)], 1.)(x, y))(*np.mgrid[0:37, 0:53])
m.area(m.wa, lambda x, y: seg([(24, -1), (28, 8), (28, 20), (32, 28), (30, 38)], 1.3)(x, y))
for y in range(12, 16): [m.bridge.__setitem__((y, x), True) for x in range(25, 32)]
for y in (27, 28): [m.bridge.__setitem__((y, x), True) for x in range(29, 35)]
m.scatter(8, .14); m.o('spawn', 'west', 2, 18); m.o('portal', '', 0, 18, to='wintertime:town', spawn='east')
for x, y in ((5, 16), (18, 12), (23, 17), (35, 9), (39, 22)): m.put('lamp', x, y); warm(m, x, y-1, 4.4)
for x, y, n, c in ((9, 13, 'ice_slime', 2), (11, 23, 'ice_slime', 2), (6, 26, 'ice_slime', 3), (8, 8, 'elk', 1), (14, 8, 'elk', 2), (19, 21, 'elk', 1), (21, 9, 'wolf', 2), (20, 26, 'wolf', 2), (25, 31, 'wolf', 3), (35, 15, 'wolf', 3), (41, 14, 'wolf', 3), (36, 29, 'wolf', 2), (45, 10, 'bear', 1), (44, 20, 'bear', 1), (45, 29, 'bear', 1), (37, 5, 'elk', 2), (12, 30, 'elk', 1)): m.o('monster', 'wintertime:'+n, x, y, count=c)
for x, y in ((12, 5), (22, 5), (34, 24), (47, 6), (47, 24), (8, 31), (39, 32)): m.o('gather', '', x, y, item='wintertime:frost_ore', minutes=8, verb='ขุด', image='frost_node.png'); cold(m, x, y, 1.6)
for x, y in ((4, 11), (18, 31), (40, 6), (33, 32)): m.o('gather', '', x, y, item='wintertime:ice_shard', minutes=6, verb='เก็บ', image='shard_node.png'); cold(m, x, y, 1.6)
m.o('sign', '', 26, 11, text='ข้ามสะพานไปคือถิ่นหมาป่าและหมีหิมะ เลเวล 5 ขึ้นไป หรือไปกันหลายคน')
for x, y, n in ((6, 5, 'snowpine'), (11, 11, 'snowpine2'), (17, 5, 'snowpine'), (4, 22, 'snowpine2'), (13, 17, 'snowpine'), (9, 28, 'snowpine2'), (22, 22, 'snowpine'), (17, 23, 'snowpine2'), (32, 6, 'snowpine'), (41, 17, 'snowpine2'), (36, 25, 'snowpine'), (48, 14, 'snowpine'), (48, 32, 'snowpine2'), (28, 33, 'snowpine2'), (43, 5, 'snowpine2'), (20, 31, 'snowpine'), (40, 29, 'snowpine'), (15, 11, 'snowrock'), (7, 20, 'snowrock'), (39, 12, 'snowrock'), (46, 17, 'snowrock'), (23, 26, 'snowbush'), (34, 18, 'snowbush'), (10, 20, 'snowbush'), (43, 24, 'bones'), (47, 11, 'bones')): m.put(n, x, y)
border(m, ['snowpine', 'snowpine2'], 9, lambda x, y: 15 <= y <= 23 and x < 2)
m.save(d+'/maps/hunt.tmj')

# ---------- สถาบันเวท ----------
m = Hall(20, 18, 'สถาบันเวทเหมันต์', dict(ambient='#7a8ba6', haze='#9fd4ee', battleBg='hall.png', levelCap=30), 1)
m.room(3, 4, 16, 14); m.room(8, 15, 11, 16); m.room(8, 7, 11, 16, True); m.put('circle', 9.5, 10)
for x in (4, 7, 12, 15): m.put('shelf', x, 4)
for x, y in ((5, 9), (14, 9), (5, 12), (14, 12)): m.put('desk', x, y)
for x, y in ((3, 7), (16, 7), (7, 14), (12, 14)): m.put('icelamp', x, y); cold(m, x, y-1, 3.6)
m.put('crystal', 9, 5); m.put('crystal', 10, 5); cold(m, 9, 5, 4); warm(m, 5, 11, 2.6); warm(m, 14, 11, 2.6); cold(m, 9, 9, 3)
m.o('spawn', 'door', 9, 14); m.o('portal', '', 9, 16, to='wintertime:town', spawn='academy'); m.o('portal', '', 10, 16, to='wintertime:town', spawn='academy')
m.o('npc', 'wintertime:hima', 9, 7); m.o('npc', 'wintertime:prim', 13, 10)
m.save(d+'/maps/academy.tmj')

# ---------- ดันเจี้ยนใต้ปราสาท ----------
m = Hall(44, 38, 'คุกใต้ปราสาท', dict(ambient='#5f6f86', haze='#7fb6d6', battleBg='crypt.png', levelCap=20))
for r in ((18, 30, 26, 35), (21, 24, 23, 30), (17, 19, 27, 24), (10, 20, 17, 22), (3, 17, 10, 25), (27, 20, 34, 22), (34, 17, 40, 25), (5, 11, 7, 17), (3, 5, 12, 11), (36, 11, 38, 17), (31, 5, 40, 11), (12, 7, 31, 9), (18, 5, 25, 12)): m.room(*r)
m.room(20, 7, 23, 10, True)
m.o('spawn', 'gate', 22, 32); m.o('portal', '', 22, 35, to='wintertime:town', spawn='castle'); m.o('spawn', 'throne', 21, 8); m.o('portal', '', 21, 5, to='wintertime:throne', spawn='south'); m.o('npc', 'wintertime:kong', 24, 32)
for x, y in ((19, 31), (25, 31), (18, 20), (26, 20), (4, 18), (9, 18), (35, 18), (39, 18), (4, 6), (11, 6), (32, 6), (39, 6), (19, 6), (24, 6)): m.put('icelamp', x, y); cold(m, x, y-1, 3.8)
for x, y in ((18, 33), (26, 33)): warm(m, x, y, 3.)
for x, y, n in ((5, 17, 'bars'), (37, 17, 'bars'), (7, 5, 'bars'), (35, 5, 'bars'), (10, 24, 'bones'), (34, 24, 'bones'), (3, 10, 'bones'), (40, 10, 'bones'), (17, 23, 'ibroken'), (27, 23, 'ipillar'), (18, 11, 'ipillar'), (25, 11, 'ibroken'), (18, 34, 'crate'), (26, 34, 'barrel'), (3, 24, 'crate'), (40, 24, 'barrel')): m.put(n, x, y)
for x, y, n, c in ((22, 26, 'bat', 1), (20, 21, 'bat', 2), (24, 22, 'guard', 1), (13, 21, 'bat', 2), (7, 20, 'guard', 2), (6, 23, 'guard', 1), (31, 21, 'bat', 3), (38, 20, 'guard', 2), (36, 23, 'guard', 1), (6, 13, 'wraith', 1), (6, 8, 'guard', 2), (9, 9, 'wraith', 1), (37, 13, 'wraith', 1), (37, 8, 'guard', 2), (33, 9, 'wraith', 1), (15, 8, 'guard', 3), (28, 8, 'wraith', 2)): m.o('monster', 'wintertime:'+n, x, y, count=c)
for x, y in ((9, 23), (39, 22), (4, 8), (40, 8), (12, 11)): m.o('gather', '', x, y, item='wintertime:frost_ore', minutes=8, verb='ขุด', image='frost_node.png'); cold(m, x, y, 1.6)
m.o('sign', '', 20, 11, text='หลังประตูนี้คือบัลลังก์ของราชาที่หนาวตายพร้อมทหารทั้งกอง อย่าไปคนเดียว')
m.save(d+'/maps/dungeon.tmj')

m = Hall(24, 22, 'บัลลังก์น้ำแข็ง', dict(ambient='#64789a', haze='#8fdcf4', battleBg='hall.png', levelCap=20), 1)
m.room(3, 4, 20, 15); m.room(9, 16, 14, 20); m.room(10, 6, 13, 20, True); m.put('throne', 11.5, 5); m.o('monster', 'wintertime:king', 12, 8)
for x, y, n in ((5, 6, 'ipillar'), (18, 6, 'ipillar'), (5, 10, 'ibroken'), (18, 10, 'ipillar'), (5, 14, 'ipillar'), (18, 14, 'ibroken'), (3, 5, 'crystal'), (20, 5, 'crystal'), (8, 4, 'crystal'), (15, 4, 'crystal'), (4, 12, 'bones'), (19, 12, 'bones')): m.put(n, x, y)
for x, y in ((8, 8), (15, 8), (8, 13), (15, 13), (9, 17), (14, 17)): m.put('icelamp', x, y); cold(m, x, y-1, 4)
cold(m, 11, 5, 5.4); m.o('spawn', 'south', 11, 17); m.o('portal', '', 11, 20, to='wintertime:dungeon', spawn='throne'); m.o('portal', '', 12, 20, to='wintertime:dungeon', spawn='throne')
m.save(d+'/maps/throne.tmj')

# ---------- ข้อมูล ----------
W_ = lambda v: 'wintertime:'+v
dump(d+'/kingdom.json', dict(id='wintertime', name='Wintertime', description='เมืองเหนือใต้หิมะ ดินปลูกมีน้อย ต้องล่าเพื่ออยู่ และเรียนเวทน้ำแข็งได้ที่นี่ที่เดียว', author='Pune', core=1, start='wintertime:town', color='#5fa2bf'))
dump(d+'/items/items.json', [
  I('cabbage_seed', 'เมล็ดผักกาดหิมะ', 0, 10, 1, 'seed', grows=W_('cabbage'), minutes=20, cropRow=0), I('cabbage', 'ผักกาดหิมะ', 1, 15, 1, 'material', description='ผักชนิดเดียวที่โตในดินเย็น'),
  I('meat', 'เนื้อสัตว์ป่า', 2, 8, 2, 'material', description='ย่างหรือต้มที่หม้อไฟกลางเมือง'), I('pelt', 'หนังหมาป่า', 3, 14, 3, 'material'), I('claw', 'กรงเล็บหมีหิมะ', 4, 24, 5, 'material'), I('antler', 'เขากวางหิมะ', 5, 18, 4, 'material'),
  I('ice_shard', 'ผลึกน้ำแข็ง', 6, 10, 2, 'material', description='เย็นเจี๊ยบ ไม่ละลายแม้อยู่ในมือ'), I('bone', 'กระดูกทหารเก่า', 7, 12, 4, 'material'), I('old_steel', 'เศษเหล็กกองทัพเก่า', 8, 26, 6, 'material'),
  I('roast', 'เนื้อย่าง', 9, 20, 3, 'potion', heal=75), I('stew', 'สตูว์ผักกาดหิมะ', 10, 40, 6, 'potion', heal=130), I('frost_ore', 'แร่เหมันต์', 11, 16, 3, 'material'),
  I('hunter_blade', 'มีดพรานเหนือ', 12, 90, 4, 'gear', slot='weapon', stats=dict(atk=11, spd=1)), I('frost_sword', 'ดาบเหมันต์', 13, 180, 8, 'gear', slot='weapon', stats=dict(atk=17, spd=2)),
  I('wolf_coat', 'เสื้อหนังหมาป่า', 14, 95, 4, 'gear', slot='armor', stats={'def': 7, 'hp': 30}), I('bear_plate', 'เกราะหมีหิมะ', 15, 160, 7, 'gear', slot='armor', stats={'def': 11, 'hp': 40}),
  I('fang_charm', 'เครื่องรางนักล่า', 16, 110, 5, 'gear', slot='charm', stats={'hp': 35, 'def': 2, 'spd': 3}), I('king_crown', 'มงกุฎราชันเหมันต์', 17, 260, 12, 'gear', slot='charm', stats={'hp': 70, 'atk': 7, 'def': 4, 'spd': 2}),
  I('king_heart', 'หัวใจน้ำแข็ง', 18, 180, 10, 'material', description='ยังเต้นอยู่ช้า ๆ เอาไปให้ช่างเหมตีเป็นดาบได้'), I('king_blade', 'ดาบราชันเหมันต์', 19, 265, 12, 'gear', slot='weapon', stats=dict(atk=23, spd=3))])
rec = lambda id, name, station, out, **inp: dict(id=W_(id), name=name, station=station, inputs={W_(k): v for k, v in inp.items()}, output=W_(out), count=1)
dump(d+'/recipes/recipes.json', [
  rec('cook_roast', 'ย่างเนื้อ', 'kitchen', 'roast', meat=2), rec('cook_stew', 'ต้มสตูว์', 'kitchen', 'stew', meat=2, cabbage=1),
  rec('make_blade', 'ตีมีดพรานเหนือ', 'forge', 'hunter_blade', pelt=2, ice_shard=4), rec('make_coat', 'เย็บเสื้อหนังหมาป่า', 'forge', 'wolf_coat', pelt=5), rec('make_charm', 'ร้อยเครื่องรางนักล่า', 'forge', 'fang_charm', antler=2, claw=2),
  rec('make_plate', 'ทำเกราะหมีหิมะ', 'forge', 'bear_plate', claw=3, pelt=3, frost_ore=2), rec('make_sword', 'ตีดาบเหมันต์', 'forge', 'frost_sword', frost_ore=5, old_steel=3, bone=2), rec('make_king', 'ตีดาบราชันเหมันต์', 'forge', 'king_blade', king_heart=1, old_steel=4)])
M = lambda id, name, level, hp, atk, df, spd, exp, gold, drops, frame=64, **k: dict(id=W_(id), name=name, level=level, hp=hp, atk=atk, **{'def': df}, spd=spd, exp=exp, gold=gold, sprite=id+'.png', frame=frame, drops=[dict(item=W_(i), chance=c) for i, c in drops], **k)
dump(d+'/monsters/monsters.json', [
  M('ice_slime', 'สไลม์น้ำแข็ง', 3, 48, 12, 3, 8, 28, 18, [('ice_shard', .7)], sound='sfx/creatures/slime-bounce'), M('elk', 'กวางหิมะ', 4, 62, 14, 4, 15, 36, 14, [('meat', 1), ('antler', .5)], sound='sfx/combat/quick-jab'),
  M('wolf', 'หมาป่าเหมันต์', 5, 62, 16, 5, 17, 45, 28, [('pelt', .65), ('meat', .5)], sound='sfx/combat/spin-attack'), M('bear', 'หมีหิมะ', 7, 165, 34, 10, 10, 70, 60, [('claw', .9), ('meat', 1), ('pelt', .4)], sound='sfx/combat/ground-slam', phases=[dict(below=.4, action='rage', text='หมีหิมะลุกขึ้นยืนสองขา มันโกรธแล้ว!')]),
  M('bat', 'ค้างคาวถ้ำแข็ง', 6, 68, 19, 4, 22, 54, 34, [('ice_shard', .5)], sound='sfx/creatures/bat-squeak'), M('guard', 'ทหารยามไร้วิญญาณ', 8, 104, 31, 12, 12, 76, 58, [('bone', .8), ('old_steel', .45)], sound='sfx/combat/iron-parry'),
  M('wraith', 'ภูตเยือกแข็ง', 9, 116, 40, 8, 18, 88, 70, [('ice_shard', .9), ('old_steel', .3)], sound='sfx/magic/ice-lance', fx='fx/astral/ghostwing'),
  M('king', 'ราชันเหมันต์', 13, 760, 84, 22, 16, 640, 600, [('king_heart', 1), ('king_crown', .4)], frame=128, boss=True, sound='sfx/magic/ice-lance', fx='fx/astral/glacial-spire', phases=[dict(below=.7, action='summon', monster=W_('guard'), text='ราชันเหมันต์ปลุกทหารเก่าขึ้นมา!'), dict(below=.35, action='rage', text='บัลลังก์แตกร้าว ราชันเหมันต์เดือดดาล!')])])
N = lambda id, name, sprite, lines, **k: dict(id=W_(id), name=name, sprite=sprite+'.png', lines=lines, **k)
dump(d+'/npcs/npcs.json', [
  N('sila', 'ผู้กองศิลา', 'sila', ['กองทหารเหนือไม่รอเสบียงจากใต้ อยากกินก็ออกไปล่า', 'หมาป่ามาเป็นฝูง ถ้ามีเวทน้ำแข็งจะเอาอยู่ง่ายขึ้นเยอะ']), N('oon', 'ป้าอุ่น', 'oon', ['ดินปลูกได้มีแค่สามแปลง เนื้อย่างเลยเป็นข้าวของที่นี่', 'หม้อไฟนั่นใช้ได้ทุกคนนะ'], shop=[W_('cabbage_seed'), W_('roast')]),
  N('heman', 'ช่างเหม', 'heman', ['เอาหนัง เล็บ แร่ มาให้ เดี๋ยวกลายเป็นเกราะเอง', 'ของดีของที่นี่ไม่มีขาย ต้องล่ามาทำ']), N('hima', 'อาจารย์หิมา', 'hima', ['เวทเยือกแข็งฟาดศัตรูทั้งแถวและตรึงไว้หนึ่งตา', 'แต่มันสูบพลังจนใช้สกิลอื่นไม่ได้สามรอบ คิดก่อนใช้']),
  N('prim', 'พริม นักเรียนเวท', 'prim', ['หนูใช้เวทเยือกแข็งไปแล้ว เหลือแต่ตีธรรมดากับป้องกันตั้งสามรอบ', 'บอสละลายแล้วจะต้านน้ำแข็งสามรอบ แช่ติดกันไม่ได้นะ']), N('win', 'ท่านหญิงวินทร์', 'win', ['ปราสาทนี้สร้างทับคุกเก่า บางคืนยังได้ยินเสียงเดินยามข้างล่าง']),
  N('kong', 'ก้อง ทหารยาม', 'kong', ['ทางซ้ายกับขวาวนไปเจอกันข้างบน อย่าเดินลึกถ้ายาหมด']), N('guard_a', 'ทหารประตูซ้าย', 'guardsman', ['ข้างหลังนี่คือทางลงคุก ระวังตัวด้วย']), N('guard_b', 'ทหารประตูขวา', 'guardsman', ['หนาวไหม เดี๋ยวก็ชิน'])])
Q = lambda id, name, desc, giver, steps, rewards, **k: dict(id=W_(id), name=name, description=desc, giver=W_(giver), **k, steps=steps, rewards=rewards)
S_ = lambda type, text=None, count=None, **k: dict(type=type, **{a: W_(v) for a, v in k.items()}, **({'count': count} if count else {}), **({'text': text} if text else {}))
dump(d+'/quests/quests.json', [
  Q('provisions', 'เสบียงของกองทหาร', 'ล่ากวางหรือหมาป่าในทุ่งตะวันออก แล้วเอาเนื้อมาย่างที่หม้อไฟ', 'oon', [S_('collect', item='meat', count=4), S_('craft', item='roast', count=2), S_('deliver', npc='sila', item='roast', count=2, text='กลิ่นนี้ป้าอุ่นแน่ ๆ คืนนี้กองทหารได้กินอิ่มแล้ว')], dict(exp=160, gold=120, items=[W_('roast'), W_('cabbage_seed'), W_('cabbage_seed')])),
  Q('cabbage', 'สวนเล็กในหิมะ', 'ปลูกผักกาดหิมะในแปลงข้างหม้อไฟ โตใน 20 นาที', 'oon', [S_('harvest', item='cabbage', count=2), S_('talk', npc='oon', text='หัวแน่นดี เอาไปต้มสตูว์กับเนื้อนะ ฟื้นแรงดีกว่าย่างเยอะ')], dict(exp=80, gold=60, items=[W_('stew')]), requires=W_('provisions')),
  Q('patrol', 'ฝูงหมาป่านอกกำแพง', 'หมาป่ามาเดินวนใกล้ประตูตะวันออก ลดจำนวนมันหน่อย', 'sila', [S_('kill', monster='wolf', count=6), S_('talk', npc='sila', text='ฝีมือใช้ได้ ชื่อเจ้าอยู่ในบัญชีกองทหารเหนือแล้ว')], dict(exp=120, gold=180, items=[W_('roast'), W_('roast')])),
  Q('coat', 'ล่าเพื่อสวม', 'เก็บหนังหมาป่า 5 ผืน แล้วทำเสื้อที่ลานช่าง', 'heman', [S_('collect', item='pelt', count=5), S_('craft', item='wolf_coat', count=1), S_('talk', npc='heman', text='ใส่เลยอย่าเก็บ ถ้าได้เล็บหมีเมื่อไรมาทำเกราะดีกว่านี้')], dict(exp=140, gold=80, items=[W_('frost_ore'), W_('frost_ore')])),
  Q('ice_class', '1. คาบแรกของเวทน้ำแข็ง', 'อาจารย์หิมาขอผลึกน้ำแข็งไว้ใช้สอน เก็บได้ในทุ่ง หรือจากสไลม์น้ำแข็ง', 'hima', [S_('deliver', npc='hima', item='ice_shard', count=5, text='ถือไว้โดยไม่สะดุ้งได้ แปลว่ามีแวว ต่อไปคือสอบภาคสนาม')], dict(exp=60, gold=60)),
  Q('ice_exam', '2. สอบเวทเยือกแข็ง', 'ผ่านแล้วจะได้เรียนสกิลเยือกแข็ง', 'hima', [S_('kill', monster='ice_slime', count=5), S_('kill', monster='bear', count=1), S_('talk', npc='hima', text='สอบผ่าน จำไว้ ใช้แล้วสกิลอื่นพักสามรอบ เลือกจังหวะให้ดี')], dict(exp=180, gold=100, skill='frost'), requires=W_('ice_class')),
  Q('dungeon', 'เสียงเดินยามใต้ปราสาท', 'ลงไปใต้ปราสาท แล้วปลดปล่อยทหารยามที่ตายไปแล้ว', 'win', [S_('visit', map='dungeon'), S_('kill', monster='guard', count=6), S_('talk', npc='win', text='เงียบลงแล้วจริง ๆ แต่ยังมีอีกคนที่ไม่ยอมหลับ')], dict(exp=180, gold=250, items=[W_('stew'), W_('stew')]), requires=W_('patrol')),
  Q('king', 'ราชาที่ไม่ยอมหลับ', 'ราชาองค์แรกของเมืองยังนั่งบนบัลลังก์น้ำแข็ง ชวนเพื่อนไปส่งท่าน', 'win', [S_('visit', map='throne'), S_('kill', monster='king', count=1), S_('talk', npc='win', text='หลับให้สบายเถิดท่านปู่ทวด... เมืองนี้เป็นหนี้พวกเจ้า')], dict(exp=180, gold=300, items=[W_('stew'), W_('stew'), W_('old_steel')]), requires=W_('dungeon'))])
open(d+'/CREDITS.md', 'w').write('# ที่มาของภาพ\n\nภาพทั้งหมดวาดด้วยสคริปต์ `art/winter.py` ของโปรเจกต์นี้ ส่วนเสียงและเอฟเฟกต์มาจากคลังกลาง `library/`\n')
