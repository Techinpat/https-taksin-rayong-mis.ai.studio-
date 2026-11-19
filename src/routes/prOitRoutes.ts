/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: ประชาสัมพันธ์และศูนย์ข้อมูลข่าวสาร (OIT / พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540)
 * 1. ระบบลงประกาศประชาสัมพันธ์ (News & Announcements) — รองรับรูปภาพ, แนบไฟล์ PDF, ปักหมุดขึ้นหน้าแรก
 * 2. ศูนย์ข้อมูลข่าวสารตาม พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540 (มาตรา 7 และ มาตรา 9) — 5 หมวดหมู่หลัก
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface PrOitRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

export type NewsCategory = 'ADMISSION' | 'ACTIVITY' | 'ORDER' | 'GENERAL';

export interface PrNewsAnnouncement {
  id: string;
  news_code: string;
  category: NewsCategory;
  category_label: string;
  title: string;
  summary: string;
  content: string;
  doc_ref_no?: string | null;
  is_pinned: boolean;
  cover_image_url?: string | null;
  pdf_file_name?: string | null;
  pdf_data_url?: string | null;
  pdf_size_label?: string | null;
  author_id: string;
  author_name: string;
  department_name: string;
  view_count: number;
  download_count: number;
  published_at: string;
  updated_at: string;
}

export type OitCategory =
  | 'ORG_STRUCTURE'
  | 'PLAN_BUDGET'
  | 'PROCUREMENT_EGP'
  | 'RULES_REGULATIONS'
  | 'PERFORMANCE_REPORT';

export type OitLegalSection = 'SECTION_7' | 'SECTION_9';

export interface OitDisclosureItem {
  id: string;
  oit_code: string;
  legal_section: OitLegalSection;
  legal_section_label: string;
  category: OitCategory;
  category_label: string;
  title: string;
  document_no: string;
  fiscal_year: string;
  summary: string;
  responsible_unit: string;
  external_url?: string | null;
  pdf_file_name: string;
  pdf_data_url?: string | null;
  pdf_size_label: string;
  download_count: number;
  published_at: string;
  updated_at: string;
}

const KEY_PR_NEWS = 'pr_news_announcements_v1';
const KEY_OIT_DISCLOSURES = 'pr_oit_disclosures_v1';

const NEWS_CATEGORY_LABELS: Record<NewsCategory, string> = {
  ADMISSION: 'ประกาศรับสมัครเรียน',
  ACTIVITY: 'ข่าวสารและกิจกรรมวิทยาลัยฯ',
  ORDER: 'คำสั่งและประกาศวิทยาลัยฯ',
  GENERAL: 'ประชาสัมพันธ์ทั่วไป'
};

const OIT_CATEGORY_LABELS: Record<OitCategory, string> = {
  ORG_STRUCTURE: 'โครงสร้างการบริหารงาน',
  PLAN_BUDGET: 'แผนงานและงบประมาณประจำปี',
  PROCUREMENT_EGP: 'ประกาศจัดซื้อจัดจ้าง (E-GP)',
  RULES_REGULATIONS: 'กฎระเบียบและข้อบังคับ',
  PERFORMANCE_REPORT: 'รายงานผลการดำเนินงาน'
};

const OIT_LEGAL_LABELS: Record<OitLegalSection, string> = {
  SECTION_7: 'มาตรา 7 แห่ง พ.ร.บ. ข้อมูลข่าวสารฯ พ.ศ. 2540',
  SECTION_9: 'มาตรา 9 แห่ง พ.ร.บ. ข้อมูลข่าวสารฯ พ.ศ. 2540'
};

