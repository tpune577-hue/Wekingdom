#!/usr/bin/env bash
# เตรียมเครื่องมือครั้งแรก: ชุด nb3-pixel-craft, Blender แบบไลบรารี Python และต้นไม้ของเรา
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"; mkdir -p work
[ -d work/nb3 ] || { git clone -q https://github.com/cayden970207/nb3-pixel-craft work/nb3; git -C work/nb3 checkout -q af3cc9f5c3aa6b920475b4426ad8853eef532cdf; }
[ -x bv/bin/python ] || { uv venv -p 3.13 bv; uv pip install -p bv/bin/python bpy==5.2.6 numpy scipy numba pillow OpenImageIO; }
rm -rf work/_kit; cp -r work/nb3/skills/nb3-pixel-scene-craft/kit work/_kit; patch -d work/_kit -p1 < kit-water.patch
./blender -b --python things.py -- "$PWD/work/_kit" "$PWD/work/trees" > work/trees.log 2>&1 || { tail -20 work/trees.log; exit 1; }
bv/bin/python things.py "$PWD/work/_kit" "$PWD/work/trees" "$PWD/work/_kit/library"
echo พร้อมใช้
