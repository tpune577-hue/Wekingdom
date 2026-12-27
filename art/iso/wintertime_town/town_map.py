"""เขียน kingdoms/wintertime/maps/town.tmj จากพื้นที่ที่คนเดินได้จริงในโมเดล (RUN/t_nav.npz) และเก็บความสูงพื้นไว้ให้ pack.py"""
import json, os
import numpy as np
import plan
from plan import *
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..')); F = os.path.join(ROOT, 'kingdoms', 'wintertime', 'maps', 'town.tmj')
n = np.load(os.path.join(WORK, 'run', 't_nav.npz')); Z, x0, y0, G = n['z'][0], float(n['xmin']), float(n['ymin']), float(n['cell'])
X, Y = ORG
def z(x, y):
    i, j = int(round((x - x0) / G)), int(round((y - y0) / G)); return Z[j, i] if 0 <= i < Z.shape[1] and 0 <= j < Z.shape[0] else np.nan
np.save(os.path.join(WORK, 'ground.npy'), np.array([[z(X + (i + .5) / 4, Y - (j + .5) / 4) for i in range(w * 4)] for j in range(h * 4)], 'f4'))
seen = lambda x, y: 26 < W / 2 + 22.627 * (x - CX + y - CY) < W - 26 and 70 < H / 2 + 11.314 * (x - CX - y + CY) < H - 14
free = np.array([[seen(X + i + .5, Y - j - .5) and np.mean([np.isfinite(z(X + i + .5 + a, Y - j - .5 + b)) for a in (-.2, 0, .2) for b in (-.2, 0, .2)]) > .6 for i in range(w)] for j in range(h)])
at = lambda p: (int(np.floor(p[0] - X)), int(np.floor(Y - p[1])))
O = [(6, 'portal', '', (-5.5, 5.5), dict(to='wintertime:dungeon', spawn='gate')), (7, 'portal', '', (-12.5, -3.5), dict(to='wintertime:academy', spawn='door')), (8, 'portal', '', (20.5, -.5), dict(to='wintertime:hunt', spawn='west')),
     (9, 'spawn', 'start', (-7.5, -4.5), {}), (10, 'spawn', 'castle', (-5.5, 2.5), {}), (11, 'spawn', 'academy', (-10.5, -2.5), {}), (12, 'spawn', 'east', (18.5, -.5), {}), (13, 'worldgate', '', WORLDGATE, {}),
     (49, 'npc', 'wintertime:sila', (16.5, 1.5), {}), (50, 'npc', 'wintertime:guard_a', (-7.5, 5.5), {}), (51, 'npc', 'wintertime:guard_b', (-2.5, 5.5), {}), (52, 'npc', 'wintertime:win', (.5, -.5), {}),
     (54, 'station', 'forge', FURNACE, dict(title='เตาตีเหล็ก')), (57, 'station', 'forge', BENCH, dict(title='โต๊ะช่างหนังและเกราะ')), (58, 'npc', 'wintertime:heman', (15.5, -7.5), {}),
     (62, 'station', 'kitchen', POT, dict(title='หม้อไฟกลางเมือง')), (64, 'npc', 'wintertime:oon', (9.5, -5.5), {}), *[(67 + i, 'plot', '', p, {}) for i, p in enumerate(FIELDS)],
     (76, 'sign', '', SIGNS[0], dict(text='ดินไม่แข็งมีแค่ 3 แปลงนี้ ที่เหลือต้องออกไปล่าเอา')), (77, 'sign', '', SIGNS[1], dict(text='ทุ่งล่าสัตว์อยู่ทางตะวันออก หมาป่ามากันเป็นฝูง หมีอยู่ลึกเข้าไป')), (78, 'sign', '', SIGNS[2], dict(text='ใต้ปราสาทคือคุกเก่า ทหารที่ตายแล้วยังเดินยามอยู่ เลเวล 7 ขึ้นไปค่อยลง'))]
for i, t, nm, p, _ in O:
    if t in ('portal', 'spawn', 'npc') and not free[at(p)[1], at(p)[0]]: print('scene  เดินไม่ถึงจุดของวัตถุ', i, t, nm, p)
ty = dict(str='string', int='int', float='float', bool='bool'); T = json.load(open(F)); solid = next(int(g) for l in T['layers'] if l['name'] == 'walls' for g in l['data'] if g)
ground = max(set(next(l for l in T['layers'] if l['name'] == 'ground')['data']), key=next(l for l in T['layers'] if l['name'] == 'ground')['data'].count)
objs = [dict(id=i, name=nm, type=t, x=at(p)[0] * 32, y=at(p)[1] * 32, width=32, height=32, rotation=0, visible=True, properties=[dict(name=k, type=ty[type(v).__name__], value=v) for k, v in q.items()]) for i, t, nm, p, q in O]
layer = lambda i, nm, d: dict(id=i, name=nm, type='tilelayer', width=w, height=h, x=0, y=0, opacity=1, visible=True, data=d)
T.update(width=w, height=h, tilesets=[t for t in T['tilesets'] if t.get('image')], nextobjectid=100, nextlayerid=5,
         layers=[layer(1, 'ground', [ground] * (w * h)), layer(2, 'walls', [0 if q else solid for q in free.ravel()]), dict(id=3, name='objects', type='objectgroup', objects=objs, opacity=1, visible=True, x=0, y=0, draworder='topdown')])
json.dump(T, open(F, 'w'), ensure_ascii=False, separators=(',', ':'))
sym = {(at(p)): t[0].upper() for _, t, _, p, _ in O}; print('\n'.join(''.join(sym.get((i, j), '.' if free[j, i] else '#') for i in range(w)) for j in range(h)))
