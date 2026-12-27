"""เงาบนถนนดินออกมาเป็นเทากลางเหมือนยางมะตอย ปรับเป็นน้ำตาลเข้ม เฉพาะพิกเซลเทาบนช่องที่เป็นถนนดิน   ISO_MAP=tune/town python warm.py (หรือเรียกจาก pack.py)"""
import os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi


def warm(out, plan):
    if plan.THEME != 'tune': return 0
    trail = ndi.binary_dilation(~plan.water & ~plan.floor & ~plan.grass, np.ones((3, 3)), iterations=2); h, w = trail.shape
    v, u = np.mgrid[:plan.H, :plan.W] + .5; p, q = (u - plan.W / 2) / 22.6274, (v - plan.H / 2) / 11.3137
    X, Y = plan.CX + (p + q) / 2, plan.CY + (p - q) / 2; i, j = np.floor((X + plan.PADM) * plan.SUB).astype(int), np.floor((plan.PADM - Y) * plan.SUB).astype(int)
    road = trail[np.clip(j, 0, h - 1), np.clip(i, 0, w - 1)]; n = 0
    for m in ('morning',):
        f = os.path.join(out, f'still_{m}.webp'); im = Image.open(f); a = np.asarray(im).copy(); c = a[..., :3].astype(float); top = c.max(-1)
        k = road & (top - c.min(-1) <= 9) & (top >= 70) & (top <= 92); n += int(k.sum()); g = c[k].mean(-1, keepdims=True)
        a[..., :3][k] = np.clip(g * [1.24, .97, .84], 0, 255).round(); Image.fromarray(a).save(f, lossless=True, quality=100, method=6)
    return n


if __name__ == '__main__':
    os.environ.setdefault('ISO_MAP', sys.argv[1] if len(sys.argv) > 1 else 'tune/town'); here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(here, 'realm')); import plan
    print(warm(os.path.join(here, '..', '..', 'kingdoms', *os.environ['ISO_MAP'].split('/')[:1], 'iso', os.environ['ISO_MAP'].split('/')[1]), plan))
