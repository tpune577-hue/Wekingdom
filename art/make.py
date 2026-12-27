"""วาดภาพและแผนที่ของอาณาจักรใน kingdoms/: python3 make.py"""
import json, os
from px import *
from PIL import Image
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'kingdoms')

# ---------------- tileset ----------------
# แถว 0-3: พื้นล่าง 4x4 | พื้นบน 4x4 (คอลัมน์ 4-7) | น้ำ 4x4 (8-11) | ลายพื้นหิน 4x4 (12-15)
# แถว 4: ขอบพื้นบน 16 แบบ, แถว 5: ขอบน้ำ 16 แบบ (เลข = บิตมุม NW1 NE2 SW4 SE8), แถว 6: ของตกแต่ง
def tileset(low, high, water, floor, seed, flower):
    b = Buf(512, 224); T = 128
    def block(ox, ramp, t): b.c[0:T, ox:ox+T] = tone(ramp, np.clip(t, 0, .99)); b.a[0:T, ox:ox+T] = True
    y, x = np.mgrid[0:T, 0:T]
    lo = .3+fbm(T, T, seed)*.55; hi = .22+fbm(T, T, seed+9)*.62
    g = np.random.default_rng(seed)
    for _ in range(95):  # กอหญ้าเป็นขีด 2 px
        X, Y, L = g.integers(0, T), g.integers(0, T), g.integers(3, 7)
        for k in range(L): hi[(Y-k) % T, X % T] = hi[(Y-k) % T, (X+1) % T] = .5+.09*k
    for _ in range(26):
        X, Y, r = g.integers(0, T), g.integers(0, T), g.integers(2, 4); dx = (x-X+64) % 128-64; dy = (y-Y+64) % 128-64; m = dx*dx+dy*dy*2 < r*r*1.6
        lo[m] = np.where(dy[m] < 0, .8, .5); lo[(dy == r) & (abs(dx) < r)] = .15
    wa = .3+.3*vnoise(T, T, 32, seed+4)+.18*(np.sin((y+4*np.sin(x/T*2*np.pi*2))/T*2*np.pi*8) > .86)
    row = y//16; xx = x+(row % 2)*16; fl = np.where((y % 16 < 1) | (xx % 32 < 1), .1, np.where((y % 16 == 1) | (xx % 32 == 1), .7, .42+(((xx//32) % 4*5+row*3) % 4-1.5)*.06+(vnoise(T, T, 8, seed+6)-.5)*.3))
    block(0, low, lo); block(128, high, hi); block(256, water, wa); block(384, floor, fl)
    def mask(bits, s, wob):
        y, x = np.mgrid[0:32, 0:32]; u, v = (x+.5)/32, (y+.5)/32; c = [(bits >> i) & 1 for i in range(4)]
        f = (c[0]*(1-u)+c[1]*u)*(1-v)+(c[2]*(1-u)+c[3]*u)*v; edge = 16*u*(1-u)*v*(1-v)
        return f+(vnoise(32, 32, 8, s+bits)-.5)*wob*np.clip(edge*1.4, 0, 1) > .5
    for r, tex, rim in ((4, hi, high), (5, wa, water)):
        for bits in range(1, 16):
            m = mask(bits, seed+r, .55); X, Y = bits*32, r*32; t = tex[:32, :32].copy()
            below = np.zeros_like(m); below[2:] = m[:-2] & ~m[2:]; below[:2] = False
            inner = np.ones_like(m); inner[2:] = m[:-2]; inner[:, 1:] &= m[:, :-1]
            cell = b.c[Y:Y+32, X:X+32]; a = b.a[Y:Y+32, X:X+32]
            cell[m] = tone(rim, np.clip(t, 0, .99))[m]; a |= m
            if r == 4: cell[below] = R[low][0]; a |= below          # เงาใต้ขอบหญ้า
            else: cell[m & ~inner] = R[low][1]                        # ตลิ่ง
    d = Buf(512, 32)
    for i in range(4):  # หญ้าสูง ดอกไม้
        for k in range(9): X = i*32+4+(k*11+i*5) % 25; H = 5+(k*7+i) % 7; Y = 14+(k*5) % 15; d.rect(X, Y-H, 2, H, high, lambda x, y: .85-y*.06, 0)
    for i in range(4, 8):
        for k in range(5): X = i*32+4+(k*13+i*3) % 24; Y = 9+(k*7+i) % 18; d.rect(X, Y, 1, 5, high, .7, 0); d.rect(X-1, Y-2, 3, 3, flower[i % 2], .92, 0); d.rect(X, Y-1, 1, 1, 'gold', .95, 0)
    for i in range(8, 11): d.blob(i*32+13, 20, 7+i % 3, 5, floor, seed=i); d.blob(i*32+23, 24, 4, 3, floor, seed=i+3)
    d.rect(11*32, 4, 32, 28, 'dirt', lambda x, y: np.where((y % 8 < 2), .1, np.where(y % 8 == 2, .62, .34)), .14)  # แปลงดิน
    for i in range(12, 16): # สะพานไม้
        d.rect(i*32, 0, 32, 32, 'wood', hplanks(8), .1, seed=i)
    b.c[192:224][d.a] = d.c[d.a]; b.a[192:224] |= d.a
    return b
