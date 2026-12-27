"""อ่านแผนที่ Tiled (.tmj) เป็นพิกัดของฉากมุมเฉียง   1 ช่อง = 1 เมตร: กึ่งกลางช่อง (tx, ty) อยู่ที่ x = tx + .5, y = -(ty + .5)
เรียกผ่าน ../make.py ซึ่งตั้ง ISO_MAP (เช่น tune/field) กับ ISO_WORK ให้"""
import json, math, os
import numpy as np
from scipy import ndimage as ndi

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
KID, MAP = os.environ['ISO_MAP'].split('/')
WORK = os.environ['ISO_WORK']
TMJ = json.load(open(os.path.join(ROOT, 'kingdoms', KID, 'maps', MAP + '.tmj')))
w, h = TMJ['width'], TMJ['height']
PROP = {p['name']: p['value'] for p in TMJ.get('properties', [])}
NAME = PROP.get('title', MAP)

# แนวของฉาก: outdoor = กลางแจ้งสามช่วงแสง, cave / hall = ในถ้ำและในอาคาร แสงเดียว
_iso = PROP.get('iso', '')                                         # property "iso" ของแผนที่: green, pine, snow, cave, hall, dungeon
THEME = {'tune/mine': 'cave', 'wintertime/academy': 'academy', 'wintertime/dungeon': 'dungeon', 'wintertime/throne': 'throne'}.get(KID + '/' + MAP) or {'green': 'tune', 'pine': 'mira', 'snow': 'wintertime', 'hall': 'academy'}.get(_iso) or _iso or (KID if KID in ('mira', 'wintertime') else 'tune')
STYLE = THEME if THEME in ('tune', 'mira', 'wintertime') else 'tune' if THEME == 'cave' else 'wintertime'
INDOOR = THEME in ('cave', 'academy', 'dungeon', 'throne')
MOODS = ['night'] if INDOOR else ['morning', 'sunset', 'night']
LOW = -.62                                                        # ระดับน้ำ

TOP, RIM = (150, 0) if not INDOOR else (100, 5)                    # ที่ว่างด้านบนให้ยอดไม้กับหลังคา (พิกเซล), ขอบรอบห้อง (เมตร)
W, H = int(math.ceil((22.627417 * (w + h + RIM)) / 16) * 16), int(math.ceil((11.313708 * (w + h + RIM * .6) + TOP) / 16) * 16)
CX, CY = w / 2 - TOP / 4 / 11.313708, -h / 2 + TOP / 4 / 11.313708
wx = lambda tx: tx + .5
wy = lambda ty: -(ty + .5)

G = 0x0fffffff
layers = {l['name']: np.array(l['data']).reshape(h, w) for l in TMJ['layers'] if l['type'] == 'tilelayer'}
ground, detail, walls = (layers.get(k, np.zeros((h, w), int)) for k in ('ground', 'detail', 'walls'))
sets = {}
for t in TMJ['tilesets']:
    for x in t.get('tiles', []):
        if 'image' in x:
            p = {q['name']: q['value'] for q in x.get('properties', [])}
            sets[t['firstgid'] + x['id']] = dict(name=os.path.basename(x['image'])[:-4], w=x['imagewidth'], solid=(p.get('solidW', 0), p.get('solidH', 0)))
