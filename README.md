# JOBJOB — ศูนย์ควบคุมโปรเจกต์และงบประมาณ (Project & Budget Command Center)

เว็บแอปพลิเคชันสำหรับติดตามหลายโปรเจกต์พร้อมกัน ตรวจสอบความคืบหน้าของงาน ปักหมุดงานที่ค้าง/ติดปัญหา และควบคุมงบประมาณพร้อมบันทึกค่าใช้จ่ายในแดชบอร์ดเดียว (ภาษาไทยทั้งหมด)

## คุณสมบัติหลัก
- **Brand & Theme:** โลโก้ `JOB·JOB` สองโทนสี พร้อมสลับ **Clean Studio Light Mode** (ค่าเริ่มต้น) และ **Command Dark Mode** บันทึกอัตโนมัติใน `localStorage`
- **KPI Summary 4 การ์ด:** จำนวนโปรเจกต์ที่กำลังทำ, งานค้าง/ติดปัญหา (คลิกเพื่อกรองทันที), งบประมาณรวมทั้งหมด, ยอดใช้จ่ายสะสม & คงเหลือ พร้อม Progress Bar
- **มุมมองการ์ด & มุมมองตาราง:** สลับดูแบบ Card Grid (5 องค์ประกอบหลักสะอาดตา) หรือ Table View สำหรับโปรเจกต์จำนวนมาก พร้อมตัวกรองสถานะและการเรียงลำดับ
- **Traffic Light Status System:**
  - เขียว (`#10B981`): ปกติ / เสร็จแล้ว
  - เหลืองอำพัน (`#F59E0B`): ใช้งบ 80%–99% / เดดไลน์เหลือไม่เกิน 3 วัน
  - แดง (`#EF4444`): ติดปัญหา / เกินงบ (100%+) / เลยกำหนด
- **Slide-over Project Detail Drawer:** แท็บจัดการงานย่อย (ปักหมุดงานติดปัญหาด้านบนสุด, ติ๊กเสร็จคำนวณ `%` เรียลไทม์) และแท็บงบประมาณ + ตารางบันทึกค่าใช้จ่ายพร้อมแนบสลิป
- **บันทึกค่าใช้จ่ายด่วน (< 5 วินาที):** กรอก 4 ช่องหลักแล้วกด `Enter` อัปเดต KPI, Progress Bar และกราฟ Donut (Chart.js) ทันที

## การติดตั้งและเริ่มต้นใช้งาน

```bash
npm install
npm run build:css
npm start
```

เปิดเบราว์เซอร์ไปที่ `http://localhost:3000`

### การตั้งค่าล็อกอินด้วย Google (Google OAuth 2.0)
ข้อมูลโปรเจกต์ งานย่อย และค่าใช้จ่ายทั้งหมดจะแยกเก็บและแสดงผลเฉพาะตามอีเมลที่ล็อกอิน (`ownerEmail`):
1. ไปที่ [Google Cloud Console — Credentials](https://console.cloud.google.com/apis/credentials) แล้วสร้าง **OAuth 2.0 Client ID** (ประเภท Web application)
2. ตั้งค่า:
   - **Authorized JavaScript origins:** `http://localhost:3000`
   - **Authorized redirect URIs:** `http://localhost:3000/auth/google/callback`
3. เพิ่มค่าลงในไฟล์ `.env`:
   ```env
   GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-client-secret
   GOOGLE_CALLBACK_URL=http://localhost:3000/auth/google/callback
   SESSION_SECRET=your-long-random-secret
   ```
4. รีสตาร์ตเซิร์ฟเวอร์ — ปุ่ม **"เข้าสู่ระบบด้วย Google"** จะเปิดใช้งานจริงทันที (และโหมดทดสอบ Dev Mode จะถูกปิดอัตโนมัติ)

### การ Deploy ขึ้น Vercel
1. ไปที่ https://vercel.com/new → Import Git Repository (`JOBJOB`)
2. Vercel จะอ่านค่าจาก [vercel.json](file:///d:/Programer/Visual%20Studio/JOBJOB/vercel.json) (`buildCommand: npm run build`, `outputDirectory: public`) ให้อัตโนมัติ
3. ตั้งค่า **Environment Variables** บน Vercel Project Settings:
   - `MONGO_URI` (หรือ `MONGODB_URI`) — Connection String ของ MongoDB Atlas *(ต้องเปิด IP `0.0.0.0/0` ใน MongoDB Atlas → Network Access)*
   - `GOOGLE_CLIENT_ID` — OAuth Client ID
   - `GOOGLE_CLIENT_SECRET` — OAuth Client Secret
   - `SESSION_SECRET` — รหัสลับสุ่มยาวๆ สำหรับเซ็น Session Cookie
   - *(ไม่บังคับ)* `GOOGLE_CALLBACK_URL` — หากไม่ใส่ ระบบจะสร้าง `https://<โดเมน-vercel>/auth/google/callback` ให้อัตโนมัติ
4. หลัง Deploy เสร็จ นำโดเมนจริง (เช่น `https://jobjob.vercel.app`) ไปเพิ่มใน **Google Cloud Console → OAuth 2.0 Client**:
   - **Authorized JavaScript origins:** `https://jobjob.vercel.app`
   - **Authorized redirect URIs:** `https://jobjob.vercel.app/auth/google/callback`

### ฐานข้อมูล (MongoDB + Local JSON Fallback)
- หากยังไม่ได้ตั้งค่า `MONGODB_URI` ในไฟล์ `.env` ระบบจะสลับไปใช้ฐานข้อมูลไฟล์ JSON ภายในเครื่อง (`data/db.json`) พร้อมข้อมูลตัวอย่างภาษาไทย 5 โปรเจกต์ให้อัตโนมัติ
- หากต้องการเชื่อมต่อ MongoDB ให้คัดลอก `.env.example` เป็น `.env` แล้วระบุ `MONGODB_URI`
- รีเซ็ตข้อมูลตัวอย่างใหม่ได้ตลอดเวลาด้วยคำสั่ง:
  ```bash
  npm run seed -- --force
  ```

## REST API Endpoints
- `GET /api/dashboard/summary` — สรุป KPI, สัดส่วนหมวดหมู่, รายการเบิกจ่ายล่าสุด และรายการโปรเจกต์ทั้งหมด
- `GET / POST /api/projects` — ดูรายการ / สร้างโปรเจกต์ใหม่
- `GET / PATCH / PUT / DELETE /api/projects/:id` — ดูรายละเอียดพร้อมงานและค่าใช้จ่าย / แก้ไข / ลบโปรเจกต์
- `GET / POST /api/tasks` | `PATCH / PUT / DELETE /api/tasks/:id` — จัดการงานย่อย
- `GET / POST /api/expenses` | `PATCH / PUT / DELETE /api/expenses/:id` — จัดการค่าใช้จ่าย (รองรับทั้ง JSON และ `multipart/form-data` สำหรับอัปโหลดสลิปลง `/uploads`)