const DEFAULT_PR_NEWS: PrNewsAnnouncement[] = [
  {
    id: 'news-01',
    news_code: 'PR-2569-001',
    category: 'ADMISSION',
    category_label: NEWS_CATEGORY_LABELS.ADMISSION,
    title: 'ประกาศรับสมัครนักเรียน นักศึกษาใหม่ ระดับ ปวช. และ ปวส. ประจำปีการศึกษา 2569 (รอบทั่วไป)',
    summary:
      'เปิดรับสมัครนักเรียน นักศึกษาใหม่ 10 สาขาวิชาชีพ ทั้งประเภทวิชาอุตสาหกรรม พาณิชยกรรม และเทคโนโลยีสารสนเทศ สมัครได้ตั้งแต่วันนี้เป็นต้นไป ณ งานทะเบียนและรับสมัคร หรือผ่านระบบออนไลน์',
    content:
      'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง เปิดรับสมัครนักเรียน นักศึกษาใหม่ ระดับประกาศนียบัตรวิชาชีพ (ปวช.) และระดับประกาศนียบัตรวิชาชีพชั้นสูง (ปวส.) ประจำปีการศึกษา 2569 ครอบคลุม 10 สาขาวิชาชีพที่สอดคล้องกับอุตสาหกรรมเป้าหมาย EEC ได้แก่ ช่างยนต์ ช่างกลโรงงาน ช่างไฟฟ้ากำลัง ช่างอิเล็กทรอนิกส์ ช่างเชื่อมโลหะ การบัญชี การตลาด คอมพิวเตอร์ธุรกิจ เทคโนโลยีสารสนเทศ และโลจิสติกส์\n\nผู้สมัครสามารถดาวน์โหลดรายละเอียดเกณฑ์การรับสมัคร คุณสมบัติ เอกสารประกอบการสมัคร และปฏิทินสอบคัดเลือกได้จากไฟล์ประกาศแนบท้ายนี้',
    doc_ref_no: 'ประกาศ วอท.ตากสินระยอง ที่ 12/2569',
    is_pinned: true,
    cover_image_url: 'preset:admission',
    pdf_file_name: 'ประกาศรับสมัครนักเรียน_นักศึกษาใหม่_2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '1.4 MB',
    author_id: 'sys-pr',
    author_name: 'งานประชาสัมพันธ์และงานทะเบียน',
    department_name: 'กลุ่มงานวิชาการ',
    view_count: 684,
    download_count: 245,
    published_at: '2026-11-15T08:30:00.000Z',
    updated_at: '2026-11-15T08:30:00.000Z'
  },
  {
    id: 'news-02',
    news_code: 'PR-2569-002',
    category: 'ACTIVITY',
    category_label: NEWS_CATEGORY_LABELS.ACTIVITY,
    title: 'เปิดศูนย์ฝึกทักษะวิศวกรรมและหุ่นยนต์อุตสาหกรรม EEC ยกระดับสมรรถนะผู้เรียนอาชีวศึกษา',
    summary:
      'วิทยาลัยฯ จัดพิธีเปิดห้องปฏิบัติการฝึกทักษะระบบอัตโนมัติ หุ่นยนต์แขนกล และอิเล็กทรอนิกส์อัจฉริยะ รองรับการเรียนการสอนระบบทวิภาคีร่วมกับสถานประกอบการในจังหวัดระยอง',
    content:
      'กลุ่มงานกลยุทธ์และความร่วมมือ ร่วมกับกลุ่มงานวิชาการ เปิดใช้งานห้องปฏิบัติการวิศวกรรมและหุ่นยนต์อุตสาหกรรม EEC เพื่อเป็นศูนย์ฝึกปฏิบัติการจริงสำหรับนักศึกษาระดับ ปวช. และ ปวส. ทุกสาขาวิชาช่างอุตสาหกรรม พร้อมจัดหลักสูตรฝึกอบรมระยะสั้นร่วมกับภาคอุตสาหกรรมในนิคมอุตสาหกรรมมาบตาพุดและปลวกแดง เพื่อพัฒนาทักษะวิชาชีพให้พร้อมสู่ตลาดแรงงานยุคใหม่',
    doc_ref_no: 'ข่าวประชาสัมพันธ์ ที่ 48/2569',
    is_pinned: true,
    cover_image_url: 'preset:workshop',
    pdf_file_name: 'กำหนดการเปิดศูนย์ฝึกทักษะ_EEC_2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '920 KB',
    author_id: 'sys-pr',
    author_name: 'งานประชาสัมพันธ์และสื่อสารองค์กร',
    department_name: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    view_count: 412,
    download_count: 89,
    published_at: '2026-11-12T09:00:00.000Z',
    updated_at: '2026-11-12T09:00:00.000Z'
  },
  {
    id: 'news-03',
    news_code: 'PR-2569-003',
    category: 'ORDER',
    category_label: NEWS_CATEGORY_LABELS.ORDER,
    title: 'คำสั่งวิทยาลัยฯ เรื่อง แต่งตั้งคณะกรรมการดำเนินงานการเปิดเผยข้อมูลสาธารณะ (OIT) และประเมินคุณธรรมความโปร่งใส (ITA) ประจำปีงบประมาณ 2569',
    summary:
      'แต่งตั้งคณะทำงานขับเคลื่อนการเปิดเผยข้อมูลสาธารณะตาม พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540 และเกณฑ์การประเมิน ITA ขององค์การบริหารส่วนจังหวัดระยอง',
    content:
      'เพื่อให้การบริหารราชการของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยองเป็นไปด้วยความโปร่งใส ตรวจสอบได้ และสอดคล้องกับพระราชบัญญัติข้อมูลข่าวสารของราชการ พ.ศ. 2540 จึงแต่งตั้งคณะกรรมการดำเนินงานศูนย์ข้อมูลข่าวสารและการเปิดเผยข้อมูลสาธารณะ (Open Data Integrity and Transparency Assessment : OIT) ประจำปีงบประมาณ พ.ศ. 2569 ให้ปฏิบัติหน้าที่จัดเตรียม ตรวจสอบ และเผยแพร่ข้อมูลตามมาตรา 7 และมาตรา 9 อย่างครบถ้วนและเป็นปัจจุบัน',
    doc_ref_no: 'คำสั่ง วอท.ตากสินระยอง ที่ 104/2569',
    is_pinned: true,
    cover_image_url: 'preset:ceremony',
    pdf_file_name: 'คำสั่งแต่งตั้งคณะกรรมการ_OIT_ITA_2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '680 KB',
    author_id: 'sys-admin',
    author_name: 'กลุ่มงานบริหารทรัพยากร (งานสารบรรณ)',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    view_count: 298,
    download_count: 134,
    published_at: '2026-11-10T10:15:00.000Z',
    updated_at: '2026-11-10T10:15:00.000Z'
  },
  {
    id: 'news-04',
    news_code: 'PR-2569-004',
    category: 'ACTIVITY',
    category_label: NEWS_CATEGORY_LABELS.ACTIVITY,
    title: 'กำหนดการปฐมนิเทศและประชุมผู้ปกครองนักเรียน นักศึกษา ภาคเรียนที่ 2 ปีการศึกษา 2569',
    summary:
      'ขอเชิญผู้ปกครองนักเรียน นักศึกษา เข้าร่วมรับฟังแนวทางการดูแลผู้เรียน ระบบติดตามการเข้าเรียนออนไลน์ และทุนการศึกษา ณ หอประชุมใหญ่ของวิทยาลัยฯ',
    content:
      'กลุ่มงานพัฒนานักเรียน นักศึกษา กำหนดจัดการประชุมผู้ปกครองและปฐมนิเทศแนวทางการดูแลผู้เรียนภาคเรียนที่ 2 ปีการศึกษา 2569 เพื่อชี้แจงระบบ Parent Portal การติดตามเวลาเข้า-ออกสถานศึกษา มาตรการความปลอดภัย การส่งเสริมกิจกรรมองค์การนักวิชาชีพในอนาคตแห่งประเทศไทย (อวท.) และช่องทางติดต่อครูที่ปรึกษา',
    doc_ref_no: 'ประกาศฝ่ายพัฒนากิจการนักเรียนฯ ที่ 27/2569',
    is_pinned: false,
    cover_image_url: 'preset:ceremony',
    pdf_file_name: 'กำหนดการประชุมผู้ปกครอง_ภาคเรียนที่2_2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '540 KB',
    author_id: 'sys-pr',
    author_name: 'งานแนะแนวและงานปกครอง',
    department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    view_count: 215,
    download_count: 67,
    published_at: '2026-11-08T07:45:00.000Z',
    updated_at: '2026-11-08T07:45:00.000Z'
  }
];

