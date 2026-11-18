# คู่มือการติดตั้งและบริหารจัดการระบบ (Administrator Deployment Guide)
## ระบบสารสนเทศเพื่อการบริหารจัดการ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
### สังกัดองค์การบริหารส่วนจังหวัดระยอง (Decoupled Architecture & RBAC System)

---

### 1. ภาพรวมสถาปัตยกรรมระบบ (System Architecture Overview)
ระบบถูกออกแบบด้วยสถาปัตยกรรม **Decoupled Architecture** ตามระเบียบราชการและมาตรฐานความปลอดภัยสากล:
- **Core Engine:** Node.js (v20+) + Express + TypeScript + React 19 + Tailwind CSS
- **Database Model:** โครงสร้างข้อมูลตาราง `data_records` แยกเป็นอิสระจากตารางกลุ่มงาน (`departments`) โดยไม่มีคอลัมน์ `dept_id` การผูกภาระงานทำผ่านตาราง `module_assignments` เพื่อให้สามารถลากย้าย Bubble โยกย้ายภาระงานข้ามกลุ่มงานได้โดยข้อมูลธุรกรรมในอดีตไม่สูญหาย
- **Security & RBAC:** Multi-Tier RBAC 4 ระดับ (Super Admin, Deputy Admin, Department Admin, Module Lead), ระบบถอดรหัสลายเซ็นดิจิทัลพร้อมรหัส PIN 6 หลัก, ระบบ Geo-IP Firewall ตรวจจับภัยคุกคามไซเบอร์ และระบบคุ้มครองข้อมูลส่วนบุคคลตาม พ.ร.บ. PDPA

---

### 2. ข้อกำหนดทางฮาร์ดแวร์และซอฟต์แวร์ (System Requirements)
| รายการ | ขั้นต่ำ (Minimum) | แนะนำสำหรับ Production (Recommended) |
| :--- | :--- | :--- |
| **CPU** | 2 vCPU Cores | 4 vCPU Cores หรือสูงกว่า |
| **RAM** | 4 GB | 8 GB - 16 GB |
| **Disk Storage** | 40 GB SSD | 120 GB NVMe SSD (สำหรับเก็บไฟล์สารบรรณและสำรองข้อมูล) |
| **Operating System** | Ubuntu 22.04 LTS / Debian 12 | Ubuntu 22.04 LTS หรือ Rocky Linux 9 |
| **Docker Engine** | Docker Engine 24.0+ | Docker Engine 26.0+ และ Docker Compose v2 |

---

### 3. ขั้นตอนการติดตั้งด้วย Docker Compose (Fast Deployment)

#### ขั้นตอนที่ 1: เตรียมสภาพแวดล้อมบน Server
```bash
# อัปเดตแพ็กเกจระบบปฏิบัติการ
sudo apt-get update && sudo apt-get upgrade -y

# ติดตั้ง Docker และ Docker Compose
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
```

#### ขั้นตอนที่ 2: โคลนโค้ดและตั้งค่าไฟล์ Environment
```bash
# นำโปรเจกต์เข้าสู่ Server ของวิทยาลัยฯ
cd /opt
sudo git clone https://github.com/taksin-rayong/mis-decoupled.git taksin-mis
cd taksin-mis

# คัดลอกและแก้ไขไฟล์ .env
cp .env.example .env
nano .env
```

#### ขั้นตอนที่ 3: สั่งรันระบบผ่าน Docker Compose
```bash
# สั่งสร้าง Container และรันในพื้นหลัง
docker compose up -d --build

# ตรวจสอบสถานะการทำงานของทุก Service
docker compose ps
```

---

### 4. การจัดการสำรองข้อมูลและการกู้คืนระบบ (Disaster Recovery & Backup)

#### การสำรองข้อมูลแบบ Manual (One-Click Backup via Terminal)
```bash
# สั่งสำรองข้อมูลฐานข้อมูล PostgreSQL ทันที
docker exec -t taksin_rayong_mis_postgres pg_dump -U taksin_admin taksin_mis_decoupled | gzip > /app/backups/backup_manual_$(date +%Y%m%d_%H%M%S).sql.gz

# สั่งสำรองไฟล์เอกสารแนบและลายเซ็นดิจิทัล
tar -czvf /app/backups/storage_archive_$(date +%Y%m%d).tar.gz /app/storage
```

#### การกู้คืนระบบจากไฟล์สำรอง (Disaster Recovery Restore)
```bash
# แตกไฟล์และกู้คืนฐานข้อมูลกลับสู่ระบบ
gunzip < /app/backups/backup_target.sql.gz | docker exec -i taksin_rayong_mis_postgres psql -U taksin_admin -d taksin_mis_decoupled
```

---

### 5. นโยบายความปลอดภัยไซเบอร์ (Cybersecurity & Firewall Policy)
1. **Geo-IP Whitelisting:** ระบบจะอนุญาตการเข้าถึงเฉพาะจาก IP ในประเทศไทย (TH) และบล็อกประเทศกลุ่มเสี่ยงด้านการโจรกรรมไซเบอร์ (เช่น รัสเซีย เกาหลีเหนือ และโหนด Tor Exit) โดยอัตโนมัติ
2. **การปลดบล็อก IP พิเศษ (Whitelist Override):** สำหรับผู้บริหารหรือคณะทำงานที่ไปราชการต่างประเทศ สามารถเพิ่ม IP ลงในตัวแปร `ADMIN_IP_WHITELIST` ในไฟล์ `.env` ได้
3. **การเปลี่ยนรหัสผ่าน Master Admin ครั้งแรก:** แนะนำให้เปลี่ยนรหัสผ่านและ JWT Secret ใน `.env` ทันทีหลังจากติดตั้งครั้งแรก

---

### 6. ข้อมูลติดต่อทีมสนับสนุนทางเทคนิค
- **งานศูนย์เทคโนโลยีสารสนเทศ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง**
- **ฝ่ายพัฒนาระบบดิจิทัล องค์การบริหารส่วนจังหวัดระยอง**
- เว็บไซต์หลัก: `https://taksinrayong.ac.th`
