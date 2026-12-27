"""ต้นไม้ขนาดเล็กหลายแบบที่คลังของชุดภาพไม่มี (โอ๊กเขียวและโอ๊กใบส้ม)   ./blender -b --python things.py -- KIT WORK   แล้ว   python things.py KIT WORK LIB"""
import os, sys
a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
KIT, WORK = a[0], a[1]; sys.path.insert(0, KIT)
import make_library as ml
T = lambda u, v, h, r, seed: (u, v, 'tree', 'V', (.6, .6), dict(sway='tree', h=h, r=r, seed=seed))
ml.THINGS = dict(oak_s=T(70, 160, 2.5, .85, 5), oak_m=T(70, 360, 3.3, 1.15, 12), oak_l=T(90, 640, 4.6, 1.65, 21),
                 autumn_s=T(420, 160, 2.5, .85, 8), autumn_m=T(420, 360, 3.3, 1.15, 15), autumn_l=T(440, 640, 4.5, 1.6, 27))
if '--' in sys.argv: sys.argv = [sys.argv[0], '--', '--out', WORK, '--spp', '48']; ml.in_blender()
else:
    ml.cut(WORK, a[2])
    import numpy as np
    from PIL import Image
    ramp = np.array([[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in ('#3a1c24', '#6e2f27', '#a4472a', '#d06f2f', '#ec9f47', '#fbd37a')], float)      # ใบเขียว → ใบไม้ร่วง ตามความสว่าง
    for n in ('autumn_s', 'autumn_m', 'autumn_l'):
        f = os.path.join(a[2], n + '.png'); im = np.asarray(Image.open(f).convert('RGBA')).copy(); c = im[..., :3].astype(float); leaf = (c[..., 1] > c[..., 0] * 1.04) & (im[..., 3] > 0)
        L = c @ [.3, .59, .11]; lo, hi = np.percentile(L[leaf], (3, 97)); t = np.clip((L - lo) / (hi - lo), 0, 1) * (len(ramp) - 1); i = np.minimum(t.astype(int), len(ramp) - 2); k = np.round((t - i) * 2)[..., None] / 2
        im[..., :3][leaf] = (ramp[i] * (1 - k) + ramp[i + 1] * k)[leaf]; Image.fromarray(im).save(f)