const DEFAULT_OIT_DISCLOSURES: OitDisclosureItem[] = [
  {
    id: 'oit-01',
    oit_code: 'O1',
    legal_section: 'SECTION_7',
    legal_section_label: OIT_LEGAL_LABELS.SECTION_7,
    category: 'ORG_STRUCTURE',
    category_label: OIT_CATEGORY_LABELS.ORG_STRUCTURE,
    title: 'โครงสร้างการแบ่งส่วนราชการและผังการบริหารงาน 5 กลุ่มงาน วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    document_no: 'อจ.รย. 01/2569',
    fiscal_year: '2569',
    summary:
      'แสดงแผนผังโครงสร้างองค์กร อำนาจหน้าที่ความรับผิดชอบของผู้บริหารสถานศึกษา และกลุ่มงานทั้ง 5 กลุ่มงานตามระเบียบองค์การบริหารส่วนจังหวัดระยอง',
    responsible_unit: 'กลุ่มงานบริหารทรัพยากร',
    external_url: null,
    pdf_file_name: 'O1_โครงสร้างการบริหารงาน_วอท_ตากสินระยอง_2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '1.1 MB',
    download_count: 184,
    published_at: '2026-10-15T08:00:00.000Z',
    updated_at: '2026-10-15T08:00:00.000Z'
  },
  {
    id: 'oit-02',
    oit_code: 'O2',
    legal_section: 'SECTION_7',
    legal_section_label: OIT_LEGAL_LABELS.SECTION_7,
    category: 'ORG_STRUCTURE',
    category_label: OIT_CATEGORY_LABELS.ORG_STRUCTURE,
    title: 'ทำเนียบผู้บริหารสถานศึกษา ข้อมูลการติดต่อ และช่องทางรับฟังความคิดเห็นสาธารณะ',
    document_no: 'อจ.รย. 02/2569',
    fiscal_year: '2569',
    summary:
      'รายนามผู้อำนวยการ รองผู้อำนวยการ หัวหน้ากลุ่มงาน ที่อยู่สถานศึกษา หมายเลขโทรศัพท์กลาง และช่องทาง LINE OA ติดต่อราชการ',
    responsible_unit: 'กลุ่มงานบริหารทรัพยากร',
    external_url: null,
    pdf_file_name: 'O2_ทำเนียบผู้บริหารและข้อมูลการติดต่อ_2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '860 KB',
    download_count: 142,
    published_at: '2026-10-18T08:00:00.000Z',
    updated_at: '2026-10-18T08:00:00.000Z'
  },
  {
    id: 'oit-03',
    oit_code: 'O14',
    legal_section: 'SECTION_9',
    legal_section_label: OIT_LEGAL_LABELS.SECTION_9,
    category: 'PLAN_BUDGET',
    category_label: OIT_CATEGORY_LABELS.PLAN_BUDGET,
    title: 'แผนปฏิบัติการประจำปีงบประมาณ พ.ศ. 2569 และแผนพัฒนาการศึกษา 5 ปี (พ.ศ. 2566–2570)',
    document_no: 'ผง. 14/2569',
    fiscal_year: '2569',
    summary:
      'รายละเอียดโครงการ งบประมาณที่ได้รับจัดสรร เป้าหมายผลผลิต และตัวชี้วัดตามยุทธศาสตร์การพัฒนาอาชีวศึกษา อบจ.ระยอง',
    responsible_unit: 'กลุ่มงานแผนงานและงบประมาณ',
    external_url: null,
    pdf_file_name: 'O14_แผนปฏิบัติการและงบประมาณประจำปี_2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '2.4 MB',
    download_count: 219,
    published_at: '2026-10-20T09:30:00.000Z',
    updated_at: '2026-10-20T09:30:00.000Z'
  },
  {
    id: 'oit-04',
    oit_code: 'O16',
    legal_section: 'SECTION_9',
    legal_section_label: OIT_LEGAL_LABELS.SECTION_9,
    category: 'PLAN_BUDGET',
    category_label: OIT_CATEGORY_LABELS.PLAN_BUDGET,
    title: 'แผนการใช้จ่ายงบประมาณประจำปี พ.ศ. 2569 และรายงานการเบิกจ่ายรายไตรมาส',
    document_no: 'ผง. 16/2569',
    fiscal_year: '2569',
    summary:
      'สรุปวงเงินงบประมาณแยกตามหมวดรายจ่าย งบดำเนินงาน งบลงทุนครุภัณฑ์การศึกษา และผลการเบิกจ่ายเพื่อความโปร่งใส',
    responsible_unit: 'กลุ่มงานแผนงานและงบประมาณ',
    external_url: null,
    pdf_file_name: 'O16_แผนการใช้จ่ายงบประมาณ_2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '1.3 MB',
    download_count: 163,
    published_at: '2026-10-25T10:00:00.000Z',
    updated_at: '2026-10-25T10:00:00.000Z'
  },
  {
    id: 'oit-05',
    oit_code: 'O17',
    legal_section: 'SECTION_9',
    legal_section_label: OIT_LEGAL_LABELS.SECTION_9,
    category: 'PROCUREMENT_EGP',
    category_label: OIT_CATEGORY_LABELS.PROCUREMENT_EGP,
    title: 'แผนการจัดซื้อจัดจ้างประจำปีงบประมาณ พ.ศ. 2569 และประกาศประกวดราคาอิเล็กทรอนิกส์ (e-Bidding)',
    document_no: 'พด. 017/2569',
    fiscal_year: '2569',
    summary:
      'ประกาศแผนการจัดซื้อจัดจ้างครุภัณฑ์ฝึกปฏิบัติการ วัสดุการศึกษา และจ้างเหมาบำรุงรักษาอาคารสถานที่ เชื่อมโยงระบบจัดซื้อจัดจ้างภาครัฐ (e-GP)',
    responsible_unit: 'งานพัสดุ กลุ่มงานบริหารทรัพยากร',
    external_url: 'https://process3.gprocurement.go.th',
    pdf_file_name: 'O17_แผนการจัดซื้อจัดจ้าง_eGP_2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '1.7 MB',
    download_count: 311,
    published_at: '2026-11-02T09:15:00.000Z',
    updated_at: '2026-11-02T09:15:00.000Z'
  },
  {
    id: 'oit-06',
    oit_code: 'O19',
    legal_section: 'SECTION_9',
    legal_section_label: OIT_LEGAL_LABELS.SECTION_9,
    category: 'PROCUREMENT_EGP',
    category_label: OIT_CATEGORY_LABELS.PROCUREMENT_EGP,
    title: 'สรุปผลการจัดซื้อจัดจ้างและการจัดหาพัสดุรายเดือน (แบบ สขร. 1) ประจำเดือนตุลาคม 2569',
    document_no: 'พด. 019/2569',
    fiscal_year: '2569',
    summary:
      'เปิดเผยรายละเอียดงานที่จัดซื้อจัดจ้าง วงเงินงบประมาณ ราคากลาง วิธีซื้อหรือจ้าง รายชื่อผู้เสนอราคา และผู้ได้รับการคัดเลือก',
    responsible_unit: 'งานพัสดุ กลุ่มงานบริหารทรัพยากร',
    external_url: 'https://process3.gprocurement.go.th',
    pdf_file_name: 'O19_สรุปผลการจัดซื้อจัดจ้าง_สขร1_ตค2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '950 KB',
    download_count: 204,
    published_at: '2026-11-05T14:00:00.000Z',
    updated_at: '2026-11-05T14:00:00.000Z'
  },
  {
    id: 'oit-07',
    oit_code: 'O4',
    legal_section: 'SECTION_7',
    legal_section_label: OIT_LEGAL_LABELS.SECTION_7,
    category: 'RULES_REGULATIONS',
    category_label: OIT_CATEGORY_LABELS.RULES_REGULATIONS,
    title: 'ระเบียบวิทยาลัยฯ ว่าด้วยการวัดและประเมินผลการเรียน ข้อบังคับนักเรียน นักศึกษา และคู่มือการให้บริการประชาชน',
    document_no: 'กบ. 04/2569',
    fiscal_year: '2569',
    summary:
      'รวมกฎหมาย กฎระเบียบ ข้อบังคับสถานศึกษา หลักเกณฑ์การขอใบรับรองผลการศึกษา และมาตรฐานระยะเวลาการให้บริการประชาชนตาม พ.ร.บ. อำนวยความสะดวกฯ',
    responsible_unit: 'กลุ่มงานวิชาการและงานนิติการ',
    external_url: null,
    pdf_file_name: 'O4_กฎระเบียบข้อบังคับและคู่มือบริการประชาชน_2569.pdf',
    pdf_data_url: null,
    pdf_size_label: '1.9 MB',
    download_count: 276,
    published_at: '2026-10-22T11:00:00.000Z',
    updated_at: '2026-10-22T11:00:00.000Z'
  },
  {
    id: 'oit-08',
    oit_code: 'O22',
    legal_section: 'SECTION_9',
    legal_section_label: OIT_LEGAL_LABELS.SECTION_9,
    category: 'PERFORMANCE_REPORT',
    category_label: OIT_CATEGORY_LABELS.PERFORMANCE_REPORT,
    title: 'รายงานผลการดำเนินงานประจำปีและรายงานการประเมินตนเองของสถานศึกษา (SAR) ปีการศึกษา 2568',
    document_no: 'รป. 22/2569',
    fiscal_year: '2569',
    summary:
      'สรุปผลสัมฤทธิ์ทางการเรียน ผลประเมินคุณภาพภายนอก สมศ. อัตราการมีงานทำของผู้สำเร็จการศึกษา และรายงานการกำกับติดตามการดำเนินงานตามแผนปฏิบัติการ',
    responsible_unit: 'งานประกันคุณภาพการศึกษา กลุ่มงานแผนงานฯ',
    external_url: null,
    pdf_file_name: 'O22_รายงานผลการดำเนินงานประจำปี_SAR_2568.pdf',
    pdf_data_url: null,
    pdf_size_label: '3.1 MB',
    download_count: 258,
    published_at: '2026-11-01T10:30:00.000Z',
    updated_at: '2026-11-01T10:30:00.000Z'
  }
];

