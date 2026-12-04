/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * เมนู: ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)
 * มาตรฐานระบบห้องสมุดอัตโนมัติโอเพนซอร์ส SLiMS (Senayan Library Management System) 100%
 * สำหรับ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
 * รองรับครู บุคลากร และผู้เรียน 418 คน ครบทั้ง 10 สาขาวิชา
 *
 * ประกอบด้วย 5 แท็บย่อยครบวงจร:
 * 1. หน้าสืบค้นทรัพยากรสารสนเทศ (OPAC - Online Public Access Catalog)
 * 2. ระบบบริการยืม-คืน และจองหนังสือ (Circulation)
 * 3. งานลงรายการบรรณานุกรมและบาร์โค้ด (Bibliography & Cataloging)
 * 4. ทะเบียนสมาชิกห้องสมุด (Membership)
 * 5. งานวารสาร ตรวจนับสต็อก และรายงานสถิติ (Serial Control, Stock Take & Reporting)
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  BookOpen,
  Search,
  Barcode,
  QrCode,
  UserCheck,
  CheckCircle2,
  Clock,
  AlertTriangle,
  RotateCcw,
  Plus,
  BookmarkCheck,
  Filter,
  Calendar,
  Coins,
  ArrowLeftRight,
  FileText,
  Sparkles,
  Check,
  X,
  Printer,
  Tags,
  IdCard,
  Newspaper,
  ClipboardCheck,
  BarChart3,
  Download,
  Award,
  Settings2,
  Wand2,
  UserPlus,
  History,
  ScanLine,
  ShieldCheck,
  Users,
  Radio
} from 'lucide-react';
import { EnrichedAuthUser } from '../AuthLoginView.tsx';
import { LibraryGateWorkspace } from './LibraryGateWorkspace.tsx';
import { isLibraryAdminOrLibrarian } from '../../lib/supabaseClient.ts';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../../constants/brandingAssets.ts';

export type SlimsResourceType = 'BOOK' | 'AUDIOVISUAL' | 'VOCATIONAL_PROJECT';

export type SlimsMemberCategoryCode =
  | 'EXECUTIVE_TEACHER'
  | 'SUPPORT_STAFF'
  | 'STUDENT_VOC'
  | 'STUDENT_HVOC'
  | 'EXTERNAL_PUBLIC';

export interface SlimsMemberPrivilegeRule {
  category_code: SlimsMemberCategoryCode;
  category_name_th: string;
  target_group_desc: string;
  total_members_count: number;
  max_loan_books: number;
  loan_days_limit: number;
  max_renew_times: number;
  fine_per_day_baht: number;
  badge_color: string;
}

export interface SlimsCatalogItem {
  id: string;
  item_code: string; // รหัสบาร์โค้ดหนังสือ (Item Code) เช่น TRCT-BK-621.3-001
  title: string;
  author: string;
  ddc_call_no: string; // เลขเรียกหนังสือระบบทศนิยมดิวอี้ (DDC)
  isbn: string;
  gmd_type: SlimsResourceType; // หนังสือ / สื่อโสตทัศน์ / โครงงานวิชาชีพ
  major_code: string;
  major_name: string; // หมวดสาขาวิชาทั้ง 10 สาขา หรือหมวดสมรรถนะแกนกลาง
  publisher: string;
  publish_year: string;
  shelf_location: string;
  status: 'AVAILABLE' | 'BORROWED';
  total_borrow_count?: number;
  current_loan_id?: string;
  borrower_id?: string;
  borrower_name?: string;
  due_date?: string; // YYYY-MM-DD
  reserved_by_id?: string;
  reserved_by_name?: string;
}

export interface SlimsMemberRecord {
  member_id: string; // รหัสประจำตัวนักศึกษา หรือรหัสบุคลากร หรือรหัสสมาชิกบุคคลภายนอก
  full_name: string;
  member_type: SlimsMemberCategoryCode;
  level_label: string; // ผู้บริหาร/ครู, บุคลากรสายสนับสนุน, นักศึกษา ปวช., นักศึกษา ปวส., สมาชิกบุคคลภายนอก
  major_code: string;
  major_name: string;
  max_loan_limit: number;
  loan_days_limit: number;
  phone?: string;
  deposit_amount_baht?: number;
  citizen_id?: string;
}

export interface SlimsExternalMemberRequest {
  id: string;
  request_date: string;
  full_name: string;
  citizen_id: string;
  phone: string;
  email: string;
  occupation_org: string;
  address: string;
  applicant_category: 'ประชาชนทั่วไปในจังหวัดระยอง' | 'ศิษย์เก่า วทอ.ตากสินระยอง' | 'บุคลากรสถานประกอบการ EEC' | 'นักเรียน/นักศึกษาต่างสถาบัน';
  interested_major_code: string;
  interested_major_name: string;
  deposit_amount_baht: number;
  approved_max_books: number;
  approved_loan_days: number;
  assigned_member_barcode: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  approved_by?: string;
  approved_at?: string;
}

export interface SlimsLoanTransaction {
  id: string;
  item_code: string;
  book_id: string;
  book_title: string;
  ddc_call_no: string;
  major_name: string;
  member_id: string;
  member_name: string;
  member_type_label: string;
  loan_date: string; // YYYY-MM-DD
  due_date: string; // YYYY-MM-DD
  return_date?: string;
  renew_count: number;
  fine_per_day: number;
  paid_fine_amount?: number;
  status: 'BORROWED' | 'RETURNED';
}

export interface SlimsReservationRecord {
  id: string;
  item_code: string;
  book_id: string;
  book_title: string;
  member_id: string;
  member_name: string;
  major_name: string;
  reserved_date: string;
  expected_available_date: string;
  status: 'ACTIVE' | 'FULFILLED' | 'CANCELLED';
}

export interface SlimsSerialSubscription {
  id: string;
  issn: string;
  title: string;
  frequency: string;
  major_name: string;
  latest_issue_label: string;
  last_received_date: string;
  received_issues_count: number;
  status: 'RECEIVED_CURRENT' | 'PENDING_ISSUE';
}

export interface SlimsStockTakeAuditRecord {
  item_code: string;
  book_title: string;
  ddc_call_no: string;
  major_name: string;
  scanned_at: string;
  scanned_by: string;
  shelf_status: 'FOUND_ON_SHELF' | 'BORROWED_VERIFIED';
}

export interface TrctSmartLibraryState {
  catalog: SlimsCatalogItem[];
  loans: SlimsLoanTransaction[];
  reservations: SlimsReservationRecord[];
  privilege_rules: SlimsMemberPrivilegeRule[];
  custom_members: SlimsMemberRecord[];
  external_member_requests?: SlimsExternalMemberRequest[];
  serials: SlimsSerialSubscription[];
  stock_take_records: SlimsStockTakeAuditRecord[];
  stock_take_year_be: string;
  fine_rate_per_day: number;
  total_enrolled_students: number;
  vocational_cert_students: number; // ปวช. 272 คน
  higher_vocational_students: number; // ปวส. 146 คน
  updated_by?: string;
  updated_at?: string;
}

export const TRCT_10_MAJORS: { code: string; name: string; level: string }[] = [
  { code: '20101', name: '1. สาขาวิชาช่างยนต์', level: 'ปวช.' },
  { code: '20102', name: '2. สาขาวิชาช่างกลโรงงาน', level: 'ปวช.' },
  { code: '20104', name: '3. สาขาวิชาช่างไฟฟ้ากำลัง', level: 'ปวช.' },
  { code: '20127', name: '4. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์', level: 'ปวช./ปวส.' },
  { code: '20211', name: '5. สาขาวิชาการจัดการธุรกิจค้าปลีก', level: 'ปวช./ปวส.' },
  { code: '20701', name: '6. สาขาวิชาการโรงแรม', level: 'ปวช./ปวส.' },
  { code: '20702', name: '7. สาขาวิชาการท่องเที่ยว', level: 'ปวช.' },
  { code: '30102', name: '8. สาขาวิชาเทคนิคการผลิต', level: 'ปวส.' },
  { code: '30104', name: '9. สาขาวิชาไฟฟ้า', level: 'ปวส.' },
  { code: '30143', name: '10. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)', level: 'ปวช./ปวส.' },
  { code: 'CORE', name: 'หมวดวิชาสมรรถนะแกนกลาง (วิทยาศาสตร์/ภาษา/คณิตศาสตร์)', level: 'ทุกชั้นปี' }
];

export const DDC_STANDARD_CLASSES: { code: string; label: string }[] = [
  { code: '000', label: '000 - วิทยาการคอมพิวเตอร์ สารสนเทศ และความรู้ทั่วไป' },
  { code: '300', label: '300 - สังคมศาสตร์ กฎหมาย และการบริหารรัฐกิจ' },
  { code: '400', label: '400 - ภาษาศาสตร์ ภาษาอังกฤษ และภาษาจีนเพื่อการสื่อสาร' },
  { code: '500', label: '500 - วิทยาศาสตร์และคณิตศาสตร์ประยุกต์' },
  { code: '620', label: '620 - วิศวกรรมศาสตร์ เครื่องกล ไฟฟ้า ยานยนต์ และหุ่นยนต์' },
  { code: '640', label: '640 - คหกรรมศาสตร์ การโรงแรม และศิลปะการบริการ' },
  { code: '650', label: '650 - การจัดการธุรกิจค้าปลีก โลจิสติกส์ และการบัญชี' },
  { code: '670', label: '670 - อุตสาหกรรมการผลิตและเทคนิคการผลิต CNC' },
  { code: '910', label: '910 - ภูมิศาสตร์และการท่องเที่ยวเชิงอนุรักษ์' }
];

