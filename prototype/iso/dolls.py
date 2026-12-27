"""walking and sitting sheets for the prototype: the swordsman, two knights, three townspeople in winter colours"""
import subprocess, sys, colorsys, os
import numpy as np
from PIL import Image
B=os.path.dirname(os.path.abspath(__file__))+'/'; R=os.environ['NB3']+'/'; D=R+'skills/nb3-pixel-paperdoll-craft/'; O=B+'page/'; T=B+'dolls/'
os.makedirs(O,exist_ok=True)
rd=lambda f: np.array(Image.open(f).convert('RGBA'))
td=rd(R+'samples/topdown4/cn_wuxia_studio_64_walk_4dir.png'); se=rd(R+'samples/matrix/cn_wuxia_studio_64_walk_SE_8f.png')
mir=lambda a: np.concatenate([a[:,i*64:i*64+64][:,::-1] for i in range(8)],1)
S,E,N,W=(td[k*64:k*64+64] for k in range(4))
out=[]
for r in (S,se,E,N,N,N,W,mir(se)):
    low=max(np.where(r[...,3].any(1))[0]); out.append(np.roll(r,58-low,0))
Image.fromarray(np.concatenate(out)).save(O+'hero.png',optimize=True)
k=rd(R+'starters/studio_64/west_fantasy_starter.png'); low=max(np.where(k[...,3].any(1))[0]); k=np.roll(k,58-low,0)
Image.fromarray(np.concatenate([k,k[:,::-1]],1)).save(O+'guard.png',optimize=True)
def tint(f,hue,sat,val,out):
    a=rd(D+'samples/wardrobe/'+f); m=a[...,3]>0; v=a[...,:3].max(-1)/255
    for y,x in zip(*np.where(m)):
        h,s,b=colorsys.rgb_to_hsv(*a[y,x,:3]/255)
        if b<.32: continue
        a[y,x,:3]=[int(255*q) for q in colorsys.hsv_to_rgb(hue+(1-b)*.03,min(1,sat*(1.25-b*.5)),min(1,b*val))]
    Image.fromarray(a).save(out)
who=dict(villager=('top_sweater.png',.60,.62,.95,'bottom_trousers.png',.07,.35,.75,'hair_bob.png',.08,.45,.75),
         mage=('top_sweater.png',.72,.45,.95,'bottom_skirt.png',.68,.55,.85,'hair_short.png',.55,.12,1.9),
         hunter=('top_sweater.png',.98,.62,.85,'bottom_trousers.png',.6,.22,.75,'hair_short.png',.06,.6,1.0))
for n,(t,*tc,b,b1,b2,b3,h,h1,h2,h3) in who.items():
    d=T+n+'/'; os.makedirs(d+'scene',exist_ok=True); L=[]
    for f,c in ((t,tc),(b,(b1,b2,b3)),(h,(h1,h2,h3))):
        tint(f,*c,d+f); L.append(d+f)
    L+=[D+'samples/wardrobe/face_calm.png',D+'samples/wardrobe/shoes_leather.png']
    subprocess.run([sys.executable,D+'scripts/paper_doll.py','dress',d,n,*L,'--scene',d+'scene'],check=True,stdout=subprocess.DEVNULL)
    for q in('walk','sit'): os.replace(d+f'scene/figure_{q}.png',O+f'{n}_{q}.png')