function isStaffPublisher(user: EnrichedUser | null): boolean {
  if (!user) return false;
  if (user.login_mode === 'EXTERNAL_GUEST') return false;
  return !['STUDENT', 'PARENT'].includes(user.role_code);
}

async function getNewsList(): Promise<PrNewsAnnouncement[]> {
  const stored = await dbGetSetting<PrNewsAnnouncement[] | null>(KEY_PR_NEWS, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_PR_NEWS, DEFAULT_PR_NEWS);
  return DEFAULT_PR_NEWS;
}

async function getOitDisclosures(): Promise<OitDisclosureItem[]> {
  const stored = await dbGetSetting<OitDisclosureItem[] | null>(KEY_OIT_DISCLOSURES, null);
  if (Array.isArray(stored) && stored.length > 0) return stored;
  await dbSetSetting(KEY_OIT_DISCLOSURES, DEFAULT_OIT_DISCLOSURES);
  return DEFAULT_OIT_DISCLOSURES;
}

function sortNews(items: PrNewsAnnouncement[]): PrNewsAnnouncement[] {
  return [...items].sort((a, b) => {
    if (a.is_pinned !== b.is_pinned) return a.is_pinned ? -1 : 1;
    return new Date(b.published_at).getTime() - new Date(a.published_at).getTime();
  });
}

