"""ประกอบตัวละครและมอนสเตอร์จากชุดภาพ LPC ใน art/lpc/ : python3 art/make.py lpc.py
ผังตัวละคร: ช่อง 64x64 กว้าง 9 ช่อง แถว 0-3 เดิน (ขึ้น ซ้าย ลง ขวา เหมือนไฟล์ walk ของ LPC) แถว 4 ยืน (ทิศละ 2 ช่อง) แถว 5 ร่ายเวทหันขวา แถว 6 ล้ม
มอนสเตอร์: แถวเดียว ช่องแรก ๆ คือยืน ต่อด้วยโจมตี หันซ้าย จำนวนช่องอยู่ใน "anim" ของ monsters.json"""
import csv, json, os
import numpy as np
from PIL import Image, ImageOps
HERE = os.path.dirname(os.path.abspath(__file__)); SRC = HERE+'/lpc'; ROOT = HERE+'/..'
used = set()   # ไฟล์ที่ใช้จริง เอาไปทำเครดิต

C = dict(red=((90, 26, 24), (226, 112, 78)), blue=((30, 52, 92), (120, 172, 226)), leaf=((34, 64, 36), (142, 186, 96)), violet=((58, 34, 88), (176, 130, 220)), brown=((54, 34, 24), (164, 112, 70)), dark=((34, 30, 40), (104, 96, 112)),
    cream=((104, 84, 62), (240, 224, 188)), white=((92, 104, 128), (244, 248, 252)), ice=((44, 92, 150), (206, 240, 255)), navy=((26, 34, 74), (96, 124, 200)), steel=((52, 58, 76), (214, 224, 236)), gold=((120, 70, 24), (255, 220, 120)),
    black=((24, 20, 28), (92, 82, 98)), chestnut=((62, 30, 22), (186, 104, 62)), blonde=((132, 84, 34), (252, 220, 132)), grey=((74, 76, 88), (212, 214, 222)), rust=((86, 44, 24), (214, 134, 70)), teal=((22, 66, 70), (110, 190, 178)))
def ramp(im, dark, light):
    a = np.asarray(im).astype(float).copy(); m = a[..., 3] > 0
    if not m.any(): return im
    l = a[..., :3]@[.3, .59, .11]; lo, hi = np.percentile(l[m], [2, 98]); t = np.clip((l-lo)/max(hi-lo, 1), 0, 1)[..., None]; dark, light = np.array(dark), np.array(light); mid = dark*.35+light*.55
    a[..., :3] = np.where(t < .5, dark*.45+(mid-dark*.45)*t*2, mid+(light-mid)*(t-.5)*2); return Image.fromarray(a.astype('uint8'))
def load(p):
    if not os.path.exists(f'{SRC}/{p}'): return None
    used.add(p); return Image.open(f'{SRC}/{p}').convert('RGBA')
SIZE = dict(walk=(576, 256), idle=(128, 256), slash=(384, 256), spellcast=(448, 256), hurt=(384, 64))
def pose(layers, an):
    out = Image.new('RGBA', SIZE[an])
    for l in layers:
        p, c = l if isinstance(l, tuple) else (l, None); im = load(f'{p}/{an}.png')
        if im is None and an == 'idle' and (w := load(f'{p}/walk.png')): im = Image.new('RGBA', SIZE['idle']); [im.paste(w.crop((0, 0, 64, 256)), (x, 0)) for x in (0, 64)]  # ชิ้นที่ไม่มีท่ายืน ใช้ช่องแรกของท่าเดิน
        if im is not None and im.size == out.size: out.alpha_composite(ramp(im, *C[c]) if c else im)
    return out
def person(layers, hero=False):
    o = Image.new('RGBA', (576, 448 if hero else 320)); o.paste(pose(layers, 'walk'), (0, 0)); idle = pose(layers, 'idle')
    for d in range(4): o.paste(idle.crop((0, d*64, 128, d*64+64)), (d*128, 256))
    if hero: o.paste(pose(layers, 'spellcast').crop((0, 192, 448, 256)), (0, 320)); o.paste(pose(layers, 'hurt'), (0, 384))
    return o
