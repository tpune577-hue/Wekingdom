"""เครื่องมือวาด pixel art แบบโปรแกรม: รูปทรง + แสงจากมุมซ้ายบน + สีเป็นขั้นตาม ramp"""
import numpy as np
from PIL import Image

def hexs(s): return np.array([[int(c[i:i+2], 16) for i in (0, 2, 4)] for c in s.split()], float)
R = dict(
  grass=hexs('23291c 2f3823 3d482b 4d5a34 63703f 7d874d'), moss=hexs('1d2620 28352b 354638 465a45 5c7154 7b8c66'),
  dirt=hexs('2f261d 40342a 544434 6a5642 826b50 9a8262'), stone=hexs('23251f 33352d 47493e 5e6052 7a7a67 9a9880'),
  slate=hexs('1f2626 2c3636 3c4847 505e5a 6b7970 8d9886'), wood=hexs('241a13 38281c 4f3926 6a4d32 876540 a68352'),
  roof=hexs('2b1a17 42261f 5e3528 7c4a33 98613f b37d50'), leaf=hexs('1a2117 27311e 394526 505d30 6d7a3d 8f9850'),
  autumn=hexs('2b1c14 45291a 6a3e22 91592b b57a37 d19c4c'), pine=hexs('141d1b 1e2b27 2b3d35 3c5345 537057 71906a'),
  water=hexs('16272a 1d3639 27494b 356163 4c7f7b 75a397'), cloth=hexs('3a2f28 574639 786250 9a8067 b99f80 d6c19d'),
  ink=hexs('0f110e 171a15 20241c 2b3025 383e30 474e3c'), red=hexs('2e1614 4a201b 6f2f24 96452f b9643e d88a54'),
  blue=hexs('16202b 21303f 304659 446178 618399 88a7b3'), gold=hexs('3b2712 5f3f1a 8b6024 b98832 dcb04a f6dc84'),
  violet=hexs('1f1a2b 302741 473a5c 62527a 82709a a896b8'), teal=hexs('12282a 1b3f3f 28605b 3d877a 62b09a a0d9bb'),
  skin=hexs('4a2c20 6e4430 94614a b98062 d6a180 ecc4a2'), lime=hexs('26331a 3b4f22 587430 7d9a40 a6bf57 d5e08a'),
  bone=hexs('4b4536 6b634d 8e8568 b1a785 d0c7a2 ebe4c4'))
INK = np.array([16, 18, 15.])
rng = np.random.default_rng(7)

def vnoise(w, h, cell, seed, tile=True):
    """value noise ต่อเนื่อง (ปูซ้ำได้) เป็นบล็อก 2px เพื่อให้ลายเป็นกลุ่ม ไม่ใช่จุดเดี่ยว"""
    g = np.random.default_rng(seed); gw, gh = max(1, w // cell), max(1, h // cell); a = g.random((gh, gw))
    y, x = np.mgrid[0:h, 0:w]; x = (x // 2 * 2) / cell; y = (y // 2 * 2) / cell
    xi, yi = x.astype(int), y.astype(int); fx, fy = x - xi, y - yi; fx = fx*fx*(3-2*fx); fy = fy*fy*(3-2*fy)
    A = lambda i, j: a[j % gh, i % gw]
    return (A(xi, yi)*(1-fx)+A(xi+1, yi)*fx)*(1-fy) + (A(xi, yi+1)*(1-fx)+A(xi+1, yi+1)*fx)*fy
def fbm(w, h, seed): return vnoise(w, h, 32, seed)*.5 + vnoise(w, h, 16, seed+1)*.3 + vnoise(w, h, 8, seed+2)*.2
def tone(ramp, t):
    r = R[ramp]; return r[np.clip((t*len(r)).astype(int), 0, len(r)-1)]

class Buf:
    def __init__(s, w, h): s.w, s.h = w, h; s.c = np.zeros((h, w, 3)); s.a = np.zeros((h, w), bool); s.y, s.x = np.mgrid[0:h, 0:w]
    def put(s, m, col): m = m & True; s.c[m] = col[m] if getattr(col, 'ndim', 1) == 3 else col; s.a |= m; return s
    def blob(s, cx, cy, rx, ry, ramp, bias=0., amp=.16, rough=.12, seed=0, light=(-.5, -.68, .54), clip=None):
        n = vnoise(s.w, s.h, 6, seed+11); dx, dy = (s.x-cx+.5)/rx, (s.y-cy+.5)/ry; d = np.sqrt(dx*dx+dy*dy)*(1+(n-.5)*rough*2)
        m = d < 1
        if clip is not None: m &= clip
        z = np.sqrt(np.clip(1-d*d, 0, 1)); l = dx*light[0]+dy*light[1]+z*light[2]
        return s.put(m, tone(ramp, np.clip(.42+l*.45+bias+(vnoise(s.w, s.h, 4, seed+5)-.5)*amp*2, 0, .99)))
    def rect(s, x, y, w, h, ramp, t, amp=.12, seed=0, mask=None):
        m = (s.x >= x) & (s.x < x+w) & (s.y >= y) & (s.y < y+h)
        if mask is not None: m &= mask
        t = t(s.x-x, s.y-y) if callable(t) else np.full((s.h, s.w), float(t))
        return s.put(m, tone(ramp, np.clip(t+(vnoise(s.w, s.h, 4, seed+3)-.5)*amp*2, 0, .99)))
    def poly(s, pts, ramp, t, amp=.1, seed=0):
        from PIL import ImageDraw
        im = Image.new('1', (s.w, s.h)); ImageDraw.Draw(im).polygon([tuple(p) for p in pts], fill=1); m = np.array(im)
        tt = t(s.x, s.y) if callable(t) else np.full((s.h, s.w), float(t))
        return s.put(m, tone(ramp, np.clip(tt+(vnoise(s.w, s.h, 4, seed+3)-.5)*amp*2, 0, .99)))
    def outline(s, col=INK):
        a = s.a; p = np.pad(a, 1); o = (p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]) & ~a
        return s.put(o, col)
    def paste(s, b, x, y):
        for sy in range(b.h):
            for_y = y+sy
            if 0 <= for_y < s.h:
                x0, x1 = max(0, x), min(s.w, x+b.w); m = b.a[sy, x0-x:x1-x]
                s.c[for_y, x0:x1][m] = b.c[sy, x0-x:x1-x][m]; s.a[for_y, x0:x1] |= m
        return s
    def flip(s): b = Buf(s.w, s.h); b.c = s.c[:, ::-1].copy(); b.a = s.a[:, ::-1].copy(); return b
    def img(s): return Image.fromarray(np.dstack([s.c, s.a*255.]).round().astype('uint8'), 'RGBA')
    def save(s, p): s.img().save(p, optimize=True)
planks = lambda w=8: (lambda x, y: np.where(x % w == 0, .12, .5+((x//w*7) % 3-1)*.08))
hplanks = lambda w=8: (lambda x, y: np.where(y % w == 0, .1, np.where(y % w == 1, .66, .48+((y//w*5) % 3-1)*.07)))
def bricks(x, y, bw=16, bh=8):
    row = y//bh; xx = x+(row % 2)*(bw//2); return np.where((y % bh == 0) | (xx % bw == 0), .14, np.where((y % bh == 1), .72, .5+(((xx//bw)*5+row*3) % 4-1.5)*.07))
def shingles(x, y, w=10, h=8):
    row = y//h; xx = x+(row % 2)*(w//2); return np.where(y % h >= h-2, .12, np.where(xx % w == 0, .22, .62-.06*(y % h)/2+(((xx//w)*3+row*5) % 3-1)*.08))
