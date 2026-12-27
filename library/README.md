# คลังกลางของแดนตะเกียง

ภาพ เสียง และแผนที่ 250 ชิ้นที่ทุกอาณาจักรหยิบไปใช้ได้ ดูภาพขยับและฟังเสียงที่ https://wekingdom.onrender.com/library/ หรือ http://localhost:5177/library/ ตอนเปิดเกมในเครื่อง

![ตัวอย่างในคลัง](preview.png)

ทุกชิ้นมี ID ซึ่งตรงกับตำแหน่งไฟล์ เช่น `weapons/winter-oath` คือ `library/weapons/winter-oath.png`

## หยิบไปใช้

รันใน `center/`

```
npm run library -- sword                                    # ค้นหา
npm run library -- add weapons/winter-oath ../kingdoms/kaen  # ใส่อาณาจักร
```

| หมวด | มีอะไร | `add` ทำอะไรให้ |
|---|---|---|
| `weapons/` | อาวุธ 27 | เพิ่มไอคอน 32×32 ใน `images/items.png` แล้วบอกเลข `icon` |
| `people/` | ตัวละคร 14 เดินได้ 4 ทิศ | คัดลอกภาพ แล้วบอกค่า `sprite` ของ NPC |
| `monsters/` | มอนสเตอร์ 12 มีท่ายืนและโจมตี | คัดลอกภาพ แล้วบอกค่า `sprite` `frame` `anim` |
| `animals/` | แมว จิ้งจอก | คัดลอกภาพ แล้วบอกค่า `sprite` กับ `frame` ของมอนสเตอร์ |
| `tiles/` | ชุดพื้นและกำแพง 8 | คัดลอกภาพ พร้อมไฟล์ `.tsj` ที่ Tiled เปิดได้ |
| `maps/` | แผนที่ 4 | คัดลอกแผนที่กับชุดพื้น มีจุดเกิดและทางออกแล้ว |
| `sfx/` | เสียง 72 | ไม่ต้องคัดลอก ใส่ ID ใน `sound` ของมอนสเตอร์ |
| `fx/` | เอฟเฟกต์ 47 | ไม่ต้องคัดลอก ใส่ ID ใน `fx` ของมอนสเตอร์ |
| `ui/` | ชิ้นส่วนหน้าจอ 64 | สำหรับคนแก้ center เท่านั้น |

ตัวอย่างใน `monsters/monsters.json` เสียงและเอฟเฟกต์จะเล่นตอนมอนสเตอร์โจมตี

```json
{ "id": "kaen:goblin", "sound": "sfx/creatures/goblin", "fx": "fx/attack/fireball" }
```

ชุดพื้นทั้ง 8 เรียงช่องเหมือนกัน เปลี่ยนชุดของแผนที่ได้โดยแก้ `source` ของ tileset เป็นไฟล์ `.tsj` อื่น

## รูปแบบไฟล์

ภาพเคลื่อนไหวเรียงเฟรมจากซ้ายไปขวา แล้วขึ้นแถวใหม่ ขนาดเฟรม (`w`, `h`) จำนวน (`frames`) และเวลาต่อเฟรม (`ms`) อยู่ใน `catalog.json`

## สิทธิ์ใช้

`people/` และ `monsters/` มาจาก Liberated Pixel Cup และ OpenGameArt.org สัญญา CC-BY-SA 3.0 ต้องคงเครดิตไว้เสมอ รายชื่อผู้วาดอยู่ใน [credits.html](credits.html)

`fx/ice/` สร้างจาก [pixelfx](https://github.com/patch-gg/pixelfx) © 2026 Patch และ Hugo Duprez สัญญา MIT ([LICENSE-pixelfx.md](LICENSE-pixelfx.md))

หมวดอื่นสร้างด้วย [OpenGameKit](https://github.com/selimagirel/OpenGameKit) © 2026 Selim.py สัญญา MIT ([LICENSE.md](LICENSE.md)) คำสั่ง `add` จดที่มาใน `CREDITS.md` ของอาณาจักรให้ ไม่มีตัวละคร Onyx, Sky และ Ruby เพราะเจ้าของไม่ให้แจกต่อ

สร้างใหม่ทั้งชุดด้วย `python3 art/library.py <โฟลเดอร์ OpenGameKit>` แล้วตามด้วย `python3 art/make.py lpc.py` และ `node art/pixelfx.mjs <โฟลเดอร์ pixelfx>`
