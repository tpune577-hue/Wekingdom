"""สร้างฉากมุมเฉียงจากแผนที่ Tiled ลง kingdoms/<อาณาจักร>/iso/<แผนที่>/   วิธีใช้อยู่ใน README.md

  bv/bin/python make.py tune/field [ขั้น ...]     ขั้น: place ref morning sunset night lawn pixels live pack (ไม่ใส่ = ทุกขั้น) , look = โมเดลเปล่าแบบเร็ว
"""
import json, os, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(HERE, '..', '..'))
BASE = os.environ.get('ISO_WORK', os.path.join(HERE, 'work')); PY = sys.executable; SPP = os.environ.get('SPP', '20')
KIT0 = os.environ.get('ISO_KIT') or os.path.join(BASE, '_kit')
SPECIAL = {'wintertime/town': 'wintertime_town'}
ID, steps = sys.argv[1], sys.argv[2:]
WORK = os.path.join(BASE, ID.replace('/', '_')); KIT, RUN = os.path.join(WORK, '_kit'), os.path.join(WORK, 'run'); os.makedirs(RUN, exist_ok=True)
if not os.path.exists(KIT): shutil.copytree(KIT0, KIT)
SCENE = os.path.join(HERE, SPECIAL.get(ID, 'realm'))
ENV = dict(os.environ, ISO_MAP=ID, ISO_WORK=WORK, PVKIT=KIT, PYTHONDONTWRITEBYTECODE='1', PYTHONPATH=os.pathsep.join([HERE, SCENE, KIT]))
sys.path[:0] = [HERE, SCENE, KIT]; os.environ.update(ENV)
from plan import MOODS
look = lambda m: 'day' if m == 'morning' else m


def run(*a, log=None):
    r = subprocess.run([str(x) for x in a], env=ENV, cwd=SCENE, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True)
    if r.returncode: print(r.stdout[-3500:]); sys.exit(f'หยุดที่ {a[1] if len(a) > 1 else a}')
    return r.stdout


def blend(*a): return run(os.path.join(HERE, 'blender'), '-b', '--python', os.path.join(SCENE, 'build_scene.py'), '--', '--out', RUN, '--spp', SPP, *a)
py = lambda f, *a: run(PY, '-W', 'ignore', f, *a); kit = lambda f: os.path.join(KIT, f)
LAWN = os.path.join(WORK, 'walls'); LIVE = os.path.join(WORK, 'live')
for s in steps or ['place', 'ref', *MOODS, 'lawn', 'pixels', 'live', *(['walk'] if ID in SPECIAL else []), 'pack']:
    if s == 'place': out = py('place.py')
    elif s == 'look': blend('--name', 'look', '--px', '--mood', MOODS[0]); out = py(kit('pixelize.py'), f'{RUN}/look_{MOODS[0]}.npz', f'{RUN}/look.png', '--look', look(MOODS[0]), '--calm')
    elif s == 'ref': out = blend('--live', f'{WORK}/place.npz', '--jobs', 'ref')
    elif s in ('morning', 'sunset', 'night'): out = blend('--live', f'{WORK}/place.npz', '--jobs', ','.join(f'{c}:{s}' for c in ('base', 'small', 'big', 'shape')))
    elif s == 'lawn':
        out = ''
        if MOODS[0] == 'morning': out = py(kit('wallcard.py'), 'lawn', f'{RUN}/t_base_morning', LAWN, 'Yard$,Bank$,Terrace$', 'grass')
    elif s == 'pixels':
        out = ''
        for m in MOODS:
            b = f'{RUN}/t_base_{m}'; py(kit('pixelize.py'), b + '.npz', b + '.png', '--look', look(m), '--calm'); py(kit('detail.py'), b + '.npz', b + '.png')
            if os.path.exists(LAWN + '/walls.json'): py(kit('pvwall.py'), b + '.npz', b + '.png', LAWN, m)
    elif s == 'live': os.makedirs(LIVE, exist_ok=True); out = py('live.py', RUN, 't')
    elif s == 'walk': ENV['NAV'] = '1'; out = blend('--walk', '--live', f'{WORK}/place.npz') + py('town_map.py'); ENV.pop('NAV')      # เฉพาะเมืองที่สร้างมือ: แผนที่มาจากโมเดล
    elif s == 'pack': out = py(os.path.join(HERE, 'pack.py'))
    else: sys.exit('ไม่รู้จักขั้น ' + s)
    print('==', ID, s, *[l for l in out.splitlines() if l.startswith(('sea', 'leaves', 'place:', 'pack', 'scene', 'NAV'))][-6:], sep='  ', flush=True)