function getRelativeDateISO(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

export function formatThaiDateShort(isoDate?: string): string {
  if (!isoDate) return '-';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  const yearBE = Number(parts[0]) + 543;
  return `${parts[2]}/${parts[1]}/${yearBE}`;
}

export function calculateOverdueDays(dueDateIso: string, referenceDateIso?: string): number {
  const due = new Date(`${dueDateIso.slice(0, 10)}T00:00:00`);
  const ref = referenceDateIso
    ? new Date(`${referenceDateIso.slice(0, 10)}T00:00:00`)
    : new Date(new Date().toISOString().slice(0, 10) + 'T00:00:00');
  const diffMs = ref.getTime() - due.getTime();
  const days = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  return days > 0 ? days : 0;
}

const INITIAL_PRIVILEGE_RULES: SlimsMemberPrivilegeRule[] = [
  {
    category_code: 'EXECUTIVE_TEACHER',
    category_name_th: '1. ผู้บริหาร / ครูผู้สอน',
    target_group_desc: 'ผู้บริหารสถานศึกษา หัวหน้าสาขาวิชา และครูผู้สอน 8 หมวด/สาขาวิชา',
    total_members_count: 34,
    max_loan_books: 10,
    loan_days_limit: 30,
    max_renew_times: 3,
    fine_per_day_baht: 0,
    badge_color: 'bg-[#0F2C59] text-amber-300'
  },
  {
    category_code: 'SUPPORT_STAFF',
    category_name_th: '2. บุคลากรสายสนับสนุน (5 กลุ่มงาน)',
    target_group_desc: 'หัวหน้ากลุ่มงานและเจ้าหน้าที่สายสนับสนุนทั้ง 5 กลุ่มงานหลัก',
    total_members_count: 27,
    max_loan_books: 5,
    loan_days_limit: 14,
    max_renew_times: 2,
    fine_per_day_baht: 5,
    badge_color: 'bg-sky-700 text-white'
  },
  {
    category_code: 'STUDENT_VOC',
    category_name_th: '3. นักศึกษาระดับ ปวช.',
    target_group_desc: 'ผู้เรียนหลักสูตรประกาศนียบัตรวิชาชีพ (ปวช. 1 - ปวช. 3)',
    total_members_count: 272,
    max_loan_books: 3,
    loan_days_limit: 7,
    max_renew_times: 1,
    fine_per_day_baht: 5,
    badge_color: 'bg-emerald-700 text-white'
  },
  {
    category_code: 'STUDENT_HVOC',
    category_name_th: '4. นักศึกษาระดับ ปวส.',
    target_group_desc: 'ผู้เรียนหลักสูตรประกาศนียบัตรวิชาชีพชั้นสูง (ปวส. 1 - ปวส. 2)',
    total_members_count: 146,
    max_loan_books: 5,
    loan_days_limit: 10,
    max_renew_times: 2,
    fine_per_day_baht: 5,
    badge_color: 'bg-[#8B1E1E] text-amber-200'
  },
  {
    category_code: 'EXTERNAL_PUBLIC',
    category_name_th: '5. สมาชิกบุคคลภายนอก / ชุมชน EEC',
    target_group_desc: 'ประชาชนในจังหวัดระยอง ศิษย์เก่า และบุคลากรสถานประกอบการเครือข่าย EEC',
    total_members_count: 12,
    max_loan_books: 2,
    loan_days_limit: 7,
    max_renew_times: 1,
    fine_per_day_baht: 10,
    badge_color: 'bg-amber-600 text-white'
  }
];

const INITIAL_CATALOG_ITEMS: SlimsCatalogItem[] = [
  {
    id: 'cat-01',
    item_code: 'TRCT-BK-629.2-001',
    title: 'เทคโนโลยียานยนต์ไฟฟ้าและระบบแบตเตอรี่แรงดันสูง (EV High-Voltage Systems)',
    author: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์ และคณะ',
    ddc_call_no: '629.2293 ก278ท',
    isbn: '978-616-590-101-7',
    gmd_type: 'BOOK',
    major_code: '30143',
    major_name: '10. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)',
    publisher: 'สำนักพิมพ์ศูนย์ส่งเสริมอาชีวศึกษา (สอศ.)',
    publish_year: '2568',
    shelf_location: 'ชั้น 2 โซน A-10 (เทคนิคยานยนต์ไฟฟ้า)',
    status: 'BORROWED',
    total_borrow_count: 42,
    current_loan_id: 'loan-seed-01',
    borrower_id: '67301430001',
    borrower_name: 'นายกิตติพงศ์ วงศ์สุวรรณ',
    due_date: getRelativeDateISO(-4)
  },
  {
    id: 'cat-02',
    item_code: 'TRCT-BK-629.8-002',
    title: 'การเขียนโปรแกรมควบคุมหุ่นยนต์อุตสาหกรรมและระบบ PLC อัตโนมัติในเขตพัฒนาพิเศษภาคตะวันออก (EEC)',
    author: 'นางสาวนิภาพร บุญมั่น',
    ddc_call_no: '629.892 น618ก',
    isbn: '978-616-590-204-5',
    gmd_type: 'BOOK',
    major_code: '20127',
    major_name: '4. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    publisher: 'สถาบันเทคโนโลยีการผลิตสุมิพล (SIMTEC)',
    publish_year: '2567',
    shelf_location: 'ชั้น 2 โซน A-04 (เมคคาทรอนิกส์และหุ่นยนต์)',
    status: 'AVAILABLE',
    total_borrow_count: 38
  },
  {
    id: 'cat-03',
    item_code: 'TRCT-BK-621.3-003',
    title: 'การติดตั้งไฟฟ้าในอาคารและระบบตู้ควบคุมมอเตอร์ไฟฟ้า 3 เฟส ตามมาตรฐาน วสท.',
    author: 'นายศรายุทธ ทองคำ',
    ddc_call_no: '621.3192 ศ167ก',
    isbn: '978-616-590-312-7',
    gmd_type: 'BOOK',
    major_code: '20104',
    major_name: '3. สาขาวิชาช่างไฟฟ้ากำลัง',
    publisher: 'สำนักพิมพ์เอมพันธ์ อาชีวศึกษา',
    publish_year: '2567',
    shelf_location: 'ชั้น 1 โซน B-03 (ช่างไฟฟ้ากำลัง/ไฟฟ้า)',
    status: 'BORROWED',
    total_borrow_count: 35,
    current_loan_id: 'loan-seed-02',
    borrower_id: '67201040002',
    borrower_name: 'นายธนกร ศรีสวัสดิ์',
    due_date: getRelativeDateISO(5)
  },
  {
    id: 'cat-04',
    item_code: 'TRCT-PRJ-30102-004',
    title: '[โครงงานวิชาชีพ] ชุดจับยึดชิ้นงานแม่นยำสูงสำหรับเครื่องกัด CNC 5 แกน',
    author: 'นายอนุวัฒน์ เพ็ชรรัตน์ และนักศึกษา ปวส.2 เทคนิคการผลิต',
    ddc_call_no: '671.35 อ215ช',
    isbn: 'TRCT-PROJ-2567-04',
    gmd_type: 'VOCATIONAL_PROJECT',
    major_code: '30102',
    major_name: '8. สาขาวิชาเทคนิคการผลิต',
    publisher: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    publish_year: '2567',
    shelf_location: 'ตู้จัดแสดงโครงงานวิชาชีพ ชั้น 1 โซน C-08',
    status: 'AVAILABLE',
    total_borrow_count: 29
  },
  {
    id: 'cat-05',
    item_code: 'TRCT-BK-621.9-005',
    title: 'งานเครื่องมือกลเบื้องต้นและเทคนิคการกลึง-ไสโลหะมาตรฐานโรงงาน',
    author: 'นายจิรวัฒน์ สมบัติ',
    ddc_call_no: '621.902 จ495ง',
    isbn: '978-616-590-418-6',
    gmd_type: 'BOOK',
    major_code: '20102',
    major_name: '2. สาขาวิชาช่างกลโรงงาน',
    publisher: 'สำนักพิมพ์ศูนย์หนังสือเมืองไทย',
    publish_year: '2567',
    shelf_location: 'ชั้น 1 โซน B-02 (ช่างกลโรงงาน)',
    status: 'AVAILABLE',
    total_borrow_count: 27
  },
  {
    id: 'cat-06',
    item_code: 'TRCT-AV-629.2-006',
    title: '[สื่อโสตทัศน์ 3D Interactive] ชุดจำลองการวิเคราะห์ปัญหาเครื่องยนต์เบนซินและดีเซลควบคุมด้วยอิเล็กทรอนิกส์ (ECU)',
    author: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
    ddc_call_no: '629.2504 ก278ช',
    isbn: 'AV-TRCT-20101-09',
    gmd_type: 'AUDIOVISUAL',
    major_code: '20101',
    major_name: '1. สาขาวิชาช่างยนต์',
    publisher: 'ศูนย์สื่อดิจิทัล TRCT Smart Library',
    publish_year: '2568',
    shelf_location: 'ห้องสื่อโสตทัศน์และมัลติมีเดีย ชั้น 2',
    status: 'AVAILABLE',
    total_borrow_count: 31
  },
  {
    id: 'cat-07',
    item_code: 'TRCT-BK-647.9-007',
    title: 'การบริหารจัดการงานส่วนหน้าโรงแรมและศิลปะการบริการอาหารและเครื่องดื่มระดับสากล',
    author: 'นางสาวอารยา วงศ์สุวรรณ',
    ddc_call_no: '647.94068 อ635ก',
    isbn: '978-616-590-522-0',
    gmd_type: 'BOOK',
    major_code: '20701',
    major_name: '6. สาขาวิชาการโรงแรม',
    publisher: 'สำนักพิมพ์วังอักษร',
    publish_year: '2567',
    shelf_location: 'ชั้น 2 โซน D-06 (การโรงแรม)',
    status: 'BORROWED',
    total_borrow_count: 33,
    current_loan_id: 'loan-seed-03',
    borrower_id: '67207010005',
    borrower_name: 'นางสาวพิมพ์ชนก รัตนโชติ',
    due_date: getRelativeDateISO(-2)
  },
  {
    id: 'cat-08',
    item_code: 'TRCT-PRJ-20702-008',
    title: '[โครงงานวิชาชีพ] เส้นทางการท่องเที่ยวเชิงนิเวศและวัฒนธรรมสมเด็จพระเจ้าตากสินมหาราช จังหวัดระยอง',
    author: 'นายภาณุพงศ์ เกียรติเจริญ และนักศึกษาสาขาการท่องเที่ยว',
    ddc_call_no: '915.9325 ภ434ส',
    isbn: 'TRCT-PROJ-2567-08',
    gmd_type: 'VOCATIONAL_PROJECT',
    major_code: '20702',
    major_name: '7. สาขาวิชาการท่องเที่ยว',
    publisher: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    publish_year: '2567',
    shelf_location: 'ตู้จัดแสดงโครงงานวิชาชีพ ชั้น 1 โซน C-07',
    status: 'AVAILABLE',
    total_borrow_count: 24
  },
  {
    id: 'cat-09',
    item_code: 'TRCT-BK-658.8-009',
    title: 'การจัดการธุรกิจค้าปลีกสมัยใหม่ ระบบ POS และการบริหารคลังสินค้าอัจฉริยะ (Smart Retail)',
    author: 'นางสาวมณีรัตน์ โชติช่วง',
    ddc_call_no: '658.87 ม147ก',
    isbn: '978-616-590-619-7',
    gmd_type: 'BOOK',
    major_code: '20211',
    major_name: '5. สาขาวิชาการจัดการธุรกิจค้าปลีก',
    publisher: 'สำนักพิมพ์ซีเอ็ดยูเคชั่น',
    publish_year: '2567',
    shelf_location: 'ชั้น 2 โซน D-05 (การจัดการธุรกิจค้าปลีก)',
    status: 'AVAILABLE',
    total_borrow_count: 26
  },
  {
    id: 'cat-10',
    item_code: 'TRCT-BK-621.31-010',
    title: 'วิศวกรรมระบบส่งจ่ายกำลังไฟฟ้าและพลังงานแสงอาทิตย์ (Solar Rooftop System)',
    author: 'นายประเสริฐ ชัยเจริญ',
    ddc_call_no: '621.319 ป372ว',
    isbn: '978-616-590-708-8',
    gmd_type: 'BOOK',
    major_code: '30104',
    major_name: '9. สาขาวิชาไฟฟ้า',
    publisher: 'สำนักพิมพ์สกายบุ๊กส์ อาชีวศึกษา',
    publish_year: '2568',
    shelf_location: 'ชั้น 1 โซน B-09 (สาขาวิชาไฟฟ้า ปวส.)',
    status: 'AVAILABLE',
    total_borrow_count: 30
  },
  {
    id: 'cat-11',
    item_code: 'TRCT-PRJ-30143-011',
    title: '[โครงงานวิชาชีพ] สถานีอัดประจุยานยนต์ไฟฟ้าต้นแบบด้วยพลังงานแสงอาทิตย์สำหรับสถานศึกษาอาชีวศึกษา',
    author: 'นายพงศธร แก้วมณี และทีมวิจัยสาขาเทคนิคยานยนต์ไฟฟ้า',
    ddc_call_no: '629.2293 พ168ส',
    isbn: 'TRCT-PROJ-2568-11',
    gmd_type: 'VOCATIONAL_PROJECT',
    major_code: '30143',
    major_name: '10. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)',
    publisher: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    publish_year: '2568',
    shelf_location: 'ตู้จัดแสดงโครงงานวิชาชีพ ชั้น 1 โซน C-10',
    status: 'AVAILABLE',
    total_borrow_count: 36
  },
  {
    id: 'cat-12',
    item_code: 'TRCT-AV-428-012',
    title: '[สื่อโสตทัศน์] ภาษาอังกฤษและภาษาจีนเพื่อการสื่อสารในงานอุตสาหกรรมและบริการ (EEC English & Chinese)',
    author: 'นางสาวนฤมล จันทร์ทอง และคณาจารย์หมวดสมรรถนะแกนกลาง',
    ddc_call_no: '428.00246 น276ภ',
    isbn: 'AV-TRCT-CORE-12',
    gmd_type: 'AUDIOVISUAL',
    major_code: 'CORE',
    major_name: 'หมวดวิชาสมรรถนะแกนกลาง (วิทยาศาสตร์/ภาษา/คณิตศาสตร์)',
    publisher: 'หมวดวิชาสมรรถนะแกนกลาง วทอ.ตากสินระยอง',
    publish_year: '2567',
    shelf_location: 'ห้องสื่อโสตทัศน์และมัลติมีเดีย ชั้น 2',
    status: 'AVAILABLE',
    total_borrow_count: 22
  }
];

const INITIAL_LOAN_TRANSACTIONS: SlimsLoanTransaction[] = [
  {
    id: 'loan-seed-01',
    item_code: 'TRCT-BK-629.2-001',
    book_id: 'cat-01',
    book_title: 'เทคโนโลยียานยนต์ไฟฟ้าและระบบแบตเตอรี่แรงดันสูง (EV High-Voltage Systems)',
    ddc_call_no: '629.2293 ก278ท',
    major_name: '10. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)',
    member_id: '67301430001',
    member_name: 'นายกิตติพงศ์ วงศ์สุวรรณ',
    member_type_label: 'นักศึกษา ปวส.1 • เทคนิคยานยนต์ไฟฟ้า',
    loan_date: getRelativeDateISO(-11),
    due_date: getRelativeDateISO(-4),
    renew_count: 0,
    fine_per_day: 5,
    status: 'BORROWED'
  },
  {
    id: 'loan-seed-02',
    item_code: 'TRCT-BK-621.3-003',
    book_id: 'cat-03',
    book_title: 'การติดตั้งไฟฟ้าในอาคารและระบบตู้ควบคุมมอเตอร์ไฟฟ้า 3 เฟส ตามมาตรฐาน วสท.',
    ddc_call_no: '621.3192 ศ167ก',
    major_name: '3. สาขาวิชาช่างไฟฟ้ากำลัง',
    member_id: '67201040002',
    member_name: 'นายธนกร ศรีสวัสดิ์',
    member_type_label: 'นักศึกษา ปวช.2 • ช่างไฟฟ้ากำลัง',
    loan_date: getRelativeDateISO(-2),
    due_date: getRelativeDateISO(5),
    renew_count: 0,
    fine_per_day: 5,
    status: 'BORROWED'
  },
  {
    id: 'loan-seed-03',
    item_code: 'TRCT-BK-647.9-007',
    book_id: 'cat-07',
    book_title: 'การบริหารจัดการงานส่วนหน้าโรงแรมและศิลปะการบริการอาหารและเครื่องดื่มระดับสากล',
    ddc_call_no: '647.94068 อ635ก',
    major_name: '6. สาขาวิชาการโรงแรม',
    member_id: '67207010005',
    member_name: 'นางสาวพิมพ์ชนก รัตนโชติ',
    member_type_label: 'นักศึกษา ปวช.3 • การโรงแรม',
    loan_date: getRelativeDateISO(-9),
    due_date: getRelativeDateISO(-2),
    renew_count: 1,
    fine_per_day: 5,
    status: 'BORROWED'
  },
  {
    id: 'loan-seed-04',
    item_code: 'TRCT-BK-629.8-002',
    book_id: 'cat-02',
    book_title: 'การเขียนโปรแกรมควบคุมหุ่นยนต์อุตสาหกรรมและระบบ PLC อัตโนมัติในเขตพัฒนาพิเศษภาคตะวันออก (EEC)',
    ddc_call_no: '629.892 น618ก',
    major_name: '4. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    member_id: '6720101001',
    member_name: 'นายสมชาย รักเรียน',
    member_type_label: 'นักศึกษา ปวช.1 • สาขาวิชาช่างยนต์',
    loan_date: getRelativeDateISO(-6),
    due_date: getRelativeDateISO(1),
    renew_count: 0,
    fine_per_day: 5,
    status: 'BORROWED'
  },
  {
    id: 'loan-seed-05',
    item_code: 'TRCT-AV-629.2-006',
    book_id: 'cat-06',
    book_title: '[สื่อโสตทัศน์ 3D Interactive] ชุดจำลองการวิเคราะห์ปัญหาเครื่องยนต์เบนซินและดีเซลควบคุมด้วยอิเล็กทรอนิกส์ (ECU)',
    ddc_call_no: '629.2504 ก278ช',
    major_name: '1. สาขาวิชาช่างยนต์',
    member_id: '6720101001',
    member_name: 'นายสมชาย รักเรียน',
    member_type_label: 'นักศึกษา ปวช.1 • สาขาวิชาช่างยนต์',
    loan_date: getRelativeDateISO(-3),
    due_date: getRelativeDateISO(4),
    renew_count: 0,
    fine_per_day: 5,
    status: 'BORROWED'
  }
];

const INITIAL_RESERVATIONS: SlimsReservationRecord[] = [
  {
    id: 'resv-seed-01',
    item_code: 'TRCT-BK-629.2-001',
    book_id: 'cat-01',
    book_title: 'เทคโนโลยียานยนต์ไฟฟ้าและระบบแบตเตอรี่แรงดันสูง (EV High-Voltage Systems)',
    member_id: '67201010003',
    member_name: 'นายณัฐวุฒิ เจริญสุข',
    major_name: '1. สาขาวิชาช่างยนต์',
    reserved_date: getRelativeDateISO(-1),
    expected_available_date: getRelativeDateISO(1),
    status: 'ACTIVE'
  }
];

const INITIAL_SERIAL_SUBSCRIPTIONS: SlimsSerialSubscription[] = [
  {
    id: 'ser-01',
    issn: 'ISSN 2673-091X',
    title: 'วารสารเทคโนโลยียานยนต์ไฟฟ้าและพลังงานสะอาด (Thailand EV & Smart Mobility Monthly)',
    frequency: 'รายเดือน (Monthly)',
    major_name: '10. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)',
    latest_issue_label: 'ปีที่ 8 ฉบับที่ 11 (พฤศจิกายน 2569)',
    last_received_date: getRelativeDateISO(-3),
    received_issues_count: 11,
    status: 'RECEIVED_CURRENT'
  },
  {
    id: 'ser-02',
    issn: 'ISSN 1906-4521',
    title: 'นิตยสารวิศวกรรมไฟฟ้าและระบบอัตโนมัติอุตสาหกรรม EEC (Electrical & Automation Journal)',
    frequency: 'รายเดือน (Monthly)',
    major_name: '4. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    latest_issue_label: 'ปีที่ 15 ฉบับที่ 10 (ตุลาคม 2569)',
    last_received_date: getRelativeDateISO(-28),
    received_issues_count: 10,
    status: 'PENDING_ISSUE'
  },
  {
    id: 'ser-03',
    issn: 'ISSN 2408-1892',
    title: 'วารสารอุตสาหกรรมท่องเที่ยวและการโรงแรมแห่งประเทศไทย (Hospitality & Tourism Review)',
    frequency: 'รายเดือน (Monthly)',
    major_name: '6. สาขาวิชาการโรงแรม',
    latest_issue_label: 'ปีที่ 12 ฉบับที่ 11 (พฤศจิกายน 2569)',
    last_received_date: getRelativeDateISO(-5),
    received_issues_count: 11,
    status: 'RECEIVED_CURRENT'
  },
  {
    id: 'ser-04',
    issn: 'ISSN 2586-9014',
    title: 'นิตยสารโมเดิร์นแมนูแฟคเจอริ่ง & เครื่องมือกล CNC (Modern Manufacturing Magazine)',
    frequency: 'รายเดือน (Monthly)',
    major_name: '8. สาขาวิชาเทคนิคการผลิต',
    latest_issue_label: 'ปีที่ 19 ฉบับที่ 10 (ตุลาคม 2569)',
    last_received_date: getRelativeDateISO(-30),
    received_issues_count: 10,
    status: 'PENDING_ISSUE'
  }
];

const INITIAL_STOCK_TAKE_RECORDS: SlimsStockTakeAuditRecord[] = [
  {
    item_code: 'TRCT-BK-629.8-002',
    book_title: 'การเขียนโปรแกรมควบคุมหุ่นยนต์อุตสาหกรรมและระบบ PLC อัตโนมัติในเขตพัฒนาพิเศษภาคตะวันออก (EEC)',
    ddc_call_no: '629.892 น618ก',
    major_name: '4. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    scanned_at: getRelativeDateISO(-1),
    scanned_by: 'นางสาวศิริวดี ภูมี',
    shelf_status: 'FOUND_ON_SHELF'
  },
  {
    item_code: 'TRCT-PRJ-30102-004',
    book_title: '[โครงงานวิชาชีพ] ชุดจับยึดชิ้นงานแม่นยำสูงสำหรับเครื่องกัด CNC 5 แกน',
    ddc_call_no: '671.35 อ215ช',
    major_name: '8. สาขาวิชาเทคนิคการผลิต',
    scanned_at: getRelativeDateISO(-1),
    scanned_by: 'นางสาวศิริวดี ภูมี',
    shelf_status: 'FOUND_ON_SHELF'
  },
  {
    item_code: 'TRCT-BK-621.9-005',
    book_title: 'งานเครื่องมือกลเบื้องต้นและเทคนิคการกลึง-ไสโลหะมาตรฐานโรงงาน',
    ddc_call_no: '621.902 จ495ง',
    major_name: '2. สาขาวิชาช่างกลโรงงาน',
    scanned_at: getRelativeDateISO(0),
    scanned_by: 'นายเตชินทร์พัฒน์ แสงประจักร',
    shelf_status: 'FOUND_ON_SHELF'
  }
];

const BASE_MEMBER_DIRECTORY: SlimsMemberRecord[] = [
  {
    member_id: 'EXEC-DIR-01',
    full_name: 'นางสาวสุปราณี เสาวคนธ์',
    member_type: 'EXECUTIVE_TEACHER',
    level_label: 'ผู้บริหาร/ครู (รักษาการผู้อำนวยการสถานศึกษา)',
    major_code: 'CORE',
    major_name: 'ผู้บริหารสถานศึกษา วทอ.ตากสินระยอง',
    max_loan_limit: 10,
    loan_days_limit: 30
  },
  {
    member_id: 'T-ACAD-01',
    full_name: 'นางสาวศิริวดี ภูมี',
    member_type: 'EXECUTIVE_TEACHER',
    level_label: 'ผู้บริหาร/ครู (หัวหน้ากลุ่มงานวิชาการ)',
    major_code: 'CORE',
    major_name: 'กลุ่มงานวิชาการ / งานวิทยบริการและห้องสมุด',
    max_loan_limit: 10,
    loan_days_limit: 30
  },
  {
    member_id: 'T-EV-01',
    full_name: 'ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์',
    member_type: 'EXECUTIVE_TEACHER',
    level_label: 'ผู้บริหาร/ครู (หัวหน้าสาขาวิชาช่างยนต์)',
    major_code: '20101',
    major_name: '1. สาขาวิชาช่างยนต์',
    max_loan_limit: 10,
    loan_days_limit: 30
  },
  {
    member_id: 'T-MECH-01',
    full_name: 'นางสาวนิภาพร บุญมั่น',
    member_type: 'EXECUTIVE_TEACHER',
    level_label: 'ผู้บริหาร/ครู (หัวหน้าสาขาเมคคาทรอนิกส์ฯ)',
    major_code: '20127',
    major_name: '4. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    max_loan_limit: 10,
    loan_days_limit: 30
  },
  {
    member_id: 'S-RES-01',
    full_name: 'นางธนพร สิงห์เสนา',
    member_type: 'SUPPORT_STAFF',
    level_label: 'บุคลากรสายสนับสนุน (หัวหน้ากลุ่มงานบริหารทรัพยากร)',
    major_code: 'CORE',
    major_name: 'กลุ่มงานบริหารทรัพยากร',
    max_loan_limit: 5,
    loan_days_limit: 14
  },
  {
    member_id: 'S-PLAN-01',
    full_name: 'นายเตชินทร์พัฒน์ แสงประจักร',
    member_type: 'SUPPORT_STAFF',
    level_label: 'บุคลากรสายสนับสนุน (หัวหน้ากลุ่มงานแผนและงบประมาณ)',
    major_code: 'CORE',
    major_name: 'กลุ่มงานแผนและงบประมาณ',
    max_loan_limit: 5,
    loan_days_limit: 14
  },
  {
    member_id: '6720101001',
    full_name: 'นายสมชาย รักเรียน',
    member_type: 'STUDENT_VOC',
    level_label: 'นักศึกษา ปวช.1',
    major_code: '20101',
    major_name: '1. สาขาวิชาช่างยนต์',
    max_loan_limit: 3,
    loan_days_limit: 7
  },
  {
    member_id: '67301430001',
    full_name: 'นายกิตติพงศ์ วงศ์สุวรรณ',
    member_type: 'STUDENT_HVOC',
    level_label: 'นักศึกษา ปวส.1',
    major_code: '30143',
    major_name: '10. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)',
    max_loan_limit: 5,
    loan_days_limit: 10
  },
  {
    member_id: '67201040002',
    full_name: 'นายธนกร ศรีสวัสดิ์',
    member_type: 'STUDENT_VOC',
    level_label: 'นักศึกษา ปวช.2',
    major_code: '20104',
    major_name: '3. สาขาวิชาช่างไฟฟ้ากำลัง',
    max_loan_limit: 3,
    loan_days_limit: 7
  },
  {
    member_id: '67207010005',
    full_name: 'นางสาวพิมพ์ชนก รัตนโชติ',
    member_type: 'STUDENT_VOC',
    level_label: 'นักศึกษา ปวช.3',
    major_code: '20701',
    major_name: '6. สาขาวิชาการโรงแรม',
    max_loan_limit: 3,
    loan_days_limit: 7
  },
  {
    member_id: '67201010003',
    full_name: 'นายณัฐวุฒิ เจริญสุข',
    member_type: 'STUDENT_VOC',
    level_label: 'นักศึกษา ปวช.2',
    major_code: '20101',
    major_name: '1. สาขาวิชาช่างยนต์',
    max_loan_limit: 3,
    loan_days_limit: 7
  },
  {
    member_id: '67201020004',
    full_name: 'นายภัทรพล ทองดี',
    member_type: 'STUDENT_VOC',
    level_label: 'นักศึกษา ปวช.3',
    major_code: '20102',
    major_name: '2. สาขาวิชาช่างกลโรงงาน',
    max_loan_limit: 3,
    loan_days_limit: 7
  },
  {
    member_id: '67201270006',
    full_name: 'นายศุภณัฐ อินทร์จันทร์',
    member_type: 'STUDENT_HVOC',
    level_label: 'นักศึกษา ปวส.2',
    major_code: '20127',
    major_name: '4. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    max_loan_limit: 5,
    loan_days_limit: 10
  },
  {
    member_id: '67202110007',
    full_name: 'นางสาวกมลชนก สุขสวัสดิ์',
    member_type: 'STUDENT_VOC',
    level_label: 'นักศึกษา ปวช.2',
    major_code: '20211',
    major_name: '5. สาขาวิชาการจัดการธุรกิจค้าปลีก',
    max_loan_limit: 3,
    loan_days_limit: 7
  },
  {
    member_id: '67207020008',
    full_name: 'นางสาวชลธิชา สายชล',
    member_type: 'STUDENT_VOC',
    level_label: 'นักศึกษา ปวช.1',
    major_code: '20702',
    major_name: '7. สาขาวิชาการท่องเที่ยว',
    max_loan_limit: 3,
    loan_days_limit: 7
  },
  {
    member_id: '67301020009',
    full_name: 'นายธีรภัทร รุ่งเรือง',
    member_type: 'STUDENT_HVOC',
    level_label: 'นักศึกษา ปวส.1',
    major_code: '30102',
    major_name: '8. สาขาวิชาเทคนิคการผลิต',
    max_loan_limit: 5,
    loan_days_limit: 10
  },
  {
    member_id: '67301040010',
    full_name: 'นายวรเมธ แสงทอง',
    member_type: 'STUDENT_HVOC',
    level_label: 'นักศึกษา ปวส.2',
    major_code: '30104',
    major_name: '9. สาขาวิชาไฟฟ้า',
    max_loan_limit: 5,
    loan_days_limit: 10
  },
  {
    member_id: 'EXT-69-0001',
    full_name: 'นายวิชัย รัตนวิจิตร (วิศวกรนิคมฯ มาบตาพุด)',
    member_type: 'EXTERNAL_PUBLIC',
    level_label: 'สมาชิกบุคคลภายนอก / ชุมชน EEC',
    major_code: '30143',
    major_name: '10. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)',
    max_loan_limit: 2,
    loan_days_limit: 7,
    phone: '089-452-8811',
    deposit_amount_baht: 500,
    citizen_id: '3210100458912'
  }
];

const INITIAL_EXTERNAL_MEMBER_REQUESTS: SlimsExternalMemberRequest[] = [
  {
    id: 'ext-req-01',
    request_date: getRelativeDateISO(-1),
    full_name: 'นางสาวกานต์พิชชา วัฒนศิริ',
    citizen_id: '1219900451823',
    phone: '081-945-2310',
    email: 'kanpitcha.eec@gmail.com',
    occupation_org: 'เจ้าหน้าที่เทคนิค บริษัท อีอีซี ออโตเมชั่น ระยอง จำกัด',
    address: '99/14 ต.เชิงเนิน อ.เมืองระยอง จ.ระยอง 21000',
    applicant_category: 'บุคลากรสถานประกอบการ EEC',
    interested_major_code: '20127',
    interested_major_name: '4. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    deposit_amount_baht: 500,
    approved_max_books: 3,
    approved_loan_days: 7,
    assigned_member_barcode: 'EXT-69-0002',
    status: 'PENDING'
  },
  {
    id: 'ext-req-02',
    request_date: getRelativeDateISO(0),
    full_name: 'นายสมพงษ์ เจริญผล',
    citizen_id: '3210100894127',
    phone: '086-332-7190',
    email: 'sompong.rayong@hotmail.com',
    occupation_org: 'ศิษย์เก่าสาขาช่างไฟฟ้ากำลัง / ผู้ประกอบการระบบโซลาร์เซลล์ จ.ระยอง',
    address: '45/8 ต.นาตาขวัญ อ.เมืองระยอง จ.ระยอง 21000',
    applicant_category: 'ศิษย์เก่า วทอ.ตากสินระยอง',
    interested_major_code: '30104',
    interested_major_name: '9. สาขาวิชาไฟฟ้า',
    deposit_amount_baht: 500,
    approved_max_books: 3,
    approved_loan_days: 10,
    assigned_member_barcode: 'EXT-69-0003',
    status: 'PENDING'
  },
  {
    id: 'ext-req-03',
    request_date: getRelativeDateISO(-5),
    full_name: 'นายวิชัย รัตนวิจิตร',
    citizen_id: '3210100458912',
    phone: '089-452-8811',
    email: 'wichai.ev@rayongeec.co.th',
    occupation_org: 'วิศวกรซ่อมบำรุง นิคมอุตสาหกรรมมาบตาพุด',
    address: '128/5 ต.ห้วยโป่ง อ.เมืองระยอง จ.ระยอง 21150',
    applicant_category: 'บุคลากรสถานประกอบการ EEC',
    interested_major_code: '30143',
    interested_major_name: '10. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า (EV)',
    deposit_amount_baht: 500,
    approved_max_books: 2,
    approved_loan_days: 7,
    assigned_member_barcode: 'EXT-69-0001',
    status: 'APPROVED',
    approved_by: 'นางสาวศิริวดี ภูมี',
    approved_at: getRelativeDateISO(-4)
  }
];

export const DEFAULT_SMART_LIBRARY_STATE: TrctSmartLibraryState = {
  catalog: INITIAL_CATALOG_ITEMS,
  loans: INITIAL_LOAN_TRANSACTIONS,
  reservations: INITIAL_RESERVATIONS,
  privilege_rules: INITIAL_PRIVILEGE_RULES,
  custom_members: [],
  external_member_requests: INITIAL_EXTERNAL_MEMBER_REQUESTS,
  serials: INITIAL_SERIAL_SUBSCRIPTIONS,
  stock_take_records: INITIAL_STOCK_TAKE_RECORDS,
  stock_take_year_be: String(new Date().getFullYear() + 543),
  fine_rate_per_day: 5,
  total_enrolled_students: 418,
  vocational_cert_students: 272,
  higher_vocational_students: 146
};

/**
 * Generates deterministic pseudo-barcode bars SVG from an itemCode or memberId string
 */
const VisualBarcodeBars: React.FC<{ code: string; heightClass?: string }> = ({
  code,
  heightClass = 'h-10'
}) => {
  const bars = useMemo(() => {
    const clean = (code || 'TRCT-001').toUpperCase();
    const widths: number[] = [];
    for (let i = 0; i < clean.length; i++) {
      const charCode = clean.charCodeAt(i);
      widths.push((charCode % 3) + 1);
      widths.push(((charCode >> 2) % 2) + 1);
    }
    return widths.slice(0, 36);
  }, [code]);

  return (
    <div className="flex flex-col items-center">
      <div className={`flex items-stretch gap-[1.5px] bg-white px-2 py-1 rounded ${heightClass}`}>
        {bars.map((w, idx) => (
          <span
            key={idx}
            className="bg-slate-950 inline-block"
            style={{ width: `${w * 1.6}px` }}
          />
        ))}
      </div>
      <span className="font-mono text-[10px] font-extrabold tracking-widest text-slate-900 mt-0.5">
        *{code}*
      </span>
    </div>
  );
};

export interface TrctSmartLibraryViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

type SlimsSubModuleTab =
  | 'OPAC_SEARCH'
  | 'SELF_SERVICE_KIOSK'
  | 'EXTERNAL_MEMBER_REGISTER'
  | 'MY_LOAN_HISTORY'
  | 'CIRCULATION_DESK'
  | 'BIBLIOGRAPHY_CATALOGING'
  | 'MEMBERSHIP_MANAGEMENT'
  | 'SERIAL_STOCKTAKE_REPORTS';

export interface BarcodeScanStatusBanner {
  type: 'success' | 'error';
  title: string;
  detail: string;
  scannedCode: string;
  timestamp: string;
}

export const TrctSmartLibraryView: React.FC<TrctSmartLibraryViewProps> = ({
  currentUser,
  onShowToast
}) => {
  const [libraryState, setLibraryState] = useState<TrctSmartLibraryState>(
    DEFAULT_SMART_LIBRARY_STATE
  );
  const canManageGateConsole = useMemo(() => isLibraryAdminOrLibrarian(currentUser), [currentUser]);
  const [libraryWorkspace, setLibraryWorkspace] = useState<'GATE_CONSOLE' | 'SLIMS_CLASSIC'>(() =>
    isLibraryAdminOrLibrarian(currentUser) ? 'GATE_CONSOLE' : 'SLIMS_CLASSIC'
  );
  const [activeSubTab, setActiveSubTab] = useState<SlimsSubModuleTab>('OPAC_SEARCH');
  const [sharedStudents, setSharedStudents] = useState<any[]>([]);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // 1. OPAC Search & Filter States (Title, Author, DDC Category, Major, Status: Available / Borrowed / Reserved)
  const [opacQuery, setOpacQuery] = useState<string>('');
  const [selectedMajorFilter, setSelectedMajorFilter] = useState<string>('ALL');
  const [selectedDdcFilter, setSelectedDdcFilter] = useState<string>('ALL');
  const [selectedGmdFilter, setSelectedGmdFilter] = useState<string>('ALL');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<
    'ALL' | 'AVAILABLE' | 'BORROWED' | 'RESERVED'
  >('ALL');

  // 2. Staff Circulation Desk (เคาน์เตอร์ยืม-คืน เจ้าหน้าที่) + Auto Barcode Scanner States
  const [memberScanInput, setMemberScanInput] = useState<string>('67301430001');
  const [itemBarcodeInput, setItemBarcodeInput] = useState<string>('TRCT-BK-629.8-002');
  const [loanDaysDuration, setLoanDaysDuration] = useState<number>(7);
  const [staffScanMode, setStaffScanMode] = useState<'AUTO_SMART' | 'LOAN_ONLY' | 'RETURN_ONLY'>(
    'AUTO_SMART'
  );
  const [staffAutoFocusLock, setStaffAutoFocusLock] = useState<boolean>(true);
  const [staffScannerBanner, setStaffScannerBanner] = useState<BarcodeScanStatusBanner | null>({
    type: 'success',
    title: 'พร้อมสแกนบาร์โค้ดอัตโนมัติ (Auto-Focus Barcode Scanner Ready)',
    detail:
      'ยิงเครื่องสแกนบาร์โค้ดหรือพิมพ์รหัสแล้วกดปุ่ม Enter ระบบจะประมวลผลดึงข้อมูลสมาชิกหรือยืม-คืนทันทีโดยไม่ต้องคลิกเมาส์',
    scannedCode: 'READY-SCANNER',
    timestamp: new Date().toLocaleTimeString('th-TH')
  });
  const staffMemberInputRef = useRef<HTMLInputElement | null>(null);
  const staffBookInputRef = useRef<HTMLInputElement | null>(null);

  // 2B. Self-Service Kiosk (จุดบริการยืม-คืนอัตโนมัติ สำหรับผู้ยืม) + Auto Barcode Scanner States
  const [kioskMemberInput, setKioskMemberInput] = useState<string>('67301430001');
  const [kioskBookInput, setKioskBookInput] = useState<string>('');
  const [kioskActionMode, setKioskActionMode] = useState<'AUTO_SMART' | 'BORROW' | 'RETURN'>(
    'AUTO_SMART'
  );
  const [kioskAutoFocusLock, setKioskAutoFocusLock] = useState<boolean>(true);
  const [kioskScannerBanner, setKioskScannerBanner] = useState<BarcodeScanStatusBanner | null>({
    type: 'success',
    title: 'ตู้ Kiosk พร้อมสแกนบาร์โค้ดบัตรสมาชิกและบาร์โค้ดหนังสืออัตโนมัติ',
    detail:
      'สแกนบาร์โค้ดบัตรสมาชิกแล้วตามด้วยบาร์โค้ดหนังสือ (กด Enter จากเครื่องสแกน) ระบบจะทำรายการและเคลียร์ช่องสแกนเล่มถัดไปให้อัตโนมัติ',
    scannedCode: 'KIOSK-READY',
    timestamp: new Date().toLocaleTimeString('th-TH')
  });
  const kioskMemberInputRef = useRef<HTMLInputElement | null>(null);
  const kioskBookInputRef = useRef<HTMLInputElement | null>(null);

  // 2C. External Member Registration Form (สมัครสมาชิกห้องสมุด สำหรับบุคคลภายนอก)
  const [externalRegForm, setExternalRegForm] = useState({
    full_name: '',
    citizen_id: '',
    phone: '',
    email: '',
    occupation_org: '',
    address: '',
    applicant_category: 'ประชาชนทั่วไปในจังหวัดระยอง' as SlimsExternalMemberRequest['applicant_category'],
    interested_major_code: '30143',
    deposit_amount_baht: 500
  });

  // 2D. My Loan History (ประวัติการยืมของฉัน)
  const [myHistoryMemberId, setMyHistoryMemberId] = useState<string>('67301430001');

  // 3. Bibliography & Cataloging + Spine Label / Barcode Print States
  const [catalogForm, setCatalogForm] = useState({
    item_code: 'TRCT-BK-629.2-013',
    title: '',
    author: '',
    publish_year: String(new Date().getFullYear() + 543),
    isbn: '978-616-590-',
    ddc_class: '620',
    ddc_call_no: '629.2293 ก111ท',
    gmd_type: 'BOOK' as SlimsResourceType,
    major_code: '30143',
    publisher: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    shelf_location: 'ชั้น 2 โซนหนังสือวิชาชีพ'
  });
  const [selectedLabelItemIds, setSelectedLabelItemIds] = useState<string[]>([
    'cat-01',
    'cat-02',
    'cat-03',
    'cat-04'
  ]);
  const [spinePrintModalItems, setSpinePrintModalItems] = useState<SlimsCatalogItem[] | null>(null);

  // 4. Membership Privileges, External Member Approval Tab & Digital Member Card States
  const [membershipInnerTab, setMembershipInnerTab] = useState<
    'DIRECTORY_PRIVILEGES' | 'EXTERNAL_APPROVAL'
  >('DIRECTORY_PRIVILEGES');
  const [memberSearchQuery, setMemberSearchQuery] = useState<string>('');
  const [memberTypeFilter, setMemberTypeFilter] = useState<'ALL' | SlimsMemberCategoryCode>('ALL');
  const [digitalCardMember, setDigitalCardMember] = useState<SlimsMemberRecord | null>(null);
  const [newMemberForm, setNewMemberForm] = useState({
    member_id: '',
    full_name: '',
    member_type: 'STUDENT_VOC' as SlimsMemberCategoryCode,
    major_code: '20101'
  });

  // 5. Serial Control, Stock Take & Reporting States
  const [stockTakeBarcodeInput, setStockTakeBarcodeInput] = useState<string>('TRCT-BK-629.2-001');
  const [newSerialForm, setNewSerialForm] = useState({
    title: '',
    issn: 'ISSN 2673-',
    frequency: 'รายเดือน (Monthly)',
    major_code: '30143',
    latest_issue_label: `ฉบับประจำเดือน ${new Date().toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })}`
  });

  const loadLibraryState = useCallback(async () => {
    try {
      const res = await fetch('/api/smart-library/state');
      const json = await res.json();
      if (json.success) {
        if (json.data && Array.isArray(json.data.catalog) && json.data.catalog.length > 0) {
          const loadedRules =
            Array.isArray(json.data.privilege_rules) && json.data.privilege_rules.length > 0
              ? json.data.privilege_rules
              : INITIAL_PRIVILEGE_RULES;
          const hasExternalRule = loadedRules.some(
            (r: SlimsMemberPrivilegeRule) => r.category_code === 'EXTERNAL_PUBLIC'
          );
          const mergedRules = hasExternalRule
            ? loadedRules
            : [...loadedRules, INITIAL_PRIVILEGE_RULES[4]];

          setLibraryState({
            ...DEFAULT_SMART_LIBRARY_STATE,
            ...json.data,
            privilege_rules: mergedRules,
            external_member_requests:
              Array.isArray(json.data.external_member_requests) &&
              json.data.external_member_requests.length > 0
                ? json.data.external_member_requests
                : INITIAL_EXTERNAL_MEMBER_REQUESTS,
            serials:
              Array.isArray(json.data.serials) && json.data.serials.length > 0
                ? json.data.serials
                : INITIAL_SERIAL_SUBSCRIPTIONS,
            stock_take_records: Array.isArray(json.data.stock_take_records)
              ? json.data.stock_take_records
              : INITIAL_STOCK_TAKE_RECORDS,
            custom_members: Array.isArray(json.data.custom_members)
              ? json.data.custom_members
              : []
          });
        }
        if (Array.isArray(json.shared_students)) {
          setSharedStudents(json.shared_students);
        }
      }
    } catch (err) {
      console.warn('Fallback to default SLiMS state:', err);
    }
  }, []);

  useEffect(() => {
    loadLibraryState();
  }, [loadLibraryState]);

  // Auto-Focus management when switching to Circulation Desk or Self-Service Kiosk
  useEffect(() => {
    if (activeSubTab === 'CIRCULATION_DESK' && staffAutoFocusLock) {
      const timer = setTimeout(() => {
        if (!memberScanInput.trim()) {
          staffMemberInputRef.current?.focus();
        } else {
          staffBookInputRef.current?.focus();
        }
      }, 80);
      return () => clearTimeout(timer);
    }
    if (activeSubTab === 'SELF_SERVICE_KIOSK' && kioskAutoFocusLock) {
      const timer = setTimeout(() => {
        if (!kioskMemberInput.trim()) {
          kioskMemberInputRef.current?.focus();
        } else {
          kioskBookInputRef.current?.focus();
        }
      }, 80);
      return () => clearTimeout(timer);
    }
  }, [activeSubTab, staffAutoFocusLock, kioskAutoFocusLock, memberScanInput, kioskMemberInput]);

  const persistLibraryState = async (
    nextState: TrctSmartLibraryState,
    toastMessage?: string
  ) => {
    setLibraryState(nextState);
    setIsSaving(true);
    try {
      const res = await fetch('/api/smart-library/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ library: nextState })
      });
      const json = await res.json();
      if (json.success) {
        if (toastMessage) onShowToast(toastMessage, 'success');
      } else {
        onShowToast(json.error || 'บันทึกข้อมูลห้องสมุดไม่สำเร็จ', 'error');
      }
    } catch {
      if (toastMessage) onShowToast(toastMessage, 'success');
    } finally {
      setIsSaving(false);
    }
  };

  // Combine privilege rules lookup
  const privilegeRuleMap = useMemo(() => {
    const map = new Map<SlimsMemberCategoryCode, SlimsMemberPrivilegeRule>();
    for (const r of libraryState.privilege_rules || INITIAL_PRIVILEGE_RULES) {
      map.set(r.category_code, r);
    }
    return map;
  }, [libraryState.privilege_rules]);

  // Combine seeded members + custom members + live PostgreSQL student registry
  const allLibraryMembers = useMemo<SlimsMemberRecord[]>(() => {
    const map = new Map<string, SlimsMemberRecord>();
    for (const m of [...(libraryState.custom_members || []), ...BASE_MEMBER_DIRECTORY]) {
      const rule = privilegeRuleMap.get(m.member_type);
      map.set(m.member_id, {
        ...m,
        max_loan_limit:
          m.member_type === 'EXTERNAL_PUBLIC' && m.max_loan_limit
            ? m.max_loan_limit
            : rule
            ? rule.max_loan_books
            : m.max_loan_limit,
        loan_days_limit:
          m.member_type === 'EXTERNAL_PUBLIC' && m.loan_days_limit
            ? m.loan_days_limit
            : rule
            ? rule.loan_days_limit
            : m.loan_days_limit
      });
    }
    for (const st of sharedStudents) {
      const code = String(st.student_code || st.student_id || '').trim();
      if (!code || map.has(code)) continue;
      const isHvoc = String(st.level || '').includes('ปวส');
      const catCode: SlimsMemberCategoryCode = isHvoc ? 'STUDENT_HVOC' : 'STUDENT_VOC';
      const rule = privilegeRuleMap.get(catCode);
      map.set(code, {
        member_id: code,
        full_name:
          st.full_name ||
          `${st.prefix || ''}${st.first_name || ''} ${st.last_name || ''}`.trim() ||
          'นักศึกษา วทอ.ตากสินระยอง',
        member_type: catCode,
        level_label: st.level || (isHvoc ? 'นักศึกษา ปวส.' : 'นักศึกษา ปวช.'),
        major_code: st.major_code || '20101',
        major_name: st.major_name || st.branch_name || '1. สาขาวิชาช่างยนต์',
        max_loan_limit: rule ? rule.max_loan_books : isHvoc ? 5 : 3,
        loan_days_limit: rule ? rule.loan_days_limit : isHvoc ? 10 : 7
      });
    }
    return Array.from(map.values());
  }, [sharedStudents, libraryState.custom_members, privilegeRuleMap]);

  // Active selected member in Staff Circulation tab
  const selectedMember = useMemo<SlimsMemberRecord | null>(() => {
    const q = memberScanInput.trim().toLowerCase();
    if (!q) return null;
    return (
      allLibraryMembers.find(
        (m) =>
          m.member_id.toLowerCase() === q ||
          m.full_name.toLowerCase().includes(q)
      ) || null
    );
  }, [allLibraryMembers, memberScanInput]);

  // Active selected member in Self-Service Kiosk tab
  const selectedKioskMember = useMemo<SlimsMemberRecord | null>(() => {
    const q = kioskMemberInput.trim().toLowerCase();
    if (!q) return null;
    return (
      allLibraryMembers.find(
        (m) =>
          m.member_id.toLowerCase() === q ||
          m.full_name.toLowerCase().includes(q)
      ) || null
    );
  }, [allLibraryMembers, kioskMemberInput]);

  // Active scanned book item in Staff Circulation tab
  const scannedCatalogItem = useMemo<SlimsCatalogItem | null>(() => {
    const q = itemBarcodeInput.trim().toLowerCase();
    if (!q) return null;
    return (
      libraryState.catalog.find(
        (b) =>
          b.item_code.toLowerCase() === q ||
          b.isbn.toLowerCase() === q ||
          b.title.toLowerCase().includes(q)
      ) || null
    );
  }, [libraryState.catalog, itemBarcodeInput]);

  // Active scanned book item in Self-Service Kiosk tab
  const scannedKioskCatalogItem = useMemo<SlimsCatalogItem | null>(() => {
    const q = kioskBookInput.trim().toLowerCase();
    if (!q) return null;
    return (
      libraryState.catalog.find(
        (b) =>
          b.item_code.toLowerCase() === q ||
          b.isbn.toLowerCase() === q ||
          b.title.toLowerCase().includes(q)
      ) || null
    );
  }, [libraryState.catalog, kioskBookInput]);

  // Helper to check if an item has active reservation
  const activeReservationsByItemCode = useMemo(() => {
    const map = new Map<string, SlimsReservationRecord>();
    for (const r of libraryState.reservations || []) {
      if (r.status === 'ACTIVE') {
        map.set(r.item_code.toUpperCase(), r);
      }
    }
    return map;
  }, [libraryState.reservations]);

  // Filtered OPAC items (supports Title, Author, DDC Main Class, Major, GMD, and 3 Statuses: ว่าง / ถูกยืม / ติดจอง)
  const filteredOpacCatalog = useMemo(() => {
    const q = opacQuery.trim().toLowerCase();
    return libraryState.catalog.filter((item) => {
      if (selectedMajorFilter !== 'ALL' && item.major_code !== selectedMajorFilter) {
        return false;
      }
      if (selectedDdcFilter !== 'ALL') {
        const ddcPrefix = selectedDdcFilter.slice(0, 1);
        const itemDdcClean = item.ddc_call_no.trim();
        if (
          !itemDdcClean.startsWith(selectedDdcFilter.slice(0, 2)) &&
          !itemDdcClean.startsWith(ddcPrefix)
        ) {
          return false;
        }
      }
      if (selectedGmdFilter !== 'ALL' && item.gmd_type !== selectedGmdFilter) {
        return false;
      }
      const isReserved =
        Boolean(item.reserved_by_name) ||
        activeReservationsByItemCode.has(item.item_code.toUpperCase());

      if (selectedStatusFilter === 'AVAILABLE' && (item.status !== 'AVAILABLE' || isReserved)) {
        return false;
      }
      if (selectedStatusFilter === 'BORROWED' && item.status !== 'BORROWED') {
        return false;
      }
      if (selectedStatusFilter === 'RESERVED' && !isReserved) {
        return false;
      }
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.author.toLowerCase().includes(q) ||
        item.ddc_call_no.toLowerCase().includes(q) ||
        item.isbn.toLowerCase().includes(q) ||
        item.item_code.toLowerCase().includes(q) ||
        item.major_name.toLowerCase().includes(q)
      );
    });
  }, [
    libraryState.catalog,
    opacQuery,
    selectedMajorFilter,
    selectedDdcFilter,
    selectedGmdFilter,
    selectedStatusFilter,
    activeReservationsByItemCode
  ]);

  // Active borrowed loans & total fines
  const activeLoans = useMemo(
    () => libraryState.loans.filter((l) => l.status === 'BORROWED'),
    [libraryState.loans]
  );

  const memberFilteredLoans = useMemo(() => {
    if (!selectedMember) return activeLoans;
    const onlyMemberLoans = activeLoans.filter(
      (l) => l.member_id === selectedMember.member_id
    );
    return onlyMemberLoans.length > 0 ? onlyMemberLoans : activeLoans;
  }, [activeLoans, selectedMember]);

  const kioskMemberActiveLoans = useMemo(() => {
    const memberId = (selectedKioskMember?.member_id || kioskMemberInput).trim().toUpperCase();
    if (!memberId) return [];
    return activeLoans.filter((l) => l.member_id.toUpperCase() === memberId);
  }, [activeLoans, selectedKioskMember, kioskMemberInput]);

  const myHistoryMemberObj = useMemo(() => {
    const q = myHistoryMemberId.trim().toLowerCase();
    return (
      allLibraryMembers.find(
        (m) => m.member_id.toLowerCase() === q || m.full_name.toLowerCase().includes(q)
      ) || allLibraryMembers[6] || allLibraryMembers[0]
    );
  }, [allLibraryMembers, myHistoryMemberId]);

  const myActiveLoans = useMemo(() => {
    if (!myHistoryMemberObj) return [];
    return activeLoans.filter(
      (l) => l.member_id.toLowerCase() === myHistoryMemberObj.member_id.toLowerCase()
    );
  }, [activeLoans, myHistoryMemberObj]);

  const myReturnedLoans = useMemo(() => {
    if (!myHistoryMemberObj) return [];
    return libraryState.loans.filter(
      (l) =>
        l.status === 'RETURNED' &&
        l.member_id.toLowerCase() === myHistoryMemberObj.member_id.toLowerCase()
    );
  }, [libraryState.loans, myHistoryMemberObj]);

  const myActiveReservations = useMemo(() => {
    if (!myHistoryMemberObj) return [];
    return (libraryState.reservations || []).filter(
      (r) =>
        r.status === 'ACTIVE' &&
        r.member_id.toLowerCase() === myHistoryMemberObj.member_id.toLowerCase()
    );
  }, [libraryState.reservations, myHistoryMemberObj]);

  const summaryStats = useMemo(() => {
    const totalItems = libraryState.catalog.length;
    const reservedCount = libraryState.catalog.filter(
      (i) =>
        Boolean(i.reserved_by_name) ||
        activeReservationsByItemCode.has(i.item_code.toUpperCase())
    ).length;
    const availableCount = libraryState.catalog.filter((i) => i.status === 'AVAILABLE').length;
    const borrowedCount = libraryState.catalog.filter((i) => i.status === 'BORROWED').length;
    const pendingExternalCount = (
      libraryState.external_member_requests || INITIAL_EXTERNAL_MEMBER_REQUESTS
    ).filter((r) => r.status === 'PENDING').length;

    let overdueCount = 0;
    let totalAccruedFine = 0;
    for (const loan of activeLoans) {
      const overdueDays = calculateOverdueDays(loan.due_date);
      if (overdueDays > 0) {
        overdueCount += 1;
        totalAccruedFine +=
          overdueDays * (loan.fine_per_day || libraryState.fine_rate_per_day || 5);
      }
    }
    return {
      totalItems,
      availableCount,
      borrowedCount,
      reservedCount,
      pendingExternalCount,
      overdueCount,
      totalAccruedFine
    };
  }, [
    libraryState.catalog,
    libraryState.external_member_requests,
    activeLoans,
    libraryState.fine_rate_per_day,
    activeReservationsByItemCode
  ]);

  // ---------------------------------------------------------------------------
  // Sub-Tab 2 & Kiosk: Unified Barcode Scan Engine (Member Lookup + Borrow / Return)
  // ---------------------------------------------------------------------------
  const executeBarcodeCirculationScan = async (params: {
    rawBarcode: string;
    memberRecord: SlimsMemberRecord | null;
    fallbackMemberId: string;
    mode: 'AUTO_SMART' | 'LOAN_ONLY' | 'RETURN_ONLY' | 'BORROW' | 'RETURN';
    source: 'STAFF_DESK' | 'SELF_KIOSK';
  }) => {
    const code = params.rawBarcode.trim().toUpperCase();
    const setBanner =
      params.source === 'STAFF_DESK' ? setStaffScannerBanner : setKioskScannerBanner;
    const clearBookInput =
      params.source === 'STAFF_DESK'
        ? () => setItemBarcodeInput('')
        : () => setKioskBookInput('');
    const focusBookInput = () => {
      setTimeout(() => {
        if (params.source === 'STAFF_DESK') {
          staffBookInputRef.current?.focus();
        } else {
          kioskBookInputRef.current?.focus();
        }
      }, 40);
    };

    if (!code) {
      setBanner({
        type: 'error',
        title: 'ไม่พบรหัสบาร์โค้ดหนังสือ',
        detail: 'กรุณายิงบาร์โค้ดหนังสือ (Item Code) หรือพิมพ์รหัสแล้วกด Enter',
        scannedCode: '-',
        timestamp: new Date().toLocaleTimeString('th-TH')
      });
      focusBookInput();
      return;
    }

    const foundBook = libraryState.catalog.find(
      (b) => b.item_code.toUpperCase() === code || b.isbn.toUpperCase() === code
    );

    if (!foundBook) {
      setBanner({
        type: 'error',
        title: `สแกนไม่สำเร็จ: ไม่พบรหัสบาร์โค้ด "${code}" ในระบบคลังหนังสือ`,
        detail: 'ระบบเคลียร์ช่องกรอกให้อัตโนมัติแล้ว กรุณายิงบาร์โค้ดหนังสือเล่มถัดไป',
        scannedCode: code,
        timestamp: new Date().toLocaleTimeString('th-TH')
      });
      onShowToast(`ไม่พบรหัสบาร์โค้ดหนังสือ "${code}" ในคลัง OPAC`, 'error');
      clearBookInput();
      focusBookInput();
      return;
    }

    const activeLoanForBook = activeLoans.find(
      (l) => l.item_code.toUpperCase() === foundBook.item_code.toUpperCase()
    );

    const shouldReturn =
      params.mode === 'RETURN_ONLY' ||
      params.mode === 'RETURN' ||
      (params.mode === 'AUTO_SMART' && foundBook.status === 'BORROWED' && Boolean(activeLoanForBook));

    if (shouldReturn) {
      if (!activeLoanForBook) {
        setBanner({
          type: 'error',
          title: `ไม่สามารถรับคืนได้: หนังสือ "${foundBook.item_code}" ไม่ได้อยู่ในสถานะถูกยืม`,
          detail: `ชื่อเรื่อง: ${foundBook.title} (สถานะปัจจุบัน: ว่างพร้อมยืม)`,
          scannedCode: foundBook.item_code,
          timestamp: new Date().toLocaleTimeString('th-TH')
        });
        clearBookInput();
        focusBookInput();
        return;
      }

      const overdueDays = calculateOverdueDays(activeLoanForBook.due_date);
      const fineAmount =
        overdueDays *
        (activeLoanForBook.fine_per_day || libraryState.fine_rate_per_day || 5);
      const todayIso = getRelativeDateISO(0);

      const nextLoans = libraryState.loans.map((l) =>
        l.id === activeLoanForBook.id
          ? {
              ...l,
              status: 'RETURNED' as const,
              return_date: todayIso,
              paid_fine_amount: fineAmount
            }
          : l
      );

      const nextCatalog = libraryState.catalog.map((item) =>
        item.id === foundBook.id
          ? {
              ...item,
              status: 'AVAILABLE' as const,
              current_loan_id: undefined,
              borrower_id: undefined,
              borrower_name: undefined,
              due_date: undefined
            }
          : item
      );

      clearBookInput();
      setBanner({
        type: 'success',
        title: `สแกนรับคืนสำเร็จ (Check-in): ${foundBook.item_code} — ${foundBook.title}`,
        detail:
          fineAmount > 0
            ? `ผู้คืน: ${activeLoanForBook.member_name} • เกินกำหนด ${overdueDays} วัน (ค่าปรับอัตโนมัติ ${fineAmount} บาท) • พร้อมสแกนเล่มถัดไปทันที`
            : `ผู้คืน: ${activeLoanForBook.member_name} • ส่งคืนตามกำหนด ไม่มีค่าปรับ • พร้อมสแกนเล่มถัดไปทันที`,
        scannedCode: foundBook.item_code,
        timestamp: new Date().toLocaleTimeString('th-TH')
      });

      await persistLibraryState(
        { ...libraryState, catalog: nextCatalog, loans: nextLoans },
        `สแกนรับคืนหนังสือ "${foundBook.item_code}" เรียบร้อยแล้ว`
      );
      focusBookInput();
      return;
    }

    // Otherwise process Loan (Check-out)
    if (foundBook.status === 'BORROWED') {
      setBanner({
        type: 'error',
        title: `ไม่สามารถยืมได้: หนังสือ "${foundBook.item_code}" กำลังถูกยืมอยู่`,
        detail: `ผู้ยืมปัจจุบัน: ${foundBook.borrower_name || foundBook.borrower_id} (กำหนดส่งคืน ${formatThaiDateShort(foundBook.due_date)})`,
        scannedCode: foundBook.item_code,
        timestamp: new Date().toLocaleTimeString('th-TH')
      });
      onShowToast(
        `หนังสือ "${foundBook.title}" ถูกยืมอยู่ กรุณาเปลี่ยนโหมดเป็นรับคืนหรือกดจองหนังสือ`,
        'error'
      );
      clearBookInput();
      focusBookInput();
      return;
    }

    const member: SlimsMemberRecord =
      params.memberRecord || {
        member_id: params.fallbackMemberId.trim() || '67301430001',
        full_name: `สมาชิกห้องสมุด (${params.fallbackMemberId.trim() || '67301430001'})`,
        member_type: 'STUDENT_VOC',
        level_label: 'นักศึกษา วทอ.ตากสินระยอง',
        major_code: '20101',
        major_name: '1. สาขาวิชาช่างยนต์',
        max_loan_limit: 3,
        loan_days_limit: 7
      };

    const currentMemberBorrowedCount = activeLoans.filter(
      (l) => l.member_id.toUpperCase() === member.member_id.toUpperCase()
    ).length;

    if (currentMemberBorrowedCount >= member.max_loan_limit) {
      setBanner({
        type: 'error',
        title: `สแกนยืมไม่สำเร็จ: สมาชิก ${member.full_name} ยืมครบสิทธิ์สูงสุด (${member.max_loan_limit} เล่ม) แล้ว`,
        detail: `กรุณาคืนหนังสือเดิมก่อนทำรายการยืมเล่มใหม่ • พร้อมสแกนรายการถัดไป`,
        scannedCode: foundBook.item_code,
        timestamp: new Date().toLocaleTimeString('th-TH')
      });
      onShowToast(
        `สมาชิก ${member.full_name} ยืมหนังสือครบโควตา ${member.max_loan_limit} เล่มแล้ว`,
        'error'
      );
      clearBookInput();
      focusBookInput();
      return;
    }

    const todayIso = getRelativeDateISO(0);
    const daysToBorrow =
      params.source === 'STAFF_DESK'
        ? loanDaysDuration || member.loan_days_limit || 7
        : member.loan_days_limit || 7;
    const dueIso = getRelativeDateISO(daysToBorrow);
    const newLoanId = `loan-${Date.now()}`;

    const newLoan: SlimsLoanTransaction = {
      id: newLoanId,
      item_code: foundBook.item_code,
      book_id: foundBook.id,
      book_title: foundBook.title,
      ddc_call_no: foundBook.ddc_call_no,
      major_name: foundBook.major_name,
      member_id: member.member_id,
      member_name: member.full_name,
      member_type_label: `${member.level_label} • ${member.major_name.replace(/^\d+\.\s*/, '')}`,
      loan_date: todayIso,
      due_date: dueIso,
      renew_count: 0,
      fine_per_day: libraryState.fine_rate_per_day || 5,
      status: 'BORROWED'
    };

    const nextCatalog = libraryState.catalog.map((item) =>
      item.id === foundBook.id
        ? {
            ...item,
            status: 'BORROWED' as const,
            total_borrow_count: (item.total_borrow_count || 10) + 1,
            current_loan_id: newLoanId,
            borrower_id: member.member_id,
            borrower_name: member.full_name,
            due_date: dueIso,
            reserved_by_id:
              item.reserved_by_id === member.member_id ? undefined : item.reserved_by_id,
            reserved_by_name:
              item.reserved_by_id === member.member_id ? undefined : item.reserved_by_name
          }
        : item
    );

    const nextReservations = libraryState.reservations.map((r) =>
      r.item_code === foundBook.item_code &&
      r.member_id === member.member_id &&
      r.status === 'ACTIVE'
        ? { ...r, status: 'FULFILLED' as const }
        : r
    );

    clearBookInput();
    setBanner({
      type: 'success',
      title: `สแกนยืมหนังสือสำเร็จ (Check-out): ${foundBook.item_code} — ${foundBook.title}`,
      detail: `ผู้ยืม: ${member.full_name} (${member.member_id}) • วันกำหนดส่งคืน: ${formatThaiDateShort(dueIso)} • เคลียร์ช่องพร้อมสแกนเล่มถัดไปทันที`,
      scannedCode: foundBook.item_code,
      timestamp: new Date().toLocaleTimeString('th-TH')
    });

    await persistLibraryState(
      {
        ...libraryState,
        catalog: nextCatalog,
        loans: [newLoan, ...libraryState.loans],
        reservations: nextReservations
      },
      `สแกนยืมหนังสือ "${foundBook.item_code}" ให้แก่ ${member.full_name} สำเร็จ (กำหนดส่ง ${formatThaiDateShort(dueIso)})`
    );
    focusBookInput();
  };

  // Handler when pressing Enter inside Member Barcode Input (Staff or Self-Service Kiosk)
  const handleMemberBarcodeKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    source: 'STAFF_DESK' | 'SELF_KIOSK'
  ) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const rawCode = (
      source === 'STAFF_DESK' ? memberScanInput : kioskMemberInput
    ).trim();
    const setBanner =
      source === 'STAFF_DESK' ? setStaffScannerBanner : setKioskScannerBanner;

    if (!rawCode) {
      setBanner({
        type: 'error',
        title: 'กรุณาสแกนบาร์โค้ดบัตรสมาชิกก่อน',
        detail: 'ยังไม่ได้ป้อนรหัสประจำตัวนักศึกษา บุคลากร หรือรหัสสมาชิกบุคคลภายนอก',
        scannedCode: '-',
        timestamp: new Date().toLocaleTimeString('th-TH')
      });
      return;
    }

    const foundMember = allLibraryMembers.find(
      (m) =>
        m.member_id.toLowerCase() === rawCode.toLowerCase() ||
        m.full_name.toLowerCase().includes(rawCode.toLowerCase())
    );

    if (foundMember) {
      if (source === 'STAFF_DESK') {
        setMemberScanInput(foundMember.member_id);
        setLoanDaysDuration(foundMember.loan_days_limit || 7);
        setTimeout(() => staffBookInputRef.current?.focus(), 40);
      } else {
        setKioskMemberInput(foundMember.member_id);
        setTimeout(() => kioskBookInputRef.current?.focus(), 40);
      }

      setBanner({
        type: 'success',
        title: `สแกนบัตรสมาชิกสำเร็จ: ${foundMember.full_name} (${foundMember.member_id})`,
        detail: `ประเภท: ${foundMember.level_label} • สิทธิ์ยืมสูงสุด ${foundMember.max_loan_limit} เล่ม (${foundMember.loan_days_limit} วัน) • ระบบย้ายเคอร์เซอร์ไปช่องสแกนหนังสือให้อัตโนมัติแล้ว`,
        scannedCode: foundMember.member_id,
        timestamp: new Date().toLocaleTimeString('th-TH')
      });
      onShowToast(
        `ดึงข้อมูลสมาชิก "${foundMember.full_name}" สำเร็จ พร้อมยิงบาร์โค้ดหนังสือต่อทันที`
      );
    } else {
      setBanner({
        type: 'error',
        title: `ไม่พบรหัสบัตรสมาชิก "${rawCode}" ในฐานข้อมูลห้องสมุด`,
        detail:
          'กรุณาตรวจสอบรหัสประจำตัวนักศึกษา/บุคลากร หรือตรวจสอบการอนุมัติบัตรสมาชิกบุคคลภายนอก',
        scannedCode: rawCode,
        timestamp: new Date().toLocaleTimeString('th-TH')
      });
      onShowToast(`ไม่พบรหัสสมาชิก "${rawCode}" ในระบบ`, 'error');
      if (source === 'STAFF_DESK') {
        setMemberScanInput('');
        setTimeout(() => staffMemberInputRef.current?.focus(), 40);
      } else {
        setKioskMemberInput('');
        setTimeout(() => kioskMemberInputRef.current?.focus(), 40);
      }
    }
  };

  // Handler when pressing Enter inside Book Barcode Input (Staff or Self-Service Kiosk)
  const handleBookBarcodeKeyDown = async (
    e: React.KeyboardEvent<HTMLInputElement>,
    source: 'STAFF_DESK' | 'SELF_KIOSK'
  ) => {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    if (source === 'STAFF_DESK') {
      await executeBarcodeCirculationScan({
        rawBarcode: itemBarcodeInput,
        memberRecord: selectedMember,
        fallbackMemberId: memberScanInput,
        mode: staffScanMode,
        source: 'STAFF_DESK'
      });
    } else {
      await executeBarcodeCirculationScan({
        rawBarcode: kioskBookInput,
        memberRecord: selectedKioskMember,
        fallbackMemberId: kioskMemberInput,
        mode: kioskActionMode,
        source: 'SELF_KIOSK'
      });
    }
  };

  const handleCheckoutBook = async () => {
    await executeBarcodeCirculationScan({
      rawBarcode: itemBarcodeInput,
      memberRecord: selectedMember,
      fallbackMemberId: memberScanInput,
      mode: 'LOAN_ONLY',
      source: 'STAFF_DESK'
    });
  };

  const handleReturnBook = async (loan: SlimsLoanTransaction) => {
    const overdueDays = calculateOverdueDays(loan.due_date);
    const fineAmount = overdueDays * (loan.fine_per_day || libraryState.fine_rate_per_day || 5);
    const todayIso = getRelativeDateISO(0);

    const nextLoans = libraryState.loans.map((l) =>
      l.id === loan.id
        ? {
            ...l,
            status: 'RETURNED' as const,
            return_date: todayIso,
            paid_fine_amount: fineAmount
          }
        : l
    );

    const nextCatalog = libraryState.catalog.map((item) =>
      item.item_code === loan.item_code
        ? {
            ...item,
            status: 'AVAILABLE' as const,
            current_loan_id: undefined,
            borrower_id: undefined,
            borrower_name: undefined,
            due_date: undefined
          }
        : item
    );

    const nextState: TrctSmartLibraryState = {
      ...libraryState,
      catalog: nextCatalog,
      loans: nextLoans
    };

    const fineNotice =
      fineAmount > 0
        ? ` (เกินกำหนด ${overdueDays} วัน • ชำระค่าปรับอัตโนมัติ ${fineAmount} บาท เรียบร้อย)`
        : ' (ส่งคืนตามกำหนด ไม่มีค่าปรับ)';

    setStaffScannerBanner({
      type: 'success',
      title: `รับคืนหนังสือสำเร็จ: ${loan.item_code} — ${loan.book_title}`,
      detail: `ผู้คืน: ${loan.member_name} (${loan.member_id})${fineNotice}`,
      scannedCode: loan.item_code,
      timestamp: new Date().toLocaleTimeString('th-TH')
    });

    await persistLibraryState(
      nextState,
      `รับคืนหนังสือ "${loan.item_code}" เรียบร้อยแล้ว${fineNotice}`
    );
  };

  const handleRenewBook = async (loan: SlimsLoanTransaction) => {
    const currentDue = new Date(`${loan.due_date.slice(0, 10)}T00:00:00`);
    const baseDate = currentDue.getTime() < Date.now() ? new Date() : currentDue;
    baseDate.setDate(baseDate.getDate() + 7);
    const extendedDueIso = baseDate.toISOString().slice(0, 10);

    const nextLoans = libraryState.loans.map((l) =>
      l.id === loan.id
        ? {
            ...l,
            due_date: extendedDueIso,
            renew_count: (l.renew_count || 0) + 1
          }
        : l
    );

    const nextCatalog = libraryState.catalog.map((item) =>
      item.item_code === loan.item_code
        ? {
            ...item,
            due_date: extendedDueIso
          }
        : item
    );

    const nextState: TrctSmartLibraryState = {
      ...libraryState,
      catalog: nextCatalog,
      loans: nextLoans
    };

    await persistLibraryState(
      nextState,
      `ยืมต่อ (Renew) หนังสือ "${loan.item_code}" สำเร็จ ขยายกำหนดส่งคืนเป็น ${formatThaiDateShort(extendedDueIso)}`
    );
  };

  const handleReserveBook = async (item: SlimsCatalogItem) => {
    const member =
      selectedMember || {
        member_id: memberScanInput.trim() || '67201010003',
        full_name: 'นายณัฐวุฒิ เจริญสุข',
        major_name: '1. สาขาวิชาช่างยนต์'
      };

    const existing = libraryState.reservations.find(
      (r) =>
        r.item_code === item.item_code &&
        r.member_id === member.member_id &&
        r.status === 'ACTIVE'
    );
    if (existing) {
      onShowToast(`สมาชิกรายนี้ได้จองหนังสือรหัส ${item.item_code} ไว้ในคิวแล้ว`, 'error');
      return;
    }

    const newReservation: SlimsReservationRecord = {
      id: `resv-${Date.now()}`,
      item_code: item.item_code,
      book_id: item.id,
      book_title: item.title,
      member_id: member.member_id,
      member_name: member.full_name,
      major_name: member.major_name,
      reserved_date: getRelativeDateISO(0),
      expected_available_date: item.due_date || getRelativeDateISO(3),
      status: 'ACTIVE'
    };

    const nextCatalog = libraryState.catalog.map((c) =>
      c.id === item.id
        ? {
            ...c,
            reserved_by_id: member.member_id,
            reserved_by_name: member.full_name
          }
        : c
    );

    const nextState: TrctSmartLibraryState = {
      ...libraryState,
      catalog: nextCatalog,
      reservations: [newReservation, ...libraryState.reservations]
    };

    await persistLibraryState(
      nextState,
      `บันทึกการจองหนังสือ "${item.title}" สำหรับ ${member.full_name} สำเร็จ`
    );
  };

  const handleCancelReservation = async (resvId: string) => {
    const targetResv = libraryState.reservations.find((r) => r.id === resvId);
    const nextReservations = libraryState.reservations.filter((r) => r.id !== resvId);
    const nextCatalog = targetResv
      ? libraryState.catalog.map((c) =>
          c.item_code === targetResv.item_code && c.reserved_by_id === targetResv.member_id
            ? { ...c, reserved_by_id: undefined, reserved_by_name: undefined }
            : c
        )
      : libraryState.catalog;

    await persistLibraryState(
      { ...libraryState, catalog: nextCatalog, reservations: nextReservations },
      'ยกเลิกรายการจองหนังสือเรียบร้อยแล้ว'
    );
  };

  // ---------------------------------------------------------------------------
  // External Member Online Registration & Librarian Approval Handlers
  // ---------------------------------------------------------------------------
  const handleSubmitExternalRegistration = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCitizenId = externalRegForm.citizen_id.replace(/\D/g, '');
    if (!externalRegForm.full_name.trim() || cleanCitizenId.length !== 13) {
      onShowToast(
        'กรุณากรอกชื่อ-นามสกุล และเลขบัตรประจำตัวประชาชนให้ครบ 13 หลัก',
        'error'
      );
      return;
    }

    const majorObj =
      TRCT_10_MAJORS.find((m) => m.code === externalRegForm.interested_major_code) ||
      TRCT_10_MAJORS[9];

    const existingRequests =
      libraryState.external_member_requests || INITIAL_EXTERNAL_MEMBER_REQUESTS;
    const nextSeq = String(existingRequests.length + 1).padStart(4, '0');
    const generatedBarcode = `EXT-69-${nextSeq}`;
    const defaultBooks =
      externalRegForm.deposit_amount_baht >= 1000
        ? 5
        : externalRegForm.deposit_amount_baht >= 500
        ? 3
        : 2;

    const newRequest: SlimsExternalMemberRequest = {
      id: `ext-req-${Date.now()}`,
      request_date: getRelativeDateISO(0),
      full_name: externalRegForm.full_name.trim(),
      citizen_id: cleanCitizenId,
      phone: externalRegForm.phone.trim() || '08X-XXX-XXXX',
      email: externalRegForm.email.trim() || 'external@rayong.go.th',
      occupation_org:
        externalRegForm.occupation_org.trim() || 'ประชาชนทั่วไป จังหวัดระยอง',
      address: externalRegForm.address.trim() || 'อ.เมืองระยอง จ.ระยอง',
      applicant_category: externalRegForm.applicant_category,
      interested_major_code: majorObj.code,
      interested_major_name: majorObj.name,
      deposit_amount_baht: Number(externalRegForm.deposit_amount_baht) || 500,
      approved_max_books: defaultBooks,
      approved_loan_days: 7,
      assigned_member_barcode: generatedBarcode,
      status: 'PENDING'
    };

    const nextState: TrctSmartLibraryState = {
      ...libraryState,
      external_member_requests: [newRequest, ...existingRequests]
    };

    setExternalRegForm({
      full_name: '',
      citizen_id: '',
      phone: '',
      email: '',
      occupation_org: '',
      address: '',
      applicant_category: 'ประชาชนทั่วไปในจังหวัดระยอง',
      interested_major_code: '30143',
      deposit_amount_baht: 500
    });

    await persistLibraryState(
      nextState,
      `ส่งคำขอสมัครสมาชิกห้องสมุดสำหรับบุคคลภายนอก (${newRequest.full_name}) สำเร็จ รอบรรณารักษ์อนุมัติสิทธิ์`
    );
  };

  const handleUpdateExternalRequestField = (
    reqId: string,
    field:
      | 'deposit_amount_baht'
      | 'approved_max_books'
      | 'approved_loan_days'
      | 'assigned_member_barcode',
    value: string | number
  ) => {
    const currentList =
      libraryState.external_member_requests || INITIAL_EXTERNAL_MEMBER_REQUESTS;
    const nextList = currentList.map((r) =>
      r.id === reqId ? { ...r, [field]: value } : r
    );
    setLibraryState((prev) => ({
      ...prev,
      external_member_requests: nextList
    }));
  };

  const handleApproveExternalMemberRequest = async (req: SlimsExternalMemberRequest) => {
    const barcodeId = (req.assigned_member_barcode || `EXT-69-${Date.now().toString().slice(-4)}`)
      .trim()
      .toUpperCase();
    const todayIso = getRelativeDateISO(0);

    const currentList =
      libraryState.external_member_requests || INITIAL_EXTERNAL_MEMBER_REQUESTS;
    const nextRequests = currentList.map((r) =>
      r.id === req.id
        ? {
            ...r,
            assigned_member_barcode: barcodeId,
            status: 'APPROVED' as const,
            approved_by: currentUser.full_name,
            approved_at: todayIso
          }
        : r
    );

    const newExternalMember: SlimsMemberRecord = {
      member_id: barcodeId,
      full_name: `${req.full_name} (${req.applicant_category})`,
      member_type: 'EXTERNAL_PUBLIC',
      level_label: `สมาชิกบุคคลภายนอก (มัดจำ ${req.deposit_amount_baht.toLocaleString()} ฿)`,
      major_code: req.interested_major_code,
      major_name: req.interested_major_name,
      max_loan_limit: Number(req.approved_max_books) || 2,
      loan_days_limit: Number(req.approved_loan_days) || 7,
      phone: req.phone,
      deposit_amount_baht: Number(req.deposit_amount_baht) || 500,
      citizen_id: req.citizen_id
    };

    const existingCustom = (libraryState.custom_members || []).filter(
      (m) => m.member_id.toUpperCase() !== barcodeId
    );

    const nextState: TrctSmartLibraryState = {
      ...libraryState,
      external_member_requests: nextRequests,
      custom_members: [newExternalMember, ...existingCustom]
    };

    setDigitalCardMember(newExternalMember);

    await persistLibraryState(
      nextState,
      `อนุมัติสมาชิกบุคคลภายนอก "${req.full_name}" และออกรหัสบาร์โค้ดบัตรสมาชิก ${barcodeId} เรียบร้อยแล้ว`
    );
  };

  const handleRejectExternalMemberRequest = async (reqId: string) => {
    const currentList =
      libraryState.external_member_requests || INITIAL_EXTERNAL_MEMBER_REQUESTS;
    const nextRequests = currentList.map((r) =>
      r.id === reqId ? { ...r, status: 'REJECTED' as const } : r
    );
    await persistLibraryState(
      { ...libraryState, external_member_requests: nextRequests },
      'ปรับสถานะคำขอสมัครสมาชิกบุคคลภายนอกเป็นไม่อนุมัติเรียบร้อยแล้ว'
    );
  };

  // ---------------------------------------------------------------------------
  // Sub-Tab 3: Bibliography & Cataloging + Auto Item Code & Spine Label Printing
  // ---------------------------------------------------------------------------
  const handleGenerateAutoBarcode = () => {
    const prefix =
      catalogForm.gmd_type === 'VOCATIONAL_PROJECT'
        ? 'PRJ'
        : catalogForm.gmd_type === 'AUDIOVISUAL'
        ? 'AV'
        : 'BK';
    const ddcPrefix = (catalogForm.ddc_call_no || catalogForm.ddc_class || '620')
      .trim()
      .split(' ')[0]
      .slice(0, 5);
    const nextSeq = String(libraryState.catalog.length + 1).padStart(3, '0');
    const generatedCode = `TRCT-${prefix}-${ddcPrefix}-${nextSeq}`;
    setCatalogForm((prev) => ({
      ...prev,
      item_code: generatedCode
    }));
    onShowToast(`สร้างรหัสบาร์โค้ดหนังสืออัตโนมัติ: ${generatedCode}`);
  };

  const handleSaveCatalogForm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catalogForm.title.trim() || !catalogForm.item_code.trim()) {
      onShowToast('กรุณากรอกชื่อเรื่อง และรหัสบาร์โค้ดหนังสือ (Item Code)', 'error');
      return;
    }

    const majorObj =
      TRCT_10_MAJORS.find((m) => m.code === catalogForm.major_code) || TRCT_10_MAJORS[0];

    const newItem: SlimsCatalogItem = {
      id: `cat-${Date.now()}`,
      item_code: catalogForm.item_code.trim().toUpperCase(),
      title: catalogForm.title.trim(),
      author:
        catalogForm.author.trim() || 'คณาจารย์วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      ddc_call_no: catalogForm.ddc_call_no.trim() || `${catalogForm.ddc_class}.01 ก111ท`,
      isbn: catalogForm.isbn.trim() || '978-616-590-000-0',
      gmd_type: catalogForm.gmd_type,
      major_code: majorObj.code,
      major_name: majorObj.name,
      publisher: catalogForm.publisher.trim(),
      publish_year: catalogForm.publish_year.trim(),
      shelf_location: catalogForm.shelf_location.trim(),
      status: 'AVAILABLE',
      total_borrow_count: 1
    };

    const nextCatalog = [newItem, ...libraryState.catalog];
    const nextState: TrctSmartLibraryState = {
      ...libraryState,
      catalog: nextCatalog
    };

    setSelectedLabelItemIds((prev) => [newItem.id, ...prev]);
    setCatalogForm((prev) => ({
      ...prev,
      item_code: `TRCT-BK-${prev.ddc_class}-${String(nextCatalog.length + 1).padStart(3, '0')}`,
      title: '',
      author: ''
    }));

    await persistLibraryState(
      nextState,
      `บันทึกข้อมูลบรรณานุกรม "${newItem.title}" (${newItem.item_code}) ลงฐานข้อมูลคลัง OPAC เรียบร้อยแล้ว`
    );
  };

  const toggleSelectLabelItem = (id: string) => {
    setSelectedLabelItemIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  // ---------------------------------------------------------------------------
  // Sub-Tab 4: Membership Privileges & Digital Library Card
  // ---------------------------------------------------------------------------
  const handleUpdatePrivilegeRule = (
    categoryCode: SlimsMemberCategoryCode,
    field: 'max_loan_books' | 'loan_days_limit' | 'max_renew_times' | 'fine_per_day_baht',
    value: number
  ) => {
    const nextRules = (libraryState.privilege_rules || INITIAL_PRIVILEGE_RULES).map((r) =>
      r.category_code === categoryCode ? { ...r, [field]: Math.max(0, value) } : r
    );
    setLibraryState((prev) => ({ ...prev, privilege_rules: nextRules }));
  };

  const handleSavePrivilegeRules = async () => {
    await persistLibraryState(
      libraryState,
      'บันทึกการตั้งค่าสิทธิ์การยืมแยกตามประเภทสมาชิกทั้ง 4 ประเภทลงฐานข้อมูล PostgreSQL สำเร็จ'
    );
  };

  const handleAddCustomMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemberForm.member_id.trim() || !newMemberForm.full_name.trim()) {
      onShowToast('กรุณากรอกรหัสสมาชิกและชื่อ-นามสกุล', 'error');
      return;
    }
    const rule =
      privilegeRuleMap.get(newMemberForm.member_type) || INITIAL_PRIVILEGE_RULES[2];
    const majorObj =
      TRCT_10_MAJORS.find((m) => m.code === newMemberForm.major_code) || TRCT_10_MAJORS[0];

    const createdMember: SlimsMemberRecord = {
      member_id: newMemberForm.member_id.trim().toUpperCase(),
      full_name: newMemberForm.full_name.trim(),
      member_type: newMemberForm.member_type,
      level_label: rule.category_name_th.replace(/^\d+\.\s*/, ''),
      major_code: majorObj.code,
      major_name: majorObj.name,
      max_loan_limit: rule.max_loan_books,
      loan_days_limit: rule.loan_days_limit
    };

    const nextState: TrctSmartLibraryState = {
      ...libraryState,
      custom_members: [createdMember, ...(libraryState.custom_members || [])]
    };

    setNewMemberForm({
      member_id: '',
      full_name: '',
      member_type: 'STUDENT_VOC',
      major_code: '20101'
    });

    await persistLibraryState(
      nextState,
      `ลงทะเบียนสมาชิกห้องสมุด "${createdMember.full_name}" (${createdMember.member_id}) สำเร็จ`
    );
  };

  const filteredDirectoryMembers = useMemo(() => {
    const q = memberSearchQuery.trim().toLowerCase();
    return allLibraryMembers.filter((m) => {
      if (memberTypeFilter !== 'ALL' && m.member_type !== memberTypeFilter) return false;
      if (!q) return true;
      return (
        m.member_id.toLowerCase().includes(q) ||
        m.full_name.toLowerCase().includes(q) ||
        m.major_name.toLowerCase().includes(q) ||
        m.level_label.toLowerCase().includes(q)
      );
    });
  }, [allLibraryMembers, memberSearchQuery, memberTypeFilter]);

  // ---------------------------------------------------------------------------
  // Sub-Tab 5: Serial Control, Barcode Stock Take & Library Analytics (.csv Export)
  // ---------------------------------------------------------------------------
  const handleCheckInMonthlySerial = async (serialId: string) => {
    const todayIso = getRelativeDateISO(0);
    const currentMonthLabel = new Date().toLocaleDateString('th-TH', {
      month: 'long',
      year: 'numeric'
    });
    const nextSerials = (libraryState.serials || INITIAL_SERIAL_SUBSCRIPTIONS).map((s) =>
      s.id === serialId
        ? {
            ...s,
            received_issues_count: s.received_issues_count + 1,
            last_received_date: todayIso,
            latest_issue_label: `ฉบับประจำเดือน ${currentMonthLabel} (ลงรับแล้ว)`,
            status: 'RECEIVED_CURRENT' as const
          }
        : s
    );

    await persistLibraryState(
      { ...libraryState, serials: nextSerials },
      'ลงรับวารสาร/นิตยสารรายเดือนเข้าคลังสิ่งพิมพ์ต่อเนื่อง (Serial Control) เรียบร้อยแล้ว'
    );
  };

  const handleAddNewSerial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSerialForm.title.trim()) {
      onShowToast('กรุณากรอกชื่อวารสาร/นิตยสาร', 'error');
      return;
    }
    const majorObj =
      TRCT_10_MAJORS.find((m) => m.code === newSerialForm.major_code) || TRCT_10_MAJORS[0];

    const created: SlimsSerialSubscription = {
      id: `ser-${Date.now()}`,
      issn: newSerialForm.issn.trim() || 'ISSN 2673-XXXX',
      title: newSerialForm.title.trim(),
      frequency: newSerialForm.frequency,
      major_name: majorObj.name,
      latest_issue_label: newSerialForm.latest_issue_label.trim(),
      last_received_date: getRelativeDateISO(0),
      received_issues_count: 1,
      status: 'RECEIVED_CURRENT'
    };

    setNewSerialForm((prev) => ({ ...prev, title: '' }));
    await persistLibraryState(
      {
        ...libraryState,
        serials: [created, ...(libraryState.serials || INITIAL_SERIAL_SUBSCRIPTIONS)]
      },
      `เพิ่มทะเบียนวารสารรายเดือน "${created.title}" สำเร็จ`
    );
  };

  const handleScanStockTakeBarcode = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = stockTakeBarcodeInput.trim().toUpperCase();
    if (!code) {
      onShowToast('กรุณาสแกนหรือกรอกรหัสบาร์โค้ดหนังสือเพื่อตรวจนับสต็อก', 'error');
      return;
    }

    const foundBook = libraryState.catalog.find(
      (c) => c.item_code.toUpperCase() === code
    );
    if (!foundBook) {
      onShowToast(`ไม่พบรหัสบาร์โค้ด "${code}" ในฐานข้อมูลคลังหนังสือ`, 'error');
      return;
    }

    const existingAudit = (libraryState.stock_take_records || []).find(
      (r) => r.item_code.toUpperCase() === code
    );
    if (existingAudit) {
      onShowToast(`หนังสือรหัส "${code}" ถูกยิงบาร์โค้ดตรวจนับสต็อกไปแล้ว`, 'success');
      return;
    }

    const auditRecord: SlimsStockTakeAuditRecord = {
      item_code: foundBook.item_code,
      book_title: foundBook.title,
      ddc_call_no: foundBook.ddc_call_no,
      major_name: foundBook.major_name,
      scanned_at: getRelativeDateISO(0),
      scanned_by: currentUser.full_name,
      shelf_status:
        foundBook.status === 'BORROWED' ? 'BORROWED_VERIFIED' : 'FOUND_ON_SHELF'
    };

    const nextRecords = [auditRecord, ...(libraryState.stock_take_records || [])];
    await persistLibraryState(
      { ...libraryState, stock_take_records: nextRecords },
      `ตรวจนับสต็อกหนังสือ "${foundBook.item_code}" (${foundBook.title.slice(0, 32)}...) สำเร็จ`
    );
  };

  const handleScanAllRemainingStockTake = async () => {
    const todayIso = getRelativeDateISO(0);
    const fullAudit: SlimsStockTakeAuditRecord[] = libraryState.catalog.map((book) => ({
      item_code: book.item_code,
      book_title: book.title,
      ddc_call_no: book.ddc_call_no,
      major_name: book.major_name,
      scanned_at: todayIso,
      scanned_by: currentUser.full_name,
      shelf_status: book.status === 'BORROWED' ? 'BORROWED_VERIFIED' : 'FOUND_ON_SHELF'
    }));

    await persistLibraryState(
      { ...libraryState, stock_take_records: fullAudit },
      `ตรวจนับสต็อกหนังสือประจำปีครบทั้ง ${fullAudit.length} เล่มเรียบร้อยแล้ว`
    );
  };

  // Analytics Computations for Tab 5
  const majorBorrowStats = useMemo(() => {
    return TRCT_10_MAJORS.map((m) => {
      const booksInMajor = libraryState.catalog.filter((c) => c.major_code === m.code);
      const totalLoansInMajor = booksInMajor.reduce(
        (acc, b) => acc + (b.total_borrow_count || 15),
        0
      );
      const currentlyBorrowed = booksInMajor.filter((b) => b.status === 'BORROWED').length;
      return {
        major_code: m.code,
        major_name: m.name,
        books_count: booksInMajor.length,
        currently_borrowed: currentlyBorrowed,
        total_borrow_count: totalLoansInMajor
      };
    });
  }, [libraryState.catalog]);

  const top10PopularBooks = useMemo(() => {
    return [...libraryState.catalog]
      .sort((a, b) => (b.total_borrow_count || 10) - (a.total_borrow_count || 10))
      .slice(0, 10);
  }, [libraryState.catalog]);

  const overdueLoansList = useMemo(() => {
    return activeLoans
      .map((loan) => {
        const overdueDays = calculateOverdueDays(loan.due_date);
        const fine = overdueDays * (loan.fine_per_day || libraryState.fine_rate_per_day || 5);
        return {
          ...loan,
          overdue_days: overdueDays,
          calculated_fine: fine
        };
      })
      .filter((l) => l.overdue_days > 0);
  }, [activeLoans, libraryState.fine_rate_per_day]);

  const handleExportLibraryReportCsv = () => {
    const rows: string[][] = [
      ['รายงานสถิติระบบบริหารจัดการห้องสมุด (TRCT Smart Library - มาตรฐาน SLiMS)'],
      ['วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง'],
      [`วันที่ส่งออกรายงาน: ${new Date().toLocaleString('th-TH')}`, `ผู้ส่งออก: ${currentUser.full_name}`],
      [],
      ['=== 1. สถิติยอดการยืม-คืนแยกตามสาขาวิชา (10 สาขาวิชา & หมวดสมรรถนะแกนกลาง) ==='],
      ['รหัสสาขา', 'ชื่อสาขาวิชา', 'จำนวนทรัพยากรในหมวด (เล่ม)', 'กำลังถูกยืมอยู่ (เล่ม)', 'ยอดการยืมสะสม (ครั้ง)'],
      ...majorBorrowStats.map((m) => [
        m.major_code,
        m.major_name,
        String(m.books_count),
        String(m.currently_borrowed),
        String(m.total_borrow_count)
      ]),
      [],
      ['=== 2. 10 อันดับหนังสือและสื่อยอดนิยม (Top 10 Most Borrowed Books) ==='],
      ['อันดับ', 'รหัสบาร์โค้ด (Item Code)', 'เลขเรียกหนังสือ DDC', 'ชื่อเรื่อง', 'ผู้แต่ง', 'สาขาวิชา', 'ยอดยืมสะสม (ครั้ง)', 'สถานะปัจจุบัน'],
      ...top10PopularBooks.map((b, idx) => [
        String(idx + 1),
        b.item_code,
        b.ddc_call_no,
        b.title,
        b.author,
        b.major_name,
        String(b.total_borrow_count || 10),
        b.status === 'AVAILABLE' ? 'ว่างพร้อมยืม' : `ถูกยืมอยู่ (กำหนดส่ง ${formatThaiDateShort(b.due_date)})`
      ]),
      [],
      ['=== 3. รายงานหนังสือค้างส่งเกินกำหนดและค่าปรับอัตโนมัติ (Overdue Books Report) ==='],
      ['รหัสบาร์โค้ด', 'ชื่อเรื่อง', 'รหัสผู้ยืม', 'ชื่อผู้ยืม', 'วันที่ยืม', 'วันกำหนดส่งคืน', 'เกินกำหนด (วัน)', 'ค่าปรับอัตโนมัติ (บาท)'],
      ...overdueLoansList.map((o) => [
        o.item_code,
        o.book_title,
        o.member_id,
        o.member_name,
        formatThaiDateShort(o.loan_date),
        formatThaiDateShort(o.due_date),
        String(o.overdue_days),
        String(o.calculated_fine)
      ]),
      [],
      ['=== 4. รายงานการตรวจนับสต็อกหนังสือประจำปี (Annual Stock Take) ==='],
      ['รหัสบาร์โค้ด', 'เลขเรียกหนังสือ DDC', 'ชื่อเรื่อง', 'สาขาวิชา', 'วันที่สแกนตรวจนับ', 'ผู้ตรวจนับ', 'ผลการตรวจนับ'],
      ...(libraryState.stock_take_records || []).map((st) => [
        st.item_code,
        st.ddc_call_no,
        st.book_title,
        st.major_name,
        formatThaiDateShort(st.scanned_at),
        st.scanned_by,
        st.shelf_status === 'FOUND_ON_SHELF' ? 'พบหนังสือบนชั้นวางปกติ' : 'ตรวจสอบแล้ว (อยู่ระหว่างให้ยืม)'
      ])
    ];

    const csvContent =
      '\uFEFF' +
      rows
        .map((r) =>
          r.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(',')
        )
        .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TRCT_Smart_Library_SLiMS_Report_${getRelativeDateISO(0)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    onShowToast('ส่งออกไฟล์รายงานสถิติห้องสมุดเป็นไฟล์ Excel (.csv) เรียบร้อยแล้ว');
  };

  const getGmdBadge = (gmd: SlimsResourceType) => {
    if (gmd === 'AUDIOVISUAL') {
      return {
        label: 'สื่อโสตทัศน์ / ดิจิทัล (AV Media)',
        className: 'bg-purple-50 text-purple-800 border-purple-200'
      };
    }
    if (gmd === 'VOCATIONAL_PROJECT') {
      return {
        label: 'โครงงานวิชาชีพ / นวัตกรรม สอศ.',
        className: 'bg-amber-50 text-amber-900 border-amber-300'
      };
    }
    return {
      label: 'หนังสือ / ตำราวิชาชีพ (Book)',
      className: 'bg-sky-50 text-sky-800 border-sky-200'
    };
  };

  return (
    <div className="space-y-6 font-sans">
      {/* =====================================================================
          Top Institutional Banner: TRCT Smart Library (SLiMS Standard 100%)
         ===================================================================== */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#173A73] to-[#8B1E1E] text-white p-6 shadow-md border border-slate-200/20 relative overflow-hidden print:hidden">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5 relative z-10">
          <div className="flex items-start sm:items-center gap-4">
            <div className="flex items-center -space-x-2 shrink-0">
              <img
                src={COLLEGE_LOGO_SRC}
                data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                onError={handleCollegeLogoError}
                alt="โลโก้วิทยาลัยฯ"
                className="w-13 h-13 rounded-full object-cover bg-white border-2 border-amber-300 shadow-md"
              />
              <img
                src={PAO_RAYONG_LOGO_SRC}
                data-supabase-src={SUPABASE_PAO_LOGO_URL}
                onError={handlePaoLogoError}
                alt="โลโก้ อบจ.ระยอง"
                className="w-12 h-12 rounded-full object-cover bg-white border-2 border-sky-200 shadow-md"
              />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-extrabold tracking-wide">
                  กลุ่มงานวิชาการ • งานวิทยบริการและห้องสมุดดิจิทัล
                </span>
                <span className="px-2.5 py-0.5 rounded-md bg-white/15 text-amber-200 border border-white/20 text-[11px] font-mono font-bold">
                  SLiMS (Senayan) Open-Source Standard 100%
                </span>
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-1">
                ระบบบริหารจัดการห้องสมุด (TRCT Smart Library)
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง • รองรับครู บุคลากร และผู้เรียน 418 คน (ปวช. 272 / ปวส. 146) ครบทั้ง 10 สาขาวิชา
              </p>
            </div>
          </div>

          {currentUser.role_code !== 'STUDENT' &&
            currentUser.role_code !== 'PARENT' &&
            currentUser.login_mode !== 'EXTERNAL_GUEST' && (
              <div className="flex items-center gap-2.5 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setLibraryWorkspace('SLIMS_CLASSIC');
                    setActiveSubTab('BIBLIOGRAPHY_CATALOGING');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>ลงรายการบรรณานุกรม & พิมพ์บาร์โค้ด</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportLibraryReportCsv}
                  className="px-3.5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/20 text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Download className="w-4 h-4 text-amber-300" />
                  <span>ส่งออกสถิติ Excel (.csv)</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    persistLibraryState(
                      DEFAULT_SMART_LIBRARY_STATE,
                      'รีเซ็ตข้อมูลห้องสมุด SLiMS กลับเป็นชุดข้อมูลมาตรฐาน 10 สาขาวิชาเรียบร้อยแล้ว'
                    )
                  }
                  title="คืนค่าข้อมูลเริ่มต้น"
                  className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            )}
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5 pt-5 border-t border-white/15">
          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/15">
            <div className="text-[11px] text-amber-200 font-bold">ทรัพยากรสารสนเทศในคลัง OPAC</div>
            <div className="text-lg sm:text-xl font-extrabold font-mono mt-0.5">
              {summaryStats.totalItems} รายการ
            </div>
            <div className="text-[11px] text-slate-200">
              ว่างพร้อมยืม {summaryStats.availableCount} • ถูกยืมอยู่ {summaryStats.borrowedCount}
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/15">
            <div className="text-[11px] text-emerald-300 font-bold">ฐานข้อมูลสมาชิกผู้เรียน 10 สาขาวิชา</div>
            <div className="text-lg sm:text-xl font-extrabold font-mono mt-0.5">
              418 คน + บุคลากร
            </div>
            <div className="text-[11px] text-slate-200">
              ปวช. 272 คน • ปวส. 146 คน • ครูและสายสนับสนุน
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/15">
            <div className="text-[11px] text-sky-200 font-bold">วารสารรายเดือน & ตรวจนับสต็อก</div>
            <div className="text-lg sm:text-xl font-extrabold font-mono mt-0.5">
              {(libraryState.serials || []).length} วารสาร • สแกนแล้ว {(libraryState.stock_take_records || []).length}/{libraryState.catalog.length}
            </div>
            <div className="text-[11px] text-slate-200">
              Serial Control & Annual Stock Take
            </div>
          </div>

          <div className="bg-white/10 backdrop-blur-xs rounded-2xl p-3.5 border border-white/15">
            <div className="text-[11px] text-rose-200 font-bold">เกินกำหนดส่ง & ค่าปรับอัตโนมัติ</div>
            <div className="text-lg sm:text-xl font-extrabold font-mono mt-0.5 text-amber-300">
              {summaryStats.overdueCount} รายการ ({summaryStats.totalAccruedFine} ฿)
            </div>
            <div className="text-[11px] text-slate-200">
              คำนวณอัตโนมัติ {libraryState.fine_rate_per_day} บาท/วัน ตามมาตรฐาน SLiMS
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          Workspace Mode Switcher: ประตูห้องสมุดอัจฉริยะ (Supabase Realtime) vs SLiMS Classic
         ===================================================================== */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 print:hidden">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <button
            type="button"
            onClick={() => setLibraryWorkspace('GATE_CONSOLE')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
              libraryWorkspace === 'GATE_CONSOLE'
                ? 'bg-[#0A192F] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Radio className={`w-4 h-4 shrink-0 ${libraryWorkspace === 'GATE_CONSOLE' ? 'text-amber-300' : 'text-[#800000]'}`} />
            <span>ระบบประตูห้องสมุดอัจฉริยะ (RFID Security Gate &amp; Flap Gate)</span>
          </button>

          <button
            type="button"
            onClick={() => setLibraryWorkspace('SLIMS_CLASSIC')}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer ${
              libraryWorkspace === 'SLIMS_CLASSIC'
                ? 'bg-[#800000] text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BookOpen className={`w-4 h-4 shrink-0 ${libraryWorkspace === 'SLIMS_CLASSIC' ? 'text-amber-300' : 'text-[#0A192F]'}`} />
            <span>ระบบห้องสมุด SLiMS (OPAC / ยืม-คืน / บรรณานุกรม / สมาชิก)</span>
          </button>
        </div>

        <div className="px-3 py-1 text-[11px] font-semibold text-slate-500 text-center sm:text-right">
          {canManageGateConsole
            ? 'สิทธิ์ผู้ดูแลระบบ / บรรณารักษ์ (ควบคุมประตูและจัดการข้อมูลได้)'
            : 'สิทธิ์ผู้ใช้งานทั่วไป (ดูภาพรวมและสืบค้น OPAC)'}
        </div>
      </div>

      {libraryWorkspace === 'GATE_CONSOLE' && (
        <LibraryGateWorkspace currentUser={currentUser} onShowToast={onShowToast} />
      )}

      {libraryWorkspace === 'SLIMS_CLASSIC' && (
        <>
          {/* =====================================================================
              Dual-Perspective Navigation Tabs (มุมมองผู้ใช้งานทั่วไป & มุมมองเจ้าหน้าที่บรรณารักษ์)
             ===================================================================== */}
          <div className="bg-white border border-slate-200 rounded-3xl p-4 shadow-xs space-y-3 print:hidden">
        {/* Perspective Group 1: มุมมองสำหรับผู้ใช้งานทั่วไป (นักเรียน, นักศึกษา, ครู, บุคลากร และบุคคลภายนอก) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#0F2C59]">
              <Users className="w-4 h-4 text-amber-600" />
              <span>
                มุมมองที่ 1: สำหรับผู้ใช้งานทั่วไป (นักเรียน, นักศึกษา, ครู, บุคลากร และบุคคลภายนอก)
              </span>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              SLiMS Patron Portal & Self-Service Kiosk
            </span>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveSubTab('OPAC_SEARCH')}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                activeSubTab === 'OPAC_SEARCH'
                  ? 'bg-[#0F2C59] text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
              <span>สืบค้นทรัพยากรห้องสมุด (OPAC)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('SELF_SERVICE_KIOSK')}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                activeSubTab === 'SELF_SERVICE_KIOSK'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'bg-emerald-50 text-emerald-900 border border-emerald-200 hover:bg-emerald-100'
              }`}
            >
              <ScanLine className="w-4 h-4 text-amber-300 shrink-0" />
              <span>จุดบริการยืม-คืนอัตโนมัติ (Self-Service Kiosk)</span>
              <span className="px-1.5 py-0.5 rounded bg-amber-300 text-slate-950 text-[10px] font-mono font-extrabold">
                Auto-Barcode
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('EXTERNAL_MEMBER_REGISTER')}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                activeSubTab === 'EXTERNAL_MEMBER_REGISTER'
                  ? 'bg-amber-600 text-white shadow-sm'
                  : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span>สมัครสมาชิกห้องสมุด (สำหรับบุคคลภายนอก)</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab('MY_LOAN_HISTORY')}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                activeSubTab === 'MY_LOAN_HISTORY'
                  ? 'bg-[#0F2C59] text-white shadow-sm'
                  : 'bg-sky-50 text-sky-900 border border-sky-200 hover:bg-sky-100'
              }`}
            >
              <History className="w-4 h-4 text-amber-400 shrink-0" />
              <span>ประวัติการยืมของฉัน & กดยืมต่อ (Renew)</span>
            </button>
          </div>
        </div>

        {/* Perspective Group 2: มุมมองสำหรับบรรณารักษ์และเจ้าหน้าที่ห้องสมุด */}
        {currentUser.role_code !== 'STUDENT' &&
          currentUser.role_code !== 'PARENT' &&
          currentUser.login_mode !== 'EXTERNAL_GUEST' && (
            <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 text-xs font-extrabold text-[#8B1E1E]">
                  <ShieldCheck className="w-4 h-4 text-[#8B1E1E]" />
                  <span>
                    มุมมองที่ 2: สำหรับเจ้าหน้าที่และบรรณารักษ์ (SLiMS Back-Office & Auto Barcode Console)
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-slate-500">
                  รองรับเครื่องยิงบาร์โค้ดอัตโนมัติ (Auto-Focus & Enter Key Trigger)
                </span>
              </div>

              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <button
                  type="button"
                  onClick={() => setActiveSubTab('CIRCULATION_DESK')}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                    activeSubTab === 'CIRCULATION_DESK'
                      ? 'bg-[#8B1E1E] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <ArrowLeftRight className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>เคาน์เตอร์ยืม-คืน (เจ้าหน้าที่ - Circulation)</span>
                  {summaryStats.overdueCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-300 text-slate-950 text-[10px] font-mono font-extrabold">
                      ค้างส่ง {summaryStats.overdueCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSubTab('BIBLIOGRAPHY_CATALOGING')}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                    activeSubTab === 'BIBLIOGRAPHY_CATALOGING'
                      ? 'bg-[#0F2C59] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <Tags className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>งานลงรายการบรรณานุกรมและบาร์โค้ด (Bibliography & Cataloging)</span>
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSubTab('MEMBERSHIP_MANAGEMENT')}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                    activeSubTab === 'MEMBERSHIP_MANAGEMENT'
                      ? 'bg-[#8B1E1E] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <IdCard className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>ทะเบียนสมาชิกห้องสมุด & อนุมัติสมาชิกบุคคลภายนอก</span>
                  {summaryStats.pendingExternalCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-300 text-slate-950 text-[10px] font-mono font-extrabold">
                      รออนุมัติ {summaryStats.pendingExternalCount}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setActiveSubTab('SERIAL_STOCKTAKE_REPORTS')}
                  className={`px-3.5 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
                    activeSubTab === 'SERIAL_STOCKTAKE_REPORTS'
                      ? 'bg-[#0F2C59] text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <BarChart3 className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>งานวารสาร ตรวจนับสต็อก และรายงานสถิติ (Serial, Stock Take & Reporting)</span>
                </button>
              </div>
            </div>
          )}
      </div>

      {/* =====================================================================
          PATRON VIEW 1: หน้าสืบค้นทรัพยากรห้องสมุด (OPAC - Online Public Access Catalog)
         ===================================================================== */}
      {activeSubTab === 'OPAC_SEARCH' && (
        <section className="space-y-5">
          {/* OPAC Search & Multi-Facet Filter Bar */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-xs font-bold text-[#8B1E1E] uppercase tracking-wider">
                  SLiMS OPAC • Online Public Access Catalog
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  สืบค้นทรัพยากรห้องสมุด (OPAC) จากชื่อเรื่อง ผู้แต่ง หมวดหมู่ DDC และ 10 สาขาวิชา
                </h2>
              </div>
              <div className="text-xs font-bold text-slate-600">
                พบทรัพยากรที่ตรงเงื่อนไข {filteredOpacCatalog.length} จาก {libraryState.catalog.length} รายการ
              </div>
            </div>

            {/* Search Input + DDC Category + Major + GMD */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
              <div className="lg:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={opacQuery}
                  onChange={(e) => setOpacQuery(e.target.value)}
                  placeholder="ค้นหาจาก ชื่อเรื่อง, ผู้แต่ง, เลขหมู่ DDC, ISBN, บาร์โค้ด หรือสาขาวิชา..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59]"
                />
                {opacQuery && (
                  <button
                    type="button"
                    onClick={() => setOpacQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Filter by DDC Classification */}
              <div className="lg:col-span-3">
                <select
                  value={selectedDdcFilter}
                  onChange={(e) => setSelectedDdcFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                >
                  <option value="ALL">ทุกหมวดหมู่ทศนิยมดิวอี้ (DDC 000-900)</option>
                  {DDC_STANDARD_CLASSES.map((c) => (
                    <option key={c.code} value={c.code}>
                      หมวด {c.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter by 10 Majors */}
              <div className="lg:col-span-2">
                <select
                  value={selectedMajorFilter}
                  onChange={(e) => setSelectedMajorFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                >
                  <option value="ALL">ทุกสาขาวิชา (10 สาขา)</option>
                  {TRCT_10_MAJORS.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.name} ({m.level})
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter by Resource Type (GMD) */}
              <div className="lg:col-span-2">
                <select
                  value={selectedGmdFilter}
                  onChange={(e) => setSelectedGmdFilter(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                >
                  <option value="ALL">ทุกประเภทสื่อ</option>
                  <option value="BOOK">หนังสือ / ตำราเรียน</option>
                  <option value="AUDIOVISUAL">สื่อโสตทัศน์ / AV</option>
                  <option value="VOCATIONAL_PROJECT">โครงงานวิชาชีพ</option>
                </select>
              </div>
            </div>

            {/* Availability Filter Pills (ว่าง / ถูกยืม / ติดจอง) */}
            <div className="flex items-center justify-between flex-wrap gap-2 pt-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-500 flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5" />
                  <span>กรองสถานะหนังสือ:</span>
                </span>
                {(
                  [
                    { id: 'ALL', label: `ทั้งหมด (${libraryState.catalog.length})` },
                    { id: 'AVAILABLE', label: `ว่าง (${summaryStats.availableCount})` },
                    { id: 'BORROWED', label: `ถูกยืม (${summaryStats.borrowedCount})` },
                    { id: 'RESERVED', label: `ติดจอง (${summaryStats.reservedCount})` }
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setSelectedStatusFilter(st.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      selectedStatusFilter === st.id
                        ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>แสดงสถานะหนังสือครบทั้ง 3 สถานะ (ว่าง / ถูกยืม / ติดจอง) พร้อมปุ่มกดจองหนังสือทันที</span>
              </div>
            </div>
          </div>

          {/* OPAC Book & Resource Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredOpacCatalog.map((item) => {
              const gmdBadge = getGmdBadge(item.gmd_type);
              const isAvailable = item.status === 'AVAILABLE';
              const activeResv = activeReservationsByItemCode.get(item.item_code.toUpperCase());
              const isReserved = Boolean(item.reserved_by_name) || Boolean(activeResv);
              const reservedByLabel = item.reserved_by_name || activeResv?.member_name;
              const overdueDays =
                !isAvailable && item.due_date ? calculateOverdueDays(item.due_date) : 0;

              return (
                <div
                  key={item.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs hover:border-slate-300 transition flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    {/* Top Metadata Row: GMD Badge + DDC Call No + Status Pill (ว่าง / ถูกยืม / ติดจอง) */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`px-2.5 py-0.5 rounded-lg border text-[11px] font-bold ${gmdBadge.className}`}
                      >
                        {gmdBadge.label}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {isReserved ? (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold">
                            สถานะ: ติดจอง
                          </span>
                        ) : isAvailable ? (
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-extrabold">
                            สถานะ: ว่าง
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 border border-rose-300 text-[11px] font-extrabold">
                            สถานะ: ถูกยืม
                          </span>
                        )}
                        <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-800 font-mono text-[11px] font-extrabold">
                          DDC: {item.ddc_call_no}
                        </span>
                      </div>
                    </div>

                    {/* Title & Author */}
                    <div>
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-xs font-semibold text-slate-600 mt-1">
                        ผู้แต่ง/ผู้จัดทำ: <span className="text-slate-800">{item.author}</span> ({item.publish_year})
                      </p>
                    </div>

                    {/* Barcode, ISBN, Major & Shelf Info */}
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 font-medium flex items-center gap-1">
                          <Barcode className="w-3.5 h-3.5 text-[#0F2C59]" />
                          <span>Item Code:</span>
                        </span>
                        <span className="font-mono font-extrabold text-[#0F2C59]">
                          {item.item_code}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 font-medium">ISBN / รหัสอ้างอิง:</span>
                        <span className="font-mono font-semibold text-slate-700">{item.isbn}</span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 font-medium">หมวดสาขาวิชา:</span>
                        <span className="font-bold text-[#8B1E1E] text-right">
                          {item.major_name}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2">
                        <span className="text-slate-500 font-medium">สถานที่จัดเก็บ:</span>
                        <span className="font-semibold text-slate-700 text-right">
                          {item.shelf_location}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Availability Status Badge + Direct Action Buttons */}
                  <div className="pt-3 border-t border-slate-100 space-y-2.5">
                    {isAvailable ? (
                      <div
                        className={`p-3 rounded-xl border flex items-center justify-between gap-2 ${
                          isReserved
                            ? 'bg-amber-50 border-amber-200'
                            : 'bg-emerald-50 border-emerald-200'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <CheckCircle2
                            className={`w-4 h-4 shrink-0 ${
                              isReserved ? 'text-amber-600' : 'text-emerald-600'
                            }`}
                          />
                          <div>
                            <div
                              className={`text-xs font-extrabold ${
                                isReserved ? 'text-amber-900' : 'text-emerald-900'
                              }`}
                            >
                              {isReserved
                                ? `สถานะ: ติดจอง (ผู้จอง: ${reservedByLabel})`
                                : 'สถานะ: ว่าง (พร้อมให้ยืมทันที)'}
                            </div>
                            <div className="text-[11px] text-slate-600">
                              สามารถยืมที่จุดบริการ Self-Service Kiosk หรือกดจองล่วงหน้าได้
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-900">
                            <Clock className="w-4 h-4 text-rose-600 shrink-0" />
                            <span>
                              สถานะ: {isReserved ? 'ถูกยืม & ติดจอง' : 'ถูกยืม'} (กำหนดส่ง: {formatThaiDateShort(item.due_date)})
                            </span>
                          </div>
                        </div>
                        <div className="text-[11px] text-rose-800 flex items-center justify-between">
                          <span>ผู้ยืมปัจจุบัน: {item.borrower_name || item.borrower_id}</span>
                          {overdueDays > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white font-bold text-[10px]">
                              เกินกำหนด {overdueDays} วัน
                            </span>
                          )}
                        </div>
                        {reservedByLabel && (
                          <div className="text-[11px] font-bold text-amber-800 pt-0.5">
                            • ติดคิวจองโดย: {reservedByLabel}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action Button Row (Includes จองหนังสือ on all cards + Self-Service Kiosk shortcut) */}
                    <div className="flex items-center gap-2">
                      {isAvailable && (
                        <button
                          type="button"
                          onClick={() => {
                            setKioskBookInput(item.item_code);
                            setItemBarcodeInput(item.item_code);
                            setActiveSubTab('SELF_SERVICE_KIOSK');
                            onShowToast(
                              `ส่งรหัสหนังสือ "${item.item_code}" ไปยังจุดบริการยืม-คืนอัตโนมัติ (Self-Service Kiosk) แล้ว`
                            );
                          }}
                          className="flex-1 py-2 px-3 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <ScanLine className="w-3.5 h-3.5 text-amber-300" />
                          <span>ยืมที่ตู้ Kiosk</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => handleReserveBook(item)}
                        className="flex-1 py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <BookmarkCheck className="w-3.5 h-3.5" />
                        <span>จองหนังสือ</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSpinePrintModalItems([item])}
                        title="พิมพ์สันหนังสือ / ป้ายบาร์โค้ด"
                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition cursor-pointer"
                      >
                        <Printer className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          PATRON VIEW 2: จุดบริการยืม-คืนอัตโนมัติ (Self-Service Kiosk) + Auto Barcode Scanner
         ===================================================================== */}
      {activeSubTab === 'SELF_SERVICE_KIOSK' && (
        <section className="space-y-6">
          {/* Live Green/Red Barcode Scanner Status Banner */}
          {kioskScannerBanner && (
            <div
              className={`rounded-3xl p-4 sm:p-5 border-2 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                kioskScannerBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                  : 'bg-rose-50 border-rose-500 text-rose-950'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3.5">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white font-extrabold ${
                    kioskScannerBanner.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                >
                  {kioskScannerBanner.type === 'success' ? (
                    <CheckCircle2 className="w-6 h-6" />
                  ) : (
                    <AlertTriangle className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase ${
                        kioskScannerBanner.type === 'success'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {kioskScannerBanner.type === 'success'
                        ? 'BARCODE SCAN SUCCESS'
                        : 'BARCODE SCAN ERROR'}
                    </span>
                    <span className="text-xs font-mono font-bold opacity-75">
                      รหัสที่สแกน: {kioskScannerBanner.scannedCode} • เวลา {kioskScannerBanner.timestamp}
                    </span>
                  </div>
                  <div className="text-sm sm:text-base font-extrabold mt-0.5">
                    {kioskScannerBanner.title}
                  </div>
                  <div className="text-xs font-semibold opacity-90 mt-0.5">
                    {kioskScannerBanner.detail}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setKioskAutoFocusLock((prev) => !prev);
                    setTimeout(() => kioskBookInputRef.current?.focus(), 50);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                    kioskAutoFocusLock
                      ? 'bg-[#0F2C59] text-amber-300 border-[#0F2C59]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {kioskAutoFocusLock ? 'Auto-Focus: เปิดทำงานตลอดเวลา' : 'Auto-Focus: ปิดชั่วคราว'}
                </button>
              </div>
            </div>
          )}

          {/* Self-Service Kiosk Dual Barcode Scanner Console */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Step 1: Member Card Barcode Scanner */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#0F2C59] text-amber-300 flex items-center justify-center shrink-0">
                    <IdCard className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-[#8B1E1E] uppercase">
                      Kiosk Step 1 • สแกนบัตรสมาชิก
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      ยิงบาร์โค้ดบัตรสมาชิกห้องสมุด (กด Enter)
                    </h3>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                  Auto-Focus
                </span>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700">
                  ช่องยิงบาร์โค้ดบัตรสมาชิก (นักศึกษา / ครู / บุคลากร / บุคคลภายนอก)
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <QrCode className="w-4 h-4 text-[#0F2C59] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={kioskMemberInputRef}
                      type="text"
                      value={kioskMemberInput}
                      onChange={(e) => setKioskMemberInput(e.target.value)}
                      onKeyDown={(e) => handleMemberBarcodeKeyDown(e, 'SELF_KIOSK')}
                      placeholder="ยิงบาร์โค้ดบัตรสมาชิกแล้วกด Enter..."
                      className="w-full pl-10 pr-3.5 py-3 rounded-xl border-2 border-[#0F2C59] bg-sky-50/40 focus:bg-white text-sm font-mono font-extrabold text-slate-900 focus:outline-none"
                    />
                  </div>
                  <select
                    value={selectedKioskMember?.member_id || ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        setKioskMemberInput(e.target.value);
                        setTimeout(() => kioskBookInputRef.current?.focus(), 50);
                      }
                    }}
                    className="px-2.5 py-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 max-w-[180px]"
                  >
                    <option value="">จำลองสแกนบัตร...</option>
                    {allLibraryMembers.map((m) => (
                      <option key={m.member_id} value={m.member_id}>
                        {m.member_id} - {m.full_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {selectedKioskMember ? (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-[#0F2C59] to-[#173A73] text-white space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-mono font-extrabold">
                      รหัสบัตร: {selectedKioskMember.member_id}
                    </span>
                    <span className="text-xs font-bold text-emerald-300">
                      กำลังยืม {kioskMemberActiveLoans.length}/{selectedKioskMember.max_loan_limit} เล่ม
                    </span>
                  </div>
                  <div className="text-base font-extrabold">{selectedKioskMember.full_name}</div>
                  <div className="text-xs text-slate-200 flex items-center justify-between flex-wrap gap-1">
                    <span>{selectedKioskMember.level_label}</span>
                    <span className="text-amber-300 font-bold">
                      กำหนดส่งคืน {selectedKioskMember.loan_days_limit} วัน/เล่ม
                    </span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-xs text-rose-900 font-bold">
                  กรุณายิงบาร์โค้ดบัตรสมาชิกแล้วกดปุ่ม Enter เพื่อดึงข้อมูลผู้ยืมอัตโนมัติ
                </div>
              )}
            </div>

            {/* Step 2: Book Barcode Auto-Scanner (Continuous Enter Scan & Auto Clear) */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-700 text-amber-300 flex items-center justify-center shrink-0">
                    <ScanLine className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-emerald-800 uppercase">
                      Kiosk Step 2 • ยิงบาร์โค้ดหนังสือด้วยตนเอง (Continuous Auto-Scan)
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      สแกนบาร์โค้ดหนังสือ (กด Enter เพื่อยืม/คืนทันทีและเคลียร์ช่องอัตโนมัติ)
                    </h3>
                  </div>
                </div>

                {/* Kiosk Mode Selector */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                  {(
                    [
                      { id: 'AUTO_SMART', label: 'อัตโนมัติ (ยืม/คืน)' },
                      { id: 'BORROW', label: 'ยืมหนังสือ' },
                      { id: 'RETURN', label: 'คืนหนังสือ' }
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setKioskActionMode(m.id);
                        setTimeout(() => kioskBookInputRef.current?.focus(), 40);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                        kioskActionMode === m.id
                          ? 'bg-[#0F2C59] text-white'
                          : 'text-slate-700 hover:bg-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-slate-700">
                  ช่องรับสัญญาณเครื่องสแกนบาร์โค้ดหนังสือ (Auto-Focus • กดปุ่ม Enter เพื่อทำรายการทันทีโดยไม่ต้องคลิกเมาส์)
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <div className="relative flex-1">
                    <Barcode className="w-5 h-5 text-emerald-700 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={kioskBookInputRef}
                      type="text"
                      autoFocus
                      value={kioskBookInput}
                      onChange={(e) => setKioskBookInput(e.target.value)}
                      onBlur={() => {
                        if (kioskAutoFocusLock && activeSubTab === 'SELF_SERVICE_KIOSK') {
                          setTimeout(() => {
                            if (
                              document.activeElement !== kioskMemberInputRef.current &&
                              document.activeElement?.tagName !== 'SELECT'
                            ) {
                              kioskBookInputRef.current?.focus();
                            }
                          }, 120);
                        }
                      }}
                      onKeyDown={(e) => handleBookBarcodeKeyDown(e, 'SELF_KIOSK')}
                      placeholder="ยิงบาร์โค้ดหนังสือ เช่น TRCT-BK-629.8-002 แล้วกด Enter..."
                      className="w-full pl-11 pr-4 py-3 rounded-xl border-2 border-emerald-600 bg-emerald-50/30 focus:bg-white text-sm font-mono font-extrabold text-slate-900 focus:outline-none"
                    />
                  </div>

                  {/* Quick Simulator Selector for Testing Without Physical Scanner */}
                  <select
                    value=""
                    onChange={async (e) => {
                      const code = e.target.value;
                      if (!code) return;
                      await executeBarcodeCirculationScan({
                        rawBarcode: code,
                        memberRecord: selectedKioskMember,
                        fallbackMemberId: kioskMemberInput,
                        mode: kioskActionMode,
                        source: 'SELF_KIOSK'
                      });
                    }}
                    className="px-3 py-3 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 sm:max-w-[240px]"
                  >
                    <option value="">จำลองยิงบาร์โค้ดหนังสือด่วน...</option>
                    {libraryState.catalog.map((b) => (
                      <option key={b.id} value={b.item_code}>
                        [{b.status === 'AVAILABLE' ? 'ว่าง-ยืมได้' : 'ถูกยืม-คืนได้'}] {b.item_code} - {b.title.slice(0, 22)}...
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {scannedKioskCatalogItem && (
                <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-mono font-extrabold text-[#0F2C59]">
                      กำลังเตรียมสแกน: {scannedKioskCatalogItem.item_code}
                    </div>
                    <div className="text-sm font-extrabold text-slate-900">
                      {scannedKioskCatalogItem.title}
                    </div>
                  </div>
                  <span className="px-3 py-1 rounded-xl bg-amber-100 text-amber-900 text-xs font-extrabold">
                    กด Enter เพื่อทำรายการทันที
                  </span>
                </div>
              )}

              {/* Summary Receipt Table of Currently Borrowed Books & Due Dates */}
              <div className="pt-2 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 flex items-center gap-1.5">
                    <ClipboardCheck className="w-4 h-4 text-emerald-700" />
                    <span>
                      สรุปรายการหนังสือที่ยืมและวันกำหนดส่งคืนของสมาชิก ({kioskMemberActiveLoans.length} รายการ)
                    </span>
                  </h4>
                  <span className="text-[11px] font-bold text-slate-500">
                    สแกนบาร์โค้ดซ้ำที่ช่องด้านบนเพื่อคืนหนังสืออัตโนมัติ
                  </span>
                </div>

                {kioskMemberActiveLoans.length === 0 ? (
                  <div className="p-5 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500 font-semibold">
                    ยังไม่มีรายการหนังสือที่กำลังยืมสำหรับรหัสสมาชิกนี้ (ยิงบาร์โค้ดหนังสือในช่องด้านบนแล้วกด Enter เพื่อยืมทันที)
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold text-slate-600 uppercase">
                          <th className="py-2.5 px-3">รหัสบาร์โค้ด</th>
                          <th className="py-2.5 px-3">ชื่อเรื่อง</th>
                          <th className="py-2.5 px-3">วันที่ยืม</th>
                          <th className="py-2.5 px-3">วันกำหนดส่งคืน</th>
                          <th className="py-2.5 px-3 text-right">สแกนคืนด่วน</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {kioskMemberActiveLoans.map((loan) => (
                          <tr key={loan.id} className="hover:bg-slate-50">
                            <td className="py-2.5 px-3 font-mono font-extrabold text-[#0F2C59]">
                              {loan.item_code}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-slate-900">
                              {loan.book_title}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-slate-600">
                              {formatThaiDateShort(loan.loan_date)}
                            </td>
                            <td className="py-2.5 px-3 font-mono font-extrabold text-emerald-700">
                              {formatThaiDateShort(loan.due_date)}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  executeBarcodeCirculationScan({
                                    rawBarcode: loan.item_code,
                                    memberRecord: selectedKioskMember,
                                    fallbackMemberId: kioskMemberInput,
                                    mode: 'RETURN',
                                    source: 'SELF_KIOSK'
                                  })
                                }
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold cursor-pointer"
                              >
                                คืนเล่มนี้
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          PATRON VIEW 3: สมัครสมาชิกห้องสมุด (สำหรับบุคคลภายนอก - External Member Registration)
         ===================================================================== */}
      {activeSubTab === 'EXTERNAL_MEMBER_REGISTER' && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Online Registration Form for External Public / Alumni / EEC Workforce */}
            <form
              onSubmit={handleSubmitExternalRegistration}
              className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-bold text-amber-700 uppercase tracking-wider">
                    SLiMS External Patron Registration
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    แบบฟอร์มสมัครสมาชิกห้องสมุดออนไลน์ (สำหรับบุคคลภายนอก / ศิษย์เก่า / ชุมชนระยอง)
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200 text-[11px] font-bold">
                  ส่งคำขออนุมัติสิทธิ์การยืม
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    ชื่อ - นามสกุล ผู้สมัคร *
                  </label>
                  <input
                    type="text"
                    required
                    value={externalRegForm.full_name}
                    onChange={(e) =>
                      setExternalRegForm((prev) => ({ ...prev, full_name: e.target.value }))
                    }
                    placeholder="เช่น นายกิตติศักดิ์ สายชล"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm font-semibold text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    เลขบัตรประจำตัวประชาชน (13 หลัก) *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={13}
                    value={externalRegForm.citizen_id}
                    onChange={(e) =>
                      setExternalRegForm((prev) => ({
                        ...prev,
                        citizen_id: e.target.value.replace(/\D/g, '').slice(0, 13)
                      }))
                    }
                    placeholder="กรอกเลขบัตรประชาชน 13 หลัก"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white font-mono text-xs sm:text-sm font-bold text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    เบอร์โทรศัพท์ติดต่อ *
                  </label>
                  <input
                    type="text"
                    required
                    value={externalRegForm.phone}
                    onChange={(e) =>
                      setExternalRegForm((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    placeholder="เช่น 089-XXX-XXXX"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    อีเมล (Email)
                  </label>
                  <input
                    type="email"
                    value={externalRegForm.email}
                    onChange={(e) =>
                      setExternalRegForm((prev) => ({ ...prev, email: e.target.value }))
                    }
                    placeholder="example@email.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    ประเภทผู้สมัครบุคคลภายนอก *
                  </label>
                  <select
                    value={externalRegForm.applicant_category}
                    onChange={(e) =>
                      setExternalRegForm((prev) => ({
                        ...prev,
                        applicant_category: e.target.value as SlimsExternalMemberRequest['applicant_category']
                      }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  >
                    <option value="ประชาชนทั่วไปในจังหวัดระยอง">ประชาชนทั่วไปในจังหวัดระยอง</option>
                    <option value="ศิษย์เก่า วทอ.ตากสินระยอง">ศิษย์เก่า วทอ.ตากสินระยอง</option>
                    <option value="บุคลากรสถานประกอบการ EEC">บุคลากรสถานประกอบการเครือข่าย EEC</option>
                    <option value="นักเรียน/นักศึกษาต่างสถาบัน">นักเรียน / นักศึกษาต่างสถาบัน</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    วงเงินประกัน/มัดจำการยืมที่ต้องการเลือก *
                  </label>
                  <select
                    value={externalRegForm.deposit_amount_baht}
                    onChange={(e) =>
                      setExternalRegForm((prev) => ({
                        ...prev,
                        deposit_amount_baht: Number(e.target.value)
                      }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-extrabold text-[#0F2C59]"
                  >
                    <option value={300}>มัดจำ 300 บาท (สิทธิ์ยืมสูงสุด 2 เล่ม / 7 วัน)</option>
                    <option value={500}>มัดจำ 500 บาท (สิทธิ์ยืมสูงสุด 3 เล่ม / 7 วัน)</option>
                    <option value={1000}>มัดจำ 1,000 บาท (สิทธิ์ยืมสูงสุด 5 เล่ม / 14 วัน)</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    อาชีพ / ชื่อหน่วยงาน / สถานประกอบการ *
                  </label>
                  <input
                    type="text"
                    required
                    value={externalRegForm.occupation_org}
                    onChange={(e) =>
                      setExternalRegForm((prev) => ({
                        ...prev,
                        occupation_org: e.target.value
                      }))
                    }
                    placeholder="ระบุชื่อบริษัท หน่วยงาน หรืออาชีพปัจจุบัน"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    หมวดสาขาวิชาที่สนใจสืบค้นและยืมหนังสือ
                  </label>
                  <select
                    value={externalRegForm.interested_major_code}
                    onChange={(e) =>
                      setExternalRegForm((prev) => ({
                        ...prev,
                        interested_major_code: e.target.value
                      }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  >
                    {TRCT_10_MAJORS.map((m) => (
                      <option key={m.code} value={m.code}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    ที่อยู่ปัจจุบันที่สามารถติดต่อได้ *
                  </label>
                  <input
                    type="text"
                    required
                    value={externalRegForm.address}
                    onChange={(e) =>
                      setExternalRegForm((prev) => ({ ...prev, address: e.target.value }))
                    }
                    placeholder="บ้านเลขที่ ตำบล อำเภอ จังหวัด รหัสไปรษณีย์"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>ส่งคำขอสมัครสมาชิกห้องสมุด (สำหรับบุคคลภายนอก)</span>
                </button>
              </div>
            </form>

            {/* Right Column: External Application Status Tracker & Issued Barcode Cards */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-bold text-[#0F2C59] uppercase">
                    Application Status & Digital Barcode Pass
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    ตรวจสอบสถานะคำขอสมัครสมาชิกบุคคลภายนอก
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMembershipInnerTab('EXTERNAL_APPROVAL');
                    setActiveSubTab('MEMBERSHIP_MANAGEMENT');
                  }}
                  className="px-3 py-1.5 rounded-xl bg-[#8B1E1E] text-white text-[11px] font-extrabold cursor-pointer"
                >
                  ไปหน้าอนุมัติ (บรรณารักษ์)
                </button>
              </div>

              <div className="space-y-3 max-h-[460px] overflow-y-auto pr-1">
                {(
                  libraryState.external_member_requests || INITIAL_EXTERNAL_MEMBER_REQUESTS
                ).map((req) => (
                  <div
                    key={req.id}
                    className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-extrabold text-slate-900 text-sm">
                        {req.full_name}
                      </span>
                      {req.status === 'APPROVED' ? (
                        <span className="px-2.5 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 font-extrabold text-[11px]">
                          อนุมัติแล้ว • {req.assigned_member_barcode}
                        </span>
                      ) : req.status === 'REJECTED' ? (
                        <span className="px-2.5 py-0.5 rounded-lg bg-rose-100 text-rose-800 font-extrabold text-[11px]">
                          ไม่อนุมัติ
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-900 font-extrabold text-[11px]">
                          รอบรรณารักษ์อนุมัติ
                        </span>
                      )}
                    </div>

                    <div className="text-slate-600">
                      ประเภท: <span className="font-bold text-slate-800">{req.applicant_category}</span> • ยื่นเมื่อ {formatThaiDateShort(req.request_date)}
                    </div>
                    <div className="text-slate-600">
                      วงเงินมัดจำ: <span className="font-mono font-extrabold text-[#0F2C59]">{req.deposit_amount_baht.toLocaleString()} บาท</span> • สิทธิ์ยืม {req.approved_max_books} เล่ม ({req.approved_loan_days} วัน)
                    </div>

                    {req.status === 'APPROVED' && (
                      <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-extrabold text-[#0F2C59]">
                          บาร์โค้ดบัตรสมาชิก: {req.assigned_member_barcode}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setDigitalCardMember({
                              member_id: req.assigned_member_barcode,
                              full_name: req.full_name,
                              member_type: 'EXTERNAL_PUBLIC',
                              level_label: `สมาชิกบุคคลภายนอก (มัดจำ ${req.deposit_amount_baht} บาท)`,
                              major_code: req.interested_major_code,
                              major_name: req.interested_major_name,
                              max_loan_limit: req.approved_max_books,
                              loan_days_limit: req.approved_loan_days
                            })
                          }
                          className="px-3 py-1.5 rounded-xl bg-[#0F2C59] text-white text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer"
                        >
                          <IdCard className="w-3.5 h-3.5 text-amber-300" />
                          <span>ดูบัตรสมาชิกบาร์โค้ด</span>
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          PATRON VIEW 4: ประวัติการยืมของฉัน (My Loan History & Renew)
         ===================================================================== */}
      {activeSubTab === 'MY_LOAN_HISTORY' && (
        <section className="space-y-6">
          {/* Top Member Selector & Patron Summary Card */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-bold text-[#8B1E1E] uppercase tracking-wider">
                  SLiMS My Library Account & Online Renewal
                </div>
                <h2 className="text-lg font-extrabold text-slate-900">
                  ประวัติการยืมของฉัน • รายการหนังสือที่กำลังยืม วันครบกำหนด และปุ่มกดยืมต่อ (Renew)
                </h2>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold text-slate-600">แสดงข้อมูลของสมาชิก:</span>
                <select
                  value={myHistoryMemberObj?.member_id || ''}
                  onChange={(e) => setMyHistoryMemberId(e.target.value)}
                  className="px-3.5 py-2 rounded-xl border border-slate-300 bg-slate-50 text-xs font-extrabold text-[#0F2C59]"
                >
                  {allLibraryMembers.map((m) => (
                    <option key={m.member_id} value={m.member_id}>
                      {m.member_id} - {m.full_name} ({m.level_label})
                    </option>
                  ))}
                </select>
                {myHistoryMemberObj && (
                  <button
                    type="button"
                    onClick={() => setDigitalCardMember(myHistoryMemberObj)}
                    className="px-3.5 py-2 rounded-xl bg-[#0F2C59] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                  >
                    <IdCard className="w-3.5 h-3.5 text-amber-300" />
                    <span>บัตรสมาชิกของฉัน</span>
                  </button>
                )}
              </div>
            </div>

            {myHistoryMemberObj && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200">
                  <div className="text-xs font-bold text-slate-500">ชื่อสมาชิก / รหัสบาร์โค้ด</div>
                  <div className="text-base font-extrabold text-slate-900 mt-0.5">
                    {myHistoryMemberObj.full_name}
                  </div>
                  <div className="text-xs font-mono font-bold text-[#0F2C59] mt-0.5">
                    รหัสสมาชิก: {myHistoryMemberObj.member_id} • {myHistoryMemberObj.level_label}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200">
                  <div className="text-xs font-bold text-emerald-800">หนังสือที่กำลังยืมอยู่ในปัจจุบัน</div>
                  <div className="text-xl font-extrabold font-mono text-emerald-950 mt-0.5">
                    {myActiveLoans.length} / {myHistoryMemberObj.max_loan_limit} เล่ม
                  </div>
                  <div className="text-xs text-emerald-700">
                    สิทธิ์ยืมได้สูงสุด {myHistoryMemberObj.loan_days_limit} วันต่อครั้ง
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200">
                  <div className="text-xs font-bold text-amber-900">ประวัติการยืมสะสม & รายการจอง</div>
                  <div className="text-xl font-extrabold font-mono text-amber-950 mt-0.5">
                    คืนแล้ว {myReturnedLoans.length} เล่ม • จอง {myActiveReservations.length} เล่ม
                  </div>
                  <div className="text-xs text-amber-800">
                    สามารถกดปุ่ม &ldquo;ยืมต่อ (Renew)&rdquo; ขยายเวลาส่งคืนได้ทันที
                  </div>
                </div>
              </div>
            )}

            {/* Currently Borrowed Books with Due Date & Renew Button */}
            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#0F2C59]" />
                <span>1) หนังสือที่กำลังยืมอยู่ • วันครบกำหนดส่ง • ปุ่มกดยืมต่อ (Renew)</span>
              </h3>

              {myActiveLoans.length === 0 ? (
                <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500 font-semibold">
                  ปัจจุบันไม่มีหนังสือที่กำลังยืมอยู่ในชื่อของสมาชิกท่านนี้
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-extrabold text-slate-600 uppercase">
                        <th className="py-3 px-3.5">รหัสบาร์โค้ด</th>
                        <th className="py-3 px-3.5">ชื่อเรื่อง / หมวดสาขาวิชา</th>
                        <th className="py-3 px-3.5">วันที่ยืม</th>
                        <th className="py-3 px-3.5">วันครบกำหนดส่ง</th>
                        <th className="py-3 px-3.5">สถานะ / จำนวนครั้งที่ยืมต่อ</th>
                        <th className="py-3 px-3.5 text-right">กดยืมต่อ (Renew)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {myActiveLoans.map((loan) => {
                        const overdueDays = calculateOverdueDays(loan.due_date);
                        const fine =
                          overdueDays * (loan.fine_per_day || libraryState.fine_rate_per_day || 5);
                        return (
                          <tr key={loan.id} className="hover:bg-slate-50">
                            <td className="py-3 px-3.5 font-mono font-extrabold text-[#0F2C59]">
                              {loan.item_code}
                            </td>
                            <td className="py-3 px-3.5">
                              <div className="font-extrabold text-slate-900">{loan.book_title}</div>
                              <div className="text-[11px] text-[#8B1E1E] font-semibold">
                                DDC: {loan.ddc_call_no} • {loan.major_name}
                              </div>
                            </td>
                            <td className="py-3 px-3.5 font-mono text-slate-700">
                              {formatThaiDateShort(loan.loan_date)}
                            </td>
                            <td className="py-3 px-3.5 font-mono font-extrabold">
                              <span className={overdueDays > 0 ? 'text-rose-700' : 'text-emerald-700'}>
                                {formatThaiDateShort(loan.due_date)}
                              </span>
                            </td>
                            <td className="py-3 px-3.5">
                              {overdueDays > 0 ? (
                                <span className="px-2.5 py-1 rounded-lg bg-rose-100 text-rose-800 font-extrabold text-[11px]">
                                  เกินกำหนด {overdueDays} วัน (ค่าปรับ {fine} ฿)
                                </span>
                              ) : (
                                <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-extrabold text-[11px]">
                                  ปกติ • ยืมต่อแล้ว {loan.renew_count} ครั้ง
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-3.5 text-right">
                              <button
                                type="button"
                                onClick={() => handleRenewBook(loan)}
                                className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                                <span>กดยืมต่อ (Renew +7 วัน)</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Past Returned History */}
            <div className="space-y-2.5 pt-3 border-t border-slate-100">
              <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                <History className="w-4 h-4 text-slate-600" />
                <span>2) ประวัติการคืนหนังสือย้อนหลัง ({myReturnedLoans.length} รายการ)</span>
              </h3>
              {myReturnedLoans.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-50 text-xs text-slate-500">
                  ยังไม่มีประวัติการคืนหนังสือในรอบเซสชันนี้
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {myReturnedLoans.map((ret) => (
                    <div
                      key={ret.id}
                      className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <div className="font-mono font-extrabold text-[#0F2C59]">
                          {ret.item_code}
                        </div>
                        <div className="font-bold text-slate-900">{ret.book_title}</div>
                        <div className="text-[11px] text-slate-500">
                          ยืม {formatThaiDateShort(ret.loan_date)} • คืนแล้วเมื่อ {formatThaiDateShort(ret.return_date)}
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-extrabold text-[11px]">
                        คืนเรียบร้อย
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          STAFF SUB-MODULE 2: เคาน์เตอร์ยืม-คืน (เจ้าหน้าที่ - Circulation) + Auto Barcode Scanner
         ===================================================================== */}
      {activeSubTab === 'CIRCULATION_DESK' && (
        <section className="space-y-6">
          {/* Live Green/Red Barcode Scanner Status Banner for Staff Circulation Desk */}
          {staffScannerBanner && (
            <div
              className={`rounded-3xl p-4 sm:p-5 border-2 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition ${
                staffScannerBanner.type === 'success'
                  ? 'bg-emerald-50 border-emerald-500 text-emerald-950'
                  : 'bg-rose-50 border-rose-500 text-rose-950'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3.5">
                <div
                  className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 text-white font-extrabold ${
                    staffScannerBanner.type === 'success' ? 'bg-emerald-600' : 'bg-rose-600'
                  }`}
                >
                  {staffScannerBanner.type === 'success' ? (
                    <CheckCircle2 className="w-6 h-6" />
                  ) : (
                    <AlertTriangle className="w-6 h-6" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono font-extrabold uppercase ${
                        staffScannerBanner.type === 'success'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-rose-600 text-white'
                      }`}
                    >
                      {staffScannerBanner.type === 'success'
                        ? 'STAFF BARCODE SCAN SUCCESS'
                        : 'STAFF BARCODE SCAN ERROR'}
                    </span>
                    <span className="text-xs font-mono font-bold opacity-75">
                      รหัสล่าสุด: {staffScannerBanner.scannedCode} • เวลา {staffScannerBanner.timestamp}
                    </span>
                  </div>
                  <div className="text-sm sm:text-base font-extrabold mt-0.5">
                    {staffScannerBanner.title}
                  </div>
                  <div className="text-xs font-semibold opacity-90 mt-0.5">
                    {staffScannerBanner.detail}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <div className="flex items-center gap-1 bg-white/90 p-1 rounded-xl border border-slate-300">
                  {(
                    [
                      { id: 'AUTO_SMART', label: 'สแกนอัจฉริยะ (ยืม/คืน)' },
                      { id: 'LOAN_ONLY', label: 'โหมดยืม' },
                      { id: 'RETURN_ONLY', label: 'โหมดรับคืน' }
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setStaffScanMode(m.id);
                        setTimeout(() => staffBookInputRef.current?.focus(), 40);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                        staffScanMode === m.id
                          ? 'bg-[#8B1E1E] text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setStaffAutoFocusLock((prev) => !prev);
                    setTimeout(() => staffBookInputRef.current?.focus(), 50);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-extrabold border cursor-pointer ${
                    staffAutoFocusLock
                      ? 'bg-[#0F2C59] text-amber-300 border-[#0F2C59]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  {staffAutoFocusLock ? 'Auto-Focus: เปิดตลอดเวลา' : 'Auto-Focus: ปิดชั่วคราว'}
                </button>
              </div>
            </div>
          )}

          {/* Top Barcode Scanner Console (Member ID + Item Code) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Left Card: Scan/Select Student or Staff ID (Linked to 418 Students DB + External Members) */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#0F2C59] text-amber-300 flex items-center justify-center shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-[#8B1E1E] uppercase">
                      Step 1 • SLiMS Member Barcode Scanner (onKeyDown Enter)
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      ยิงบาร์โค้ดบัตรสมาชิก หรือกรอกรหัสแล้วกด Enter
                    </h3>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
                  Auto-Focus พร้อมสแกน
                </span>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-slate-700">
                  ช่องยิงบาร์โค้ดรหัสสมาชิก (กด Enter จากเครื่องสแกนเพื่อดึงข้อมูลสมาชิกทันทีโดยไม่ต้องคลิกเมาส์)
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <QrCode className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={staffMemberInputRef}
                      type="text"
                      value={memberScanInput}
                      onChange={(e) => setMemberScanInput(e.target.value)}
                      onKeyDown={(e) => handleMemberBarcodeKeyDown(e, 'STAFF_DESK')}
                      placeholder="ยิงบาร์โค้ดรหัสสมาชิกแล้วกด Enter เช่น 67301430001..."
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border-2 border-[#0F2C59] bg-slate-50 focus:bg-white text-xs sm:text-sm font-mono font-bold text-slate-900 focus:outline-none"
                    />
                  </div>
                  <select
                    value={selectedMember?.member_id || ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        setMemberScanInput(e.target.value);
                        setTimeout(() => staffBookInputRef.current?.focus(), 40);
                      }
                    }}
                    className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 max-w-[220px]"
                  >
                    <option value="">เลือกสมาชิกด่วน (10 สาขา)...</option>
                    {allLibraryMembers.map((m) => (
                      <option key={m.member_id} value={m.member_id}>
                        {m.member_id} - {m.full_name} ({m.level_label})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Member Profile Preview Card */}
              {selectedMember ? (
                <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-900 to-[#0F2C59] text-white space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-md bg-amber-400 text-[#0F2C59] text-[11px] font-mono font-extrabold">
                      รหัสสมาชิก: {selectedMember.member_id}
                    </span>
                    <span className="text-xs font-bold text-emerald-300">
                      สิทธิ์การยืมสูงสุด {selectedMember.max_loan_limit} เล่ม ({selectedMember.loan_days_limit} วัน)
                    </span>
                  </div>
                  <div className="text-base font-extrabold">{selectedMember.full_name}</div>
                  <div className="text-xs text-slate-200 flex items-center justify-between flex-wrap gap-2">
                    <span>ประเภท: {selectedMember.level_label}</span>
                    <span className="text-amber-300 font-bold">{selectedMember.major_name}</span>
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-900 font-semibold">
                  กำลังใช้รหัสสมาชิกกำหนดเอง: <span className="font-mono font-bold">{memberScanInput || '-'}</span> (กด Enter เพื่อตรวจสอบรหัสสมาชิก หรือพิมพ์รหัสนักศึกษาใดก็ได้จาก 418 คน)
                </div>
              )}
            </div>

            {/* Right Card: Scan Item Barcode (Item Code) & Execute Loan/Return on Enter */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#8B1E1E] text-amber-300 flex items-center justify-center shrink-0">
                    <Barcode className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-[#8B1E1E] uppercase">
                      Step 2 • Auto-Focus Book Barcode Scanner (onKeyDown Enter)
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      ยิงบาร์โค้ดหนังสือ (กด Enter ทำรายการยืม-คืนทันที & เคลียร์ช่องต่อเนื่อง)
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                  <Calendar className="w-3.5 h-3.5 text-[#0F2C59]" />
                  <span>กำหนดส่ง:</span>
                  <select
                    value={loanDaysDuration}
                    onChange={(e) => setLoanDaysDuration(Number(e.target.value))}
                    className="px-2 py-1 rounded-lg border border-slate-300 bg-slate-50 text-xs font-extrabold text-[#0F2C59]"
                  >
                    <option value={7}>7 วัน (ปวช./บุคคลภายนอก)</option>
                    <option value={10}>10 วัน (นักศึกษา ปวส.)</option>
                    <option value={14}>14 วัน (สายสนับสนุน)</option>
                    <option value={30}>30 วัน (ผู้บริหาร/ครู)</option>
                  </select>
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-slate-700">
                  ช่องยิงบาร์โค้ดหนังสือ (Item Code) • กด Enter เพื่อทำรายการทันทีและเคลียร์ช่องพร้อมสแกนเล่มถัดไป
                </label>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Barcode className="w-4 h-4 text-[#8B1E1E] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      ref={staffBookInputRef}
                      type="text"
                      autoFocus
                      value={itemBarcodeInput}
                      onChange={(e) => setItemBarcodeInput(e.target.value)}
                      onBlur={() => {
                        if (staffAutoFocusLock && activeSubTab === 'CIRCULATION_DESK') {
                          setTimeout(() => {
                            if (
                              document.activeElement !== staffMemberInputRef.current &&
                              document.activeElement?.tagName !== 'SELECT'
                            ) {
                              staffBookInputRef.current?.focus();
                            }
                          }, 120);
                        }
                      }}
                      onKeyDown={(e) => handleBookBarcodeKeyDown(e, 'STAFF_DESK')}
                      placeholder="ยิงบาร์โค้ดหนังสือ เช่น TRCT-BK-629.8-002 แล้วกด Enter..."
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border-2 border-[#8B1E1E] bg-rose-50/20 focus:bg-white text-xs sm:text-sm font-mono font-bold text-slate-900 focus:outline-none"
                    />
                  </div>
                  <select
                    value={scannedCatalogItem?.item_code || ''}
                    onChange={(e) => {
                      if (e.target.value) {
                        setItemBarcodeInput(e.target.value);
                        setTimeout(() => staffBookInputRef.current?.focus(), 40);
                      }
                    }}
                    className="px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800 max-w-[230px]"
                  >
                    <option value="">เลือกหนังสือจากคลัง...</option>
                    {libraryState.catalog.map((b) => (
                      <option key={b.id} value={b.item_code}>
                        [{b.status === 'AVAILABLE' ? 'ว่าง' : 'ถูกยืม'}] {b.item_code} - {b.title.slice(0, 28)}...
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Scanned Book Preview & Action Buttons */}
              {scannedCatalogItem ? (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono font-bold text-[#0F2C59]">
                        {scannedCatalogItem.item_code} • DDC: {scannedCatalogItem.ddc_call_no}
                      </div>
                      <div className="text-sm font-extrabold text-slate-900 mt-0.5">
                        {scannedCatalogItem.title}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {scannedCatalogItem.major_name}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold shrink-0 ${
                        scannedCatalogItem.status === 'AVAILABLE'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {scannedCatalogItem.status === 'AVAILABLE' ? 'ว่างพร้อมยืม' : 'ถูกยืมอยู่'}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isSaving || scannedCatalogItem.status === 'BORROWED'}
                      onClick={handleCheckoutBook}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] disabled:bg-slate-300 text-white text-xs font-extrabold flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4 text-amber-300" />
                      <span>ยืมหนังสือ (Loan / Check-out)</span>
                    </button>

                    {scannedCatalogItem.status === 'BORROWED' && (
                      <button
                        type="button"
                        onClick={() => handleReserveBook(scannedCatalogItem)}
                        className="py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <BookmarkCheck className="w-4 h-4" />
                        <span>จองหนังสือเล่มนี้</span>
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 font-semibold">
                  ช่องสแกนพร้อมรับบาร์โค้ดหนังสือเล่มถัดไป (ยิงบาร์โค้ดแล้วกดปุ่ม Enter เพื่อทำรายการยืม-คืนอัตโนมัติ)
                </div>
              )}
            </div>
          </div>

          {/* Active Borrowed Books Table with Automatic Fine Calculation & Return / Renew Buttons */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-bold text-[#8B1E1E] uppercase tracking-wider">
                  Active Circulation & Overdue Fine Engine
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  รายการหนังสือที่กำลังยืมอยู่ • วันกำหนดส่ง • ระบบคำนวณค่าปรับอัตโนมัติ
                </h3>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <div className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-xs font-bold text-amber-900 flex items-center gap-1.5">
                  <Coins className="w-4 h-4 text-amber-600" />
                  <span>อัตราค่าปรับเกินกำหนด: {libraryState.fine_rate_per_day} บาท/วัน/เล่ม</span>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] font-extrabold text-slate-500 uppercase bg-slate-50/80">
                    <th className="py-3 px-3.5 rounded-tl-xl">รหัสบาร์โค้ด (Item Code)</th>
                    <th className="py-3 px-3.5">ชื่อหนังสือ / สื่อ / โครงงาน</th>
                    <th className="py-3 px-3.5">ผู้ยืม (รหัสประจำตัว / สาขาวิชา)</th>
                    <th className="py-3 px-3.5">วันที่ยืม</th>
                    <th className="py-3 px-3.5">วันกำหนดส่งคืน</th>
                    <th className="py-3 px-3.5">สถานะ / ค่าปรับอัตโนมัติ</th>
                    <th className="py-3 px-3.5 text-right rounded-tr-xl">
                      การจัดการ (คืนหนังสือ / ยืมต่อ)
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {memberFilteredLoans.map((loan) => {
                    const overdueDays = calculateOverdueDays(loan.due_date);
                    const autoFineAmount =
                      overdueDays * (loan.fine_per_day || libraryState.fine_rate_per_day || 5);

                    return (
                      <tr
                        key={loan.id}
                        className={
                          overdueDays > 0
                            ? 'bg-rose-50/60 hover:bg-rose-50 transition'
                            : 'hover:bg-slate-50 transition'
                        }
                      >
                        <td className="py-3.5 px-3.5 font-mono font-extrabold text-[#0F2C59] whitespace-nowrap">
                          <div>{loan.item_code}</div>
                          <div className="text-[10px] text-slate-500">DDC: {loan.ddc_call_no}</div>
                        </td>

                        <td className="py-3.5 px-3.5">
                          <div className="font-extrabold text-slate-900 max-w-xs">
                            {loan.book_title}
                          </div>
                          <div className="text-[11px] text-[#8B1E1E] font-semibold mt-0.5">
                            {loan.major_name}
                          </div>
                        </td>

                        <td className="py-3.5 px-3.5">
                          <div className="font-extrabold text-slate-900">
                            {loan.member_name}
                          </div>
                          <div className="text-[11px] font-mono text-slate-600">
                            รหัส: {loan.member_id} • {loan.member_type_label}
                          </div>
                        </td>

                        <td className="py-3.5 px-3.5 font-mono font-semibold text-slate-700 whitespace-nowrap">
                          {formatThaiDateShort(loan.loan_date)}
                        </td>

                        <td className="py-3.5 px-3.5 font-mono font-extrabold whitespace-nowrap">
                          <span
                            className={
                              overdueDays > 0 ? 'text-rose-700' : 'text-emerald-700'
                            }
                          >
                            {formatThaiDateShort(loan.due_date)}
                          </span>
                          {loan.renew_count > 0 && (
                            <span className="block text-[10px] text-sky-700 font-sans font-bold">
                              ยืมต่อแล้ว {loan.renew_count} ครั้ง
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3.5 whitespace-nowrap">
                          {overdueDays > 0 ? (
                            <div className="inline-flex flex-col px-2.5 py-1 rounded-xl bg-rose-100 border border-rose-300 text-rose-900">
                              <span className="font-extrabold flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                                <span>เกินกำหนด {overdueDays} วัน</span>
                              </span>
                              <span className="text-[11px] font-mono font-extrabold text-rose-700">
                                ค่าปรับอัตโนมัติ: {autoFineAmount} บาท
                              </span>
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>อยู่ในกำหนดส่ง (ค่าปรับ 0 บาท)</span>
                            </span>
                          )}
                        </td>

                        <td className="py-3.5 px-3.5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleReturnBook(loan)}
                              className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                              <span>คืนหนังสือ</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleRenewBook(loan)}
                              className="px-3 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-2xs transition cursor-pointer"
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-amber-300" />
                              <span>ยืมต่อ (Renew)</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Book Reservations Queue (รายการจองหนังสือ) */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <BookmarkCheck className="w-5 h-5 text-amber-600" />
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    คิวจองหนังสือล่วงหน้า (SLiMS Book Reservations Queue)
                  </h3>
                  <p className="text-xs text-slate-500">
                    รายการจองหนังสือที่กำลังถูกยืมอยู่ เมื่อหนังสือถูกส่งคืนสามารถกดรับสิทธิ์ยืมต่อได้ทันที
                  </p>
                </div>
              </div>
              <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold">
                คิวจอง {libraryState.reservations.filter((r) => r.status === 'ACTIVE').length} รายการ
              </span>
            </div>

            {libraryState.reservations.filter((r) => r.status === 'ACTIVE').length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-2xl">
                ยังไม่มีคิวจองหนังสือในขณะนี้ (สามารถกดปุ่ม &ldquo;จองหนังสือ&rdquo; จากหน้า OPAC ได้ทันที)
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {libraryState.reservations
                  .filter((r) => r.status === 'ACTIVE')
                  .map((resv) => (
                    <div
                      key={resv.id}
                      className="p-4 rounded-2xl border border-amber-200 bg-amber-50/50 flex items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="text-[11px] font-mono font-bold text-amber-800">
                          {resv.item_code} • จองเมื่อ {formatThaiDateShort(resv.reserved_date)}
                        </div>
                        <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate">
                          {resv.book_title}
                        </div>
                        <div className="text-xs text-slate-700 font-semibold">
                          ผู้จอง: {resv.member_name} ({resv.member_id}) • {resv.major_name}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setMemberScanInput(resv.member_id);
                            setItemBarcodeInput(resv.item_code);
                            onShowToast('ดึงข้อมูลผู้จองและรหัสหนังสือเข้าสู่ช่องยืมหนังสือแล้ว');
                          }}
                          className="px-3 py-1.5 rounded-xl bg-[#0F2C59] text-white text-xs font-bold cursor-pointer"
                        >
                          เลือกทำรายการยืม
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCancelReservation(resv.id)}
                          className="p-1.5 rounded-xl bg-white hover:bg-rose-50 text-slate-500 hover:text-rose-600 border border-slate-200 cursor-pointer"
                          title="ยกเลิกการจอง"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* =====================================================================
          SUB-MODULE 3: งานลงรายการบรรณานุกรมและบาร์โค้ด (Bibliography & Cataloging)
         ===================================================================== */}
      {activeSubTab === 'BIBLIOGRAPHY_CATALOGING' && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Column: International MARC/DDC Bibliographic Entry Form */}
            <form
              onSubmit={handleSaveCatalogForm}
              className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 shadow-xs space-y-4"
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="text-xs font-bold text-[#8B1E1E] uppercase tracking-wider">
                    แท็บที่ 3 • SLiMS Bibliography & MARC21 Cataloging
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    ฟอร์มบันทึกข้อมูลหนังสือใหม่ตามมาตรฐานสากล
                  </h2>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-900 border border-sky-200 text-[11px] font-bold">
                  DDC + ISBN + 10 สาขาวิชา
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2 space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    ชื่อเรื่อง (Title) *
                  </label>
                  <input
                    type="text"
                    required
                    value={catalogForm.title}
                    onChange={(e) =>
                      setCatalogForm((prev) => ({ ...prev, title: e.target.value }))
                    }
                    placeholder="เช่น การซ่อมบำรุงระบบขับเคลื่อนยานยนต์ไฟฟ้าเบื้องต้น"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm font-semibold text-slate-900 focus:outline-none focus:border-[#0F2C59]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    ผู้แต่ง / ผู้จัดทำ (Author) *
                  </label>
                  <input
                    type="text"
                    required
                    value={catalogForm.author}
                    onChange={(e) =>
                      setCatalogForm((prev) => ({ ...prev, author: e.target.value }))
                    }
                    placeholder="เช่น ว่าที่ร้อยตรี กฤษณะ ภู่ระหงษ์"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      ปีที่พิมพ์ (พ.ศ.) *
                    </label>
                    <input
                      type="text"
                      required
                      value={catalogForm.publish_year}
                      onChange={(e) =>
                        setCatalogForm((prev) => ({ ...prev, publish_year: e.target.value }))
                      }
                      className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs sm:text-sm font-bold text-slate-900"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-xs font-bold text-slate-700">
                      ประเภททรัพยากร
                    </label>
                    <select
                      value={catalogForm.gmd_type}
                      onChange={(e) =>
                        setCatalogForm((prev) => ({
                          ...prev,
                          gmd_type: e.target.value as SlimsResourceType
                        }))
                      }
                      className="w-full px-2.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                    >
                      <option value="BOOK">หนังสือ/ตำรา</option>
                      <option value="AUDIOVISUAL">สื่อโสตทัศน์</option>
                      <option value="VOCATIONAL_PROJECT">โครงงานวิชาชีพ</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    เลขมาตรฐานสากลประจำหนังสือ (ISBN / ISSN) *
                  </label>
                  <input
                    type="text"
                    required
                    value={catalogForm.isbn}
                    onChange={(e) =>
                      setCatalogForm((prev) => ({ ...prev, isbn: e.target.value }))
                    }
                    placeholder="978-616-590-XXX-X"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs sm:text-sm font-bold text-slate-900"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    หมวดหมู่ทศนิยมดิวอี้หลัก (DDC Main Class)
                  </label>
                  <select
                    value={catalogForm.ddc_class}
                    onChange={(e) => {
                      const ddc = e.target.value;
                      setCatalogForm((prev) => ({
                        ...prev,
                        ddc_class: ddc,
                        ddc_call_no: `${ddc}.01 ก111ท`
                      }));
                    }}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-800"
                  >
                    {DDC_STANDARD_CLASSES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    เลขเรียกหนังสือ DDC เต็ม (Call Number) *
                  </label>
                  <input
                    type="text"
                    required
                    value={catalogForm.ddc_call_no}
                    onChange={(e) =>
                      setCatalogForm((prev) => ({ ...prev, ddc_call_no: e.target.value }))
                    }
                    placeholder="เช่น 629.2293 ก278ท"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs sm:text-sm font-extrabold text-[#0F2C59]"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-bold text-slate-700">
                    รหัสสาขาวิชาที่เกี่ยวข้อง (10 สาขาวิชา) *
                  </label>
                  <select
                    value={catalogForm.major_code}
                    onChange={(e) =>
                      setCatalogForm((prev) => ({ ...prev, major_code: e.target.value }))
                    }
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-900"
                  >
                    {TRCT_10_MAJORS.map((m) => (
                      <option key={m.code} value={m.code}>
                        [{m.code}] {m.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Auto Item Code Barcode Generator Row */}
                <div className="sm:col-span-2 p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <label className="text-xs font-extrabold text-[#0F2C59] flex items-center gap-1.5">
                      <Barcode className="w-4 h-4 text-[#8B1E1E]" />
                      <span>รหัสบาร์โค้ดหนังสือ (Item Code Generator) *</span>
                    </label>
                    <button
                      type="button"
                      onClick={handleGenerateAutoBarcode}
                      className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer self-start"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      <span>สร้างรหัสบาร์โค้ดอัตโนมัติ</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <input
                      type="text"
                      required
                      value={catalogForm.item_code}
                      onChange={(e) =>
                        setCatalogForm((prev) => ({ ...prev, item_code: e.target.value }))
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white font-mono text-sm font-extrabold text-[#0F2C59]"
                    />
                    <input
                      type="text"
                      value={catalogForm.shelf_location}
                      onChange={(e) =>
                        setCatalogForm((prev) => ({
                          ...prev,
                          shelf_location: e.target.value
                        }))
                      }
                      placeholder="ตำแหน่งชั้นวางหนังสือ..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-800"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-6 py-3 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
                >
                  <FileText className="w-4 h-4 text-amber-300" />
                  <span>บันทึกข้อมูลหนังสือใหม่เข้าคลัง OPAC & สร้างป้ายบาร์โค้ด</span>
                </button>
              </div>
            </form>

            {/* Right Column: Live Spine Label & Barcode Sticker Preview + Batch Print */}
            <div className="lg:col-span-5 bg-white border border-slate-200 rounded-3xl p-6 shadow-xs flex flex-col justify-between space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="text-xs font-bold text-[#0F2C59] uppercase">
                      Auto Spine Label & Barcode Studio
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      ตัวอย่างสันหนังสือ (Spine Label) & ป้ายบาร์โค้ดอัตโนมัติ
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const itemsToPrint = libraryState.catalog.filter((c) =>
                        selectedLabelItemIds.includes(c.id)
                      );
                      setSpinePrintModalItems(
                        itemsToPrint.length > 0 ? itemsToPrint : libraryState.catalog.slice(0, 4)
                      );
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#8B1E1E] hover:bg-[#701616] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-xs cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-amber-300" />
                    <span>พิมพ์สันหนังสือ/บาร์โค้ด ({selectedLabelItemIds.length})</span>
                  </button>
                </div>

                {/* Live Preview Box of Current Form Item */}
                <div className="p-4 rounded-2xl bg-slate-100 border border-slate-300/80 space-y-2">
                  <div className="text-[11px] font-bold text-slate-600">
                    ตัวอย่างป้ายสันหนังสือและป้ายบาร์โค้ด (จากฟอร์มที่กำลังกรอก):
                  </div>

                  <div className="bg-white border-2 border-dashed border-slate-400 rounded-xl p-3 flex items-stretch gap-3">
                    {/* Spine Label Part */}
                    <div className="w-28 shrink-0 border-r-2 border-dashed border-slate-300 pr-3 flex flex-col items-center justify-center text-center">
                      <div className="text-[10px] font-extrabold text-[#0F2C59] border-b border-slate-200 w-full pb-1">
                        วทอ.ตากสินระยอง
                      </div>
                      <div className="font-mono text-xs font-extrabold text-slate-950 mt-1.5 leading-tight">
                        {catalogForm.ddc_call_no.split(' ')[0] || '629.2'}
                      </div>
                      <div className="font-mono text-xs font-extrabold text-[#8B1E1E] leading-tight">
                        {catalogForm.ddc_call_no.split(' ')[1] || 'ก111ท'}
                      </div>
                      <div className="font-mono text-[10px] font-bold text-slate-600 mt-0.5">
                        พ.ศ. {catalogForm.publish_year}
                      </div>
                    </div>

                    {/* Barcode Sticker Part */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between items-center text-center">
                      <div className="text-[11px] font-extrabold text-slate-900 truncate w-full">
                        {catalogForm.title || 'ตัวอย่างชื่อหนังสือวิชาชีพ วทอ.ตากสินระยอง'}
                      </div>
                      <div className="my-1">
                        <VisualBarcodeBars code={catalogForm.item_code || 'TRCT-BK-001'} heightClass="h-9" />
                      </div>
                      <div className="text-[10px] font-bold text-slate-500">
                        ISBN: {catalogForm.isbn} • รหัสสาขา {catalogForm.major_code}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Selectable Catalog List for Batch Spine/Barcode Printing */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                    <span>เลือกรายการหนังสือในคลังเพื่อพิมพ์ป้ายบาร์โค้ด:</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedLabelItemIds(
                          selectedLabelItemIds.length === libraryState.catalog.length
                            ? []
                            : libraryState.catalog.map((c) => c.id)
                        )
                      }
                      className="text-[#0F2C59] hover:underline cursor-pointer"
                    >
                      {selectedLabelItemIds.length === libraryState.catalog.length
                        ? 'ยกเลิกทั้งหมด'
                        : 'เลือกทั้งหมด'}
                    </button>
                  </div>

                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {libraryState.catalog.map((item) => {
                      const checked = selectedLabelItemIds.includes(item.id);
                      return (
                        <div
                          key={item.id}
                          onClick={() => toggleSelectLabelItem(item.id)}
                          className={`p-2.5 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition ${
                            checked
                              ? 'bg-sky-50/90 border-[#0F2C59] text-slate-900'
                              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {}}
                              className="rounded border-slate-300"
                            />
                            <div className="min-w-0">
                              <div className="font-mono font-extrabold text-[#0F2C59] text-[11px]">
                                {item.item_code} • DDC: {item.ddc_call_no}
                              </div>
                              <div className="font-bold truncate">{item.title}</div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSpinePrintModalItems([item]);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white border border-slate-300 text-[11px] font-bold text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                          >
                            พิมพ์ป้าย
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* =====================================================================
          SUB-MODULE 4: ทะเบียนสมาชิกห้องสมุด & อนุมัติสมาชิกบุคคลภายนอก (Membership)
         ===================================================================== */}
      {activeSubTab === 'MEMBERSHIP_MANAGEMENT' && (
        <section className="space-y-6">
          {/* Inner Sub-Tab Switcher inside Membership Management */}
          <div className="bg-white border border-slate-200 rounded-2xl p-2.5 shadow-xs flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() => setMembershipInnerTab('DIRECTORY_PRIVILEGES')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                  membershipInnerTab === 'DIRECTORY_PRIVILEGES'
                    ? 'bg-[#0F2C59] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <IdCard className="w-4 h-4 text-amber-300" />
                <span>4.1 ทะเบียนสมาชิกห้องสมุด & สิทธิ์การยืม (5 ประเภทสมาชิก)</span>
              </button>

              <button
                type="button"
                onClick={() => setMembershipInnerTab('EXTERNAL_APPROVAL')}
                className={`px-4 py-2.5 rounded-xl text-xs font-extrabold flex items-center gap-2 transition cursor-pointer ${
                  membershipInnerTab === 'EXTERNAL_APPROVAL'
                    ? 'bg-[#8B1E1E] text-white shadow-xs'
                    : 'bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100'
                }`}
              >
                <ShieldCheck className="w-4 h-4 text-amber-300" />
                <span>4.2 อนุมัติสมาชิกบุคคลภายนอก (กำหนดวงเงินมัดจำ/สิทธิ์ยืม & ออกบาร์โค้ดบัตร)</span>
                <span className="px-2 py-0.5 rounded-md bg-amber-300 text-slate-950 text-[10px] font-mono font-extrabold">
                  รออนุมัติ {summaryStats.pendingExternalCount} รายการ
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => setActiveSubTab('EXTERNAL_MEMBER_REGISTER')}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5 text-amber-600" />
              <span>เปิดฟอร์มสมัครออนไลน์ (บุคคลภายนอก)</span>
            </button>
          </div>

          {/* 4.2 SUB-TAB: อนุมัติสมาชิกบุคคลภายนอก (External Member Approval Console) */}
          {membershipInnerTab === 'EXTERNAL_APPROVAL' && (
            <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <div className="text-xs font-bold text-[#8B1E1E] uppercase tracking-wider">
                    SLiMS Librarian External Membership Approval
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-900">
                    อนุมัติสมาชิกบุคคลภายนอก • กำหนดวงเงินมัดจำ • กำหนดสิทธิ์จำนวนเล่มที่ยืมได้ • ออกรหัสบาร์โค้ดบัตรสมาชิก
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ตรวจสอบคำขอลงทะเบียนออนไลน์จากบุคคลภายนอก กำหนดวงเงินประกันหนังสือและโควตาการยืม พร้อมออกบัตรสมาชิกบาร์โค้ดทันที
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="px-3 py-1.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-extrabold">
                    คำขอทั้งหมด {(libraryState.external_member_requests || INITIAL_EXTERNAL_MEMBER_REQUESTS).length} รายการ
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                {(
                  libraryState.external_member_requests || INITIAL_EXTERNAL_MEMBER_REQUESTS
                ).map((req) => (
                  <div
                    key={req.id}
                    className={`rounded-2xl border p-5 space-y-4 transition ${
                      req.status === 'PENDING'
                        ? 'border-amber-300 bg-amber-50/40'
                        : req.status === 'APPROVED'
                        ? 'border-emerald-200 bg-emerald-50/30'
                        : 'border-rose-200 bg-rose-50/30'
                    }`}
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-slate-200/80 pb-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-base font-extrabold text-slate-900">
                            {req.full_name}
                          </span>
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#0F2C59] text-amber-300 text-[11px] font-bold">
                            {req.applicant_category}
                          </span>
                          {req.status === 'PENDING' && (
                            <span className="px-2.5 py-0.5 rounded-lg bg-amber-400 text-slate-950 text-[11px] font-extrabold">
                              รอตรวจสอบและอนุมัติ
                            </span>
                          )}
                          {req.status === 'APPROVED' && (
                            <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold">
                              อนุมัติแล้ว • ออกบัตร {req.assigned_member_barcode}
                            </span>
                          )}
                          {req.status === 'REJECTED' && (
                            <span className="px-2.5 py-0.5 rounded-lg bg-rose-600 text-white text-[11px] font-extrabold">
                              ไม่อนุมัติคำขอ
                            </span>
                          )}
                        </div>

                        <div className="text-xs text-slate-700 flex items-center gap-4 flex-wrap">
                          <span>
                            เลขบัตรประชาชน: <strong className="font-mono">{req.citizen_id}</strong>
                          </span>
                          <span>
                            โทรศัพท์: <strong className="font-mono">{req.phone}</strong>
                          </span>
                          <span>อีเมล: {req.email}</span>
                          <span>วันที่ยื่นคำขอ: {formatThaiDateShort(req.request_date)}</span>
                        </div>
                        <div className="text-xs text-slate-600">
                          หน่วยงาน/อาชีพ: <strong className="text-slate-900">{req.occupation_org}</strong> • ที่อยู่: {req.address} • หมวดสาขาที่สนใจ: <strong className="text-[#8B1E1E]">{req.interested_major_name}</strong>
                        </div>
                      </div>

                      {/* Visual Barcode Preview for Member Card */}
                      <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex items-center gap-3 shrink-0 self-start">
                        <VisualBarcodeBars
                          code={req.assigned_member_barcode || 'EXT-69-0001'}
                          heightClass="h-8"
                        />
                      </div>
                    </div>

                    {/* Librarian Editable Controls: Deposit, Max Books, Loan Days, Barcode ID, and Approve Action */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-3 items-end">
                      <div className="xl:col-span-3 space-y-1">
                        <label className="block text-[11px] font-extrabold text-slate-700">
                          1) กำหนดวงเงินมัดจำประกันหนังสือ (บาท)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step={100}
                          value={req.deposit_amount_baht}
                          onChange={(e) =>
                            handleUpdateExternalRequestField(
                              req.id,
                              'deposit_amount_baht',
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs font-extrabold text-[#0F2C59]"
                        />
                      </div>

                      <div className="xl:col-span-2 space-y-1">
                        <label className="block text-[11px] font-extrabold text-slate-700">
                          2) สิทธิ์จำนวนเล่มที่ยืมได้
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={20}
                          value={req.approved_max_books}
                          onChange={(e) =>
                            handleUpdateExternalRequestField(
                              req.id,
                              'approved_max_books',
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs font-extrabold text-emerald-800"
                        />
                      </div>

                      <div className="xl:col-span-2 space-y-1">
                        <label className="block text-[11px] font-extrabold text-slate-700">
                          3) จำนวนวันที่ยืมได้ (วัน)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={60}
                          value={req.approved_loan_days}
                          onChange={(e) =>
                            handleUpdateExternalRequestField(
                              req.id,
                              'approved_loan_days',
                              Number(e.target.value)
                            )
                          }
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs font-extrabold text-[#8B1E1E]"
                        />
                      </div>

                      <div className="xl:col-span-3 space-y-1">
                        <label className="block text-[11px] font-extrabold text-slate-700">
                          4) รหัสบาร์โค้ดบัตรสมาชิกบุคคลภายนอก
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={req.assigned_member_barcode}
                            onChange={(e) =>
                              handleUpdateExternalRequestField(
                                req.id,
                                'assigned_member_barcode',
                                e.target.value.toUpperCase()
                              )
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white font-mono text-xs font-extrabold text-[#0F2C59]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateExternalRequestField(
                                req.id,
                                'assigned_member_barcode',
                                `EXT-69-${Math.floor(1000 + Math.random() * 9000)}`
                              )
                            }
                            title="สร้างรหัสบาร์โค้ดบัตรใหม่"
                            className="p-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] cursor-pointer"
                          >
                            <Wand2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="xl:col-span-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleApproveExternalMemberRequest(req)}
                          className="flex-1 py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{req.status === 'APPROVED' ? 'ออกบัตร/อัปเดตสิทธิ์' : 'อนุมัติ & ออกบัตร'}</span>
                        </button>

                        {req.status !== 'REJECTED' && (
                          <button
                            type="button"
                            onClick={() => handleRejectExternalMemberRequest(req.id)}
                            title="ไม่อนุมัติคำขอ"
                            className="p-2.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-700 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4.1 Member Type Borrowing Privilege Matrix & Directory */}
          {membershipInnerTab === 'DIRECTORY_PRIVILEGES' && (
            <>
              <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                  <div>
                    <div className="text-xs font-bold text-[#8B1E1E] uppercase tracking-wider">
                      แท็บที่ 4 • SLiMS Member Type & Privilege Rules
                    </div>
                    <h2 className="text-lg font-extrabold text-slate-900">
                      จัดการสิทธิ์การยืมแยกตามประเภทสมาชิก (กำหนดจำนวนเล่ม และจำนวนวันที่ยืมได้)
                    </h2>
                  </div>

                  <button
                    type="button"
                    disabled={isSaving}
                    onClick={handleSavePrivilegeRules}
                    className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center gap-2 shadow-xs cursor-pointer self-start sm:self-center"
                  >
                    <Settings2 className="w-4 h-4 text-amber-300" />
                    <span>บันทึกการตั้งค่าสิทธิ์การยืมทั้งหมด</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
                  {(libraryState.privilege_rules || INITIAL_PRIVILEGE_RULES).map((rule) => (
                    <div
                      key={rule.category_code}
                      className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 flex flex-col justify-between space-y-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold ${rule.badge_color}`}
                          >
                            {rule.category_name_th}
                          </span>
                          <span className="text-xs font-mono font-extrabold text-slate-700">
                            {rule.total_members_count} คน
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">
                          {rule.target_group_desc}
                        </p>
                      </div>

                      <div className="space-y-2 pt-2 border-t border-slate-200/80 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-700">จำนวนเล่มที่ยืมได้สูงสุด:</span>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={1}
                              max={30}
                              value={rule.max_loan_books}
                              onChange={(e) =>
                                handleUpdatePrivilegeRule(
                                  rule.category_code,
                                  'max_loan_books',
                                  Number(e.target.value)
                                )
                              }
                              className="w-14 px-2 py-1 rounded-lg border border-slate-300 bg-white text-center font-mono font-extrabold text-[#0F2C59]"
                            />
                            <span className="text-slate-600 font-semibold">เล่ม</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-700">จำนวนวันที่ยืมได้ต่อครั้ง:</span>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={1}
                              max={90}
                              value={rule.loan_days_limit}
                              onChange={(e) =>
                                handleUpdatePrivilegeRule(
                                  rule.category_code,
                                  'loan_days_limit',
                                  Number(e.target.value)
                                )
                              }
                              className="w-14 px-2 py-1 rounded-lg border border-slate-300 bg-white text-center font-mono font-extrabold text-[#8B1E1E]"
                            />
                            <span className="text-slate-600 font-semibold">วัน</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-700">สิทธิ์ยืมต่อ (Renew):</span>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={10}
                              value={rule.max_renew_times}
                              onChange={(e) =>
                                handleUpdatePrivilegeRule(
                                  rule.category_code,
                                  'max_renew_times',
                                  Number(e.target.value)
                                )
                              }
                              className="w-14 px-2 py-1 rounded-lg border border-slate-300 bg-white text-center font-mono font-bold text-slate-800"
                            />
                            <span className="text-slate-600 font-semibold">ครั้ง</span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-700">ค่าปรับเกินกำหนด:</span>
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              min={0}
                              max={100}
                              value={rule.fine_per_day_baht}
                              onChange={(e) =>
                                handleUpdatePrivilegeRule(
                                  rule.category_code,
                                  'fine_per_day_baht',
                                  Number(e.target.value)
                                )
                              }
                              className="w-14 px-2 py-1 rounded-lg border border-slate-300 bg-white text-center font-mono font-bold text-rose-700"
                            />
                            <span className="text-slate-600 font-semibold">฿/วัน</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Member Directory + Add New Member + Print Digital Library Card */}
              <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-extrabold text-slate-900">
                      ทะเบียนรายชื่อสมาชิกห้องสมุด & พิมพ์บัตรสมาชิกห้องสมุดดิจิทัล
                    </h3>
                    <p className="text-xs text-slate-500">
                      รองรับผู้บริหาร/ครู, บุคลากรสายสนับสนุน 5 กลุ่มงาน, นักศึกษา ปวช. (272 คน), ปวส. (146 คน) และสมาชิกบุคคลภายนอก
                    </p>
                  </div>

                  {/* Quick Add Member Form */}
                  <form
                    onSubmit={handleAddCustomMember}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <input
                      type="text"
                      required
                      value={newMemberForm.member_id}
                      onChange={(e) =>
                        setNewMemberForm((prev) => ({ ...prev, member_id: e.target.value }))
                      }
                      placeholder="รหัสสมาชิกใหม่..."
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold text-slate-900 w-36"
                    />
                    <input
                      type="text"
                      required
                      value={newMemberForm.full_name}
                      onChange={(e) =>
                        setNewMemberForm((prev) => ({ ...prev, full_name: e.target.value }))
                      }
                      placeholder="ชื่อ-นามสกุลสมาชิก..."
                      className="px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-900 w-44"
                    />
                    <select
                      value={newMemberForm.member_type}
                      onChange={(e) =>
                        setNewMemberForm((prev) => ({
                          ...prev,
                          member_type: e.target.value as SlimsMemberCategoryCode
                        }))
                      }
                      className="px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800"
                    >
                      <option value="EXECUTIVE_TEACHER">ผู้บริหาร/ครู</option>
                      <option value="SUPPORT_STAFF">บุคลากรสายสนับสนุน</option>
                      <option value="STUDENT_VOC">นักศึกษา ปวช.</option>
                      <option value="STUDENT_HVOC">นักศึกษา ปวส.</option>
                      <option value="EXTERNAL_PUBLIC">สมาชิกบุคคลภายนอก</option>
                    </select>
                    <button
                      type="submit"
                      className="px-3.5 py-2 rounded-xl bg-[#8B1E1E] hover:bg-[#701616] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-amber-300" />
                      <span>เพิ่มสมาชิก</span>
                    </button>
                  </form>
                </div>

                {/* Search & Category Filter */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(
                      [
                        { id: 'ALL', label: 'ทั้งหมด' },
                        { id: 'EXECUTIVE_TEACHER', label: 'ผู้บริหาร/ครู' },
                        { id: 'SUPPORT_STAFF', label: 'บุคลากรสายสนับสนุน' },
                        { id: 'STUDENT_VOC', label: 'นักศึกษา ปวช.' },
                        { id: 'STUDENT_HVOC', label: 'นักศึกษา ปวส.' },
                        { id: 'EXTERNAL_PUBLIC', label: 'สมาชิกบุคคลภายนอก' }
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setMemberTypeFilter(tab.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                          memberTypeFilter === tab.id
                            ? 'bg-[#0F2C59] text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="relative sm:w-72">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={memberSearchQuery}
                      onChange={(e) => setMemberSearchQuery(e.target.value)}
                      placeholder="ค้นหารหัสสมาชิก หรือชื่อ-นามสกุล..."
                      className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                    />
                  </div>
                </div>

                {/* Member Cards Grid with Print Digital Library Card Button */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {filteredDirectoryMembers.map((member) => (
                    <div
                      key={member.member_id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 hover:bg-white transition flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-md bg-[#0F2C59] text-amber-300 font-mono text-[11px] font-extrabold">
                            {member.member_id}
                          </span>
                          <span className="text-[11px] font-bold text-emerald-700">
                            ยืมได้ {member.max_loan_limit} เล่ม • {member.loan_days_limit} วัน
                          </span>
                        </div>
                        <div className="text-sm font-extrabold text-slate-900">
                          {member.full_name}
                        </div>
                        <div className="text-xs font-semibold text-slate-600">
                          ประเภท: <span className="text-slate-900">{member.level_label}</span>
                        </div>
                        <div className="text-[11px] font-bold text-[#8B1E1E]">
                          สังกัด/สาขา: {member.major_name}
                        </div>
                      </div>

                      <div className="pt-2.5 border-t border-slate-200/80 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setDigitalCardMember(member)}
                          className="flex-1 py-2 px-3 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer"
                        >
                          <IdCard className="w-3.5 h-3.5 text-amber-300" />
                          <span>พิมพ์บัตรสมาชิกห้องสมุดดิจิทัล</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setMemberScanInput(member.member_id);
                            setActiveSubTab('CIRCULATION_DESK');
                          }}
                          className="py-2 px-2.5 rounded-xl bg-slate-200/80 hover:bg-slate-300 text-slate-800 text-xs font-bold cursor-pointer"
                        >
                          ยืม-คืน
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      )}

      {/* =====================================================================
          SUB-MODULE 5: งานวารสาร ตรวจนับสต็อก และรายงานสถิติ (Serial Control, Stock Take & Reporting)
         ===================================================================== */}
      {activeSubTab === 'SERIAL_STOCKTAKE_REPORTS' && (
        <section className="space-y-6">
          {/* Top Grid: 5.1 Monthly Serial Control + 5.2 Annual Barcode Stock Take */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* 5.1 ระบบลงรับวารสาร/นิตยสารรายเดือน (Serial Control) */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#0F2C59] text-amber-300 flex items-center justify-center shrink-0">
                    <Newspaper className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-[#8B1E1E] uppercase">
                      SLiMS Serial Control (Kardex)
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      ระบบลงรับวารสารและนิตยสารรายเดือน
                    </h3>
                  </div>
                </div>
              </div>

              {/* Add Serial Form */}
              <form onSubmit={handleAddNewSerial} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  required
                  value={newSerialForm.title}
                  onChange={(e) =>
                    setNewSerialForm((prev) => ({ ...prev, title: e.target.value }))
                  }
                  placeholder="ชื่อวารสาร/นิตยสารรายเดือนใหม่..."
                  className="sm:col-span-6 px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                />
                <select
                  value={newSerialForm.major_code}
                  onChange={(e) =>
                    setNewSerialForm((prev) => ({ ...prev, major_code: e.target.value }))
                  }
                  className="sm:col-span-3 px-2.5 py-2 rounded-xl border border-slate-300 text-xs font-bold text-slate-800"
                >
                  {TRCT_10_MAJORS.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.name}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="sm:col-span-3 px-3 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-300" />
                  <span>เพิ่มวารสาร</span>
                </button>
              </form>

              <div className="space-y-2.5">
                {(libraryState.serials || INITIAL_SERIAL_SUBSCRIPTIONS).map((ser) => (
                  <div
                    key={ser.id}
                    className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-[11px] font-extrabold text-[#0F2C59]">
                          {ser.issn}
                        </span>
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                          ลงรับสะสม {ser.received_issues_count} ฉบับ
                        </span>
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold text-slate-900">
                        {ser.title}
                      </div>
                      <div className="text-[11px] text-slate-600">
                        {ser.latest_issue_label} • ล่าสุด {formatThaiDateShort(ser.last_received_date)}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCheckInMonthlySerial(ser.id)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>ลงรับฉบับเดือนนี้</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* 5.2 ระบบตรวจนับหนังสือประจำปีด้วยการยิงบาร์โค้ด (Annual Stock Take) */}
            <div className="lg:col-span-6 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-2xl bg-[#8B1E1E] text-amber-300 flex items-center justify-center shrink-0">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[11px] font-bold text-[#8B1E1E] uppercase">
                      Annual Stock Take • Barcode Audit
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      ระบบตรวจนับหนังสือประจำปีด้วยการยิงบาร์โค้ด
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleScanAllRemainingStockTake}
                  className="px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-extrabold cursor-pointer"
                >
                  สแกนครบทุกเล่มอัตโนมัติ
                </button>
              </div>

              {/* Barcode Scanner Form */}
              <form onSubmit={handleScanStockTakeBarcode} className="flex items-center gap-2">
                <div className="relative flex-1">
                  <Barcode className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={stockTakeBarcodeInput}
                    onChange={(e) => setStockTakeBarcodeInput(e.target.value)}
                    placeholder="ยิงบาร์โค้ดหนังสือ เช่น TRCT-BK-629.2-001..."
                    className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 font-mono text-xs font-extrabold text-slate-900"
                  />
                </div>
                <select
                  value={stockTakeBarcodeInput}
                  onChange={(e) => {
                    if (e.target.value) setStockTakeBarcodeInput(e.target.value);
                  }}
                  className="px-2.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs font-bold text-slate-700 max-w-[160px]"
                >
                  {libraryState.catalog.map((c) => (
                    <option key={c.id} value={c.item_code}>
                      {c.item_code}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-[#8B1E1E] hover:bg-[#701616] text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Barcode className="w-3.5 h-3.5 text-amber-300" />
                  <span>ยิงบาร์โค้ดตรวจนับ</span>
                </button>
              </form>

              {/* Stock Take Progress Summary */}
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500 font-bold">หนังสือในคลังทั้งหมด</div>
                  <div className="text-base font-extrabold font-mono text-slate-900">
                    {libraryState.catalog.length} เล่ม
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[11px] text-emerald-700 font-bold">ยิงบาร์โค้ดตรวจนับแล้ว</div>
                  <div className="text-base font-extrabold font-mono text-emerald-900">
                    {(libraryState.stock_take_records || []).length} เล่ม
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200">
                  <div className="text-[11px] text-amber-800 font-bold">รอตรวจนับ</div>
                  <div className="text-base font-extrabold font-mono text-amber-900">
                    {Math.max(
                      0,
                      libraryState.catalog.length -
                        (libraryState.stock_take_records || []).length
                    )}{' '}
                    เล่ม
                  </div>
                </div>
              </div>

              {/* Scanned Audit List */}
              <div className="max-h-52 overflow-y-auto space-y-2 pr-1">
                {(libraryState.stock_take_records || []).map((rec) => (
                  <div
                    key={rec.item_code}
                    className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-extrabold text-[#0F2C59]">
                        {rec.item_code} • DDC: {rec.ddc_call_no}
                      </div>
                      <div className="font-bold text-slate-900 truncate">{rec.book_title}</div>
                      <div className="text-[11px] text-slate-500">
                        ผู้ตรวจนับ: {rec.scanned_by} • {formatThaiDateShort(rec.scanned_at)}
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-extrabold shrink-0">
                      {rec.shelf_status === 'FOUND_ON_SHELF' ? 'พบบนชั้นวาง' : 'ยืนยัน (กำลังถูกยืม)'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 5.3 หน้าแดชบอร์ดรายงานสถิติห้องสมุด + ปุ่มส่งออกไฟล์รายงานเป็น Excel (.csv) */}
          <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <div className="text-xs font-bold text-[#8B1E1E] uppercase tracking-wider">
                  Executive Library Analytics & CSV Exporter
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  แดชบอร์ดรายงานสถิติห้องสมุด (ยอดยืม-คืนรายสาขาวิชา • 10 อันดับหนังสือยอดนิยม • รายงานหนังสือค้างส่ง)
                </h3>
              </div>

              <button
                type="button"
                onClick={handleExportLibraryReportCsv}
                className="px-4 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer self-start sm:self-center"
              >
                <Download className="w-4 h-4 text-amber-300" />
                <span>ส่งออกไฟล์รายงานเป็น Excel (.csv)</span>
              </button>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Sub-Report 1: ยอดการยืม-คืนรายสาขาวิชา (10 สาขาวิชา) */}
              <div className="xl:col-span-6 space-y-3">
                <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-[#0F2C59]" />
                  <span>1) ยอดการยืม-คืนแยกตามสาขาวิชา (ครบทั้ง 10 สาขาวิชา)</span>
                </h4>

                <div className="space-y-2">
                  {majorBorrowStats.map((stat) => {
                    const widthPct = Math.min(100, Math.max(15, stat.total_borrow_count * 2));
                    return (
                      <div
                        key={stat.major_code}
                        className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-extrabold text-slate-900">{stat.major_name}</span>
                          <span className="font-mono font-extrabold text-[#0F2C59]">
                            ยืมสะสม {stat.total_borrow_count} ครั้ง (กำลังยืม {stat.currently_borrowed} เล่ม)
                          </span>
                        </div>
                        <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#0F2C59] to-[#8B1E1E]"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Sub-Report 2: 10 อันดับหนังสือยอดนิยม (Top 10 Popular Books) */}
              <div className="xl:col-span-6 space-y-3">
                <h4 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-600" />
                  <span>2) 10 อันดับหนังสือและสื่อยอดนิยม (Top 10 Most Borrowed Books)</span>
                </h4>

                <div className="space-y-2">
                  {top10PopularBooks.map((book, idx) => (
                    <div
                      key={book.id}
                      className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg font-mono font-extrabold flex items-center justify-center shrink-0 ${
                            idx < 3
                              ? 'bg-amber-400 text-[#0F2C59]'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="font-extrabold text-slate-900 truncate">
                            {book.title}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {book.item_code} • {book.major_name}
                          </div>
                        </div>
                      </div>

                      <span className="px-2.5 py-1 rounded-lg bg-sky-100 text-[#0F2C59] font-mono font-extrabold shrink-0">
                        {book.total_borrow_count || 10} ครั้ง
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Sub-Report 3: รายงานหนังสือค้างส่งเกินกำหนด (Overdue Loans Report) */}
            <div className="pt-4 border-t border-slate-100 space-y-3">
              <h4 className="text-sm font-extrabold text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600" />
                <span>3) รายงานหนังสือค้างส่งเกินกำหนดและค่าปรับสะสม ({overdueLoansList.length} รายการ)</span>
              </h4>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-rose-200 bg-rose-50/70 text-[11px] font-extrabold text-rose-900 uppercase">
                      <th className="py-2.5 px-3">รหัสบาร์โค้ด</th>
                      <th className="py-2.5 px-3">ชื่อเรื่อง</th>
                      <th className="py-2.5 px-3">ผู้ยืม (รหัสสมาชิก)</th>
                      <th className="py-2.5 px-3">วันกำหนดส่งคืน</th>
                      <th className="py-2.5 px-3">จำนวนวันค้างส่ง</th>
                      <th className="py-2.5 px-3 text-right">ค่าปรับอัตโนมัติ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {overdueLoansList.map((item) => (
                      <tr key={item.id} className="hover:bg-rose-50/40">
                        <td className="py-2.5 px-3 font-mono font-extrabold text-[#0F2C59]">
                          {item.item_code}
                        </td>
                        <td className="py-2.5 px-3 font-bold text-slate-900">
                          {item.book_title}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">
                          {item.member_name} ({item.member_id})
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-rose-700">
                          {formatThaiDateShort(item.due_date)}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-extrabold text-rose-800">
                          เกินกำหนด {item.overdue_days} วัน
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-extrabold text-rose-700">
                          {item.calculated_fine} บาท
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </section>
      )}
        </>
      )}

      {/* =====================================================================
          Modal: พิมพ์สันหนังสือ (Spine Label) และป้ายบาร์โค้ดอัตโนมัติ
         ===================================================================== */}
      {spinePrintModalItems && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-3xl w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4 print:hidden">
              <div>
                <div className="text-xs font-bold text-[#8B1E1E] uppercase">
                  SLiMS Spine Label & Barcode Sheet
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  พิมพ์สันหนังสือ (Spine Label) และป้ายบาร์โค้ดติดหนังสือ ({spinePrintModalItems.length} รายการ)
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-amber-300" />
                  <span>สั่งพิมพ์สติกเกอร์ (Print)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSpinePrintModalItems(null)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {spinePrintModalItems.map((item) => (
                <div
                  key={item.id}
                  className="border-2 border-dashed border-slate-400 rounded-2xl p-3.5 bg-white flex items-stretch gap-3"
                >
                  {/* Spine Label */}
                  <div className="w-28 shrink-0 border-r-2 border-dashed border-slate-300 pr-3 flex flex-col items-center justify-center text-center">
                    <div className="text-[10px] font-extrabold text-[#0F2C59] border-b border-slate-200 w-full pb-1">
                      วทอ.ตากสินระยอง
                    </div>
                    <div className="font-mono text-xs font-extrabold text-slate-950 mt-1.5">
                      {item.ddc_call_no.split(' ')[0] || item.ddc_call_no}
                    </div>
                    <div className="font-mono text-xs font-extrabold text-[#8B1E1E]">
                      {item.ddc_call_no.split(' ')[1] || ''}
                    </div>
                    <div className="font-mono text-[10px] font-bold text-slate-600 mt-0.5">
                      พ.ศ. {item.publish_year}
                    </div>
                  </div>

                  {/* Barcode Sticker */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between items-center text-center">
                    <div className="text-[11px] font-extrabold text-slate-900 line-clamp-1 w-full">
                      {item.title}
                    </div>
                    <div className="my-1">
                      <VisualBarcodeBars code={item.item_code} heightClass="h-9" />
                    </div>
                    <div className="text-[10px] font-bold text-slate-500">
                      {item.major_name}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          Modal: พิมพ์บัตรสมาชิกห้องสมุดดิจิทัล (Digital Smart Library Card)
         ===================================================================== */}
      {digitalCardMember && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3 print:hidden">
              <div>
                <div className="text-xs font-bold text-[#8B1E1E] uppercase">
                  TRCT Smart Library Digital ID Card
                </div>
                <h3 className="text-base font-extrabold text-slate-900">
                  บัตรสมาชิกห้องสมุดดิจิทัล (SLiMS Member Pass)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDigitalCardMember(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Digital Library Card Graphic */}
            <div className="rounded-2xl overflow-hidden border-2 border-[#0F2C59] shadow-lg bg-gradient-to-br from-[#0F2C59] via-[#173A73] to-[#8B1E1E] text-white p-5 space-y-4">
              <div className="flex items-center justify-between gap-3 border-b border-white/20 pb-3">
                <div className="flex items-center gap-2.5">
                  <img
                    src={COLLEGE_LOGO_SRC}
                    data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                    onError={handleCollegeLogoError}
                    alt="โลโก้วิทยาลัยฯ"
                    className="w-10 h-10 rounded-full bg-white p-0.5 object-cover border border-amber-300"
                  />
                  <div>
                    <div className="text-[10px] font-bold text-amber-300 uppercase">
                      บัตรสมาชิกห้องสมุดอัจฉริยะ (TRCT Smart Library)
                    </div>
                    <div className="text-xs font-extrabold">
                      วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                    </div>
                  </div>
                </div>
                <QrCode className="w-8 h-8 text-amber-300 shrink-0" />
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] text-amber-200 font-bold">
                  รหัสประจำตัวสมาชิก: <span className="font-mono text-white">{digitalCardMember.member_id}</span>
                </div>
                <div className="text-lg font-extrabold tracking-tight">
                  {digitalCardMember.full_name}
                </div>
                <div className="text-xs text-sky-200 font-semibold">
                  ประเภทสมาชิก: {digitalCardMember.level_label}
                </div>
                <div className="text-xs text-amber-300 font-bold">
                  สังกัด/สาขาวิชา: {digitalCardMember.major_name}
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white text-slate-900 flex flex-col items-center">
                <VisualBarcodeBars code={digitalCardMember.member_id} heightClass="h-8" />
                <div className="text-[10px] font-bold text-slate-600 mt-1">
                  สิทธิ์การยืมสูงสุด {digitalCardMember.max_loan_limit} เล่ม • กำหนดส่งคืนภายใน {digitalCardMember.loan_days_limit} วัน
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-amber-300" />
                <span>สั่งพิมพ์บัตรสมาชิกดิจิทัล</span>
              </button>
              <button
                type="button"
                onClick={() => setDigitalCardMember(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
