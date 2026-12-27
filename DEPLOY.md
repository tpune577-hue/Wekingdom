# เอาเกมขึ้นออนไลน์ (Render + Supabase แผนฟรี)

รหัสลับทุกตัวใส่ในหน้า Render เท่านั้น ห้ามใส่ใน repo หรือส่งในแชต

## 1. Supabase: ที่เก็บเซฟ

1. สร้างโปรเจกต์ใหม่ที่ [supabase.com](https://supabase.com) เลือก region **Singapore** และให้ระบบสุ่มรหัสฐานข้อมูล (ตัวอักษรกับตัวเลขล้วน จะได้ไม่ต้องแปลงรหัสใน URL)
2. กด **Connect** แล้วคัดลอก connection string แบบ **Session pooler** (port `5432`, host ลงท้าย `pooler.supabase.com`)
   อย่าใช้ Direct connection เพราะแผนฟรีต่อได้ผ่าน IPv6 เท่านั้น
3. แทน `[YOUR-PASSWORD]` ด้วยรหัสฐานข้อมูล เก็บไว้ใส่เป็น `DATABASE_URL`

ไม่ต้องสร้างตารางเอง เซิร์ฟเวอร์สร้างให้ตอนเริ่ม (`center/server/schema.sql`)

## 2. GitHub: ล็อกอิน

ไปที่ GitHub → Settings → Developer settings → OAuth Apps → New OAuth App

- Homepage URL: `https://wekingdom.onrender.com`
- Authorization callback URL: `https://wekingdom.onrender.com/auth/callback`

เก็บ Client ID และกด Generate a new client secret

## 3. Render: ตัวเกม

1. ที่ [render.com](https://render.com) เลือก **New → Blueprint** แล้วเลือก repo นี้ Render จะอ่าน `render.yaml` เอง
2. ใส่ค่า

| ชื่อ | ค่า |
|---|---|
| `DATABASE_URL` | จากข้อ 1 |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | จากข้อ 2 |
| `ALLOWED_GITHUB` | ชื่อผู้ใช้ GitHub ที่เล่นได้ คั่นด้วยจุลภาค เช่น `poon,mali` ถ้าเว้นว่าง ใครมีบัญชี GitHub ก็เข้าได้ |

3. ถ้า URL ที่ Render ให้ไม่ใช่ `wekingdom.onrender.com` ให้กลับไปแก้ URL ทั้งสองช่องในข้อ 2

## ควรรู้

- ไม่มีใครเล่น 15 นาที เซิร์ฟเวอร์จะหลับ คนแรกที่เข้ารอราว 1 นาที พืชยังโตตามเวลาจริง
- push ขึ้น `main` แล้ว Render จะ deploy ใหม่ ผู้เล่นหลุดชั่วครู่แล้วต่อกลับเอง การต่อสู้ที่ค้างอยู่จะถูกยกเลิก
- แผนฟรีของ Render ส่งข้อมูลออกได้ 5 GB ต่อเดือน ไฟล์เกมถูกบีบอัดและเบราว์เซอร์จำไว้แล้ว
- Supabase จะพักโปรเจกต์เมื่อไม่มีการใช้งานราว 1 สัปดาห์ ถ้าเกมค้างที่หน้าโหลด ให้เข้าไปกดเปิดโปรเจกต์
- แผนฟรีของ Supabase ไม่มีการสำรองอัตโนมัติ สำรองเองด้วย `pg_dump "$DATABASE_URL" -n realm > backup.sql`

## ทดสอบส่วนออนไลน์ในเครื่อง

`TEST_DATABASE_URL=postgres://… npm test` ใช้ฐานข้อมูลเปล่าเท่านั้น เพราะการทดสอบจะลบ schema `realm`
