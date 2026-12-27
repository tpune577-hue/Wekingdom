"""copies the finished town and the kit's player into the page; small changes so that it runs on a hosted page"""
import base64, json, os, shutil
B=os.path.dirname(os.path.abspath(__file__))+'/'; P=B+'page/'; K=B+'town/_kit/page/'; L=B+'town/live/2_wintertime/'
shutil.rmtree(P+'town',ignore_errors=True); shutil.copytree(L,P+'town',ignore=shutil.ignore_patterns('depth.png'))
for f in os.listdir(P+'town/walk'):
    if f.endswith('.bin'):                                              # binary maps travel as text
        q=P+'town/walk/'+f; json.dump([base64.b64encode(open(q,'rb').read()).decode()],open(q[:-3]+'json','w')); os.remove(q)
def cp(f,*r):
    s=open(K+f).read()
    for a,b in r: assert s.count(a)==1,(f,s.count(a),a); s=s.replace(a,b)
    open(P+f,'w').write('// From nb3-pixel-craft (MIT License, Copyright (c) 2026 nb3-pixel-character-craft contributors), changed for this page.\n'+s)
cp('paths.js'); cp('scene.js')
cp('water.js',("await (await fetch(url)).blob()","await blob(url)"),("const pixels = async","const blob = async (u) => (u.startsWith('data:') ? new Blob([Uint8Array.from(atob(u.split(',')[1]), (c) => c.charCodeAt(0))], { type: 'image/png' }) : (await fetch(u)).blob());\nconst pixels = async"))
cp('walk.js',("return unpack(await r.arrayBuffer());","return unpack(Uint8Array.from(atob((await r.json())[0]), (c) => c.charCodeAt(0)).buffer);"),
   ("const r = await fetch(url); if (!r.ok) throw new Error(url); return unpack","const r = await fetch(url.replace(/bin$/, 'json')); if (!r.ok) throw new Error(url); return unpack"),
   ("image(figure.sit)","figure.sit && image(figure.sit)"),
   ("let left = SPEED * dt;","let left = (this.speed ?? SPEED) * dt;"),
   ("else c.drawImage(this.sheet,","else if (this.still) c.drawImage(this.still, this.col * 64, 0, 64, 64, 0, 0, 64, 64);\n    else c.drawImage(this.sheet,"),
   ("a[k + 3] = 0;                       //","a[k + 3] = this.ghost;                       //"))
