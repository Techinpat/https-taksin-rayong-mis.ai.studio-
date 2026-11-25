import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Compass,
  ShieldCheck,
  GraduationCap,
  BookOpen,
  Users,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  ArrowUpRight,
  Lightbulb,
  Sparkles,
  ListChecks,
} from 'lucide-react';

export type TourRoleKey = 'ADMIN' | 'TEACHER' | 'STUDENT' | 'PARENT';

export interface RoleTourStep {
  id: string;
  stepNumber: number;
  title: string;
  menuLabel: string;
  targetTabId: string;
  summary: string;
  howToSteps: string[];
  tip: string;
}

export interface RoleTourProfile {
  key: TourRoleKey;
  label: string;
  shortLabel: string;
  subtitle: string;
  accentBg: string;
  accentText: string;
  accentBorder: string;
  badgeClass: string;
  icon: React.ComponentType<{ className?: string }>;
  steps: RoleTourStep[];
}

const ROLE_TOUR_PROFILES: Record<TourRoleKey, RoleTourProfile> = {
  ADMIN: {
    key: 'ADMIN',
    label: 'แอดมิน / ผู้บริหาร',
    shortLabel: 'แอดมิน',
    subtitle: 'สำหรับผู้ดูแลระบบ ผู้บริหารสถานศึกษา หัวหน้ากลุ่มงาน และหน่วยงานต้นสังกัด',
    accentBg: 'bg-rose-50',
    accentText: 'text-rose-700',
    accentBorder: 'border-rose-200',
    badgeClass: 'bg-rose-600 text-white',
    icon: ShieldCheck,
    steps: [
      {
        id: 'admin-step-1',
        stepNumber: 1,
        title: 'ติดตามภาพรวมผู้บริหาร (MIS Dashboard)',
        menuLabel: 'แดชบอร์ดผู้บริหาร (MIS)',
        targetTabId: 'executive_dashboard',
        summary:
          'ศูนย์รวมข้อมูลสถิติสำคัญของวิทยาลัยฯ แบบเรียลไทม์ ทั้งจำนวนผู้เรียน บุคลากร สถานะงบประมาณ และความก้าวหน้าของทุกกลุ่มงานในหน้าจอเดียว',
        howToSteps: [
          'เลือกเมนู "แดชบอร์ดผู้บริหาร (MIS)" จากแถบด้านซ้ายหมวดปฏิบัติการหลัก',
          'ตรวจสอบการ์ด KPI สรุปยอดรวมและกราฟเปรียบเทียบข้อมูลแต่ละกลุ่มงาน',
          'สลับดูมุมมองระดับต้นสังกัดได้ที่เมนู "Executive Dashboard สำหรับต้นสังกัด" (สำหรับผู้มีสิทธิ์)',
        ],
        tip: 'สามารถกดปุ่ม "ซิงค์ข้อมูล" บนแถบด้านบนได้ตลอดเวลาเพื่อดึงข้อมูลล่าสุดจากฐานข้อมูลกลาง',
      },
      {
        id: 'admin-step-2',
        stepNumber: 2,
        title: 'จัดการงานค้างและแจ้งเตือนสถานะงาน',
        menuLabel: 'งานของฉัน (My Workspace) & แจ้งเตือน',
        targetTabId: 'my_workspace',
        summary:
          'รวมรายการงานที่รออนุมัติ หนังสือเวียนล่าสุด และกระดิ่งแจ้งเตือนสถานะงานอัจฉริยะ เพื่อให้ไม่พลาดเอกสารสำคัญที่ต้องพิจารณา',
        howToSteps: [
          'กดที่ไอคอนกระดิ่งมุมขวาบนเพื่อดูแจ้งเตือนด่วน หรือเข้าเมนู "งานของฉัน (My Workspace)"',
          'ตรวจสอบรายการรออนุมัติและกดเข้าสู่ระบบที่เกี่ยวข้องได้ทันทีจากลิงก์ในแจ้งเตือน',
        ],
        tip: 'ควรตรวจสอบกระดิ่งแจ้งเตือนทุกเช้าก่อนเริ่มปฏิบัติงานเพื่อเคลียร์รายการเร่งด่วน',
      },
      {
        id: 'admin-step-3',
        stepNumber: 3,
        title: 'สารบรรณอิเล็กทรอนิกส์และสายอนุมัติเอกสาร',
        menuLabel: 'ระบบสารบรรณอิเล็กทรอนิกส์ (E-Saraban)',
        targetTabId: 'e_saraban_audit',
        summary:
          'ลงทะเบียนรับ-ส่งหนังสือราชการ แนบไฟล์ PDF/ZIP กำหนดความเร่งด่วน เวียนหนังสือกองกลาง และตรวจสอบประวัติ Audit Trail ย้อนหลัง',
        howToSteps: [
          'เข้าเมนู "ระบบสารบรรณอิเล็กทรอนิกส์ (E-Saraban & Audit Trail)" ในกลุ่มงานบริหารทรัพยากร',
          'กด "ลงทะเบียนหนังสือรับ/ส่ง" เลือกระดับความเร่งด่วน หรือเปิดใช้ "หนังสือกองกลาง" เพื่อแจ้งทุกคน',
          'ใช้ปุ่ม "ปักหมุด (Pin)" เพื่อดันหนังสือสำคัญให้อยู่บนสุด และตรวจสอบสายอนุมัติได้ที่เมนู "สายอนุมัติเอกสาร"',
        ],
        tip: 'ทุกการเปิดอ่าน ดาวน์โหลด และลงนามเอกสารจะถูกบันทึกใน Audit Trail อัตโนมัติ',
      },
      {
        id: 'admin-step-4',
        stepNumber: 4,
        title: 'บริหารจัดการโครงการและงบประมาณครบวงจร',
        menuLabel: 'ระบบบริหารจัดการโครงการครบวงจร (Project Lifecycle & Budget)',
        targetTabId: 'project_lifecycle_budget',
        summary:
          'ควบคุมวงจรโครงการตั้งแต่เสนอขออนุมัติ การอนุมัติ/ส่งกลับแก้ไข ยืม-คืนเงินทดรอง แนบใบเสร็จ ภาพกิจกรรม ประเมินผล และพิมพ์เล่มรายงาน A4',
        howToSteps: [
          'ตรวจสอบยอดงบประมาณรวม ยอดอนุมัติ ยอดยืมเงินทดรอง ยอดจ่ายจริง และเงินเหลือคืนจากการ์ดสรุป 5 ใบ',
          'พิจารณาอนุมัติหรือส่งกลับแก้ไขโครงการที่ยื่นเข้ามาในแท็บ "ทะเบียนคุมและอนุมัติโครงการ"',
          'ติดตามวันครบกำหนดส่งใช้เงินยืมทดรอง และกด "สร้างรายงานผลการดำเนินโครงการ (Print / PDF A4)" ได้ทันที',
        ],
        tip: 'สามารถกรองโครงการแยกตาม 6 ประเภทหลัก เช่น โครงการกีฬาภายใน โครงการฝึกอบรม หรือมาตรฐานวิชาชีพ',
      },
      {
        id: 'admin-step-5',
        stepNumber: 5,
        title: 'ทะเบียนนักเรียนและเชื่อมต่อระบบ ศธ.02 (STD02 Sync)',
        menuLabel: 'เชื่อมต่อระบบ ศธ.02 (STD02 Sync)',
        targetTabId: 'std02_sync',
        summary:
          'ซิงค์ข้อมูลนักเรียน/นักศึกษาด้วยรหัสนักเรียนและเลขบัตรประชาชนแบบปลอดภัย โดยไม่เขียนทับข้อมูลภายในของวิทยาลัยฯ',
        howToSteps: [
          'เข้าเมนู "เชื่อมต่อระบบ ศธ.02 (STD02 Sync)" ภายใต้หมวดดูแลผู้เรียนและความปลอดภัย',
          'ตรวจสอบตารางเปรียบเทียบข้อมูลเก่า-ใหม่ (Diff Preview) และติ๊กเลือกเฉพาะรายการที่ต้องการอัปเดต',
          'ยืนยันการส่งข้อมูลขึ้น ศธ.02 พร้อมตรวจสอบประวัติการซิงค์และ Snapshot สำรองข้อมูลก่อนหน้า',
        ],
        tip: 'ข้อมูลภายใน เช่น ห้องสมุด ทุนการศึกษา และ Smart-Gate จะถูกปกป้องไม่ให้ถูกเขียนทับโดยอัตโนมัติ',
      },
      {
        id: 'admin-step-6',
        stepNumber: 6,
        title: 'จัดการผู้ใช้งาน (RBAC) มอบหมายสิทธิ์ และตั้งค่าระบบ',
        menuLabel: 'จัดการผู้ใช้งาน (RBAC) & มอบหมายงาน',
        targetTabId: 'users',
        summary:
          'บริหารบัญชีผู้ใช้ กำหนดบทบาท 4 กลุ่มหลัก มอบหมายเมนูเสริมให้บุคลากร และดูแลความปลอดภัย/การสำรองข้อมูล',
        howToSteps: [
          'ใช้เมนู "จัดการผู้ใช้งาน (RBAC)" เพื่อเพิ่ม แก้ไข หรือกำหนด Role ของบุคลากรและผู้เรียน',
          'ใช้เมนู "มอบหมายงานและจัดการสิทธิ์ผู้ใช้" เพื่อเปิดสิทธิ์เมนูเฉพาะทางเพิ่มเติมรายบุคคล',
          'สำหรับแอดมินหลัก สามารถเข้า "ระบบสำรองและกู้คืนข้อมูล" และ "ตั้งค่าระบบ" เพื่อตรวจสอบสถานะทั้งหมด',
        ],
        tip: 'หากต้องการทดสอบหน้าจอของบทบาทอื่น สามารถดูคู่มือสลับแท็บในหน้าต่างนี้หรือใช้โหมดตรวจสอบสิทธิ์ได้',
      },
    ],
  },
  TEACHER: {
    key: 'TEACHER',
    label: 'ครู / บุคลากร',
    shortLabel: 'ครู',
    subtitle: 'สำหรับครูผู้สอน ครูที่ปรึกษา หัวหน้าแผนกวิชา และบุคลากรสายสนับสนุน',
    accentBg: 'bg-emerald-50',
    accentText: 'text-emerald-700',
    accentBorder: 'border-emerald-200',
    badgeClass: 'bg-emerald-600 text-white',
    icon: GraduationCap,
    steps: [
      {
        id: 'teacher-step-1',
        stepNumber: 1,
        title: 'เช็คภาระงานประจำวันและหนังสือเวียน',
        menuLabel: 'งานของฉัน (My Workspace)',
        targetTabId: 'my_workspace',
        summary:
          'หน้าแรกสำหรับครูและบุคลากรเพื่อดูงานที่ได้รับมอบหมาย หนังสือเวียนกองกลางจากสารบรรณ และแจ้งเตือนเร่งด่วน',
        howToSteps: [
          'คลิกเมนู "งานของฉัน (My Workspace)" ด้านซ้ายบนสุดของแถบเมนู',
          'ตรวจสอบการแจ้งเตือนที่ไอคอนกระดิ่งมุมขวาบน เพื่อดูคำสั่งสอนแทน หรืองานอนุมัติที่เกี่ยวข้อง',
        ],
        tip: 'สามารถใช้ปุ่ม "ก (100%)" บนแถบด้านบนเพื่อขยายขนาดตัวอักษรให้ใหญ่ขึ้น (110% / 120%) ตามความถนัด',
      },
      {
        id: 'teacher-step-2',
        stepNumber: 2,
        title: 'ตารางสอน เช็คอิน 2 ทาง (PIN) และมอบการสอนแทน',
        menuLabel: 'ตารางเรียน-ตารางสอน 4 บทบาท & เช็คอิน PIN / สอนแทน',
        targetTabId: 'academic_timetable_sub',
        summary:
          'ดูตารางสอนของตนเอง ตารางสอนรวมแผนกวิชา ตารางเรียนห้องที่ปรึกษา สร้างรหัส PIN เช็คชื่อเข้าเรียน 2 ทาง และบันทึกมอบหมายสอนแทนเมื่อติดภารกิจ',
        howToSteps: [
          'เลือกเมนู "ตารางเรียน-ตารางสอน 4 บทบาท..." ภายใต้กลุ่มงานวิชาการ',
          'กดสร้าง/เปิดรหัส PIN 4 หลักในคาบสอนเพื่อให้นักเรียนกรอกเช็คอินยืนยันตัวตนพร้อมบันทึกเวลา',
          'หากติดราชการหรือลา สามารถสร้างคำขอมอบการสอนแทนให้เพื่อนครูในแผนกอนุมัติรับคาบสอนได้ทันที',
        ],
        tip: 'ครูที่ปรึกษาสามารถสลับแท็บไปดูตารางเรียนและสถิติการเช็คอินของห้องในที่ปรึกษาได้ครบทุกวิชา',
      },
      {
        id: 'teacher-step-3',
        stepNumber: 3,
        title: 'จัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)',
        menuLabel: 'ระบบจัดการชั้นเรียนรายวิชาออนไลน์',
        targetTabId: 'subject_classroom',
        summary:
          'อัปโหลดสื่อการสอน มอบหมายงาน/การบ้าน ตรวจรับไฟล์งานของนักศึกษา และให้คะแนนเก็บรายวิชาอย่างเป็นระบบ',
        howToSteps: [
          'เข้าเมนู "ระบบจัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)" ในกลุ่มงานวิชาการ',
          'เลือกรายวิชาที่รับผิดชอบ จากนั้นสร้างหัวข้อบทเรียนหรือมอบหมายงานใหม่พร้อมกำหนดวันส่ง',
          'ตรวจงานที่นักเรียนส่งเข้ามาและบันทึกคะแนนเพื่อส่งต่อไปยังระบบวัดผล',
        ],
        tip: 'ควรตั้งชื่อชิ้นงานและกำหนดวันส่งให้ชัดเจน เพื่อให้นักเรียนและผู้ปกครองติดตามได้ตรงกัน',
      },
      {
        id: 'teacher-step-4',
        stepNumber: 4,
        title: 'เสนอขออนุมัติโครงการและเบิกจ่ายเงินยืมทดรอง',
        menuLabel: 'ระบบบริหารจัดการโครงการครบวงจร',
        targetTabId: 'project_lifecycle_budget',
        summary:
          'เขียนเสนอขออนุมัติโครงการ 6 ประเภท ยื่นขอยืมเงินทดรอง แนบใบเสร็จรับเงิน อัปเดตภาพกิจกรรม และออกเล่มรายงานโครงการ A4 อัตโนมัติ',
        howToSteps: [
          'เข้าเมนู "ระบบบริหารจัดการโครงการครบวงจร (Project Lifecycle & Budget)" ในกลุ่มงานแผนงานและงบประมาณ',
          'กด "+ เสนอขออนุมัติโครงการ" กรอกรายละเอียด KPI และงบประมาณ',
          'เมื่อโครงการอนุมัติแล้ว สามารถยื่นยืมเงินทดรอง อัปโหลดรูปภาพระหว่างจัดงาน และพิมพ์รายงาน A4 สรุปผลได้ทันที',
        ],
        tip: 'ระบบช่วยคำนวณค่าเฉลี่ย (Mean), S.D. และร้อยละของแบบประเมินความพึงพอใจให้โดยอัตโนมัติ',
      },
      {
        id: 'teacher-step-5',
        stepNumber: 5,
        title: 'จองห้องประชุม รถส่วนกลาง และแจ้งซ่อมออนไลน์',
        menuLabel: 'กลุ่มงานบริหารทรัพยากร (จองรถ / ห้องประชุม / แจ้งซ่อม)',
        targetTabId: 'vehicle_booking',
        summary:
          'อำนวยความสะดวกในการจองยานพาหนะไปราชการ จองห้องประชุม ยืม-คืนครุภัณฑ์ และแจ้งซ่อมอุปกรณ์ภายในห้องเรียน',
        howToSteps: [
          'เลือกเมนูในหมวด "กลุ่มงานบริหารทรัพยากร" เช่น ระบบจองยานพาหนะส่วนกลาง หรือระบบจองห้องประชุม',
          'ตรวจสอบตารางว่างก่อนกดสร้างคำขอจอง และติดตามสถานะอนุมัติได้แบบเรียลไทม์',
          'หากพบครุภัณฑ์หรือเครื่องปรับอากาศชำรุด สามารถแจ้งซ่อมพร้อมแนบภาพถ่ายได้ที่ "ระบบแจ้งซ่อมออนไลน์"',
        ],
        tip: 'สามารถใช้เมนู "ระบบสารบรรณอิเล็กทรอนิกส์" เพื่อเปิดอ่านหนังสือเวียนราชการได้ตลอดเวลา',
      },
      {
        id: 'teacher-step-6',
        stepNumber: 6,
        title: 'อัปเดตทะเบียนประวัติและตรวจสอบข้อมูลเงินเดือน',
        menuLabel: 'HR Self-Service',
        targetTabId: 'hr_self_service',
        summary:
          'ตรวจสอบและอัปเดตข้อมูลทะเบียนประวัติบุคลากร วุฒิการศึกษา ที่อยู่ติดต่อ และสลิป/รายละเอียดบัญชีเงินเดือนด้วยตนเอง',
        howToSteps: [
          'เข้าเมนู "ระบบอัปเดตข้อมูลทะเบียนประวัติและบัญชีเงินเดือน (HR Self-Service)"',
          'ตรวจสอบความถูกต้องของข้อมูลส่วนตัวและประวัติการอบรม หากมีการเปลี่ยนแปลงให้ส่งคำขออัปเดต',
        ],
        tip: 'สามารถเปลี่ยนรหัสผ่านและรูปโปรไฟล์ส่วนตัวได้ที่เมนู "โปรไฟล์ส่วนตัว" หรือคลิกที่ชื่อมุมขวาบน',
      },
    ],
  },
  STUDENT: {
    key: 'STUDENT',
    label: 'นักเรียน / นักศึกษา',
    shortLabel: 'นักเรียน',
    subtitle: 'สำหรับนักเรียนและนักศึกษาทุกสาขาวิชาเพื่อจัดการการเรียนและกิจกรรม',
    accentBg: 'bg-sky-50',
    accentText: 'text-sky-700',
    accentBorder: 'border-sky-200',
    badgeClass: 'bg-sky-600 text-white',
    icon: BookOpen,
    steps: [
      {
        id: 'student-step-1',
        stepNumber: 1,
        title: 'พอร์ทัลนักเรียน (ภาพรวมการเรียนและการเข้าเรียน)',
        menuLabel: 'พอร์ทัลนักเรียน & ผู้ปกครอง',
        targetTabId: 'student_portal',
        summary:
          'หน้าหลักสำหรับนักเรียนเพื่อเช็คข้อมูลประจำตัว บันทึกเวลาเข้า-ออกประตู Smart-Gate คะแนนความประพฤติ และประกาศสำคัญจากวิทยาลัยฯ',
        howToSteps: [
          'เลือกเมนู "พอร์ทัลนักเรียน & ผู้ปกครอง" จากแถบเมนูหลัก',
          'ตรวจสอบสถิติการมาเรียน เวลาสแกนเข้า-ออก และข่าวสารประชาสัมพันธ์ของสถานศึกษา',
        ],
        tip: 'หากใช้งานบนโทรศัพท์มือถือ สามารถกดปุ่มเมนูสามขีดมุมซ้ายบนเพื่อสลับเมนูทั้งหมดได้ง่ายๆ',
      },
      {
        id: 'student-step-2',
        stepNumber: 2,
        title: 'ดูตารางเรียนและเช็คอินเข้าห้องเรียนด้วย PIN',
        menuLabel: 'ตารางเรียน-ตารางสอน & เช็คอิน PIN',
        targetTabId: 'academic_timetable_sub',
        summary:
          'เช็คตารางเรียนประจำวัน ห้องเรียน และครูผู้สอน พร้อมกรอกรหัส PIN 4 หลักจากครูผู้สอนเพื่อยืนยันการเข้าห้องเรียน',
        howToSteps: [
          'เปิดเมนู "ตารางเรียน-ตารางสอน 4 บทบาท & เช็คอิน PIN" ในกลุ่มงานวิชาการ',
          'เลือกรายวิชาในคาบปัจจุบัน แล้วกด "เช็คอินเข้าเรียน" พร้อมกรอกรหัส PIN ที่ครูแจ้งในห้องเรียน',
          'ตรวจสอบสถานะเช็คอินสีเขียวเพื่อยืนยันว่าบันทึกเวลาเข้าเรียนสำเร็จแล้ว',
        ],
        tip: 'ควรเช็คอินภายในเวลาที่ครูกำหนดในแต่ละคาบเรียนเพื่อไม่ให้ระบบบันทึกเป็นมาสายหรือขาดเรียน',
      },
      {
        id: 'student-step-3',
        stepNumber: 3,
        title: 'เข้าห้องเรียนออนไลน์ ดูเอกสาร และส่งการบ้าน',
        menuLabel: 'ระบบจัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)',
        targetTabId: 'subject_classroom',
        summary:
          'ดาวน์โหลดใบความรู้/สไลด์ประกอบการสอน ตรวจสอบงานที่ครูมอบหมาย และอัปโหลดส่งงานพร้อมดูคะแนนตรวจงาน',
        howToSteps: [
          'เข้าเมนู "ระบบจัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)"',
          'คลิกเลือกรายวิชาที่ลงทะเบียนเรียน เพื่ออ่านประกาศและดาวน์โหลดสื่อการสอน',
          'กด "ส่งงาน" ในหัวข้อการบ้านที่กำหนด พร้อมตรวจสอบสถานะการตรวจและคะแนนจากครูผู้สอน',
        ],
        tip: 'ตรวจสอบกำหนดส่งงานเป็นประจำเพื่อไม่ให้ส่งงานเกินกำหนดเวลา',
      },
      {
        id: 'student-step-4',
        stepNumber: 4,
        title: 'ประเมินการสอนครูผู้สอนและครูที่ปรึกษา',
        menuLabel: 'ประเมินการสอนครูผู้สอนและครูที่ปรึกษา (16 ตัวชี้วัด)',
        targetTabId: 'teacher_evaluation_16',
        summary:
          'แบบประเมินความพึงพอใจการจัดการเรียนการสอน 16 ตัวชี้วัด เพื่อสะท้อนความคิดเห็นเชิงสร้างสรรค์และพัฒนาคุณภาพการสอน',
        howToSteps: [
          'เข้าเมนู "ประเมินการสอนครูผู้สอนและครูที่ปรึกษา (16 ตัวชี้วัด)"',
          'เลือกรายวิชาและครูผู้สอนที่ต้องการประเมิน ให้คะแนนตามความเป็นจริงครบทุกข้อแล้วกดส่ง',
        ],
        tip: 'ข้อมูลการประเมินจะถูกเก็บรักษาเป็นความลับและสรุปผลในภาพรวมเท่านั้น',
      },
      {
        id: 'student-step-5',
        stepNumber: 5,
        title: 'ขอทุนการศึกษา สมัคร รด. และยืมหนังสือห้องสมุด',
        menuLabel: 'ทุนการศึกษา / นศท. (รด.) / ห้องสมุดอัจฉริยะ',
        targetTabId: 'scholarship_portal',
        summary:
          'ยื่นสมัครทุนการศึกษาออนไลน์ สมัครนักศึกษาวิชาทหาร (รด.) และสืบค้น/ยืม-คืนหนังสือผ่าน TRCT Smart Library',
        howToSteps: [
          'เลือกเมนู "ระบบยื่นขอทุนการศึกษา" หรือ "ระบบรับสมัครนักศึกษาวิชาทหาร (รด.)" เมื่อเปิดรับสมัคร',
          'ใช้เมนู "ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)" เพื่อค้นหาหนังสือและเช็ควันกำหนดคืน',
        ],
        tip: 'หากติดปัญหาการใช้งาน สามารถสอบถามผู้ช่วย AI มุมขวาล่างหรือดูคู่มือในเมนู Help Center ได้ตลอด 24 ชม.',
      },
    ],
  },
  PARENT: {
    key: 'PARENT',
    label: 'ผู้ปกครอง',
    shortLabel: 'ผู้ปกครอง',
    subtitle: 'สำหรับผู้ปกครองในการติดตามการมาเรียน เวลาเข้า-ออก และพัฒนาการของบุตรหลาน',
    accentBg: 'bg-amber-50',
    accentText: 'text-amber-800',
    accentBorder: 'border-amber-200',
    badgeClass: 'bg-amber-600 text-white',
    icon: Users,
    steps: [
      {
        id: 'parent-step-1',
        stepNumber: 1,
        title: 'ติดตามเวลาเข้า-ออก (Smart-Gate) และพอร์ทัลผู้ปกครอง',
        menuLabel: 'พอร์ทัลนักเรียน & ผู้ปกครอง',
        targetTabId: 'student_portal',
        summary:
          'ตรวจสอบเวลาสแกนเข้าและออกจากประตูวิทยาลัยฯ ของบุตรหลาน สถิติการมาเรียน ความประพฤติ และประกาศแจ้งข่าวจากสถานศึกษา',
        howToSteps: [
          'เข้าเมนู "พอร์ทัลนักเรียน & ผู้ปกครอง" (หน้าเริ่มต้นหลังเข้าสู่ระบบ)',
          'ดูเวลาสแกนประตู Smart-Gate ล่าสุด สถิติการมาเรียน/ขาด/ลา และข้อมูลครูที่ปรึกษา',
        ],
        tip: 'หากพบความผิดปกติของการเข้าเรียน สามารถติดต่อครูที่ปรึกษาผ่านข้อมูลติดต่อในพอร์ทัลได้ทันที',
      },
      {
        id: 'parent-step-2',
        stepNumber: 2,
        title: 'ตรวจสอบตารางเรียนประจำภาคเรียนของบุตรหลาน',
        menuLabel: 'ตารางเรียน-ตารางสอน',
        targetTabId: 'academic_timetable_sub',
        summary:
          'ดูรายวิชาที่บุตรหลานเรียนในแต่ละวัน เวลาเข้าเรียน-เลิกเรียน และสถานะการเช็คอินเข้าห้องเรียนรายคาบ',
        howToSteps: [
          'เลือกเมนู "ตารางเรียน-ตารางสอน 4 บทบาท & เช็คอิน PIN"',
          'ดูตารางเรียนรายวันเพื่อทราบเวลาเข้าเรียนและเวลาเลิกเรียนในแต่ละวันของสัปดาห์',
        ],
        tip: 'ช่วยให้ผู้ปกครองวางแผนรับ-ส่ง และติดตามการเข้าเรียนแต่ละวิชาได้ตรงเวลา',
      },
      {
        id: 'parent-step-3',
        stepNumber: 3,
        title: 'ติดตามการบ้านและภาระงานในห้องเรียนออนไลน์',
        menuLabel: 'ระบบจัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)',
        targetTabId: 'subject_classroom',
        summary:
          'ตรวจสอบรายการงานและการบ้านที่ครูผู้สอนมอบหมาย กำหนดวันส่งงาน และสถานะการส่งงานของบุตรหลานในแต่ละวิชา',
        howToSteps: [
          'เข้าเมนู "ระบบจัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)"',
          'เลือกรายวิชาเพื่อดูรายการงานที่ได้รับมอบหมายและกำหนดวันส่งงาน',
        ],
        tip: 'การติดตามงานค้างร่วมกับบุตรหลานช่วยลดปัญหาขาดส่งงานก่อนสอบปลายภาค',
      },
      {
        id: 'parent-step-4',
        stepNumber: 4,
        title: 'ติดตามการใช้งานห้องสมุดออนไลน์',
        menuLabel: 'ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)',
        targetTabId: 'smart_library',
        summary:
          'ดูรายการหนังสือที่บุตรหลานยืมจากห้องสมุดวิทยาลัยฯ วันครบกำหนดส่งคืน และสืบค้นคลังความรู้ดิจิทัล',
        howToSteps: [
          'เลือกเมนู "ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)"',
          'ตรวจสอบรายการยืม-คืนหนังสือและวันครบกำหนดคืน เพื่อช่วยเตือนบุตรหลานส่งคืนตรงเวลา',
        ],
        tip: 'ช่วยป้องกันค่าปรับจากการส่งคืนหนังสือล่าช้า',
      },
      {
        id: 'parent-step-5',
        stepNumber: 5,
        title: 'คู่มือช่วยเหลือและอัปเดตข้อมูลติดต่อผู้ปกครอง',
        menuLabel: 'คู่มือการใช้งานระบบ & โปรไฟล์ส่วนตัว',
        targetTabId: 'profile',
        summary:
          'อัปเดตเบอร์โทรศัพท์ติดต่อฉุกเฉิน เปลี่ยนรหัสผ่านบัญชีผู้ปกครอง และอ่านคู่มือติดต่อประสานงานกับวิทยาลัยฯ',
        howToSteps: [
          'คลิกที่ชื่อ/รูปโปรไฟล์มุมขวาบน หรือเมนู "โปรไฟล์ส่วนตัว" เพื่อแก้ไขเบอร์โทรติดต่อและรหัสผ่าน',
          'เข้าเมนู "คู่มือการใช้งานระบบ (Help Center)" หากต้องการดูคำแนะนำเพิ่มเติมหรือช่องทางติดต่อแผนกต่างๆ',
        ],
        tip: 'กรุณาใช้เบอร์โทรศัพท์ที่ติดต่อได้จริงเพื่อรับการประสานงานเร่งด่วนจากครูที่ปรึกษา',
      },
    ],
  },
};

