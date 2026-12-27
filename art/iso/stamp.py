"""ลายนิ้วมือของส่วนที่ถูกวาดลงฉาก ถ้าแผนที่เปลี่ยน ตัวตรวจจะรู้ว่าฉากเก่าแล้ว (ต้องคิดเหมือน sceneStamp ใน center/tools/load.ts)"""
import hashlib, json, math, sys
def stamp(path):
    t = json.load(open(path)); a = ['%d,%d' % (t['width'], t['height'])]; n = lambda v: str(math.floor(v * 100 + .5))
    for l in t['layers']:
        if l['type'] == 'tilelayer': a.append(l['name'] + ':' + ','.join(map(str, l['data'])))
        elif l['type'] == 'objectgroup': a += ['%s|%s|%s|%s' % (o.get('gid', 0), '' if o.get('gid') else o.get('type', ''), n(o['x']), n(o['y'])) for o in l['objects'] if o.get('gid') or o.get('type') in ('sign', 'worldgate', 'plot', 'station')]
    return hashlib.sha256('\n'.join(a).encode()).hexdigest()[:16]
if __name__ == '__main__': print(stamp(sys.argv[1]))
