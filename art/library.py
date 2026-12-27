"""สร้าง library/ ใหม่ทั้งชุดจาก OpenGameKit (MIT)
ใช้: python3 art/library.py <โฟลเดอร์ OpenGameKit ที่ clone มา>   (ต้องมี Node 22.12+, numpy, Pillow)
เสร็จแล้วรัน art/make.py lpc.py และ node art/pixelfx.mjs ต่อ เพราะสคริปต์นี้ล้าง fx/ และ catalog.json"""
import json, os, shutil, subprocess, sys, tempfile
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image
KIT = os.path.abspath(sys.argv[1]); OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../library')
SKIP = {'opensprite:character/onyx', 'opensprite:character/sky', 'opensprite:character/ruby'}  # © เจ้าของ ห้ามแจกต่อ
STYLE = {'aegis': 'mossy-dungeon', 'lotus-pulse': 'mossy-dungeon', 'rune-gate': 'mossy-dungeon', 'storm-caller': 'royal-stone', 'starfall': 'royal-stone', 'glacial-spire': 'winter-pine', 'winter-oath': 'winter-pine',
  'ghostwing': 'muted-gothic', 'event-horizon': 'muted-gothic', 'heart-restore': 'dark-fantasy', 'heart-break': 'dark-fantasy', 'low-health': 'dark-fantasy', 'ghost-drain': 'dark-fantasy',
  'forest': 'mossy-dungeon', 'moss-cavern': 'mossy-dungeon', 'stone-crypt': 'duskward', 'volcanic-desert': 'desert-relic', 'industrial-ruin': 'industrial-ruin', 'sci-fi-bunker': 'sci-fi-terminal', 'one-bit-crypt': 'one-bit'}
GROUP = {'attack': 'fx/attack', 'astral': 'fx/astral', 'ui': 'fx/ui', 'hud': 'ui/hud', 'panel': 'ui/panel', 'screen': 'ui/screen', 'armory': 'weapons', 'terrain': 'tiles', 'level': 'maps', 'character': 'animals'}
MAP_TILES = {'bsp-dungeon': 'stone-crypt', 'cellular-caves': 'moss-cavern', 'random-walk': 'volcanic-desert', 'town-grid': 'timber-town'}
MAP_NAME = {'bsp-dungeon': 'ดันเจี้ยนหิน', 'cellular-caves': 'ถ้ำตะไคร่', 'random-walk': 'ถ้ำทะเลทราย', 'town-grid': 'ตรอกเมืองอิฐ'}
FLOOR = 57  # gid ของช่องพื้นเรียบ ชุด tile ทั้ง 8 เรียงช่องเหมือนกัน
ogk = lambda *a: subprocess.run(['node', os.path.join(KIT, 'bin/ogk.mjs'), *a], capture_output=True, text=True, check=True).stdout
raw = json.loads(ogk('list', '--json')); assets = [a for a in (raw if isinstance(raw, list) else raw['assets']) if a['id'] not in SKIP and a['id'] != 'opentile:level/platformer']
tmp = tempfile.mkdtemp()
def gen(a):
    n = a['id'].split('/')[-1]; d = os.path.join(tmp, a['id'].replace(':', '_').replace('/', '_'))
    ogk('generate', a['id'], '--style', STYLE.get(n, 'autumn-village'), '--output', d, '--json'); return a, n, d
with ThreadPoolExecutor(6) as ex: made = list(ex.map(gen, assets))
for g in ('sfx', 'fx', 'ui', 'weapons', 'tiles', 'maps', 'animals'): shutil.rmtree(os.path.join(OUT, g), ignore_errors=True)
def path(i):
    p = os.path.join(OUT, i); os.makedirs(os.path.dirname(p), exist_ok=True); return p
