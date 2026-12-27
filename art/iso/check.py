"""ตรวจฉากที่เสร็จแล้วกับแผนที่: ช่องที่เดินถึงถูกของบังมากแค่ไหน อยู่นอกภาพไหม พื้นวาดตรงกับที่เดินได้ไหม   python check.py [tune/town ...]"""
import base64, json, os, sys
from collections import deque
import numpy as np
from PIL import Image
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); C = os.path.join(ROOT, 'center', 'content')
bad = 0
for k in sorted(os.listdir(C)):
    if not os.path.isdir(os.path.join(C, k)): continue
    for m in json.load(open(os.path.join(C, k, 'bundle.json')))['maps']:
        name = m['id'].split(':')[1]; d = os.path.join(C, k, 'iso', name)
        if len(sys.argv) > 1 and k + '/' + name not in sys.argv[1:]: continue
        if not m.get('iso'): print(k, name, 'ไม่มีฉาก'); continue
        J = json.load(open(d + '/iso.json')); W, H, cx, cy = J['view']; X0, Y0 = J['org']; a = np.asarray(Image.open(d + '/depth.png')).astype(int); dep = np.where(a[..., 2] > 0, -1e3, (a[..., 0] * 256 + a[..., 1]) / 50 - 60)
        g = J.get('ground'); gz = np.frombuffer(base64.b64decode(g['data']), 'u1').reshape(g['h'], g['w']) / 100 - 1 if g else None
        def at(x, y):
            X, Y = X0 + x + .5, Y0 - y - .5; z = gz[min(g['h'] - 1, int((Y0 - Y) / g['g'])), min(g['w'] - 1, int((X - X0) / g['g']))] if g else 0
            return W / 2 + 22.6274 * (X - cx + Y - cy), H / 2 + 11.3137 * (X - cx - Y + cy) - 27.7128 * z, (X - Y) * .70710678
        w, h, B = m['w'], m['h'], m['blocked']; s = next(o for o in m['objects'] if o['type'] == 'spawn'); seen = {(s['x'], s['y'])}; q = deque(seen)
        while q:
            x, y = q.popleft()
            for p in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if 0 <= p[0] < w and 0 <= p[1] < h and not B[p[1] * w + p[0]] and p not in seen: seen.add(p); q.append(p)
        out = [], []; feet = 0
        for x, y in seen:
            u, v, n = at(x, y); u, v = round(u), round(v)
            if not (12 <= u < W - 12 and 50 <= v < H - 2): out[0].append((x, y)); continue
            body = dep[v - 50:v, u - 10:u + 10] > n + .16; feet += abs(dep[v, u] - n) < .3
            if body.mean() > .6: out[1].append((x, y))
        key = [o for o in m['objects'] if o['type'] in ('npc', 'portal', 'monster', 'plot', 'gather', 'station', 'worldgate', 'sign', 'spawn')]; hid = []
        for o in key:
            u, v, n = at(o['x'], o['y']); u, v = round(u), round(v)
            if not (0 <= u < W and 0 <= v < H): hid.append((o['type'], o['x'], o['y'], 'นอกภาพ')); continue
            f = (dep[max(0, v - 24):v + 6, max(0, u - 12):u + 12] > n + .9).mean()
            if f > .4: hid.append((o['type'], o['name'], o['x'], o['y'], round(float(f), 2)))
        bad += len(out[0]) > 0
        print(k, name, 'เดินถึง', len(seen), 'ช่อง | นอกภาพ', len(out[0]), out[0][:6], '| ถูกบังเกินครึ่งตัว', len(out[1]), '| เท้าอยู่บนพื้นที่เห็น %.0f%%' % (100 * feet / len(seen)), '| ของที่ถูกบัง', hid)
sys.exit(bad > 0)