export function createPrOitRouter(deps: PrOitRouterDeps): Router {
  const router = Router();

  // =========================================================================
  // PUBLIC SUMMARY FOR HOME SCREEN (Pre-login & Post-login)
  // =========================================================================
  router.get('/pr-oit/summary', async (_req: Request, res: Response) => {
    try {
      const [news, disclosures] = await Promise.all([getNewsList(), getOitDisclosures()]);
      const sortedNews = sortNews(news);
      const pinnedNews = sortedNews.filter((n) => n.is_pinned).slice(0, 6);
      const latestNews = sortedNews.slice(0, 6);

      const categoryCounts: Record<OitCategory, number> = {
        ORG_STRUCTURE: 0,
        PLAN_BUDGET: 0,
        PROCUREMENT_EGP: 0,
        RULES_REGULATIONS: 0,
        PERFORMANCE_REPORT: 0
      };
      for (const item of disclosures) {
        if (categoryCounts[item.category] !== undefined) {
          categoryCounts[item.category] += 1;
        }
      }

      res.json({
        success: true,
        data: {
          pinned_news: pinnedNews,
          latest_news: latestNews,
          disclosures: [...disclosures].sort(
            (a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
          ),
          stats: {
            total_news: news.length,
            pinned_count: pinnedNews.length,
            total_oit: disclosures.length,
            section7_count: disclosures.filter((d) => d.legal_section === 'SECTION_7').length,
            section9_count: disclosures.filter((d) => d.legal_section === 'SECTION_9').length,
            category_counts: categoryCounts
          }
        }
      });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลประชาสัมพันธ์และศูนย์ข้อมูลข่าวสารได้'
      });
    }
  });

  // =========================================================================
  // 1. NEWS & ANNOUNCEMENTS ENDPOINTS
  // =========================================================================
  router.get('/pr-oit/news', async (_req: Request, res: Response) => {
    try {
      const news = sortNews(await getNewsList());
      res.json({ success: true, data: news });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดรายการข่าวประชาสัมพันธ์ได้'
      });
    }
  });

  router.post('/pr-oit/news', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffPublisher(user) || !user) {
        res.status(403).json({ success: false, error: 'เฉพาะเจ้าหน้าที่และผู้ดูแลระบบเท่านั้นที่สามารถลงประกาศข่าวได้' });
        return;
      }

      const categoryRaw = String(req.body?.category || 'GENERAL').toUpperCase() as NewsCategory;
      const category: NewsCategory = NEWS_CATEGORY_LABELS[categoryRaw] ? categoryRaw : 'GENERAL';
      const title = String(req.body?.title || '').trim();
      const summary = String(req.body?.summary || '').trim();
      const content = String(req.body?.content || '').trim();
      const doc_ref_no = String(req.body?.doc_ref_no || '').trim() || null;
      const is_pinned = Boolean(req.body?.is_pinned);
      const cover_image_url =
        typeof req.body?.cover_image_url === 'string' && req.body.cover_image_url.trim()
          ? req.body.cover_image_url.trim()
          : null;
      const pdf_file_name =
        typeof req.body?.pdf_file_name === 'string' && req.body.pdf_file_name.trim()
          ? req.body.pdf_file_name.trim()
          : null;
      const pdf_data_url =
        typeof req.body?.pdf_data_url === 'string' && req.body.pdf_data_url.startsWith('data:')
          ? req.body.pdf_data_url
          : null;
      const pdf_size_label =
        typeof req.body?.pdf_size_label === 'string' && req.body.pdf_size_label.trim()
          ? req.body.pdf_size_label.trim()
          : pdf_data_url
            ? `${Math.max(12, Math.round((pdf_data_url.length * 0.75) / 1024))} KB`
            : null;

      if (!title) {
        res.status(400).json({ success: false, error: 'กรุณาระบุหัวข้อข่าวประชาสัมพันธ์' });
        return;
      }
      if (!summary && !content) {
        res.status(400).json({ success: false, error: 'กรุณาระบุรายละเอียดหรือข้อความสรุปข่าว' });
        return;
      }
      if (cover_image_url && cover_image_url.length > 5_500_000) {
        res.status(400).json({ success: false, error: 'ไฟล์รูปภาพหน้าปกมีขนาดใหญ่เกิน 4 MB' });
        return;
      }
      if (pdf_data_url && pdf_data_url.length > 6_500_000) {
        res.status(400).json({ success: false, error: 'ไฟล์แนบ PDF มีขนาดใหญ่เกิน 4.5 MB' });
        return;
      }

      const list = await getNewsList();
      const now = new Date().toISOString();
      const seq = String(list.length + 1).padStart(3, '0');
      const newItem: PrNewsAnnouncement = {
        id: `news-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        news_code: `PR-2569-${seq}`,
        category,
        category_label: NEWS_CATEGORY_LABELS[category],
        title,
        summary: summary || content.slice(0, 180),
        content: content || summary,
        doc_ref_no,
        is_pinned,
        cover_image_url,
        pdf_file_name,
        pdf_data_url,
        pdf_size_label,
        author_id: user.id,
        author_name: user.full_name,
        department_name: user.department?.name_th || user.position_title || 'งานประชาสัมพันธ์',
        view_count: 1,
        download_count: 0,
        published_at: now,
        updated_at: now
      };

      const nextList = sortNews([newItem, ...list]);
      await dbSetSetting(KEY_PR_NEWS, nextList);

      await deps.addAuditLog({
        id: `aud-pr-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'CREATE_PR_ANNOUNCEMENT',
        target_type: 'DATA_RECORD',
        target_id: newItem.id,
        details: {
          message: `ลงประกาศประชาสัมพันธ์: ${newItem.title}${is_pinned ? ' (ปักหมุดขึ้นหน้าแรก)' : ''}`,
          category: newItem.category,
          is_pinned
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-PR-OIT'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      if (is_pinned) {
        await deps.addNotification({
          id: `ntf-pr-${Date.now()}`,
          recipient_user_id: 'ALL',
          title: 'ประกาศประชาสัมพันธ์ปักหมุดใหม่',
          message: `${newItem.title} — โดย ${user.full_name}`,
          type: 'SYSTEM_ALERT',
          is_read: false,
          created_at: now
        });
      }

      res.status(201).json({ success: true, data: newItem });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกประกาศข่าวได้'
      });
    }
  });

  router.patch('/pr-oit/news/:id/pin', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffPublisher(user) || !user) {
        res.status(403).json({ success: false, error: 'เฉพาะเจ้าหน้าที่และผู้ดูแลระบบเท่านั้นที่สามารถปักหมุดข่าวได้' });
        return;
      }

      const id = String(req.params.id || '');
      const list = await getNewsList();
      const idx = list.findIndex((item) => item.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบข่าวประชาสัมพันธ์ที่ระบุ' });
        return;
      }

      const nextPinned =
        typeof req.body?.is_pinned === 'boolean' ? req.body.is_pinned : !list[idx].is_pinned;
      const now = new Date().toISOString();
      list[idx] = { ...list[idx], is_pinned: nextPinned, updated_at: now };

      await dbSetSetting(KEY_PR_NEWS, sortNews(list));

      await deps.addAuditLog({
        id: `aud-pr-pin-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: nextPinned ? 'PIN_PR_ANNOUNCEMENT' : 'UNPIN_PR_ANNOUNCEMENT',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: {
          message: `${nextPinned ? 'ปักหมุดขึ้นหน้าแรก' : 'ยกเลิกปักหมุดหน้าแรก'}: ${list[idx].title}`,
          is_pinned: nextPinned
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-PR-OIT'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.json({ success: true, data: list[idx] });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนสถานะปักหมุดได้'
      });
    }
  });

  router.post('/pr-oit/news/:id/view', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '');
      const list = await getNewsList();
      const idx = list.findIndex((item) => item.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบข่าวที่ระบุ' });
        return;
      }
      list[idx] = { ...list[idx], view_count: (list[idx].view_count || 0) + 1 };
      await dbSetSetting(KEY_PR_NEWS, list);
      res.json({ success: true, data: { view_count: list[idx].view_count } });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถอัปเดตยอดเข้าชมได้'
      });
    }
  });

  router.post('/pr-oit/news/:id/download', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '');
      const list = await getNewsList();
      const idx = list.findIndex((item) => item.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบข่าวที่ระบุ' });
        return;
      }
      list[idx] = { ...list[idx], download_count: (list[idx].download_count || 0) + 1 };
      await dbSetSetting(KEY_PR_NEWS, list);
      res.json({ success: true, data: { download_count: list[idx].download_count } });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกยอดดาวน์โหลดได้'
      });
    }
  });

  router.delete('/pr-oit/news/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffPublisher(user) || !user) {
        res.status(403).json({ success: false, error: 'เฉพาะเจ้าหน้าที่และผู้ดูแลระบบเท่านั้นที่สามารถลบประกาศข่าวได้' });
        return;
      }
      const id = String(req.params.id || '');
      const list = await getNewsList();
      const target = list.find((item) => item.id === id);
      if (!target) {
        res.status(404).json({ success: false, error: 'ไม่พบข่าวที่ต้องการลบ' });
        return;
      }
      const next = list.filter((item) => item.id !== id);
      await dbSetSetting(KEY_PR_NEWS, next);
      await deps.addAuditLog({
        id: `aud-pr-del-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'DELETE_PR_ANNOUNCEMENT',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: { message: `ลบข่าวประชาสัมพันธ์: ${target.title}` },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-PR-OIT'),
        severity: 'WARNING',
        is_immutable: true,
        created_at: new Date().toISOString()
      });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถลบข่าวประชาสัมพันธ์ได้'
      });
    }
  });

  // =========================================================================
  // 2. OIT / พ.ร.บ. ข้อมูลข่าวสารของราชการ พ.ศ. 2540 ENDPOINTS
  // =========================================================================
  router.get('/pr-oit/disclosures', async (_req: Request, res: Response) => {
    try {
      const items = await getOitDisclosures();
      const sorted = [...items].sort(
        (a, b) => new Date(b.published_at).getTime() - new Date(a.published_at).getTime()
      );
      res.json({ success: true, data: sorted });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลศูนย์ข้อมูลข่าวสาร OIT ได้'
      });
    }
  });

  router.post('/pr-oit/disclosures', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffPublisher(user) || !user) {
        res.status(403).json({ success: false, error: 'เฉพาะเจ้าหน้าที่และผู้ดูแลระบบเท่านั้นที่สามารถเผยแพร่ข้อมูล OIT ได้' });
        return;
      }

      const categoryRaw = String(req.body?.category || 'ORG_STRUCTURE').toUpperCase() as OitCategory;
      const category: OitCategory = OIT_CATEGORY_LABELS[categoryRaw] ? categoryRaw : 'ORG_STRUCTURE';
      const sectionRaw = String(req.body?.legal_section || 'SECTION_9').toUpperCase() as OitLegalSection;
      const legal_section: OitLegalSection = OIT_LEGAL_LABELS[sectionRaw] ? sectionRaw : 'SECTION_9';

      const title = String(req.body?.title || '').trim();
      const oit_code = String(req.body?.oit_code || '').trim() || `O${Math.floor(10 + Math.random() * 30)}`;
      const document_no = String(req.body?.document_no || '').trim() || `สขร. ${new Date().getFullYear() + 543}`;
      const fiscal_year = String(req.body?.fiscal_year || '2569').trim();
      const summary = String(req.body?.summary || '').trim();
      const responsible_unit =
        String(req.body?.responsible_unit || '').trim() ||
        user.department?.name_th ||
        'ศูนย์ข้อมูลข่าวสารวิทยาลัยฯ';
      const external_url =
        typeof req.body?.external_url === 'string' && req.body.external_url.trim()
          ? req.body.external_url.trim()
          : null;
      const pdf_file_name =
        typeof req.body?.pdf_file_name === 'string' && req.body.pdf_file_name.trim()
          ? req.body.pdf_file_name.trim()
          : `${oit_code}_${title.slice(0, 32).replace(/\s+/g, '_')}.pdf`;
      const pdf_data_url =
        typeof req.body?.pdf_data_url === 'string' && req.body.pdf_data_url.startsWith('data:')
          ? req.body.pdf_data_url
          : null;
      const pdf_size_label =
        typeof req.body?.pdf_size_label === 'string' && req.body.pdf_size_label.trim()
          ? req.body.pdf_size_label.trim()
          : pdf_data_url
            ? `${Math.max(12, Math.round((pdf_data_url.length * 0.75) / 1024))} KB`
            : '420 KB';

      if (!title) {
        res.status(400).json({ success: false, error: 'กรุณาระบุชื่อรายการข้อมูลสาธารณะ / เอกสาร OIT' });
        return;
      }
      if (pdf_data_url && pdf_data_url.length > 6_500_000) {
        res.status(400).json({ success: false, error: 'ไฟล์แนบ PDF มีขนาดใหญ่เกิน 4.5 MB' });
        return;
      }

      const list = await getOitDisclosures();
      const now = new Date().toISOString();
      const newItem: OitDisclosureItem = {
        id: `oit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        oit_code,
        legal_section,
        legal_section_label: OIT_LEGAL_LABELS[legal_section],
        category,
        category_label: OIT_CATEGORY_LABELS[category],
        title,
        document_no,
        fiscal_year,
        summary: summary || `เอกสารเปิดเผยข้อมูลสาธารณะตาม${OIT_LEGAL_LABELS[legal_section]}`,
        responsible_unit,
        external_url,
        pdf_file_name,
        pdf_data_url,
        pdf_size_label,
        download_count: 0,
        published_at: now,
        updated_at: now
      };

      const nextList = [newItem, ...list];
      await dbSetSetting(KEY_OIT_DISCLOSURES, nextList);

      await deps.addAuditLog({
        id: `aud-oit-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'CREATE_OIT_DISCLOSURE',
        target_type: 'DATA_RECORD',
        target_id: newItem.id,
        details: {
          message: `เผยแพร่ข้อมูลสาธารณะ (${newItem.oit_code} / ${newItem.legal_section}): ${newItem.title}`,
          oit_code: newItem.oit_code,
          category: newItem.category
        },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-PR-OIT'),
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.status(201).json({ success: true, data: newItem });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถเผยแพร่ข้อมูล OIT ได้'
      });
    }
  });

  router.post('/pr-oit/disclosures/:id/download', async (req: Request, res: Response) => {
    try {
      const id = String(req.params.id || '');
      const list = await getOitDisclosures();
      const idx = list.findIndex((item) => item.id === id);
      if (idx < 0) {
        res.status(404).json({ success: false, error: 'ไม่พบเอกสาร OIT ที่ระบุ' });
        return;
      }
      list[idx] = { ...list[idx], download_count: (list[idx].download_count || 0) + 1 };
      await dbSetSetting(KEY_OIT_DISCLOSURES, list);
      res.json({ success: true, data: { download_count: list[idx].download_count } });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถบันทึกสถิติดาวน์โหลดได้'
      });
    }
  });

  router.delete('/pr-oit/disclosures/:id', async (req: Request, res: Response) => {
    try {
      const user = deps.getAuthUser(req);
      if (!isStaffPublisher(user) || !user) {
        res.status(403).json({ success: false, error: 'เฉพาะเจ้าหน้าที่และผู้ดูแลระบบเท่านั้นที่สามารถลบรายการ OIT ได้' });
        return;
      }
      const id = String(req.params.id || '');
      const list = await getOitDisclosures();
      const target = list.find((item) => item.id === id);
      if (!target) {
        res.status(404).json({ success: false, error: 'ไม่พบเอกสาร OIT ที่ต้องการลบ' });
        return;
      }
      await dbSetSetting(
        KEY_OIT_DISCLOSURES,
        list.filter((item) => item.id !== id)
      );
      await deps.addAuditLog({
        id: `aud-oit-del-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_code,
        action: 'DELETE_OIT_DISCLOSURE',
        target_type: 'DATA_RECORD',
        target_id: id,
        details: { message: `ลบรายการเปิดเผยข้อมูล OIT: ${target.title}` },
        ip_address: req.ip || '127.0.0.1',
        user_agent: String(req.headers['user-agent'] || 'TRCT-PR-OIT'),
        severity: 'WARNING',
        is_immutable: true,
        created_at: new Date().toISOString()
      });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'ไม่สามารถลบเอกสาร OIT ได้'
      });
    }
  });

  return router;
}
