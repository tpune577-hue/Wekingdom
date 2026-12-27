"""Winter things drawn by code: snow on the finished things of the library, spruces, ice crystals, the snow field."""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
hx = lambda c: np.array([int(c[i:i + 2], 16) for i in (1, 3, 5)])
SNOW = [hx(c) for c in ('#9db4d9', '#bccde8', '#dbe7f6', '#f3f8ff')]
INK = hx('#1d2a3c')


def snowlib(src, dst):
    """a copy of the library whose upward faces carry snow. frac: how much of a slope is covered, counted from its top"""
    os.makedirs(dst, exist_ok=True)
    lib = json.load(open(os.path.join(src, 'library.json')))
    frac = dict(stall=.55, sacks=.35, crate_apples=.0, cart=.35, street_lamp=.9, crates=.8, barrel=1, rock_a=1, rock_b=1, signpost=1, bollard=1)
    for n, L in lib.items():
        a = np.array(Image.open(os.path.join(src, L['file'])).convert('RGBA')); f = np.array(Image.open(os.path.join(src, L['faces'])))
        c, h, w = f // 40, *a.shape[:2]
        rs = np.random.RandomState(len(n) * 7)
        if n in frac and frac[n] or n.startswith('bench') or n.startswith('bush'):
            k = frac.get(n, .8)
            top = c == 3
            if n.startswith(('rock', 'bush')):                                   # round things: what lies high in its column
                op = a[..., 3] > 0
                y0 = np.where(op.any(0), op.argmax(0), h)
                top = op & (np.arange(h)[:, None] < y0[None] + h * .34 + rs.randint(-2, 3, w)[None])
            lab, m = ndi.label(top)
            for i, s in enumerate(ndi.find_objects(lab)):
                q = lab[s] == i + 1
                if q.sum() < 6: continue
                H = q.shape[0]
                lim = np.array([q[:, x].argmax() for x in range(q.shape[1])]) + np.maximum(1, k * q.sum(0) + ndi.uniform_filter1d(rs.randint(-2, 3, q.shape[1]).astype(float), 3))
                on = q & (np.arange(H)[:, None] < lim[None])
                y = np.arange(H)[:, None] - np.array([q[:, x].argmax() for x in range(q.shape[1])])[None]
                t = np.where(y < 2, 3, 2) - (rs.rand(*q.shape) < .06)
                edge = on & ~np.roll(on, -1, 0)
                t = np.where(edge & (k < 1), 1, t)
                p = a[s]
                keep = p[..., :3].sum(-1) < 190                                    # outlines stay
                for z in range(4): p[on & ~keep & (t == z), :3] = SNOW[z]
        Image.fromarray(a).save(os.path.join(dst, L['file']))
        for e in ('faces', 'lit'):
            if L.get(e): Image.open(os.path.join(src, L[e])).save(os.path.join(dst, L[e]))
    json.dump(lib, open(os.path.join(dst, 'library.json'), 'w'))


GREEN = [hx(c) for c in ('#152f3a', '#1d4247', '#2b5a55', '#3f7664', '#5b9474')]


def spruce(hw=40, tiers=7, step=22, seed=1, snow=.55):
    """a spruce: tiers of drooping branches, each with snow on its back. Returns picture, faces, foot"""
    rs = np.random.RandomState(seed)
    H, W = tiers * step + hw // 2 + 34, 2 * hw + 12
    a, c, X = np.zeros((H, W, 4), np.uint8), np.full((H, W), 4, np.uint8), W // 2
    foot = H - 4
    for x in range(-4, 5):                                                       # trunk
        a[foot - 30:foot - (abs(x) > 2), X + x] = (*(hx('#6a4636') if x < -1 else hx('#4c3230') if x < 3 else hx('#38262b')), 255)
    a[foot - 30:foot, [X - 5, X + 4]] = (*hx('#23202c'), 255)
    xs = np.arange(W) - X
    for k in range(tiers):                                                       # from the ground up: an upper tier covers the lower
        base = foot - 14 - k * step
        r = max(7, hw * (1 - k / (tiers + .35)) ** .92 * rs.uniform(.93, 1.04))
        rise = step * 2.1 if k < tiers - 1 else step * 1.5
        jag, x = np.zeros(W), 0
        while x < W:                                                              # twigs: uneven teeth along the skirt
            n = rs.randint(4, 8); d = rs.uniform(3, 7)
            for j in range(n):
                if x + j < W: jag[x + j] = d * (1 - abs(2 * (j + .5) / n - 1))
            x += n
        u = xs / r
        low = base + .34 * r * np.sqrt(np.clip(1 - u * u, 0, 1)) + jag - 4 * np.abs(u)
        wob = ndi.gaussian_filter1d(rs.randn(W), 1.2) * 5
        for i in range(W):
            if abs(u[i]) >= 1: continue
            top = base - rise * (1 - abs(u[i])) ** 1.05 + 5
            y = np.arange(max(0, int(top)), min(foot - 2, int(low[i])))
            if not len(y): continue
            t = (y - top) / max(1, low[i] - top)
            lit = 2.4 - 1.7 * u[i] - 1.1 * t + ((i * 7 + k * 5) % 5 - 2) * .22 + (jag[i] > 4) * .5
            g = np.clip(np.round(lit), 0, 4).astype(int)
            col = np.array(GREEN)[g]
            sn = t < snow + wob[i] * .05 - .10 * u[i] ** 2
            tone = np.clip(np.round(2.75 - 1.25 * u[i] - .9 * (t > snow - .13) - .5 * (rs.rand(len(y)) < .08)), 0, 3).astype(int)
            col = np.where(sn[:, None], np.array(SNOW)[tone], col)
            a[y, i, :3], a[y, i, 3] = col, 255
            c[y, i] = np.where(sn, 3, 4)
            for d in (0, 1):                                                       # the shadow it throws on the tier below
                q = int(low[i]) + d
                if q < foot - 2 and a[q, i, 3]: a[q, i, :3] = GREEN[0] if d == 0 else GREEN[1]
    m = a[..., 3] > 0
    ring = ndi.binary_dilation(m) & ~m
    a[ring] = (*INK, 255); c[ring] = 4
    ys, xx = np.where(a[..., 3] > 0)
    s = np.s_[ys.min():ys.max() + 1, xx.min():xx.max() + 1]
    return a[s], c[s], (X - xx.min() + .5, foot - ys.min() - 1)