def swing(layers, w='weapon/sword/arming/attack_slash'):
    """ท่าฟันหันขวา ช่อง 128x128 เพราะดาบยาวเกิน 64"""
    s = pose(layers, 'slash').crop((0, 192, 384, 256)); o = Image.new('RGBA', (768, 128)); o.alpha_composite(load(w+'/bg.png').crop((0, 384, 768, 512)))
    for i in range(6): o.alpha_composite(s.crop((i*64, 0, i*64+64, 64)), (i*128+32, 32))
    o.alpha_composite(load(w+'/fg.png').crop((0, 384, 768, 512))); return o

M, F, SK = ['body/bodies/male'], ['body/bodies/female'], ['body/bodies/skeleton']
HM, HF, OLD = 'head/heads/human/male', 'head/heads/human/female', 'head/heads/human/male_elderly'
top = lambda s, c: (f'torso/clothes/longsleeve/longsleeve/{s}', c)
cape = lambda c, body: [('cape/solid/bg', c), *body, ('cape/solid/fg', c)]
pony = lambda h, body: [(f'hair/ponytail/adult/bg', h), *body, (f'hair/ponytail/adult/fg', h)]
princess = lambda h, body: [(f'hair/princess/adult/bg', h), *body, (f'hair/princess/adult/fg', h)]
boots = lambda s, c: (f'feet/boots/fold/{s}', c)
HERO = [
    cape('red', [*M, ('legs/pants/male', 'dark'), boots('male', 'brown'), top('male', 'cream'), 'torso/armour/leather/male', HM, ('hair/bedhead/adult', 'chestnut')]),
    cape('blue', pony('blonde', [*F, ('legs/pants/thin', 'dark'), boots('thin', 'brown'), top('female', 'white'), 'torso/armour/leather/female', HF])),
    cape('leaf', [*M, ('legs/pants/male', 'brown'), boots('male', 'dark'), top('male', 'leaf'), 'torso/armour/leather/male', HM, ('hair/unkempt/adult', 'blonde')]),
    cape('violet', princess('black', [*F, ('legs/skirts/plain/thin', 'violet'), boots('thin', 'dark'), top('female', 'violet'), HF])),
]
soldier = lambda head: [*M, 'legs/armour/plate/male', 'feet/armour/plate/male', 'torso/chainmail/male', ('torso/armour/plate/male', 'steel'), *head]
NPC = {
    'tune/somchai': [*M, ('legs/pants/male', 'navy'), boots('male', 'brown'), top('male', 'cream'), ('torso/aprons/overalls/male', 'blue'), HM, ('beards/mustache/basic', 'grey'), ('hair/balding/adult', 'grey')],
    'tune/malee': pony('chestnut', [*F, ('legs/skirts/plain/thin', 'red'), boots('thin', 'brown'), top('female', 'cream'), ('torso/aprons/apron/female', 'red'), HF]),
    'tune/elder': cape('violet', [*M, ('legs/skirts/plain/male', 'violet'), boots('male', 'dark'), top('male', 'violet'), OLD, ('beards/beard/winter/male', 'white'), ('hair/balding/adult', 'white')]),
    'tune/krit': [*M, ('legs/pants/male', 'dark'), boots('male', 'dark'), top('male', 'rust'), ('torso/aprons/apron/male', 'brown'), HM, ('beards/beard/medium', 'black'), ('hair/buzzcut/adult', 'black')],
    'mira/fern': cape('leaf', princess('rust', [*F, ('legs/skirts/plain/thin', 'leaf'), boots('thin', 'brown'), top('female', 'cream'), ('dress/bodice/female', 'leaf'), HF])),
    'mira/oran': cape('teal', [*M, ('legs/pants/male', 'dark'), boots('male', 'brown'), top('male', 'teal'), 'torso/armour/leather/male', HM, ('beards/beard/trimmed', 'dark'), ('hat/cloth/hood/adult', 'teal')]),
    'wintertime/sila': cape('red', soldier([HM, ('beards/beard/trimmed', 'chestnut'), ('hair/parted/adult', 'chestnut')])),
    'wintertime/oon': [*F, ('legs/skirts/plain/thin', 'rust'), boots('thin', 'brown'), top('female', 'rust'), ('torso/aprons/apron/female', 'cream'), 'head/heads/human/female_elderly', ('hair/bob/adult', 'grey')],
    'wintertime/heman': [*M, ('legs/pants/male', 'brown'), boots('male', 'dark'), top('male', 'dark'), ('torso/aprons/apron/male', 'brown'), HM, ('beards/beard/winter/male', 'rust'), ('hair/balding/adult', 'rust')],
    'wintertime/hima': cape('ice', [*M, ('legs/skirts/plain/male', 'ice'), boots('male', 'navy'), top('male', 'ice'), OLD, ('beards/beard/winter/male', 'white'), ('hair/long_straight/adult', 'white')]),
    'wintertime/prim': cape('navy', pony('violet', [*F, ('legs/skirts/plain/thin', 'navy'), boots('thin', 'dark'), top('female', 'ice'), HF])),
    'wintertime/win': cape('violet', princess('grey', [*F, ('legs/skirts/plain/thin', 'violet'), boots('thin', 'dark'), top('female', 'violet'), ('dress/bodice/female', 'navy'), HF, ('hat/formal/tiara/adult', 'gold')])),
    'wintertime/kong': cape('navy', soldier([HM, ('hat/helmet/kettle/adult', 'steel')])),
    'wintertime/guardsman': cape('navy', soldier([HM, ('hat/helmet/barbuta/male', 'steel')])),
}
SKULL = [*SK, ('legs/pants/male', 'navy'), 'torso/chainmail/male', ('torso/armour/plate/male', 'navy'), 'head/heads/skeleton/adult', ('hat/helmet/kettle/adult', 'steel')]

