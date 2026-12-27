"""เอาฉากที่เสร็จแล้วใส่อาณาจักร: kingdoms/<อาณาจักร>/iso/<แผนที่>/   ภาพนิ่งและภาพขยับ (webp), scene.json, depth.png, iso.json"""
import base64, json, os, shutil, sys, zlib
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
import plan
from walkmap import shine
from stamp import stamp
from warm import warm
KID, MAP = os.environ['ISO_MAP'].split('/'); WORK = os.environ['ISO_WORK']; LIVE, RUN = os.path.join(WORK, 'live'), os.path.join(WORK, 'run')
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); OUT = os.path.join(ROOT, 'kingdoms', KID, 'iso', MAP)
shutil.rmtree(OUT, ignore_errors=True); shutil.copytree(LIVE, OUT)
if hasattr(plan, 'THEME'): warm(OUT, plan)
W, H, CX, CY = plan.W, plan.H, plan.CX, plan.CY; X0, Y0 = getattr(plan, 'ORG', (0, 0)); d = np.asarray(Image.open(os.path.join(OUT, 'depth.png')))
z = np.load(os.path.join(RUN, 't_base_%s.npz' % plan.MOODS[0])); floor = (np.nan_to_num(z['Normal_Z']) > .8) & (np.abs(np.nan_to_num(z['Position_Z'], nan=99)) < 1.3)      # พื้นที่คนยืนได้โดยประมาณ
info, raw = shine(OUT, plan.MOODS, W, H, floor, os.path.join(RUN, 't_base_%s.npz' % plan.MOODS[0]), dict(LUM={'night': (.8, 1.35)}))
b64 = lambda b: base64.b64encode(b).decode()
J = dict(v=1, src=stamp(os.path.join(ROOT, 'kingdoms', KID, 'maps', MAP + '.tmj')), view=[W, H, round(CX, 5), round(CY, 5)], org=[X0, Y0], moods=plan.MOODS, light=dict(cell=info['cell'], w=info['w'], h=info['h'], data=b64(raw)))
if hasattr(plan, 'heights'): g, a = plan.heights(); J['ground'] = dict(g=g, w=a.shape[1], h=a.shape[0], data=b64(np.clip(np.round((np.nan_to_num(a) + 1) * 100), 0, 255).astype('u1').tobytes()))      # ซม. จาก -1 เมตร
json.dump(J, open(os.path.join(OUT, 'iso.json'), 'w'), separators=(',', ':'))
s = {f: os.path.getsize(os.path.join(OUT, f)) for f in sorted(os.listdir(OUT))}; print('pack', round(sum(s.values()) / 1e6, 2), 'MB', {k: v // 1000 for k, v in s.items()})

if not os.environ.get('KEEP'):                                                       # ภาพดิบใบละเกือบ 100 MB
    for f in os.listdir(RUN):
        if f.endswith('.npz') and f != 't_nav.npz': os.remove(os.path.join(RUN, f))
