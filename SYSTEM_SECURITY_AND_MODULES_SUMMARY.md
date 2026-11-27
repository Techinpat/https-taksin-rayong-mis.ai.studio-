# สรุปภาพรวมระบบสารสนเทศวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (TRCT MIS) และการประเมินความเสี่ยงด้านความปลอดภัย

> **วันที่จัดทำรายงาน:** 26 พฤศจิกายน 2026  
> **ขอบเขตการตรวจสอบ:** โค้ด Frontend (`src/components/`, `Sidebar.tsx`, `App.tsx`) และ Backend (`server.ts`, `src/routes/`, `src/utils/authHelper.ts`)

---

## 1. สรุปจำนวนโมดูลทั้งหมดในระบบ

จากการตรวจสอบโครงสร้างเมนูใน [Sidebar.tsx](file:///g:/Sandbox/ระบบบริหารจัดการวิทยาลัยฯ/https-taksin-rayong-mis.ai.studio--main/https-taksin-rayong-mis.ai.studio--main/src/components/Sidebar.tsx) และไฟล์ Component/Route ในโปรเจกต์ พบจำนวนโมดูลและส่วนประกอบหลักดังนี้:

- **จำนวนเมนู/โมดูลในแถบเมนูด้านข้าง (`ALL_SIDEBAR_TABS`)**: **86 โมดูล** (กระจายอยู่ใน **18 กลุ่มงาน/หมวดหมู่**)
  - *แบ่งเป็นโมดูลเดิมของระบบ*: **61 โมดูล**
  - *แบ่งเป็นโมดูลใหม่ที่สร้างเพิ่มเติมล่าสุด*: **25 โมดูล** (ใน `src/components/*Module.tsx`)
- **จำนวนไฟล์ Component ระดับบนสุดใน `src/components/`**: **64 ไฟล์** (ไม่รวมโฟลเดอร์ย่อยตามกลุ่มงาน เช่น `academic/`, `hr/`, `student-affairs/`, `planning/`, `resources/` ฯลฯ)
- **จำนวนไฟล์ Backend API Routers ใน `src/routes/`**: **30 ไฟล์** (รวม endpoints กว่า 270+ เส้นทาง ภายใต้ `server.ts`)

### รายชื่อหมวดหมู่ในแถบเมนูด้านข้าง (18 หมวดหมู่)
1. ปฏิบัติการหลัก
2. โครงสร้างและบุคลากร
3. กลุ่มงานบริหารทรัพยากร
4. กลุ่มงานบริหารทรัพยากร / งานบุคคล
5. กลุ่มงานบริหารทรัพยากร / งานบุคลากรและวินัย
6. กลุ่มงานบริหารทรัพยากร / งานบุคลากรและพัฒนาคุณภาพ
7. กลุ่มงานบริหารทรัพยากร / งานพัสดุและสินทรัพย์
8. กลุ่มงานแผนงานและงบประมาณ
9. กลุ่มงานวิชาการ
10. กลุ่มงานกิจการนักเรียน / บริหารทั่วไป
11. กลุ่มงานกิจการนักเรียน / งานบุคคล
12. กลุ่มงานพัฒนานักเรียน นักศึกษา
13. ดูแลผู้เรียนและความปลอดภัย
14. บริการกลางและสื่อสารองค์กร
15. กลุ่มงานสื่อสารองค์กร / บริหารทั่วไป
16. กลุ่มงานบริหารทั่วไป / ศูนย์รับเรื่องร้องเรียนและธรรมาภิบาล (ITA)
17. ข้อมูลองค์กรและสถิติประจำปี
18. ระบบและบัญชีผู้ใช้

---

## 2. โมดูลที่มีความเสี่ยงต่อการถูกเจาะโดยแฮกเกอร์มากที่สุด (Top High-Risk Modules)

จากการวิเคราะห์สถาปัตยกรรมและซอร์สโค้ดจริงใน `server.ts`, `src/utils/authHelper.ts`, `src/components/AuthLoginView.tsx` และ `src/routes/` พบกลุ่มโมดูลที่มีความเสี่ยงสูงสุดเรียงตามลำดับผลกระทบ ดังนี้:

### อันดับ 1 (วิกฤต): ระบบยืนยันตัวตนและจัดการสิทธิ์ (`AuthLoginView.tsx` / `server.ts` Auth / `UserManagementView.tsx`)
- **เหตุผลที่เสี่ยงที่สุด:** เป็นประตูหลักของทั้ง 86 โมดูล หากถูกเจาะได้ แฮกเกอร์จะเข้าถึงสิทธิ์ `SUPER_ADMIN` และควบคุมระบบทั้งหมดของวิทยาลัยฯ ได้ทันที

### อันดับ 2 (สูงมาก): ศูนย์สำรองและกู้คืนข้อมูล (`BackupRecoveryCenterView.tsx` / `backupRecoveryCenterRoutes.ts`)
- **เหตุผล:** เก็บ Snapshot ข้อมูลทั้งระบบ (`students_std02`, `personnel`, `users`, `audit_logs`, `login_logs`) และมีความสามารถในการ Restore ทับฐานข้อมูลจริง หาก Token ของ `SUPER_ADMIN` หลุดหรือถูกปลอมแปลง จะเกิดการขโมยข้อมูลทั้งองค์กร (Mass Data Exfiltration) หรือทำลายข้อมูลได้

### อันดับ 3 (สูง): ระบบเชื่อมต่อ ศธ.02 และ Webhook ภายนอก (`Std02WebhookSyncView.tsx` / `std02Routes.ts` / `smartNotificationRoutes.ts`)
- **เหตุผล:** มี Endpoint ที่เปิดเป็น Public ไม่ผ่าน `requireAuth` เพื่อรับ Webhook จากภายนอก (`/api/std02/webhook/receive` และ `/api/smart-notifications/telegram-webhook`) ซึ่งเป็นจุดโจมตีจากอินเทอร์เน็ตโดยตรง

### อันดับ 4 (ปานกลาง-สูง): ระบบจัดการโมดูลภายนอก (`ExternalModulesManagerView.tsx` / `externalModulesRoutes.ts`)
- **เหตุผล:** อนุญาตให้ฝัง URL ภายนอกผ่าน `<iframe>` ร่วมกับนโยบาย CSP ที่เปิดกว้าง (`frame-src 'self' https: http: data: blob:`) ซึ่งเสี่ยงต่อการทำ Phishing หรือเปิดช่องให้โหลดหน้าเว็บอันตรายเข้ามาในบริบทของระบบ MIS

### อันดับ 5 (ปานกลาง): โมดูลที่เก็บข้อมูลอ่อนไหว PDPA และโมดูลที่ใช้ `localStorage`
- **เช่น:** `StudentRegistryView.tsx`, `ComplaintGrievanceModule.tsx`, `CctvRequestModule.tsx`, `AdmissionRecruitmentModule.tsx`
- **เหตุผล:** มีข้อมูลส่วนบุคคล (เลขบัตรประชาชน 13 หลัก, เกรด, ประวัติวินัย, เรื่องร้องเรียน/เบาะแสทุจริต) และสำหรับโมดูลฝั่ง Frontend ที่เก็บข้อมูลใน `localStorage` หากเกิดช่องโหว่ XSS ข้อมูลในเบราว์เซอร์จะถูกอ่านหรือแก้ไขได้โดยตรง

---

## 3. ช่องโหว่และจุดอ่อนด้านความปลอดภัยที่ตรวจพบในโค้ด

| ระดับความรุนแรง | ช่องโหว่ / จุดอ่อนที่พบ | ตำแหน่งที่พบในโค้ด | แนวทางแก้ไข (Remediation) |
| :--- | :--- | :--- | :--- |
| **Critical** | **Hardcoded Fallback `JWT_SECRET`**<br>มีค่า Default Secret ฝังอยู่ในโค้ด หากไม่ได้ตั้งค่า env `JWT_SECRET` ใน Production แฮกเกอร์ที่รู้โค้ดสามารถปลอมแปลง JWT (HS256) เป็น `SUPER_ADMIN` ได้ | `src/utils/authHelper.ts` (บรรทัด 13–16) | บังคับให้ระบบ Throw Error และไม่ยอมสตาร์ทหากไม่มี `process.env.JWT_SECRET` ที่มีความยาว/ความสุ่มสูงใน Production |
| **High** | **Public Self-Registration (`/api/auth/register`) เปิดให้สมัครโดยไม่ต้องรออนุมัติ**<br>เส้นทาง `/api/auth/register` อยู่ใน `PUBLIC_API_EXACT` และออก JWT ใช้งานได้ทันทีโดยไม่มี Admin Approval หรือ Email Verification | `server.ts` (บรรทัด 752, 923–942) | ปิด Public Self-Registration หรือบังคับสถานะ `is_active: false` เพื่อรอผู้ดูแลระบบอนุมัติก่อนออก JWT |
| **High** | **จัดเก็บ JWT Token ไว้ใน `localStorage` ร่วมกับ CSP แบบ `'unsafe-inline' 'unsafe-eval'`**<br>CSP อนุญาต inline script และ eval ขณะที่ Frontend เก็บ Token ไว้ใน `localStorage` หากเกิด XSS จะถูกขโมย Session Token ได้ทันที | `src/components/AuthLoginView.tsx` (บรรทัด 153–154), `server.ts` (บรรทัด 512) | ใช้ `HttpOnly; Secure; SameSite=Lax` Cookie เพียงอย่างเดียว ลบการเก็บ JWT ใน `localStorage` และตัด `'unsafe-inline'` / `'unsafe-eval'` ออกจาก CSP |
| **High** | **การล็อกอินนักเรียน/ผู้ปกครองด้วยข้อมูลที่คาดเดาได้ง่าย**<br>`/api/auth/student-login` ใช้ `student_code` คู่กับ `citizen_id` หรือ `birth_date` และมีระบบ Auto-Provision บัญชี | `server.ts` (บรรทัด 750, 973–990) | เพิ่มการยืนยันตัวตนแบบ OTP/รหัสผ่านที่ตั้งเอง หรือจำกัด Rate Limit เฉพาะ Endpoint นี้ให้เข้มงวด (เช่น 5 ครั้ง/15 นาที) |
| **Medium** | **Public Webhooks ที่ข้าม `requireAuth`**<br>`/api/std02/webhook/receive` และ `/api/smart-notifications/telegram-webhook` อยู่ใน `PUBLIC_API_EXACT` | `server.ts` (บรรทัด 760–761) | ตรวจสอบ Cryptographic Signature / Secret Header (`X-Telegram-Bot-Api-Secret-Token`, HMAC-SHA256) ทุกครั้งก่อนประมวลผล Payload |
| **Medium** | **ข้อมูลใน `localStorage` ของโมดูล Standalone ฝั่ง Client**<br>โมดูลใหม่ทั้ง 25 โมดูลทำงานแบบ Standalone ผ่าน `localStorage` ทำให้ข้อมูลไม่ถูกควบคุมสิทธิ์ฝั่ง Server (RBAC) | `src/components/*Module.tsx` | ทยอยย้ายการจัดเก็บข้อมูลสำคัญ (เช่น คะแนนพฤติกรรม, ร้องเรียน ITA, สัญญาพัสดุ) ไปยัง PostgreSQL API ที่ผ่าน `requireAuth` และ `requireRole` |

---

## 4. ข้อดีด้านความปลอดภัยที่มีอยู่แล้วในระบบ (Observed Strengths)
- **Password Hashing:** ใช้ `crypto.scryptSync` พร้อม Random 16-byte Salt และเทียบค่าด้วย `crypto.timingSafeEqual` (`src/utils/authHelper.ts`)
- **SQL Injection Protection:** ใช้ Parameterized Queries (`$1, $2, ...`) ใน `src/db/pgRepository.ts` ช่วยป้องกัน SQL Injection ในชั้นฐานข้อมูล
- **Security Headers & Rate Limiting:** มี Middleware ตั้งค่า `X-Content-Type-Options: nosniff`, `X-Frame-Options: SAMEORIGIN`, `Strict-Transport-Security` และระบบ Rate Limiting + Audit Log ใน `server.ts`