# ---------------- มอนสเตอร์ ----------------
def cells(im, w, h, y, n, x=0, flip=False):
    r = [im.crop((x+i*w, y, x+i*w+w, y+h)) for i in range(n)]; return [ImageOps.mirror(c) for c in r] if flip else r
def fit(frames, size, lift=0):
    """จัดทุกช่องลงช่องจัตุรัส เท้าติดล่าง ด้วยระยะเลื่อนเดียวกัน ท่าจะได้ไม่กระตุก"""
    bb = [f.getbbox() for f in frames]; x0, y0, x1, y1 = min(b[0] for b in bb), min(b[1] for b in bb), max(b[2] for b in bb), max(b[3] for b in bb); o = []
    assert x1-x0 <= size and y1-y0 <= size, (x1-x0, y1-y0, size); cx = round((bb[0][0]+bb[0][2])/2); left = min(max(size//2-cx, -x0), size-x1)
    for f in frames: c = Image.new('RGBA', (size, size)); c.paste(f, (left, size-y1-lift)); o.append(c)
    return o
def sway(im, n, amp, size):
    """ภาพนิ่งให้หายใจและสะบัดชาย: ยิ่งห่างกลางตัวยิ่งแกว่ง"""
    a = np.asarray(im); H, W = a.shape[:2]; o = []
    for k in range(n):
        t = k/n*2*np.pi; out = np.zeros_like(a); y, x = np.mgrid[0:H, 0:W]; far = np.abs(x-W/2)/(W/2)
        sy = np.clip(np.round(y+np.sin(t)*(1-y/H)*2+np.sin(t+x*.09)*amp*far), 0, H-1).astype(int); sx = np.clip(np.round(x+np.sin(t+y*.1)*amp*far*(y/H)), 0, W-1).astype(int); out = a[sy, sx]; o.append(Image.fromarray(out))
    return fit(o, size)
def breathe(c, size=6):
    """ยืนหายใจ: ท่อนบนยุบลง 1 พิกเซลครึ่งจังหวะ"""
    a = np.asarray(c); y0, y1 = c.getbbox()[1], c.getbbox()[3]; cut = y0+int((y1-y0)*.55); d = a.copy(); d[y0+1:cut+1] = a[y0:cut]; d[y0] = 0; d = Image.fromarray(d); return [c, c, c, d, d, d]
def shade(im):
    """ราชันเงา: ลำตัวกรมท่าเข้ม ส่วนสีน้ำเงินเป็นแสงน้ำแข็ง ให้อ่านออกในโถงมืด"""
    a = np.asarray(im).astype(float).copy(); c = a[..., :3]; m = a[..., 3] > 0; sat = c.max(-1)-c.min(-1); l = c.mean(-1, keepdims=True); lo, hi = np.percentile(l[m], [2, 98]); t = np.clip((l-lo)/(hi-lo), 0, 1)
    body = np.array([64, 58, 118])*(1-t)+np.array([160, 156, 222])*t; glow = np.array([34, 96, 190])*(1-t)+np.array([176, 238, 255])*t; a[..., :3] = np.where((sat > 40)[..., None], glow, body); return Image.fromarray(a.astype('uint8'))
def nokey(im, tol=12):
    a = np.asarray(im).copy(); a[np.abs(a[..., :3].astype(int)-a[0, 0, :3]).sum(-1) < tol] = 0; return Image.fromarray(a)
def magenta(im): a = np.asarray(im).copy(); a[(a[..., 0] > 240) & (a[..., 1] < 20) & (a[..., 2] > 150)] = 0; return Image.fromarray(a)
def monsters():
    slime, bat, ghost = (load(f'monsters/{n}.png') for n in ('slime', 'bat', 'ghost')); boar, boara = (load(f'monsters/boar-{n}.png') for n in ('walk', 'attack'))
    wolf, bear, deer = ramp(load('monsters/wolf.png'), (38, 54, 84), (226, 238, 250)), ramp(magenta(load('monsters/bear.png')), (84, 108, 146), (236, 243, 250)), magenta(load('monsters/deer.png')); gw, ga = load('monsters/golem-walk.png'), load('monsters/golem-atk.png')
    sl = cells(slime, 64, 64, 64, 4), cells(slime, 64, 64, 64, 4, 256); bt = cells(bat, 64, 64, 64, 6), cells(bat, 64, 64, 64, 3, 256); gh = cells(ghost, 64, 64, 64, 3), cells(ghost, 64, 64, 64, 3, 192)
    skull = pose(SKULL, 'idle'), swing(SKULL); boss = nokey(load('monsters/shadow.png').crop((118, 1008, 220, 1112)))
    calm = lambda im, w, h, y, x=0: breathe(cells(im, w, h, y, 1, x)[0])
    snow = lambda f: Image.blend(f, ramp(f, (66, 60, 70), (236, 232, 236)), .62)
    tint = lambda pair, c: tuple([ramp(f, *C[c]) for f in p] for p in pair)
    return {
        'tune/slime': (*sl, 64), 'tune/boar': (calm(boar, 64, 64, 64), cells(boara, 64, 64, 64, 6), 64),
        'mira/wisp': (*tint(gh, 'gold'), 64), 'mira/warden': (calm(gw, 64, 64, 192), cells(ga, 64, 96, 288, 7), 96),
        'wintertime/ice_slime': (*tint(sl, 'ice'), 64), 'wintertime/bat': (*bt, 64), 'wintertime/wraith': (*tint(gh, 'ice'), 64),
        'wintertime/wolf': (calm(wolf, 64, 32, 288, 320), cells(wolf, 64, 32, 352, 5, 320), 64), 'wintertime/bear': (calm(bear, 64, 64, 128), cells(bear, 64, 64, 384, 3), 64),
        'wintertime/elk': ([snow(f) for f in calm(deer, 64, 96, 96)], [], 96),
        'wintertime/guard': (cells(skull[0], 64, 64, 192, 2, flip=True), cells(skull[1], 128, 128, 0, 6, flip=True), 96),
        'wintertime/king': (sway(shade(boss), 8, 3, 128), [], 128),
    }

def main():
    for i, l in enumerate(HERO): person(l, True).save(f'{ROOT}/center/client/assets/hero{i}.png', optimize=True); swing(l).save(f'{ROOT}/center/client/assets/hero{i}-atk.png', optimize=True)
    for n, l in NPC.items(): k, f = n.split('/'); person(l).save(f'{ROOT}/kingdoms/{k}/images/{f}.png', optimize=True)
    for n, (idle, atk, size) in monsters().items():
        k, f = n.split('/')
        if atk and atk[0].size != idle[0].size:  # ช่องคนละขนาด: วางช่องยืนให้ตรงเท้ากับช่องโจมตี
            W, H = atk[0].size; big = []
            for c in idle: b = Image.new('RGBA', (W, H)); b.paste(c, ((W-c.width)//2, H-c.height-(32 if H == 128 else 0))); big.append(b)
            idle = big
        fr = fit([*idle, *atk], size, 22 if f == 'bat' else 0); o = Image.new('RGBA', (size*len(fr), size)); [o.paste(c, (x*size, 0)) for x, c in enumerate(fr)]; o.save(f'{ROOT}/kingdoms/{k}/images/{f}.png', optimize=True)
        p = f'{ROOT}/kingdoms/{k}/monsters/monsters.json'; d = json.load(open(p)); m = next(m for m in d if m['sprite'] == f+'.png'); m['frame'] = size; m['anim'] = dict(idle=len(idle), attack=len(atk)); json.dump(d, open(p, 'w'), ensure_ascii=False, indent=2); open(p, 'a').write('\n')
# ---------------- เครดิต และคลังกลางให้เพื่อนหยิบใช้ ----------------
LIB = {'tune/somchai': ('farmer', 'Farmer'), 'tune/malee': ('shopkeeper', 'Shopkeeper'), 'tune/elder': ('elder', 'Elder'), 'tune/krit': ('smith', 'Smith'), 'mira/fern': ('herbalist', 'Herbalist'), 'mira/oran': ('ranger', 'Ranger'), 'wintertime/sila': ('captain', 'Captain'), 'wintertime/oon': ('cook', 'Cook'),
    'wintertime/heman': ('armorer', 'Armorer'), 'wintertime/hima': ('ice-master', 'Ice Master'), 'wintertime/prim': ('student', 'Student Mage'), 'wintertime/win': ('lady', 'Lady'), 'wintertime/kong': ('watchman', 'Watchman'), 'wintertime/guardsman': ('guardsman', 'Guardsman')}
MOB = {'tune/slime': ('slime', 'Slime'), 'tune/boar': ('boar', 'Wild Boar'), 'mira/wisp': ('wisp', 'Wisp'), 'mira/warden': ('golem', 'Stone Golem'), 'wintertime/ice_slime': ('ice-slime', 'Ice Slime'), 'wintertime/bat': ('bat', 'Bat'), 'wintertime/wraith': ('wraith', 'Ice Wraith'), 'wintertime/wolf': ('wolf', 'Grey Wolf'),
    'wintertime/bear': ('polar-bear', 'Polar Bear'), 'wintertime/elk': ('snow-deer', 'Snow Deer'), 'wintertime/guard': ('skeleton-guard', 'Skeleton Guard'), 'wintertime/king': ('shadow-king', 'Shadow King')}
def publish():
    import html, shutil
    cr = json.load(open(SRC+'/credits.json')); cat = json.load(open(ROOT+'/library/catalog.json')); cat = [c for c in cat if not c['id'].startswith(('people/', 'monsters/'))]
    for d in ('people', 'monsters'): os.makedirs(f'{ROOT}/library/{d}', exist_ok=True)
    for src, group in ((LIB, 'people'), (MOB, 'monsters')):
        for n, (i, name) in src.items():
            k, f = n.split('/'); shutil.copy(f'{ROOT}/kingdoms/{k}/images/{f}.png', f'{ROOT}/library/{group}/{i}.png'); e = dict(id=f'{group}/{i}', name=name, file=f'{group}/{i}.png')
            if group == 'people': e.update(w=64, h=64, start=19, frames=8, ms=110)
            else: m = next(m for m in json.load(open(f'{ROOT}/kingdoms/{k}/monsters/monsters.json')) if m['sprite'] == f+'.png'); e.update(w=m['frame'], h=m['frame'], frames=sum(m['anim'].values()), ms=150, anim=m['anim'])
            cat.append(e)
    open(ROOT+'/library/catalog.json', 'w').write('[\n'+',\n'.join(' '+json.dumps(c, ensure_ascii=False) for c in cat)+'\n]\n')
    for n in {*used} - {*cr}: raise SystemExit(f'ไม่มีเครดิตของ {n}')
    group = {}
    for n in sorted(used): c = cr[n]; group.setdefault((c['authors'], c['licenses'], tuple(c['urls'])), []).append(n)
    esc = html.escape; rows = ''.join(f'<li><p><b>{esc(a)}</b></p><p>{esc(l)}</p><p class="f">{esc(", ".join(f))}</p><p>'+' '.join(f'<a href="{esc(x)}">{esc(x.rstrip("/").split("/")[-1])}</a>' for x in u if x.startswith('http'))+'</p></li>' for (a, l, u), f in group.items())
    open(ROOT+'/library/credits.html', 'w').write(f"""<!doctype html><html lang="th"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>เครดิตภาพและเสียง แดนตะเกียง</title>
<style>body{{margin:0 auto;padding:24px 16px 60px;max-width:760px;background:#15130f;color:#eadfc8;font:16px/1.6 system-ui,sans-serif}}h1,h2{{color:#f3b557;line-height:1.3}}a{{color:#8fd0c0;overflow-wrap:anywhere}}ul{{padding:0;list-style:none}}li{{padding:12px 0;border-top:1px solid #3b3123}}li p{{margin:2px 0}}.f{{color:#a99d86;font-size:14px;overflow-wrap:anywhere}}</style>
<p><a href="/">กลับเข้าเกม</a></p><h1>เครดิตภาพและเสียง</h1>
<h2>ตัวละครและมอนสเตอร์</h2><p>มาจากชุด Liberated Pixel Cup (LPC) และ OpenGameArt.org เราเลือกชิ้นมาประกอบ ปรับสี และจัดเรียงเฟรมใหม่ ภาพที่ประกอบแล้วแจกต่อภายใต้ <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA 3.0</a> ส่วนชิ้นต้นฉบับใช้สัญญาตามรายการด้านล่าง</p>
<p>สัญญา: <a href="https://creativecommons.org/licenses/by/3.0/">CC-BY 3.0</a> <a href="https://creativecommons.org/licenses/by/4.0/">CC-BY 4.0</a> <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA 3.0</a> <a href="https://static.opengameart.org/OGA-BY-3.0.txt">OGA-BY 3.0</a> <a href="https://www.gnu.org/licenses/gpl-3.0.html">GPL 3.0</a></p><ul>{rows}</ul>
<h2>เอฟเฟกต์ เสียง อาวุธ และชุดพื้นในคลัง</h2><p><a href="https://github.com/selimagirel/OpenGameKit">OpenGameKit</a> © 2026 Selim.py สัญญา MIT</p><p>เอฟเฟกต์น้ำแข็ง <a href="https://github.com/patch-gg/pixelfx">pixelfx</a> © 2026 Patch และ Hugo Duprez สัญญา <a href="LICENSE-pixelfx.md">MIT</a></p></html>
""")
    head = '# ที่มาของภาพ\n\nแผนที่ ฉาก และของตกแต่งวาดด้วยสคริปต์ใน `art/` ของโปรเจกต์นี้'
    note = {'tune': ' โทนภาพได้แรงบันดาลใจจาก https://github.com/xikhar/pixelcore (ไม่ได้คัดลอกโค้ดหรือภาพมา)', 'mira': ' โทนภาพได้แรงบันดาลใจจาก https://github.com/xikhar/pixelcore (ไม่ได้คัดลอกโค้ดหรือภาพมา)', 'wintertime': ''}
    for k, t in note.items(): open(f'{ROOT}/kingdoms/{k}/CREDITS.md', 'w').write(f'{head}{t}\n\nตัวละครและมอนสเตอร์มาจาก Liberated Pixel Cup (LPC) และ OpenGameArt.org สัญญา CC-BY-SA 3.0 รายชื่อผู้วาดทุกคนอยู่ที่ https://wekingdom.onrender.com/library/credits.html\n\nเสียงและเอฟเฟกต์มาจากคลังกลาง `library/`\n')
if __name__ == '__main__': main(); publish()