props, objs = [], []
for l in TMJ['layers']:
    if l['type'] != 'objectgroup': continue
    for o in l['objects']:
        if o.get('gid'):
            s = sets[o['gid'] & G]
            props.append(dict(name=s['name'], tx=(o['x'] + o['width'] / 2) / 32 - .5, ty=round(o['y'] / 32) - 1, solid=s['solid'], flip=bool(o['gid'] & 0x80000000)))      # กึ่งกลางฐาน แถวหน้าสุด
        else:
            objs.append(dict(id=o['id'], type=o.get('type', ''), name=o.get('name', ''), tx=int(o['x'] // 32), ty=int(o['y'] // 32), p={q['name']: q['value'] for q in o.get('properties', [])}))

# ช่องที่เดินไม่ได้ คิดเหมือน center/tools/load.ts
blocked = walls != 0
for p in props:
    sw, sh = p['solid']
    x0, y1 = round(p['tx'] + .5 - sw / 2), p['ty'] + 1
    blocked[max(0, y1 - sh):max(0, y1), max(0, x0):max(0, x0 + sw)] = True
for o in objs:
    if o['type'] in ('npc', 'sign', 'worldgate', 'plot', 'gather', 'station'): blocked[o['ty'], o['tx']] = True
free = ~blocked
_l, _n = ndi.label(free, [[0, 1, 0], [1, 1, 1], [0, 1, 0]])
_s = next(o for o in objs if o['type'] == 'spawn')
reach = _l == _l[_s['ty'], _s['tx']]                              # ที่ผู้เล่นไปถึงจริง


def corners(row, full):
    """มุมช่องที่เป็นพื้นชนิดนั้น จาก autotile: เลขคอลัมน์ = บิตมุม NW1 NE2 SW4 SE8"""
    a = np.zeros((h + 1, w + 1), bool)
    src = walls if row == 5 else detail
    for ty in range(h):
        for tx in range(w):
            g = src[ty, tx] - 1
            b = 15 if full(tx, ty) else g % 16 if g >= 0 and g // 16 == row else 0
            for i, (dy, dx) in enumerate(((0, 0), (0, 1), (1, 0), (1, 1))):
                if b >> i & 1: a[ty + dy, tx + dx] = True
    return a


tile = lambda a, c0, r1: (a > 0) & (a < 300) & ((a - 1) % 16 >= c0) & ((a - 1) % 16 < c0 + 4) & ((a - 1) // 16 < r1)
FLOOR = tile(ground, 12, 4)                                        # พื้นปูหิน
if INDOOR and THEME != 'cave':
    HI, WA, BRIDGE = np.zeros((h + 1, w + 1), bool), np.zeros((h + 1, w + 1), bool), np.zeros((h, w), bool)
    ICE = tile(ground, 4, 4); FLOOR = walls == 0
else:
    ICE = np.zeros((h, w), bool)
    HI = corners(4, lambda tx, ty: tile(ground, 4, 4)[ty, tx])
    WA = corners(5, lambda tx, ty: tile(walls, 8, 4)[ty, tx])
    BRIDGE = (detail > 0) & ((detail - 1) // 16 == 6) & ((detail - 1) % 16 >= 12)
    _b = np.pad(BRIDGE, 1)
    WA |= (_b[1:, 1:].astype(int) + _b[:-1, 1:] + _b[1:, :-1] + _b[:-1, :-1]) >= 3
PADM, SUB = int(math.ceil((W / 22.627 + H / 11.314) / 4 - min(w, h) / 2)) + 3, 8                                                  # เมตรที่ขยายออกนอกแผนที่, ช่องย่อยต่อเมตร


def field(a, soft=1.0, wob=.16, seed=1):
    """มุมช่อง → พื้นที่ละเอียด SUB ช่องต่อเมตร ขอบเป็นธรรมชาติ"""
    q = np.pad(a.astype(float), PADM, mode='edge')
    n = [(k - 1) * SUB for k in q.shape]
    y, x = np.mgrid[0:n[0], 0:n[1]]
    v = ndi.map_coordinates(q, [(y + .5) / SUB, (x + .5) / SUB], order=1)
    v = ndi.gaussian_filter(v, soft * SUB * .28)
    r = np.random.RandomState(seed).randn(*n)
    return v + (ndi.gaussian_filter(r, 5) * 5 * 1.5 + ndi.gaussian_filter(r, 2) * 2 * .7) * wob


def region(t):
    q = np.pad(t, PADM, mode='edge' if not INDOOR else 'constant')
    return np.repeat(np.repeat(q, SUB, 0), SUB, 1)


water = field(WA, .8, .05, 3) > .5
if not INDOOR or THEME == 'cave':
    grass = field(HI, 1.0, .2, 5) > .5
    floor = region(FLOOR)
at = lambda a, x, y: a[int(np.clip((-y + PADM) * SUB, 0, a.shape[0] - 1)), int(np.clip((x + PADM) * SUB, 0, a.shape[1] - 1))]
