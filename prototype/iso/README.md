# ต้นแบบ Wintertime มุมเฉียง

ทดลองภาพแบบใหม่ ยังไม่ต่อกับเกมจริง ไม่มีเซฟ เควสต์ หรือการต่อสู้

- `page/` หน้าเล่น เปิดด้วย `python3 -m http.server -d prototype/iso/page`
- `scene/` เมือง: `plan.py` ตำแหน่ง, `build_scene.py` โมเดล 3D, `place.py` ต้นไม้และของ, `live.py` สิ่งที่ขยับ, `winterart.py` ต้นสน ผลึก หิมะ
- `t.cjs` ทดสอบเล่นในเบราว์เซอร์ทั้งจอคอมและมือถือ

## สร้างเมืองใหม่

ใช้ [nb3-pixel-craft](https://github.com/cayden970207/nb3-pixel-craft) (ภาพ CC0 โค้ด MIT) ทำในโฟลเดอร์นี้

```bash
git clone https://github.com/cayden970207/nb3-pixel-craft /tmp/nb3 && export NB3=/tmp/nb3
uv venv -p 3.13 bv && uv pip install -p bv/bin/python bpy==5.2.6 numpy scipy numba pillow OpenImageIO
bv/bin/python $NB3/skills/nb3-pixel-scene-craft/scripts/new_project.py town --scene 2_wintertime --name Wintertime
patch -d town/_kit -p1 < kit-water.patch && cp scene/* town/2_wintertime/
(cd town/2_wintertime && BLENDER=$PWD/../../blender PY=$PWD/../../bv/bin/python SPP=20 ./make.sh)
bv/bin/python dolls.py && python3 pack.py
```