const ROLE_ORDER: TourRoleKey[] = ['ADMIN', 'TEACHER', 'STUDENT', 'PARENT'];

export function resolveDefaultTourRole(roleCode?: string): TourRoleKey {
  if (roleCode === 'STUDENT') return 'STUDENT';
  if (roleCode === 'PARENT') return 'PARENT';
  if (roleCode === 'TEACHER' || roleCode === 'STAFF' || roleCode === 'MODULE_LEAD') {
    return 'TEACHER';
  }
  return 'ADMIN';
}

export interface InteractiveRoleTourModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserRoleCode?: string;
  currentUserName?: string;
  allowedTabs: string[];
  onNavigateToTab: (tabId: string) => void;
}

export const InteractiveRoleTourModal: React.FC<InteractiveRoleTourModalProps> = ({
  isOpen,
  onClose,
  currentUserRoleCode,
  currentUserName,
  allowedTabs,
  onNavigateToTab,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [selectedRole, setSelectedRole] = useState<TourRoleKey>(() =>
    resolveDefaultTourRole(currentUserRoleCode)
  );
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedRole(resolveDefaultTourRole(currentUserRoleCode));
    setCurrentStepIdx(0);
  }, [isOpen, currentUserRoleCode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const userActualRoleKey = useMemo(
    () => resolveDefaultTourRole(currentUserRoleCode),
    [currentUserRoleCode]
  );

  const activeProfile = useMemo(
    () => ROLE_TOUR_PROFILES[selectedRole],
    [selectedRole]
  );

  const safeStepIdx = Math.min(
    Math.max(0, currentStepIdx),
    activeProfile.steps.length - 1
  );
  const activeStep = activeProfile.steps[safeStepIdx];
  const canNavigateToStepMenu = allowedTabs.includes(activeStep.targetTabId);

  const handleSelectRole = useCallback((roleKey: TourRoleKey) => {
    setSelectedRole(roleKey);
    setCurrentStepIdx(0);
  }, []);

  const handlePrevStep = useCallback(() => {
    setCurrentStepIdx((prev) => Math.max(0, prev - 1));
  }, []);

  const handleNextStep = useCallback(() => {
    setCurrentStepIdx((prev) => {
      const maxIdx = ROLE_TOUR_PROFILES[selectedRole].steps.length - 1;
      if (prev >= maxIdx) {
        onClose();
        return prev;
      }
      return prev + 1;
    });
  }, [selectedRole, onClose]);

  const handleJumpToMenu = useCallback(() => {
    if (!allowedTabs.includes(activeStep.targetTabId)) return;
    onNavigateToTab(activeStep.targetTabId);
    onClose();
  }, [allowedTabs, activeStep.targetTabId, onNavigateToTab, onClose]);

  if (!isOpen || typeof document === 'undefined') {
    return null;
  }

  const totalSteps = activeProfile.steps.length;
  const progressPercent = Math.round(((safeStepIdx + 1) / totalSteps) * 100);
  const ActiveRoleIcon = activeProfile.icon;

  return createPortal(
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-3 sm:p-5 print:hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="interactive-role-tour-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="bg-gradient-to-r from-slate-900 via-sky-950 to-emerald-950 text-white px-4 sm:px-6 py-4 flex items-start justify-between gap-3 shrink-0">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 mt-0.5">
              <Compass className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="interactive-role-tour-title"
                  className="text-base sm:text-lg font-extrabold tracking-tight leading-snug"
                >
                  คู่มือแนะนำการใช้งานระบบ (Interactive Tour)
                </h2>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400/20 border border-amber-300/30 text-amber-200 text-[11px] font-bold">
                  <Sparkles className="w-3 h-3" />
                  Step-by-step Guide
                </span>
              </div>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                {currentUserName
                  ? `ยินดีต้อนรับคุณ ${currentUserName} — เลือกดูคู่มือทีละขั้นตอนแยกตามบทบาทผู้ใช้งาน`
                  : 'แนะนำการใช้งานเมนูสำคัญทีละขั้นตอนเป็นภาษาไทย แยกตามบทบาทผู้ใช้งาน'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition shrink-0 cursor-pointer"
            title="ปิดหน้าต่างคู่มือ"
            aria-label="ปิดหน้าต่างคู่มือ"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 4 Role Tabs Selector */}
        <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 py-3 shrink-0">
          <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
            เลือกบทบาทผู้ใช้งานที่ต้องการเรียนรู้ (4 บทบาท)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {ROLE_ORDER.map((roleKey) => {
              const profile = ROLE_TOUR_PROFILES[roleKey];
              const IconComp = profile.icon;
              const isSelected = selectedRole === roleKey;
              const isCurrentUserRole = userActualRoleKey === roleKey;

              return (
                <button
                  key={roleKey}
                  type="button"
                  onClick={() => handleSelectRole(roleKey)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                    isSelected
                      ? `${profile.accentBg} ${profile.accentBorder} ${profile.accentText} shadow-xs ring-2 ring-offset-1 ring-sky-500/30`
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div
                    className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      isSelected ? profile.badgeClass : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    <IconComp className="w-4 h-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-extrabold truncate">
                      {profile.shortLabel}
                    </div>
                    <div className="text-[10px] font-semibold truncate opacity-80">
                      {isCurrentUserRole ? 'บทบาทปัจจุบันของคุณ' : `${profile.steps.length} ขั้นตอน`}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Main Content: Step Navigator + Step Detail */}
        <div className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Column: Step List Outline */}
            <div className="lg:col-span-4 space-y-2">
              <div
                className={`rounded-xl border p-3 ${activeProfile.accentBg} ${activeProfile.accentBorder}`}
              >
                <div className="flex items-center gap-2">
                  <ActiveRoleIcon className={`w-4 h-4 ${activeProfile.accentText}`} />
                  <span className={`text-xs font-extrabold ${activeProfile.accentText}`}>
                    {activeProfile.label}
                  </span>
                </div>
                <p className="text-[11px] text-slate-700 mt-1 leading-relaxed">
                  {activeProfile.subtitle}
                </p>
              </div>

              <div className="space-y-1.5">
                {activeProfile.steps.map((step, idx) => {
                  const isActive = idx === safeStepIdx;
                  const isVisited = idx < safeStepIdx;
                  return (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => setCurrentStepIdx(idx)}
                      className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                        isActive
                          ? 'bg-sky-50 border-sky-300 text-sky-950 shadow-xs'
                          : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-extrabold flex items-center justify-center shrink-0 ${
                          isActive
                            ? 'bg-sky-600 text-white'
                            : isVisited
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {isVisited ? '✓' : step.stepNumber}
                      </span>
                      <span className="text-xs font-bold leading-snug line-clamp-2 flex-1">
                        {step.title}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right Column: Active Step Detail */}
            <div className="lg:col-span-8 flex flex-col justify-between bg-slate-50/70 rounded-2xl border border-slate-200 p-4 sm:p-5">
              <div>
                {/* Progress Bar & Step Counter */}
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-100 text-sky-800 text-xs font-extrabold">
                    ขั้นตอนที่ {activeStep.stepNumber} จาก {totalSteps}
                  </span>
                  <span className="text-xs font-bold text-slate-500">
                    เมนู: <span className="text-slate-800">{activeStep.menuLabel}</span>
                  </span>
                </div>

                <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden mb-4">
                  <div
                    className="h-full bg-gradient-to-r from-sky-600 to-emerald-500 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>

                {/* Step Title & Summary */}
                <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
                  {activeStep.title}
                </h3>
                <p className="text-sm text-slate-700 mt-2 leading-relaxed">
                  {activeStep.summary}
                </p>

                {/* Step-by-Step Checklist */}
                <div className="mt-4 bg-white rounded-xl border border-slate-200 p-4">
                  <div className="flex items-center gap-2 text-xs font-extrabold text-slate-800 mb-3">
                    <ListChecks className="w-4 h-4 text-sky-600" />
                    วิธีใช้งานทีละขั้นตอน
                  </div>
                  <ol className="space-y-2.5">
                    {activeStep.howToSteps.map((line, index) => (
                      <li key={index} className="flex items-start gap-2.5 text-sm text-slate-700">
                        <span className="w-5 h-5 rounded-md bg-emerald-100 text-emerald-800 text-xs font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                          {index + 1}
                        </span>
                        <span className="leading-relaxed">{line}</span>
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Tip Box */}
                <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3.5 flex items-start gap-2.5">
                  <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div className="text-xs sm:text-sm text-amber-950 leading-relaxed">
                    <span className="font-extrabold">คำแนะนำเพิ่มเติม: </span>
                    {activeStep.tip}
                  </div>
                </div>
              </div>

              {/* Optional Quick Jump Action if User Has Permission */}
              <div className="mt-5 pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
                {canNavigateToStepMenu ? (
                  <button
                    type="button"
                    onClick={handleJumpToMenu}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
                  >
                    <ArrowUpRight className="w-4 h-4" />
                    เปิดเมนู "{activeStep.menuLabel}" ทันที
                  </button>
                ) : (
                  <span className="text-xs text-slate-500 font-medium">
                    หมายเหตุ: เมนูนี้สำหรับบทบาท "{activeProfile.shortLabel}" (คุณกำลังดูคู่มือข้ามบทบาท)
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Navigation Controls */}
        <div className="bg-slate-50 border-t border-slate-200 px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handlePrevStep}
            disabled={safeStepIdx === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-bold transition disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            ย้อนกลับ
          </button>

          <div className="hidden sm:flex items-center gap-1.5">
            {activeProfile.steps.map((step, idx) => (
              <button
                key={step.id}
                type="button"
                onClick={() => setCurrentStepIdx(idx)}
                aria-label={`ไปยังขั้นตอนที่ ${step.stepNumber}`}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  idx === safeStepIdx
                    ? 'w-7 bg-sky-600'
                    : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={handleNextStep}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs sm:text-sm font-extrabold shadow-xs transition cursor-pointer"
          >
            {safeStepIdx === totalSteps - 1 ? (
              <>
                <CheckCircle2 className="w-4 h-4" />
                เสร็จสิ้นทัวร์
              </>
            ) : (
              <>
                ขั้นตอนถัดไป
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