double = lambda im: im.resize((im.width*2, im.height*2), Image.NEAREST)
def icon(im):
    """ย่ออาวุธเหลือ 32×32 โดยเลือกสีเด่นของแต่ละบล็อก ไม่ให้ขอบเบลอ"""
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 127 else 0).getbbox()); s = max(im.size); k = max(1, -(-s // 30)); a = np.zeros((32*k, 32*k, 4), np.uint8)
    x, y = (32*k-im.width)//2, (32*k-im.height)//2; a[y:y+im.height, x:x+im.width] = np.array(im); o = np.zeros((32, 32, 4), np.uint8)
    for j in range(32):
        for i in range(32):
            c = a[j*k:j*k+k, i*k:i*k+k].reshape(-1, 4); c = c[c[:, 3] > 127]
            if len(c)*2 >= k*k: o[j, i] = [*c[np.argsort(c[:, :3].sum(1))[len(c)//2], :3], 255]
    return Image.fromarray(o)
cat = []
for a, n, d in made:
    kind = a['id'].split(':')[1].split('/')[0]
    if a['id'].startswith('opensfx'):
        i = f'sfx/{kind}/{n}'; shutil.copy(f'{d}/{n}.wav', path(i+'.wav')); cat.append(dict(id=i, name=a['name'], file=i+'.wav')); continue
    i = f'{GROUP[kind]}/{n}'; e = dict(id=i, name=a['name'], file=i+'.png')
    if kind == 'terrain':
        im = double(Image.open(f'{d}/{n}-tiles.png').convert('RGBA')); im.save(path(i+'.png'), optimize=True); e.update(tile=32, columns=8, count=72)
    elif kind == 'level':
        t = json.load(open(f'{d}/{n}.tmj')); lay = {l['name']: l for l in t['layers']}; W, H = t['width'], t['height']; wall = lay['Terrain']['data']; st = next(o for o in lay['Markers']['objects'] if o['name'] == 'Start'); ts = MAP_TILES[n]
        layer = lambda k, nm, data: dict(id=k, name=nm, type='tilelayer', width=W, height=H, x=0, y=0, opacity=1, visible=True, data=data)
        m = dict(type='map', version='1.10', orientation='orthogonal', renderorder='right-down', infinite=False, width=W, height=H, tilewidth=32, tileheight=32, nextlayerid=5, nextobjectid=2, properties=[dict(name='title', type='string', value=MAP_NAME[n])],
          tilesets=[dict(firstgid=1, source=f'../tilesets/{ts}.tsj')], layers=[layer(1, 'ground', [FLOOR]*(W*H)), layer(2, 'detail', [0 if w else p for w, p in zip(wall, lay['Props']['data'])]), layer(3, 'walls', wall),
          dict(id=4, name='objects', type='objectgroup', x=0, y=0, opacity=1, visible=True, draworder='topdown', objects=[dict(id=1, name='', type='spawn', x=st['tileX']*32, y=st['tileY']*32, width=32, height=32, rotation=0, visible=True)])])
        json.dump(m, open(path(i+'.tmj'), 'w'), separators=(',', ':')); sheet = Image.open(os.path.join(tmp, f'opentile_terrain_{ts}', f'{ts}-tiles.png')).convert('RGBA'); pv = Image.new('RGBA', (W*16, H*16))
        for l in m['layers'][:3]:
            for k, g in enumerate(l['data']):
                if g: c = sheet.crop(((g-1) % 8*16, (g-1)//8*16, (g-1) % 8*16+16, (g-1)//8*16+16)); pv.paste(c, (k % W*16, k//W*16), c)
        pv.save(path(i+'.png'), optimize=True); e.update(name=MAP_NAME[n], map=i+'.tmj', tiles='tiles/'+ts)
    elif kind == 'character':  # มอนสเตอร์อยู่ฝั่งขวา จึงกลับให้หันซ้าย
        s = Image.open(f'{d}/{n}-sheet.png').convert('RGBA'); o = Image.new('RGBA', s.size)
        for x in range(0, s.width, 96): o.paste(s.crop((x, 0, x+96, 96)).transpose(Image.FLIP_LEFT_RIGHT), (x, 0))
        o.save(path(i+'.png'), optimize=True); e.update(w=96, h=96, frames=s.width//96, ms=83)
    else:
        im = Image.open(f'{d}/{n}.png').convert('RGBA'); im.save(path(i+'.png'), optimize=True); fr = list(json.load(open(f'{d}/{n}.atlas.json'))['frames'].values()); f0 = fr[0]['frame']
        e.update(w=f0['w'], h=f0['h'], frames=len(fr), ms=round(fr[0]['duration']))
        if os.path.exists(f'{d}/{n}.layout.json'): shutil.copy(f'{d}/{n}.layout.json', path(i+'.layout.json')); e['layout'] = i+'.layout.json'
        if kind == 'armory': icon(im.crop((0, 0, f0['w'], f0['h']))).save(path(i+'.icon.png'), optimize=True); e['icon'] = i+'.icon.png'
    cat.append(e)
cat.sort(key=lambda e: e['id'])
open(os.path.join(OUT, 'catalog.json'), 'w').write('[\n' + ',\n'.join(json.dumps(e, ensure_ascii=False) for e in cat) + '\n]\n')
shutil.copy(os.path.join(KIT, 'LICENSE'), os.path.join(OUT, 'LICENSE.md')); shutil.rmtree(tmp); print(len(cat), 'ชิ้น')