G = lambda col, row: row*16+col+1

# ---------------- props ----------------
def shadow_base(b, cx, y, rx, ry=5): b.put(((b.x-cx)/rx)**2+((b.y-y)/ry)**2 < 1, R['ink'][1]); return b
def tree(ramp, seed, w=104, h=132, trunk='wood'):
    b = Buf(w, h); g = np.random.default_rng(seed); cx = w/2
    shadow_base(b, cx, h-7, 23, 6)
    b.poly([(cx-7, h-58), (cx+7, h-58), (cx+9, h-12), (cx+15, h-5), (cx-14, h-5), (cx-9, h-12)], trunk, lambda x, y: .62-(x-cx+9)/18*.5+((x*3+y//5) % 7 == 0)*-.12, .1, seed)
    bl = []
    for _ in range(26):
        a, r = g.random()*6.283, g.random()**.5; bl.append((cx+np.cos(a)*r*(w/2-17), 47+np.sin(a)*r*32, 13+g.random()*7))
    for i, (x, y, r) in enumerate(sorted(bl, key=lambda p: p[1], reverse=True)): b.blob(x, y, r, r*.84, ramp, bias=-.2+.26*(1-(y-15)/64)-.07*(x-cx)/40, amp=.2, rough=.3, seed=seed+i)
    return b
def pine(seed, w=76, h=140):
    b = Buf(w, h); cx = w/2; shadow_base(b, cx, h-7, 18, 5); b.rect(cx-4, h-34, 8, 28, 'wood', lambda x, y: .5-x*.05)
    for i in range(6, -1, -1):
        top, hw = 6+i*15, 10+i*4.1; t = b.y-top; n = vnoise(w, h, 4, seed+i)
        m = (t >= 0) & (t < 27) & (abs(b.x-cx+.5) < hw*(t/27)*(.86+.28*n)+1); b.put(m, tone('pine', np.clip(.72-(b.x-cx+hw)/(2*hw)*.42-t/27*.26+(n-.5)*.3, 0, .99)))
    return b
def house(wall, roof, seed):
    b = Buf(160, 160); shadow_base(b, 80, 153, 76, 6)
    b.rect(14, 84, 132, 68, wall, lambda x, y: .72-.34*(y < 9)-.12*(x > 96), .1, seed)
    for X in (14, 58, 98, 140): b.rect(X, 84, 6, 68, 'wood', lambda x, y: .55-x*.07)
    b.rect(14, 116, 132, 5, 'wood', lambda x, y: .6-y*.1); b.rect(14, 146, 132, 6, 'stone', bricks, .1)
    b.rect(68, 112, 26, 40, 'wood', planks(6), .08); b.rect(66, 109, 30, 4, 'wood', .75); b.rect(88, 131, 3, 3, 'gold', .8, 0)
    for X in (28, 112):
        b.rect(X-2, 96, 24, 20, 'wood', .22); b.rect(X, 98, 20, 16, 'gold', lambda x, y: .9-.02*abs(x-10)-y*.012, .05); b.rect(X+9, 98, 2, 16, 'wood', .3, 0); b.rect(X, 105, 20, 2, 'wood', .3, 0)
    b.poly([(24, 22), (136, 22), (158, 92), (2, 92)], roof, lambda x, y: shingles(x, y)-.12*((x-80)/80), .12, seed)
    b.poly([(24, 18), (136, 18), (139, 27), (21, 27)], roof, .82); b.rect(2, 90, 157, 4, 'wood', .2)
    b.rect(110, 4, 16, 32, 'stone', bricks, .1); b.rect(108, 2, 20, 5, 'stone', .75)
    return b
def lamp():
    b = Buf(32, 72); shadow_base(b, 16, 68, 8, 3); b.rect(14, 22, 4, 46, 'wood', lambda x, y: .6-x*.1); b.rect(11, 64, 10, 5, 'stone', .55)
    b.rect(9, 6, 14, 3, 'wood', .4); b.rect(10, 9, 12, 14, 'gold', lambda x, y: .99-abs(x-6)*.03, 0); b.rect(10, 9, 1, 14, 'ink', .3, 0); b.rect(21, 9, 1, 14, 'ink', .3, 0); b.rect(9, 22, 14, 2, 'wood', .4); b.rect(13, 3, 6, 3, 'wood', .55); return b
def gate(ramp, glow):
    b = Buf(128, 144); shadow_base(b, 64, 137, 60, 6); cx, cy = 63.5, 66; d = np.hypot(b.x-cx, (b.y-cy)*.95); ang = np.arctan2(b.y-cy, b.x-cx)
    inside = (d < 38) | ((abs(b.x-cx) < 38) & (b.y > cy) & (b.y < 134)); sw = .5+.24*np.sin(d/5-ang*2)+.2*(vnoise(128, 144, 8, 5)-.5)-.25*((b.y-cy)/70).clip(0, 1)
    b.put(inside, tone(glow, np.clip(sw, .1, .99)))
    ring = ((d >= 38) & (d < 56) & (b.y <= cy)) | ((abs(b.x-cx) >= 38) & (abs(b.x-cx) < 56) & (b.y > cy) & (b.y < 136))
    seg = np.where(b.y <= cy, np.floor(ang*8/np.pi)*1., np.floor(b.y/17)+20); edge = np.where(b.y <= cy, abs((ang*8/np.pi) % 1) < .09, b.y % 17 < 1)
    b.put(ring, tone(ramp, np.clip(np.where(edge, .1, .52+(seg*7 % 3-1)*.07-(b.x-cx)/56*.16-(b.y-cy)/90*.14)+(vnoise(128, 144, 4, 9)-.5)*.24, 0, .99)))
    b.put(ring & (d < 40) & (b.y <= cy), R[glow][3]); b.rect(4, 128, 26, 10, ramp, .5); b.rect(98, 128, 26, 10, ramp, .42)
    for X in (16, 111): b.rect(X-2, 88, 4, 12, glow, .95, 0)
    b.rect(60, 14, 8, 8, glow, .98, 0); return b
def crate(): b = Buf(32, 36); b.rect(3, 6, 26, 28, 'wood', hplanks(7)); b.rect(3, 6, 3, 28, 'wood', .7); b.rect(26, 6, 3, 28, 'wood', .3); b.rect(3, 4, 26, 3, 'wood', .85); return b
def barrel(): b = Buf(32, 40); shadow_base(b, 16, 36, 12, 3); b.blob(16, 22, 12, 17, 'wood', amp=.08, rough=0, seed=4); b.rect(5, 13, 22, 2, 'stone', .4, 0); b.rect(5, 29, 22, 2, 'stone', .4, 0); b.blob(16, 8, 9, 4, 'wood', bias=.2, rough=0); return b
def fence():
    b = Buf(32, 32); b.rect(0, 10, 32, 4, 'wood', .62); b.rect(0, 20, 32, 4, 'wood', .5)
    for X in (3, 21): b.rect(X, 4, 6, 26, 'wood', lambda x, y: .66-x*.07); b.rect(X, 3, 6, 2, 'wood', .9)
    return b
def bush(ramp, seed):
    b = Buf(48, 40); shadow_base(b, 24, 35, 19, 4)
    for i, (x, y, r) in enumerate(((13, 25, 10), (35, 25, 10), (24, 26, 12), (24, 16, 12))): b.blob(x, y, r, r*.85, ramp, bias=(26-y)*.012, rough=.3, amp=.2, seed=seed+i)
    return b
def rock(ramp, seed, w=64, h=48):
    b = Buf(w, h); shadow_base(b, w/2, h-6, w*.44, 5); b.blob(w*.42, h*.55, w*.36, h*.4, ramp, rough=.16, seed=seed); b.blob(w*.72, h*.68, w*.22, h*.24, ramp, bias=-.06, rough=.16, seed=seed+2); b.blob(w*.3, h*.3, w*.14, 4, 'moss', bias=.1, rough=.4, seed=seed+4, clip=b.a.copy()); return b
def pillar(broken, seed):
    h = 96 if not broken else 62; b = Buf(40, h); shadow_base(b, 20, h-5, 18, 4)
    b.rect(8, 10, 24, h-18, 'slate', lambda x, y: .74-x/24*.5-.3*(y % 22 == 0), .16, seed); b.rect(4, h-16, 32, 11, 'slate', lambda x, y: .7-y*.04-x*.008)
    if broken: b.a[:18] &= vnoise(40, h, 8, seed)[:18] > .55-(b.y[:18]-4)*.02
    else: b.rect(4, 2, 32, 10, 'slate', lambda x, y: .8-y*.04-x*.008)
    b.blob(12, h*.6, 7, 12, 'moss', rough=.5, seed=seed, clip=b.a.copy()); return b
def well():
    b = Buf(64, 72); shadow_base(b, 32, 66, 28, 5); b.rect(8, 42, 48, 24, 'stone', bricks, .12); b.blob(32, 42, 24, 9, 'stone', bias=.18, rough=0); b.blob(32, 43, 18, 6, 'ink', rough=0, amp=0)
    for X in (11, 49): b.rect(X, 12, 4, 32, 'wood', .55)
    b.poly([(32, 0), (62, 18), (2, 18)], 'roof', lambda x, y: shingles(x, y, 8, 6)); return b
def tent():
    b = Buf(96, 84); shadow_base(b, 48, 78, 44, 5); b.poly([(48, 4), (92, 78), (4, 78)], 'cloth', lambda x, y: .74-.3*(x > 48)-.16*((x-y//3) % 22 < 2), .1); b.poly([(48, 26), (62, 78), (36, 78)], 'ink', .3); b.rect(46, 0, 4, 10, 'wood', .7); return b

def furnace():
    b = Buf(64, 88); shadow_base(b, 32, 82, 29, 5); b.rect(38, 4, 14, 34, 'stone', bricks, .12); b.rect(36, 2, 18, 5, 'slate', .7); b.blob(32, 52, 27, 30, 'stone', rough=.05, amp=.05)
    m = b.a & (b.y > 22) & (b.x < 60); b.put(m & ((b.y % 9 == 0) | ((b.x+(b.y//9 % 2)*7) % 14 == 0)) & (b.y > 34), R['stone'][1]); b.rect(6, 72, 52, 11, 'stone', bricks, .1)
    b.blob(30, 60, 12, 13, 'ink', rough=0, amp=0); b.blob(30, 65, 9, 8, 'autumn', bias=.3, rough=.2, seed=3); b.blob(30, 67, 5, 5, 'gold', bias=.4, rough=.2, seed=5); return b
def workbench():
    b = Buf(64, 52); shadow_base(b, 32, 47, 28, 4)
    for X in (6, 52): b.rect(X, 22, 6, 25, 'wood', .4)
    b.rect(8, 34, 48, 3, 'wood', .35); b.rect(2, 16, 60, 8, 'wood', hplanks(8)); b.rect(2, 14, 60, 3, 'wood', .85)
    b.rect(10, 7, 4, 8, 'wood', .7).rect(6, 4, 12, 5, 'slate', .75); b.rect(36, 9, 16, 5, 'slate', .6); b.rect(32, 9, 6, 3, 'slate', .8); b.rect(24, 11, 7, 3, 'autumn', .9, 0); return b
def orenode(r, seed):
    b = Buf(48, 44); shadow_base(b, 24, 38, 20, 4); b.blob(21, 25, 17, 15, 'slate', rough=.16, seed=seed); b.blob(35, 30, 9, 9, 'slate', bias=-.06, rough=.16, seed=seed+2)
    for x, y in ((13, 21), (24, 16), (22, 29), (35, 28)): b.poly([(x-4, y), (x, y-5), (x+4, y-1), (x+1, y+4)], r, lambda X, Y: np.where(X > x, .62, .96), 0)
    return b

# ---------------- ตัวละคร 32x48: แถว ลง ซ้าย ขวา ขึ้น / คอลัมน์ ยืน ก้าว ยืน ก้าว ----------------
def person(cloth, kind='hood', trim='gold', hair='wood'):
    S = Buf(128, 192)
    def fr(d, f):
        b = Buf(32, 48); step = (0, 1, 0, -1)[f]; bob = 1 if step else 0; Y = bob
        for sx, k in ((11, step), (18, -step)): b.rect(sx+(0 if d in 'du' else k*2), 40-(1 if k > 0 else 0), 4, 5, 'wood', .3, 0)
        w = 10 if d in 'du' else 8.5
        b.poly([(16-w*.62, 22+Y), (16+w*.62-1, 22+Y), (16+w, 40), (16-w, 40)], cloth, lambda x, y: .74-(x-16+w)/(2*w)*.42-.16*(y > 37)-.12*(abs(x-16-step) < 1)*(d != 'u'), .07, 3)
        if d in 'du': b.rect(6, 25+Y+max(step, 0), 4, 9, cloth, .62, 0); b.rect(22, 25+Y+max(-step, 0), 4, 9, cloth, .34, 0)
        else: b.rect(14+step*2, 25+Y, 4, 10, cloth, .66, 0)
        b.rect(10, 23+Y, 12, 2, trim, .62, 0)
        if kind == 'hood':
            b.blob(16, 14+Y, 10.5, 11, cloth, bias=.04, amp=.05, rough=0)
            if d == 'd': b.blob(16, 16+Y, 7, 7, 'ink', rough=0, amp=0, bias=-.3); [b.rect(x, 15+Y, 2, 3, 'gold', .97, 0) for x in (12, 18)]
            elif d == 'l': b.blob(11.5, 16+Y, 5, 7, 'ink', rough=0, amp=0, bias=-.3); b.rect(9, 15+Y, 2, 3, 'gold', .97, 0)
            b.rect(15, 2+Y, 3, 3, cloth, .8, 0)
        else:
            b.blob(16, 14+Y, 8, 9, hair if d == 'u' else 'skin', amp=.03, rough=0, bias=.12)
            if d == 'd': [b.rect(x, 14+Y, 2, 2, 'ink', .1, 0) for x in (12, 18)]
            elif d == 'l': b.rect(10, 14+Y, 2, 2, 'ink', .1, 0)
            if kind == 'beard' and d != 'u': b.blob(16 if d == 'd' else 13, 21+Y, 6, 5, 'bone', amp=.05, rough=.1, clip=b.y > 17+Y)
            if kind == 'straw': b.blob(16, 9+Y, 13, 4, 'gold', bias=-.05, rough=0, amp=.1); b.blob(16, 6+Y, 7, 5, 'gold', bias=.02, rough=0, amp=.1); b.rect(9, 8+Y, 14, 2, 'red', .5, 0)
            else: b.blob(16, 8+Y, 9, 6, hair, rough=.1, amp=.1, bias=.05)
            if kind == 'long' and d != 'u': [b.rect(x, 9+Y, 3, 14, hair, .5) for x in ((7, 22) if d == 'd' else (18, 21))]
        if d == 'd' and kind == 'hood': b.rect(23, 32+Y, 5, 6, 'gold', .95, 0); b.rect(24, 30+Y, 3, 2, 'ink', .5, 0)
        return b.outline()
    for r, d in enumerate('dlru'):
        for f in range(4): S.paste(fr('l', f).flip() if d == 'r' else fr(d, f), f*32, r*48)
    return S

# ---------------- มอนสเตอร์ 4 เฟรม ----------------
def strip(n, fn): S = Buf(n*4, n); [S.paste(fn(f).outline(), f*n, 0) for f in range(4)]; return S
def slime(ramp):
    def fr(f):
        b = Buf(64, 64); q = (0, 2, 3, 2)[f]; cy = 47+q/2; rx, ry = 19+q*.7, 15-q; b.blob(32, cy, rx, ry, ramp, bias=.02, amp=.06, rough=.04)
        b.a[60:] = False; b.blob(32, cy+5, rx*.72, ry*.45, ramp, bias=.16, rough=0, amp=.04)
        for x in (25, 36): b.rect(x, cy-3, 4, 6, 'ink', .05, 0); b.rect(x, cy-3, 2, 2, 'bone', .95, 0)
        b.rect(20, cy-ry+5, 6, 2, ramp, .97, 0); b.rect(18, cy-ry+7, 2, 3, ramp, .97, 0); b.blob(41, cy-ry+7, 2.5, 2, ramp, bias=.3, rough=0); return b
    return strip(64, fr)
def wisp():
    def fr(f):
        b = Buf(64, 64); y = 28+(0, -2, -3, -1)[f]
        for i in range(6): b.blob(32+np.sin(i*1.1+f*1.57)*i*.9, y+8+i*4.6, 11-i*1.7, 6, 'teal', bias=-.08-i*.05, rough=.2, seed=i+f)
        b.blob(32, y, 14, 13, 'teal', bias=.12, rough=.08); b.blob(32, y+1, 9, 8, 'bone', bias=.1, rough=0, amp=.03)
        for x in (27, 34): b.rect(x, y-1, 3, 5, 'ink', .05, 0)
        return b
    return strip(64, fr)
def boar():
    def fr(f):
        b = Buf(64, 64); k = (0, 1, 0, -1)[f]
        for x in (17, 25, 39, 46): b.rect(x, 48, 5, 11, 'wood', .22)
        b.blob(33, 40+k*.5, 21, 14, 'dirt', amp=.16, rough=.12, seed=2); b.blob(17, 43+k, 11, 10, 'dirt', bias=.06, rough=.08, seed=3); b.blob(8, 47+k, 5, 4, 'skin', bias=-.1, rough=0)
        for i in range(8): b.rect(20+i*4, 26+abs(i-3)//2, 3, 6, 'ink', .7)
        b.rect(14, 39+k, 3, 3, 'gold', .9, 0); b.rect(10, 50+k, 2, 5, 'bone', .9, 0); b.rect(15, 50+k, 2, 5, 'bone', .9, 0); b.poly([(20, 32+k), (27, 26+k), (28, 36+k)], 'wood', .4); return b
    return strip(64, fr)
def warden():
    def fr(f):
        b = Buf(128, 128); k = (0, 1, 2, 1)[f]
        for x in (38, 72): b.blob(x+9, 108, 14, 16, 'slate', bias=-.08, seed=x)
        b.a[121:] = False
        b.blob(64, 72+k, 37, 36, 'slate', amp=.2, rough=.12, seed=1); b.blob(25, 76+k*2, 14, 25, 'slate', bias=.03, rough=.14, seed=2); b.blob(103, 76+k*2, 14, 25, 'slate', bias=-.12, rough=.14, seed=3); b.blob(23, 102+k*2, 13, 11, 'slate', bias=.06, seed=4); b.blob(105, 102+k*2, 13, 11, 'slate', bias=-.08, seed=5)
        b.blob(64, 34+k, 22, 19, 'slate', bias=.04, rough=.1, seed=6)
        for x, y, r in ((44, 48, 15), (82, 47, 14), (26, 56, 9), (64, 17, 12), (58, 90, 13)): b.blob(x, y+k, r, r*.5, 'moss', bias=.08, rough=.5, seed=x)
        for s in (-1, 1):
            for i in range(5): b.blob(64+s*(17+i*4.4), 24+k-i*4.6, 4.3-i*.5, 5, 'bone', bias=.04-i*.01, rough=.05)
            b.blob(64+s*(33), 13+k, 6, 2.6, 'bone', rough=0)
        b.rect(48, 31+k, 32, 9, 'ink', .05, 0); [b.rect(x, 33+k, 6, 5, 'teal', .97, 0) for x in (52, 70)]
        b.blob(64, 74+k, 9, 10, 'teal', bias=.2, rough=0, amp=.05); [b.rect(x, y+k, 2, 10, 'teal', .7, 0) for x, y in ((50, 66), (76, 80), (46, 82), (80, 62))]; return b
    return strip(128, fr)

# ---------------- ไอคอน 32x32 / พืช ----------------
def icons(fns): S = Buf(256, 32*((len(fns)+7)//8)); [S.paste(f(Buf(32, 32)).outline(), i % 8*32, i//8*32) for i, f in enumerate(fns)]; return S
bag = lambda r: lambda b: b.blob(16, 19, 9, 9, 'cloth', rough=.05).rect(11, 9, 10, 3, 'wood', .6, 0).blob(16, 20, 4, 4, r, bias=.2, rough=0)
fruit = lambda r: lambda b: b.blob(16, 18, 10, 9, r, rough=.04, amp=.08).rect(15, 6, 3, 5, 'wood', .6, 0).blob(21, 9, 5, 3, 'leaf', bias=.2, rough=0)
gel = lambda r: lambda b: b.blob(16, 19, 10, 8, r, bias=.08, rough=.1).rect(11, 14, 5, 2, r, .97, 0)
sword = lambda r: lambda b: b.poly([(23, 3), (28, 4), (28, 8), (13, 23), (9, 19)], r, lambda x, y: np.where(x+y > 31, .5, .85), .04).poly([(6, 17), (15, 26), (12, 28), (4, 20)], 'gold', .6).poly([(8, 22), (10, 24), (5, 29), (3, 27)], 'wood', .6)
armor = lambda r: lambda b: b.poly([(6, 6), (12, 5), (20, 5), (26, 6), (28, 14), (24, 15), (24, 28), (8, 28), (8, 15), (4, 14)], r, lambda x, y: .8-(x-4)/24*.45, .1).rect(8, 21, 16, 3, 'wood', .5, 0).rect(14, 21, 4, 3, 'gold', .8, 0)
charm = lambda r: lambda b: b.put((abs(np.hypot(b.x-15.5, b.y-11)-8) < 1.2), R['gold'][3]).blob(16, 21, 6, 7, r, bias=.2, rough=0)
potion = lambda r: lambda b: b.blob(16, 20, 9, 9, r, bias=.05, rough=0, amp=.05).rect(13, 6, 6, 7, 'slate', .7, 0).rect(12, 4, 8, 3, 'wood', .7, 0).rect(11, 15, 3, 4, 'bone', .95, 0)
herb = lambda r: lambda b: b.rect(15, 14, 2, 14, 'leaf', .7, 0).blob(10, 19, 6, 3, 'leaf', bias=.1).blob(22, 17, 6, 3, 'leaf', bias=0).blob(16, 9, 6, 6, r, bias=.2, rough=.2)
ore = lambda r: lambda b: b.blob(16, 21, 12, 8, 'slate', rough=.1).poly([(10, 20), (13, 7), (17, 20)], r, lambda x, y: np.where(x > 13, .55, .95), 0).poly([(16, 21), (21, 10), (25, 21)], r, lambda x, y: np.where(x > 21, .45, .85), 0)
wheat = lambda b: [b.rect(10+i*5, 9+abs(i-1)*2, 2, 19, 'gold', .5, 0).blob(11+i*5, 9+abs(i-1)*2, 3, 6, 'gold', bias=.1, rough=.1) for i in range(3)] and b.rect(9, 21, 14, 3, 'red', .6, 0)
tusk = lambda b: b.poly([(7, 26), (11, 14), (24, 5), (18, 18), (13, 27)], 'bone', lambda x, y: .95-(x-7)*.02-(y > 18)*.2, .05)
ingot = lambda r: lambda b: b.poly([(9, 11), (25, 11), (29, 23), (3, 23)], r, lambda x, y: np.where(y < 15, .92, .5-(x-4)*.008), .05).rect(12, 13, 8, 1, r, .99, 0)
sprout = lambda b: [b.rect(8+i*6, 12+i % 2*3, 2, 16-i % 2*3, 'bone', .85, 0).blob(9+i*6, 10+i % 2*3, 4, 3, 'gold', bias=.2, rough=0) for i in range(3)] and b
idcard = lambda r: lambda b: b.rect(3, 7, 26, 19, r, lambda x, y: .8-x*.012-y*.012, .05).rect(6, 11, 8, 10, 'ink', .5, 0).blob(10, 15, 3, 3, 'gold', rough=0).rect(7, 18, 6, 3, 'gold', .6, 0).rect(17, 12, 9, 2, r, .1, 0).rect(17, 16, 7, 2, r, .1, 0).rect(17, 20, 9, 2, r, .1, 0)
core = lambda b: b.blob(16, 16, 11, 11, 'slate', rough=.12).blob(16, 16, 6, 6, 'teal', bias=.3, rough=0)
def crops(rows):
    S = Buf(128, 32*len(rows))
    for r, (ramp, kind) in enumerate(rows):
        for s in range(4):
            b = Buf(32, 32)
            for X in (5, 10, 16, 22, 27) if kind == 'sprout' else (8, 17, 25):
                if kind == 'sprout':
                    h = (3, 8, 13, 18)[s]-X % 3; b.rect(X-1, 28-h, 2, h, 'bone', .85, 0); b.blob(X+1, 27-h, 1.5+s*.6, 1.4+s*.5, ramp, bias=.2, rough=0); continue
                h = (3, 8, 14, 17)[s]; b.rect(X-1, 28-h, 2, h, 'leaf', .7, 0)
                if s: b.blob(X-3, 27-h*.6, 3+s*.5, 2, 'leaf', bias=.1, rough=0); b.blob(X+3, 28-h*.4, 3+s*.5, 2, 'leaf', rough=0)
                if s == 3: b.blob(X, 28-h, 3.4, 6 if kind == 'ear' else 4, ramp, bias=.18, rough=0)
            S.paste(b.outline(), s*32, r*32)
    return S

# ---------------- ฉากต่อสู้ 800x450: ระนาบซ้อน หมอกตามระยะ แล้วบีบสี ----------------
def backdrop(sky, planes, ground, glow, seed, trees, lampx):
    W, H = 400, 225; y, x = np.mgrid[0:H, 0:W]; c0, c1 = hexs(sky); hz = 138
    n = vnoise(W, H, 32, seed); t = np.clip(y/hz+(n-.5)*.16, 0, 1); t = np.floor(t*9)/9; img = c0*(1-t[..., None])+c1*t[..., None]
    sun = np.hypot((x-lampx[0]), (y-88)*1.25); img += np.array(hexs(glow)[0])*(.4*np.floor(np.clip(1-sun*(1+(n-.5)*.7)/165, 0, 1)*11)/11)[..., None]
    g = np.random.default_rng(seed)
    for i, col in enumerate(hexs(planes)):
        base = 104+i*11; prof = base-10*np.interp(np.arange(W), np.arange(0, W+40, 20), g.random(W//20+2)) ; m = y > prof[None, :]
        for _ in range(9+i*3):
            X, s = g.integers(-10, W+10), .5+i*.28; hh = (38+g.random()*34)*s; by = base+4
            if trees == 'pine':
                k = (y-(by-hh))/hh; m |= (k > 0) & (k < 1) & (abs(x-X) < (k*hh*.24)*(.55+.45*((k*6) % 1))+.6)
            else:
                m |= (abs(x-X) < 1.6*s) & (y > by-hh*.6) & (y < by)
                for q in range(5): m |= np.hypot(x-X-(g.random()-.5)*20*s, (y-by+hh*.7+(g.random()-.5)*11*s)*1.2) < 8.5*s
        img[m] = col
    gr = R[ground]; d = np.clip((y-hz)/(H-hz), 0, 1); lit = np.clip(1-np.hypot((x-W/2)/210, (y-178)/52), 0, 1)
    tt = .12+lit*.56+(fbm(W, H, seed+5)-.5)*.34-.06*d; m = y >= hz+3*vnoise(W, H, 16, seed+8)-2; img[m] = gr[np.clip((tt*6).astype(int), 0, 5)][m]
    for lx in lampx:  # เสาตะเกียง
        by = 150; img[(abs(x-lx) < 1.2) & (y > by-44) & (y < by+3)] = R['wood'][1]
        rr = np.clip(1-np.hypot(x-lx, y-by+46)*(1+(vnoise(W, H, 8, seed+9)-.5)*.5)/50, 0, 1); img += hexs(glow)[0]*(.42*np.floor(rr**1.8*12)/12)[..., None]; img[(abs(x-lx) < 3) & (abs(y-by+46) < 4)] = hexs('ffe9a8')[0]
    ink = R['ink'][1]; n2 = vnoise(W, H, 8, seed+3); edge = np.minimum(x, W-1-x); fr = (edge < (10+n2*26)*np.clip(1.15-y/150, 0, 1)) | (y < 8+n2*13+np.clip(28-edge*.35, 0, 28)); img[fr] = ink
    img[(y > H-9-n2*15-np.clip(22-edge*.3, 0, 22))] = ink
    for k in range(9):
        X, L = int(g.random()*W), 14+g.random()*40; s = X+2*np.sin(y/9+k); img[(abs(x-s) < .9) & (y < L)] = ink
    img = np.clip(img, 0, 255).astype('uint8'); q = Image.fromarray(img).quantize(56, dither=Image.Dither.NONE).convert('RGB'); return q.resize((800, 450), 0)

# ---------------- แผนที่ Tiled ----------------
class Map:
    def __init__(s, w, h, title, props, ts, base='low'):
        s.w, s.h, s.ts = w, h, ts; s.hi = np.zeros((h+1, w+1), bool); s.wa = s.hi.copy(); s.floor = np.zeros((h, w), bool); s.bridge = s.floor.copy(); s.dec = np.zeros((h, w), int); s.obj = []; s.n = 1
        s.props = dict(title=title, **props); s.pr = {}; s.used = set()
    def area(s, a, fn): y, x = np.mgrid[0:s.h+1, 0:s.w+1]; a[fn(x, y)] = True
    def put(s, name, x, y, flip=False):
        """x,y = ช่องกึ่งกลางฐาน"""
        i = PROPS.index(name); im = PIMG[name]; gid = 300+i; s.obj.append(dict(id=s.n, name='', type='', gid=gid | (0x80000000 if flip else 0), x=int(x*32+16-im.w/2), y=int(y*32+32), width=im.w, height=im.h, rotation=0, visible=True)); s.n += 1
        s.used.add((int(x), int(y)))
    def o(s, type, name, x, y, **p):
        s.obj.append(dict(id=s.n, name=name, type=type, x=x*32, y=y*32, width=32, height=32, rotation=0, visible=True, properties=[dict(name=k, type='bool' if isinstance(v, bool) else 'int' if isinstance(v, int) else 'float' if isinstance(v, float) else 'string', value=v) for k, v in p.items()])); s.n += 1; s.used.add((x, y))
    def scatter(s, seed, dens, free=lambda x, y: True):
        g = np.random.default_rng(seed)
        for y in range(s.h):
            for x in range(s.w):
                if s.hi[y:y+2, x:x+2].all() and not s.wa[y:y+2, x:x+2].any() and g.random() < dens and free(x, y): s.dec[y, x] = G(int(g.integers(0, 8)) if g.random() < .85 else int(g.integers(8, 11)), 6)
                elif not s.hi[y:y+2, x:x+2].any() and not s.floor[y, x] and g.random() < .05: s.dec[y, x] = G(int(g.integers(8, 11)), 6)
    def save(s, path):
        W, H = s.w, s.h; bits = lambda a, x, y: int(a[y, x])+2*int(a[y, x+1])+4*int(a[y+1, x])+8*int(a[y+1, x+1]); L = {k: np.zeros((H, W), int) for k in ('ground', 'detail', 'walls')}
        for y in range(H):
            for x in range(W):
                L['ground'][y, x] = G(12+x % 4, y % 4) if s.floor[y, x] else G(x % 4, y % 4)
                b = bits(s.hi, x, y)
                if b == 15 and not s.floor[y, x]: L['ground'][y, x] = G(4+x % 4, y % 4); b = 0
                if b and not s.floor[y, x]: L['detail'][y, x] = G(b, 4)
                if s.dec[y, x]: L['detail'][y, x] = s.dec[y, x]
                w = bits(s.wa, x, y)
                if w and not s.bridge[y, x]: L['walls'][y, x] = G(8+x % 4, y % 4) if w == 15 else G(w, 5)
                if s.bridge[y, x] and w: L['detail'][y, x] = G(12+x % 4, 6)
        layers = [dict(id=i+1, name=k, type='tilelayer', width=W, height=H, x=0, y=0, opacity=1, visible=True, data=v.ravel().tolist()) for i, (k, v) in enumerate(L.items())]
        layers.append(dict(id=4, name='objects', type='objectgroup', draworder='topdown', x=0, y=0, opacity=1, visible=True, objects=s.obj))
        P = lambda d: [dict(name=k, type='int' if isinstance(v, int) else 'float' if isinstance(v, float) else 'string', value=v) for k, v in d.items()]
        json.dump(dict(type='map', version='1.10', tiledversion='1.11.0', orientation='orthogonal', renderorder='right-down', infinite=False, width=W, height=H, tilewidth=32, tileheight=32, nextlayerid=5, nextobjectid=s.n, properties=P(s.props), layers=layers,
          tilesets=[dict(firstgid=1, name='ground', image='../images/tileset.png', imagewidth=512, imageheight=224, tilewidth=32, tileheight=32, columns=16, tilecount=112, margin=0, spacing=0),
                    dict(firstgid=300, name='props', columns=0, tilecount=len(PROPS), tilewidth=160, tileheight=160, margin=0, spacing=0, grid=dict(orientation='orthogonal', width=1, height=1),
                         tiles=[dict(id=i, image=f'../images/props/{n}.png', imagewidth=PIMG[n].w, imageheight=PIMG[n].h, properties=P(dict(solidW=SOLID[n][0], solidH=SOLID[n][1]))) for i, n in enumerate(PROPS)])]), open(path, 'w'), ensure_ascii=False, separators=(',', ':'))

SOLID = dict(oak=(1, 1), oak2=(1, 1), autumn=(1, 1), pine=(1, 1), pine2=(1, 1), house=(4, 2), lamp=(1, 1), gate=(0, 0), crate=(1, 1), barrel=(1, 1), fence=(1, 1), bush=(1, 1), rock=(2, 1), pillar=(1, 1), broken=(1, 1), well=(2, 1), furnace=(2, 1), bench=(2, 1), tent=(3, 1))
def dump(p, obj): os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w').write(json.dumps(obj, ensure_ascii=False, indent=2)+'\n')
def border(m, names, seed, gaps=lambda x, y: False):
    g = np.random.default_rng(seed)
    for y in range(-1, m.h+2, 1):
        for x in range(-1, m.w+1):
            e = min(x, m.w-1-x, y-1, m.h-y)
            if e <= 0 and (x+y) % 2 == 0 and not gaps(x, y): m.put(names[int(g.integers(len(names)))], x, min(y, m.h+1), bool(g.random() < .5))
def fill_edges(m, open_cells):
    """ช่องขอบแผนที่กันเดินออก: ใช้ชั้น walls เป็นพุ่มมืด ๆ ไม่ได้ จึงวาง prop ทึบทุกช่องที่เหลือ"""
    return
import sys
for _f in sys.argv[1:] or ['worlds.py', 'winter.py']: exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), _f)).read())  # python3 make.py winter.py = เฉพาะ Wintertime
