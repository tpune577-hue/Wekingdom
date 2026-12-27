"""ดูร่างเร็ว: โมเดลเปล่า (look) + ของสำเร็จรูปวางทับ   bv/bin/python prev.py mira/shrine out.png"""
import json, os, sys
import numpy as np
from PIL import Image
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'work', sys.argv[1].replace('/', '_')); c = Image.open(W + '/run/look.png').convert('RGB'); z = np.load(W + '/place.npz'); sh = Image.fromarray(z['rgba'])
for i in sorted(json.loads(str(z['items'])), key=lambda i: i['x'] - i['y']): x, y, w, h = i['rect']; s = sh.crop((x, y, x + w, y + h)); c.paste(s, (i['X0'], i['Y0']), s)
c.save(sys.argv[2])