def crystal(h=62, n=5, seed=1):
    """shards of ice: a lit side, a dark side, a bright edge"""
    rs = np.random.RandomState(seed)
    W, H = int(h * 1.25), h + 14
    a, c = np.zeros((H, W, 4), np.uint8), np.full((H, W), 5, np.uint8)
    order = sorted(range(n), key=lambda i: -abs(i - (n - 1) / 2) * -1, reverse=True)
    for i in sorted(range(n), key=lambda i: -abs(i - (n - 1) / 2)) if False else order:
        p = (i - (n - 1) / 2) / max(1, (n - 1) / 2)
        L, w, tilt = h * (1 - .55 * abs(p) ** 1.1) * rs.uniform(.9, 1), rs.uniform(5, 7) * (1 - .25 * abs(p)) * h / 62, p * .62
        bx, by = W / 2 + p * W * .22, H - 5 - 4 * abs(p)
        yy, xx = np.mgrid[0:H, 0:W]
        dx, dy = np.sin(tilt), -np.cos(tilt)
        t = (xx - bx) * dx + (yy - by) * dy
        s = (xx - bx) * -dy + (yy - by) * dx
        ww = np.where(t > L - w * 1.7, w * (L - t) / (w * 1.7), w * (.72 + .28 * t / L))
        m = (t > -2) & (t < L) & (np.abs(s) < ww)
        o = ndi.binary_dilation(m) & ~m
        a[o] = (*hx('#23527f'), 255)
        for cut, col in ((9, '#8fdcf6'), (.35, '#5ab6e4'), (-.1, '#b9f0ff'), (-.62, '#7fd0f0')):
            pass
        q = s / np.maximum(ww, .1)
        col = np.where((q < -.3)[..., None], hx('#a8e8fb'), np.where((q < .25)[..., None], hx('#6cc6ee'), hx('#3d8fcb')))
        col = np.where((np.abs(q + .3) < .13)[..., None], hx('#eefcff'), col)
        a[m] = np.dstack([col, np.full((H, W), 255)])[m]
    for x in range(W):                                                           # a cushion of snow at the foot
        u = (x - W / 2) / (W * .46)
        if abs(u) < 1:
            y = int(H - 1 - 9 * np.sqrt(1 - u * u) + rs.randint(0, 2))
            a[y:H - 1, x] = (*SNOW[2], 255); a[y, x, :3] = SNOW[3]; a[H - 3:H - 1, x, :3] = SNOW[1]; c[y:H - 1, x] = 3
    ys, xx = np.where(a[..., 3] > 0)
    s = np.s_[ys.min():ys.max() + 1, xx.min():xx.max() + 1]
    return a[s], c[s]


def field(w=512, h=288, seed=5):
    """the snow field: quiet drifts, a few glints and little dents"""
    rs = np.random.RandomState(seed)
    P = [hx(c) for c in ('#b4c5e0', '#cbd8ec', '#d9e4f4', '#e4edf9', '#f6faff')]
    soft = lambda s, k: ndi.gaussian_filter(np.random.RandomState(seed + k).randn(h, w), (s * .34, s), mode='wrap') * s * 2.0
    f = soft(30, 1) + .4 * soft(10, 2)
    L = np.full((h, w), 2)
    L[f > .45], L[f < -.62] = 3, 1
    crest = (L == 3) & (np.roll(L, 1, 0) != 3)
    L[crest & (rs.rand(h, w) < .75)] = 4
    for _ in range(w * h // 900):
        u, v, n = rs.randint(3, w - 8), rs.randint(3, h - 3), rs.randint(2, 5)
        L[v, u:u + n] = max(0, L[v, u] - 1); L[v + 1, u + 1:u + n + 1] = min(4, L[v, u] + 2)
    for _ in range(w * h // 700):
        L[rs.randint(0, h), rs.randint(0, w)] = 4
    return np.array(P)[L].astype(np.uint8)


if __name__ == '__main__':
    o = Image.new('RGB', (1000, 460), (150, 170, 200)); x = 8
    for i, (hw, t, st) in enumerate(((42, 7, 22), (36, 7, 20), (30, 6, 18), (22, 5, 14))):
        a, c, f = spruce(hw, t, st, i + 1); im = Image.fromarray(a); o.paste(im, (x, 8), im); x += im.width + 8
    for i, h in enumerate((66, 48, 34)):
        a, c = crystal(h, 5 - (i == 2) * 2, i + 1); im = Image.fromarray(a); im = im.resize((im.width * 2, im.height * 2), 0); o.paste(im, (x, 8), im); x += im.width + 8
    o.paste(Image.fromarray(field()).crop((0, 0, 380, 200)), (8, 240))
    snowlib('../_kit/library', 'work/lib'); x = 400
    for n in ('street_lamp', 'stall', 'crates', 'bench_s', 'bench_e', 'barrel', 'rock_a', 'cart', 'bush', 'signpost', 'sacks'):
        im = Image.open('work/lib/%s.png' % n).convert('RGBA'); o.paste(im, (x % 1000, 240 + 100 * (x // 1000)), im); x += im.width + 6
    o.save('work/art.png')
