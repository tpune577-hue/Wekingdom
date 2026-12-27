"""กรอบ ปุ่ม และช่องไอเทมของหน้าจอ (วาดที่ 1x เกมขยาย 2x) → center/client/assets/ui/"""
import os
import numpy as np
from PIL import Image
from px import R, vnoise, tone
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../center/client/assets/ui'); os.makedirs(OUT, exist_ok=True)
g, w, t = R['gold'], R['wood'], R['teal']
C = {'K': (13, 11, 8), 'D': g[0]*.8+w[1]*.2, 'B': g[1], 'M': g[2], 'L': g[3], 'H': g[5], 'W': None, '.': None}
def nine(corner, name, mid=None):
    """มุมซ้ายบน → พลิกให้ครบสี่มุม แถวและคอลัมน์สุดท้ายของมุมคือเส้นขอบที่ยืดต่อ"""
    a = np.array([list(r) for r in corner]); a = np.concatenate([a, a[:, -1:].repeat(4, 1), a[:, ::-1]], 1); a = np.concatenate([a, a[-1:].repeat(4, 0), a[::-1]], 0)
    im = np.zeros((*a.shape, 4), np.uint8)
    for k, v in C.items():
        if v is not None: im[a == k] = [*np.array(v).astype(int), 255]
    if mid is not None: im = mid(a, im)
    Image.fromarray(im).save(f'{OUT}/{name}.png', optimize=True)
nine(['..KKKKKK',
      '.KLHLKKK',
      'KLHKHLMM',
      'KHKLKHLL',
      'KLHKHLBB',
      'KKLHLKKK',
      'KKMLBKWW',
      'KKMLBKWW'], 'panel')
nine(['.KKKK',
      'KBMMM',
      'KMBDK',
      'KMDWW',
      'KMKWW'], 'chip')
def button(ramp, lo):
    r = R[ramp]
    def f(a, im):
        h, wd = a.shape; y = np.arange(h)[:, None].repeat(wd, 1); body = a == 'W'
        im[body] = [*r[lo].astype(int), 255]
        im[body & (y == 1)] = [*r[min(5, lo+2)].astype(int), 255]; im[body & (y >= h-3)] = [*r[lo-1].astype(int), 255]
        return im
    return f
B = ['.KKKK', 'KWWWW', 'KWWWW', 'KWWWW', 'KWWWW']
nine(B, 'button', button('wood', 2)); nine(B, 'button-gold', button('gold', 4)); nine(B, 'button-on', button('teal', 2))
nine(['KKKK', 'KDDD', 'KDKK', 'KDKW'], 'slot', lambda a, im: np.where((a == 'W')[..., None], np.array([14, 12, 9, 255], np.uint8), im))
# พื้นไม้มืด ลายแนวนอน ปูซ้ำได้ ความต่างต่ำให้อ่านตัวหนังสือสบาย
n = vnoise(64, 64, 8, 5); n = np.repeat(n[:, ::1][:, :], 1, 0); s = np.stack([np.roll(n, k, 1) for k in range(0, 24, 2)]).mean(0)
v = (s-s.min())/(s.max()-s.min()); base, hi = np.array([28, 22, 15.]), np.array([33, 26, 18.])
im = np.where((v > .62)[..., None], hi, np.where((v < .3)[..., None], base*.92, base)); im[31::32] = base*.7; im[0::32] = hi*1.06
Image.fromarray(im.clip(0, 255).astype(np.uint8)).save(f'{OUT}/wood.png', optimize=True)
