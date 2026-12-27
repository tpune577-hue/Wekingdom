# กติกาสำหรับ AI ที่ช่วยสร้างอาณาจักรนี้

repo นี้มีแต่ข้อมูลและภาพ ตัวเกมอยู่ที่ repo ของ center

- ใช้ได้เฉพาะไฟล์ `.json` `.tmj` `.tsj` `.png` `.md` และฉากใน `iso/` ห้ามเพิ่มโค้ด ตัวตรวจจะปฏิเสธทั้งอาณาจักร
- ID ทุกตัวขึ้นต้นด้วย `<id อาณาจักร>:` และใช้ a-z 0-9 _
- ห้ามแต่งชนิดไอเทม ขั้นเควสต์ หรือฟิลด์ใหม่ ชนิดที่มีจริงอยู่ใน `center/core/types.ts` และเพดานตัวเลขอยู่ใน `center/core/rules.ts`
- ขั้นเควสต์มี `talk` `kill` `collect` `deliver` `harvest` `craft` `visit`
- สูตรใน `recipes/*.json`: `{id, name, station, inputs: {ไอเทม: จำนวน}, output, count, quest?}` ของที่ได้ต้องราคารวมไม่เกิน 1.5 เท่าของวัตถุดิบ
- `requires` ของเควสต์เป็น ID เดียวหรือหลาย ID ก็ได้
- `pass` ใน `kingdom.json` คือไอเทมที่ต้องมีก่อนใช้ประตูออกจากอาณาจักรนี้ (ไม่ใส่ก็ได้)
- `graduation` ใน `kingdom.json` คือเควสต์สุดท้ายของด่านเริ่มเกม ใช้กับอาณาจักรแรกเท่านั้น จบแล้วเกมจะชวนไปสร้างอาณาจักร
- แก้เสร็จต้องรันใน center: `npm run check -- <โฟลเดอร์นี้>` และแก้จนผ่าน
- ภาพ: tile 32×32, ตัวละครใช้ไฟล์ `walk.png` 576×256 จาก https://liberatedpixelcup.github.io/Universal-LPC-Spritesheet-Character-Generator ได้ตรง ๆ (แบบเดิม 32×48 ก็ยังใช้ได้), มอนสเตอร์ช่องจัตุรัส 32 ถึง 256 หันซ้าย เรียงแนวนอน ท่ายืนก่อนแล้วต่อด้วยท่าโจมตี บอกจำนวนใน `"anim": {"idle": 4, "attack": 4}`, ฉากต่อสู้ 800×450
- โทนภาพ: เขียวมะกอกและน้ำตาลหม่น แสงส้มจากตะเกียงเป็นหย่อม ไล่สีเป็นขั้น เส้นขอบใช้เฉพาะตัวละคร
- คลังกลางมีภาพ เสียง และแผนที่ให้หยิบ: ใน center รัน `npm run library -- <คำค้น>` และ `npm run library -- add <id> <โฟลเดอร์นี้>`
- มอนสเตอร์ใส่ `sound` และ `fx` เป็น ID จากคลังได้ เช่น `"sound": "sfx/creatures/goblin"`, `"fx": "fx/attack/fireball"` ไม่ต้องคัดลอกไฟล์
- มอนสเตอร์มีหลายท่าได้ด้วย `moves` ไม่เกิน 6 ท่า ใช้วนตามลำดับ แรงเท่าโจมตีธรรมดา เช่น `"moves": [{ "name": "พ่นน้ำแข็ง", "fx": "fx/ice/frost-breath" }, { "name": "พายุหิมะ", "fx": "fx/ice/blizzard", "rage": true }]` ท่าที่มี `rage` ใช้ได้หลัง phase `rage`
- ใช้เฉพาะภาพที่มีสิทธิ์ใช้ และจดที่มาใน `CREDITS.md`

## แผนที่ (Tiled)

- orthogonal, 32×32, ไม่ใช่ infinite, layer format เป็น CSV
- tile layer ชื่อ `ground` `detail` `walls` `above`; tile ใน `walls` เดินทะลุไม่ได้
- object ใช้ช่อง Class: `spawn`, `portal` {to, spawn}, `worldgate`, `npc`, `monster` {count}, `plot`, `light` {color, radius, flicker}, `sign` {text}, `gather` {item, minutes, verb, image}, `station` {title}
- `gather` แยกเวลาเป็นรายคน ใส่ `verb` เช่น ขุด และ `image` เป็นไฟล์ใน `images/` ได้
- ช่อง Name ของ `station` เช่น `furnace` ต้องตรงกับ `station` ใน `recipes/*.json`
- ช่อง Name ของ `npc` และ `monster` คือ ID เช่น `tune:slime`
- `iso/<แผนที่>/` คือฉากมุมเฉียงที่สร้างจากแผนที่ด้วย `art/iso/make.py` ของ center ห้ามแก้มือ แก้พื้น ผนัง ของ ป้าย แปลง หรือโต๊ะงานแล้วต้องสร้างใหม่ ไม่อย่างนั้นเกมจะใช้แผนที่แบบตาราง ส่วน NPC มอนสเตอร์ และจุดเกิดย้ายได้เลย
- ค่าของแผนที่: `title` `ambient` `haze` `battleBg` `levelCap` `weather` (มี `snow` = หิมะตก) และ `warp` (bool, `false` = วาร์ปจากแผนที่ย่อมาไม่ได้ ใช้กับห้องบอส ปกติผู้เล่นวาร์ปกลับมาแผนที่ที่เคยเดินถึงได้)
- เควสต์สอนสกิลได้ด้วย `rewards.skill` (มี `frost` = เยือกแข็ง) ผู้เล่นได้สกิลเมื่อจบเควสต์ และใช้ได้ทุกอาณาจักร
