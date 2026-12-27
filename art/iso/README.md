# ฉากมุมเฉียง

แปลงแผนที่ Tiled เป็นฉากมุมเฉียงแบบพิกเซล พร้อมแสงเช้า เย็น กลางคืน น้ำไหล และควัน เกมใช้ `.tmj` เป็นกติกาเหมือนเดิม (เดิน ชน NPC) ฉากเป็นแค่ภาพ แผนที่ที่ไม่มีฉากยังเล่นได้ในแบบตาราง

## ใช้

ต้องมี Linux หรือ macOS, Python 3.13 และ [uv](https://docs.astral.sh/uv/) ไม่ต้องลงโปรแกรม Blender เอง ทำในโฟลเดอร์นี้

```bash
./setup.sh                                  # ครั้งแรกครั้งเดียว
bv/bin/python make.py kaen/town place look  # ร่างเร็ว
bv/bin/python prev.py kaen/town ร่าง.png    # ดูร่างพร้อมต้นไม้
bv/bin/python make.py kaen/town             # ของจริง → kingdoms/kaen/iso/town/
./queue.sh kaen/town kaen/field             # หลายแผนที่ต่อกัน
```

บนเครื่อง 4 คอร์ แผนที่กลางแจ้งขนาด 38×26 ใช้เวลาราว 6 นาที ในอาคารสั้นกว่า ได้ไฟล์ราว 2–3 MB ต่อแผนที่

อาณาจักรต้องอยู่ใน `kingdoms/<id>` ถ้าแยก repo แล้ว ให้ทำลิงก์ชั่วคราว เช่น `ln -s ../../<id> ../../kingdoms/<id>`

## แต่งแผนที่

- เลือกแนวด้วย property `iso` ของแผนที่: `green` (หญ้า ป่าใบเขียวและใบส้ม), `pine` (ป่าสน), `snow`, `cave`, `hall`, `dungeon` ไม่ใส่ = `green`
- ของที่รู้จักดูจากชื่อไฟล์ภาพ: house gate well furnace bench desk tent fence pillar broken shelf circle throne bars bones lamp icelamp crystal crate barrel rock bush และต้นไม้ oak autumn pine snowpine ของชื่ออื่นจะไม่ถูกวาด เพิ่มได้ใน `realm/build_scene.py` (3D) หรือ `realm/place.py` (ภาพสำเร็จ)
- แก้พื้น ผนัง ของ ป้าย แปลง หรือโต๊ะงานใน Tiled แล้วต้องสร้างฉากใหม่ ไม่อย่างนั้นตัวตรวจจะเตือนและเกมกลับไปใช้แบบตาราง ส่วน NPC มอนสเตอร์ และจุดเกิดย้ายได้เลย

เมือง Wintertime สร้างมือทั้งเมืองใน `wintertime_town/` และแผนที่ของมันสร้างจากโมเดล (`town_map.py`) ให้แก้ที่นั่น ไม่ใช่ใน Tiled

`check.py` ดูว่าช่องที่เดินถึงอยู่ในภาพและไม่ถูกบังเกินไป (รัน `npm run sync` ใน `center` ก่อน)

## ที่มา

ชุดเครื่องมือและภาพประกอบจาก [nb3-pixel-craft](https://github.com/cayden970207/nb3-pixel-craft): โค้ด MIT, ภาพ CC0 โค้ดเล่นฉากใน `center/client/iso/` มาจากชุดเดียวกัน สัญญาอยู่ใน `center/client/iso/LICENSE.txt`
