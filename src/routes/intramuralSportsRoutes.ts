/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Route: ระบบบริหารจัดการกีฬาสีและกีฬาภายใน (Intramural Sports & PR)
 * กลุ่มงานพัฒนานักเรียน นักศึกษา — วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
 * ครอบคลุม:
 * 1. ระบบแบ่งสีและจัดคนลงคณะสี (Team & Color Allocation + Balanced Auto-Allocator)
 * 2. ชนิดกีฬา ตารางแข่งขัน และผลการแข่งขันเรียลไทม์ (Fixtures & Live Scoreboard)
 * 3. สรุปเหรียญรางวัล สถิตินักกีฬายอดเยี่ยม (MVP) และข้อมูลออกเกียรติบัตร A4
 * 4. ประชาสัมพันธ์ออนไลน์ & ส่งแจ้งเตือนเข้า LINE OA / Telegram
 */

import { Router, type Request, type Response } from 'express';
import {
  dbGetSetting,
  dbSetSetting,
  dbListStudents,
  dbListUsers,
  type EnrichedUser,
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';

export interface IntramuralSportsRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

export interface SportHouse {
  id: string;
  name: string;
  code: string;
  color_hex: string;
  bg_soft_hex: string;
  emblem_motto: string;
  chairperson_name: string;
  chairperson_role: string;
  advisor_name: string;
  advisor_department: string;
  created_at: string;
}

export interface HouseMember {
  id: string;
  house_id: string;
  full_name: string;
  member_type: 'STUDENT' | 'STAFF';
  department_major: string;
  grade_level: string;
  role_in_house: 'สมาชิกสี' | 'นักกีฬา' | 'ประธานสี' | 'ครูที่ปรึกษาสี';
  student_or_staff_code: string;
  created_at: string;
}

export interface SportCategory {
  id: string;
  name: string;
  category_type: 'TEAM' | 'INDIVIDUAL' | 'ESPORT';
  venue_default: string;
  points_gold: number;
  points_silver: number;
  points_bronze: number;
  is_active: boolean;
}

export type SportsMatchStatus = 'SCHEDULED' | 'LIVE' | 'FINISHED';

export interface SportsMatch {
  id: string;
  sport_id: string;
  sport_name: string;
  match_code: string;
  round_name: string;
  match_date: string;
  match_time: string;
  venue: string;
  house_a_id: string;
  house_b_id: string;
  score_a: number;
  score_b: number;
  status: SportsMatchStatus;
  winner_house_id: string | 'DRAW' | null;
  is_medal_event: boolean;
  mvp_athlete_name: string;
  mvp_house_id: string;
  mvp_stat_note: string;
  updated_at: string;
}

export type MedalType = 'GOLD' | 'SILVER' | 'BRONZE';

export interface MedalAwardRecord {
  id: string;
  sport_id: string;
  sport_name: string;
  event_name: string;
  house_id: string;
  medal_type: MedalType;
  athlete_name: string;
  department_major: string;
  grade_level: string;
  awarded_date: string;
  is_mvp: boolean;
  mvp_score_label: string;
  certificate_no: string;
}

export interface PrBroadcastLog {
  id: string;
  channel: 'LINE_OA' | 'TELEGRAM' | 'BOTH';
  poster_type: 'RESULT' | 'SCHEDULE';
  aspect_ratio: '1:1' | '9:16';
  title: string;
  caption: string;
  delivery_mode: 'API_SENT' | 'READY_TO_SHARE';
  sent_by: string;
  sent_at: string;
}

export interface IntramuralSportsState {
  academic_year: string;
  event_title: string;
  houses: SportHouse[];
  members: HouseMember[];
  sports: SportCategory[];
  matches: SportsMatch[];
  medals: MedalAwardRecord[];
  broadcast_logs: PrBroadcastLog[];
  updated_at: string;
}

const SETTING_KEY = 'trct_intramural_sports_v1';

const WRITE_ALLOWED_ROLES = new Set([
  'SUPER_ADMIN',
  'DEPUTY_ADMIN',
  'DEPARTMENT_ADMIN',
  'MODULE_LEAD',
  'STAFF',
  'TEACHER',
]);

function isSportsWriteAllowed(user: EnrichedUser | null): boolean {
  if (!user) return false;
  return WRITE_ALLOWED_ROLES.has(user.role_code);
}

function buildDefaultState(): IntramuralSportsState {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  const houses: SportHouse[] = [
    {
      id: 'house-red',
      name: 'สีแดง (เพลิงทักษิณ)',
      code: 'RED',
      color_hex: '#DC2626',
      bg_soft_hex: '#FEF2F2',
      emblem_motto: 'มุ่งมั่น แกร่งกล้า สามัคคีมีวินัย',
      chairperson_name: 'นายธนกร วัฒนากูล',
      chairperson_role: 'ประธานสี (ปวส.2 ช่างยนต์)',
      advisor_name: 'อ.สมชาย ศรีระยอง',
      advisor_department: 'แผนกวิชาช่างยนต์',
      created_at: now,
    },
    {
      id: 'house-yellow',
      name: 'สีเหลือง (ทองกวาว)',
      code: 'YELLOW',
      color_hex: '#D97706',
      bg_soft_hex: '#FFFBEB',
      emblem_motto: 'สติปัญญานำชัย น้ำใจนักกีฬา',
      chairperson_name: 'น.ส.ณัฐธิดา จันทร์เพ็ญ',
      chairperson_role: 'ประธานสี (ปวส.2 การบัญชี)',
      advisor_name: 'อ.วิภาดา สุขสมบูรณ์',
      advisor_department: 'แผนกวิชาการบัญชี',
      created_at: now,
    },
    {
      id: 'house-blue',
      name: 'สีฟ้า (สมุทรระยอง)',
      code: 'BLUE',
      color_hex: '#0284C7',
      bg_soft_hex: '#F0F9FF',
      emblem_motto: 'คลื่นพลังสร้างสรรค์ ก้าวทันเทคโนโลยี',
      chairperson_name: 'นายภานุพงศ์ อินทรโชติ',
      chairperson_role: 'ประธานสี (ปวส.2 เทคโนโลยีสารสนเทศ)',
      advisor_name: 'อ.กิตติศักดิ์ แสงทอง',
      advisor_department: 'แผนกวิชาเทคโนโลยีสารสนเทศ',
      created_at: now,
    },
    {
      id: 'house-green',
      name: 'สีเขียว (มรกตพฤกษา)',
      code: 'GREEN',
      color_hex: '#059669',
      bg_soft_hex: '#ECFDF5',
      emblem_motto: 'รักษ์สิ่งแวดล้อม พร้อมพลังทีมเวิร์ค',
      chairperson_name: 'นายปิยะวัฒน์ บุญประเสริฐ',
      chairperson_role: 'ประธานสี (ปวส.2 ช่างไฟฟ้ากำลัง)',
      advisor_name: 'อ.นันทนา ใจดี',
      advisor_department: 'แผนกวิชาช่างไฟฟ้ากำลัง',
      created_at: now,
    },
  ];

  const seedRoster: Array<Omit<HouseMember, 'id' | 'created_at'>> = [
    // สีแดง
    { house_id: 'house-red', full_name: 'นายธนกร วัฒนากูล', member_type: 'STUDENT', department_major: 'ช่างยนต์', grade_level: 'ปวส.2', role_in_house: 'ประธานสี', student_or_staff_code: '6630101001' },
    { house_id: 'house-red', full_name: 'อ.สมชาย ศรีระยอง', member_type: 'STAFF', department_major: 'ช่างยนต์', grade_level: 'บุคลากร', role_in_house: 'ครูที่ปรึกษาสี', student_or_staff_code: 'TRCT-101' },
    { house_id: 'house-red', full_name: 'นายก้องภพ มั่นคง', member_type: 'STUDENT', department_major: 'ช่างยนต์', grade_level: 'ปวช.2', role_in_house: 'นักกีฬา', student_or_staff_code: '6720101012' },
    { house_id: 'house-red', full_name: 'น.ส.สุนิสา แก้วมณี', member_type: 'STUDENT', department_major: 'การบัญชี', grade_level: 'ปวช.3', role_in_house: 'นักกีฬา', student_or_staff_code: '6620201005' },
    { house_id: 'house-red', full_name: 'นายชนาธิป รุ่งโรจน์', member_type: 'STUDENT', department_major: 'เทคโนโลยีสารสนเทศ', grade_level: 'ปวส.1', role_in_house: 'นักกีฬา', student_or_staff_code: '6730901008' },
    { house_id: 'house-red', full_name: 'นายวรเมธ วงศ์ใหญ่', member_type: 'STUDENT', department_major: 'ช่างไฟฟ้ากำลัง', grade_level: 'ปวช.1', role_in_house: 'สมาชิกสี', student_or_staff_code: '6820104011' },
    { house_id: 'house-red', full_name: 'น.ส.พิมพ์ชนก นาคประเสริฐ', member_type: 'STUDENT', department_major: 'คอมพิวเตอร์ธุรกิจ', grade_level: 'ปวช.2', role_in_house: 'สมาชิกสี', student_or_staff_code: '6720204019' },
    { house_id: 'house-red', full_name: 'อ.ธีรพงษ์ พละศึก', member_type: 'STAFF', department_major: 'สามัญสัมพันธ์', grade_level: 'บุคลากร', role_in_house: 'นักกีฬา', student_or_staff_code: 'TRCT-108' },
    // สีเหลือง
    { house_id: 'house-yellow', full_name: 'น.ส.ณัฐธิดา จันทร์เพ็ญ', member_type: 'STUDENT', department_major: 'การบัญชี', grade_level: 'ปวส.2', role_in_house: 'ประธานสี', student_or_staff_code: '6630201002' },
    { house_id: 'house-yellow', full_name: 'อ.วิภาดา สุขสมบูรณ์', member_type: 'STAFF', department_major: 'การบัญชี', grade_level: 'บุคลากร', role_in_house: 'ครูที่ปรึกษาสี', student_or_staff_code: 'TRCT-102' },
    { house_id: 'house-yellow', full_name: 'นายอภิสิทธิ์ พูลสวัสดิ์', member_type: 'STUDENT', department_major: 'ช่างไฟฟ้ากำลัง', grade_level: 'ปวช.3', role_in_house: 'นักกีฬา', student_or_staff_code: '6620104004' },
    { house_id: 'house-yellow', full_name: 'น.ส.กัญญาณัฐ ใจงาม', member_type: 'STUDENT', department_major: 'คอมพิวเตอร์ธุรกิจ', grade_level: 'ปวส.1', role_in_house: 'นักกีฬา', student_or_staff_code: '6730204010' },
    { house_id: 'house-yellow', full_name: 'นายนนทวัฒน์ ศรีสุวรรณ', member_type: 'STUDENT', department_major: 'ช่างยนต์', grade_level: 'ปวช.1', role_in_house: 'นักกีฬา', student_or_staff_code: '6820101014' },
    { house_id: 'house-yellow', full_name: 'นายศุภกิจ ทองมี', member_type: 'STUDENT', department_major: 'เทคโนโลยีสารสนเทศ', grade_level: 'ปวช.2', role_in_house: 'สมาชิกสี', student_or_staff_code: '6720901016' },
    { house_id: 'house-yellow', full_name: 'น.ส.ชลธิชา ประยูร', member_type: 'STUDENT', department_major: 'การบัญชี', grade_level: 'ปวช.1', role_in_house: 'สมาชิกสี', student_or_staff_code: '6820201007' },
    { house_id: 'house-yellow', full_name: 'อ.ประยุทธ์ แข็งขัน', member_type: 'STAFF', department_major: 'ช่างยนต์', grade_level: 'บุคลากร', role_in_house: 'สมาชิกสี', student_or_staff_code: 'TRCT-112' },
    // สีฟ้า
    { house_id: 'house-blue', full_name: 'นายภานุพงศ์ อินทรโชติ', member_type: 'STUDENT', department_major: 'เทคโนโลยีสารสนเทศ', grade_level: 'ปวส.2', role_in_house: 'ประธานสี', student_or_staff_code: '6630901003' },
    { house_id: 'house-blue', full_name: 'อ.กิตติศักดิ์ แสงทอง', member_type: 'STAFF', department_major: 'เทคโนโลยีสารสนเทศ', grade_level: 'บุคลากร', role_in_house: 'ครูที่ปรึกษาสี', student_or_staff_code: 'TRCT-103' },
    { house_id: 'house-blue', full_name: 'นายรชต ปรีชา', member_type: 'STUDENT', department_major: 'เทคโนโลยีสารสนเทศ', grade_level: 'ปวช.3', role_in_house: 'นักกีฬา', student_or_staff_code: '6620901009' },
    { house_id: 'house-blue', full_name: 'นายเจษฎาภรณ์ ลิ้มเจริญ', member_type: 'STUDENT', department_major: 'ช่างยนต์', grade_level: 'ปวส.1', role_in_house: 'นักกีฬา', student_or_staff_code: '6730101022' },
    { house_id: 'house-blue', full_name: 'น.ส.อรทัย ชัยชนะ', member_type: 'STUDENT', department_major: 'การบัญชี', grade_level: 'ปวช.2', role_in_house: 'นักกีฬา', student_or_staff_code: '6720201021' },
    { house_id: 'house-blue', full_name: 'นายพีรพัฒน์ ภูริเดช', member_type: 'STUDENT', department_major: 'คอมพิวเตอร์ธุรกิจ', grade_level: 'ปวช.1', role_in_house: 'นักกีฬา', student_or_staff_code: '6820204003' },
    { house_id: 'house-blue', full_name: 'นายธนภัทร กล้าหาญ', member_type: 'STUDENT', department_major: 'ช่างไฟฟ้ากำลัง', grade_level: 'ปวช.2', role_in_house: 'สมาชิกสี', student_or_staff_code: '6720104024' },
    { house_id: 'house-blue', full_name: 'อ.สุรชัย วัฒนผล', member_type: 'STAFF', department_major: 'คอมพิวเตอร์ธุรกิจ', grade_level: 'บุคลากร', role_in_house: 'สมาชิกสี', student_or_staff_code: 'TRCT-115' },
    // สีเขียว
    { house_id: 'house-green', full_name: 'นายปิยะวัฒน์ บุญประเสริฐ', member_type: 'STUDENT', department_major: 'ช่างไฟฟ้ากำลัง', grade_level: 'ปวส.2', role_in_house: 'ประธานสี', student_or_staff_code: '6630104004' },
    { house_id: 'house-green', full_name: 'อ.นันทนา ใจดี', member_type: 'STAFF', department_major: 'ช่างไฟฟ้ากำลัง', grade_level: 'บุคลากร', role_in_house: 'ครูที่ปรึกษาสี', student_or_staff_code: 'TRCT-104' },
    { house_id: 'house-green', full_name: 'นายกรวิชญ์ ไกรทอง', member_type: 'STUDENT', department_major: 'ช่างยนต์', grade_level: 'ปวช.3', role_in_house: 'นักกีฬา', student_or_staff_code: '6620101017' },
    { house_id: 'house-green', full_name: 'น.ส.เบญจมาศ สิทธิโชค', member_type: 'STUDENT', department_major: 'การบัญชี', grade_level: 'ปวส.1', role_in_house: 'นักกีฬา', student_or_staff_code: '6730201013' },
    { house_id: 'house-green', full_name: 'นายจิรายุทธ อัครเดช', member_type: 'STUDENT', department_major: 'คอมพิวเตอร์ธุรกิจ', grade_level: 'ปวช.3', role_in_house: 'นักกีฬา', student_or_staff_code: '6620204018' },
    { house_id: 'house-green', full_name: 'นายภูวดล สกุลไทย', member_type: 'STUDENT', department_major: 'เทคโนโลยีสารสนเทศ', grade_level: 'ปวช.1', role_in_house: 'สมาชิกสี', student_or_staff_code: '6820901011' },
    { house_id: 'house-green', full_name: 'น.ส.วริศรา คำสิงห์', member_type: 'STUDENT', department_major: 'ช่างไฟฟ้ากำลัง', grade_level: 'ปวช.1', role_in_house: 'สมาชิกสี', student_or_staff_code: '6820104025' },
    { house_id: 'house-green', full_name: 'อ.กมลวรรณ เพชรรัตน์', member_type: 'STAFF', department_major: 'สามัญสัมพันธ์', grade_level: 'บุคลากร', role_in_house: 'สมาชิกสี', student_or_staff_code: 'TRCT-119' },
  ];

  const members: HouseMember[] = seedRoster.map((m, idx) => ({
    ...m,
    id: `hm-${idx + 1}`,
    created_at: now,
  }));

  const sports: SportCategory[] = [
    { id: 'sp-futsal', name: 'ฟุตซอล', category_type: 'TEAM', venue_default: 'สนามฟุตซอลโดม 1', points_gold: 10, points_silver: 6, points_bronze: 3, is_active: true },
    { id: 'sp-volleyball', name: 'วอลเลย์บอล', category_type: 'TEAM', venue_default: 'โรงยิมเนเซียม อาคารกีฬา', points_gold: 10, points_silver: 6, points_bronze: 3, is_active: true },
    { id: 'sp-basketball', name: 'บาสเกตบอล', category_type: 'TEAM', venue_default: 'สนามบาสเกตบอลกลางแจ้ง', points_gold: 10, points_silver: 6, points_bronze: 3, is_active: true },
    { id: 'sp-takraw', name: 'เซปักตะกร้อ', category_type: 'TEAM', venue_default: 'ลานกีฬาอเนกประสงค์ 2', points_gold: 8, points_silver: 5, points_bronze: 3, is_active: true },
    { id: 'sp-athletics', name: 'กรีฑา (วิ่ง 100 ม. / 4x100 ม.)', category_type: 'INDIVIDUAL', venue_default: 'ลู่วิ่งสนามกีฬากลาง', points_gold: 5, points_silver: 3, points_bronze: 1, is_active: true },
    { id: 'sp-esport', name: 'E-Sport (RoV)', category_type: 'ESPORT', venue_default: 'หอประชุมตากสินระยอง (Stage)', points_gold: 8, points_silver: 5, points_bronze: 3, is_active: true },
  ];

  const matches: SportsMatch[] = [
    {
      id: 'match-1',
      sport_id: 'sp-futsal',
      sport_name: 'ฟุตซอล',
      match_code: 'FS-FINAL-01',
      round_name: 'รอบชิงชนะเลิศ (ชาย)',
      match_date: today,
      match_time: '13:30',
      venue: 'สนามฟุตซอลโดม 1',
      house_a_id: 'house-red',
      house_b_id: 'house-blue',
      score_a: 3,
      score_b: 2,
      status: 'LIVE',
      winner_house_id: null,
      is_medal_event: true,
      mvp_athlete_name: 'นายก้องภพ มั่นคง',
      mvp_house_id: 'house-red',
      mvp_stat_note: 'ยิง 2 ประตู 1 แอสซิสต์',
      updated_at: now,
    },
    {
      id: 'match-2',
      sport_id: 'sp-volleyball',
      sport_name: 'วอลเลย์บอล',
      match_code: 'VB-FINAL-01',
      round_name: 'รอบชิงชนะเลิศ (หญิง)',
      match_date: today,
      match_time: '10:00',
      venue: 'โรงยิมเนเซียม อาคารกีฬา',
      house_a_id: 'house-yellow',
      house_b_id: 'house-red',
      score_a: 3,
      score_b: 1,
      status: 'FINISHED',
      winner_house_id: 'house-yellow',
      is_medal_event: true,
      mvp_athlete_name: 'น.ส.กัญญาณัฐ ใจงาม',
      mvp_house_id: 'house-yellow',
      mvp_stat_note: 'ทำ 18 แต้ม บล็อก 4 ครั้ง',
      updated_at: now,
    },
    {
      id: 'match-3',
      sport_id: 'sp-esport',
      sport_name: 'E-Sport (RoV)',
      match_code: 'ES-FINAL-01',
      round_name: 'รอบชิงชนะเลิศ (BO5)',
      match_date: today,
      match_time: '11:30',
      venue: 'หอประชุมตากสินระยอง (Stage)',
      house_a_id: 'house-blue',
      house_b_id: 'house-green',
      score_a: 3,
      score_b: 1,
      status: 'FINISHED',
      winner_house_id: 'house-blue',
      is_medal_event: true,
      mvp_athlete_name: 'นายรชต ปรีชา',
      mvp_house_id: 'house-blue',
      mvp_stat_note: 'KDA 11.4 / MVP 3 เกมซ้อน',
      updated_at: now,
    },
    {
      id: 'match-4',
      sport_id: 'sp-basketball',
      sport_name: 'บาสเกตบอล',
      match_code: 'BB-SEMI-01',
      round_name: 'รอบรองชนะเลิศ คู่ที่ 1',
      match_date: today,
      match_time: '15:00',
      venue: 'สนามบาสเกตบอลกลางแจ้ง',
      house_a_id: 'house-green',
      house_b_id: 'house-yellow',
      score_a: 0,
      score_b: 0,
      status: 'SCHEDULED',
      winner_house_id: null,
      is_medal_event: false,
      mvp_athlete_name: '',
      mvp_house_id: '',
      mvp_stat_note: '',
      updated_at: now,
    },
    {
      id: 'match-5',
      sport_id: 'sp-takraw',
      sport_name: 'เซปักตะกร้อ',
      match_code: 'TK-FINAL-01',
      round_name: 'รอบชิงชนะเลิศ',
      match_date: today,
      match_time: '16:00',
      venue: 'ลานกีฬาอเนกประสงค์ 2',
      house_a_id: 'house-red',
      house_b_id: 'house-green',
      score_a: 0,
      score_b: 0,
      status: 'SCHEDULED',
      winner_house_id: null,
      is_medal_event: true,
      mvp_athlete_name: '',
      mvp_house_id: '',
      mvp_stat_note: '',
      updated_at: now,
    },
  ];

  const medals: MedalAwardRecord[] = [
    {
      id: 'med-1',
      sport_id: 'sp-volleyball',
      sport_name: 'วอลเลย์บอล',
      event_name: 'วอลเลย์บอลหญิง รอบชิงชนะเลิศ',
      house_id: 'house-yellow',
      medal_type: 'GOLD',
      athlete_name: 'น.ส.กัญญาณัฐ ใจงาม',
      department_major: 'คอมพิวเตอร์ธุรกิจ',
      grade_level: 'ปวส.1',
      awarded_date: today,
      is_mvp: true,
      mvp_score_label: '18 แต้ม / Best Spiker',
      certificate_no: 'TRCT-SP-2568/001',
    },
    {
      id: 'med-2',
      sport_id: 'sp-volleyball',
      sport_name: 'วอลเลย์บอล',
      event_name: 'วอลเลย์บอลหญิง รอบชิงชนะเลิศ',
      house_id: 'house-red',
      medal_type: 'SILVER',
      athlete_name: 'น.ส.สุนิสา แก้วมณี',
      department_major: 'การบัญชี',
      grade_level: 'ปวช.3',
      awarded_date: today,
      is_mvp: false,
      mvp_score_label: 'รองชนะเลิศอันดับ 1',
      certificate_no: 'TRCT-SP-2568/002',
    },
    {
      id: 'med-3',
      sport_id: 'sp-esport',
      sport_name: 'E-Sport (RoV)',
      event_name: 'E-Sport RoV 5v5 ชิงชนะเลิศ',
      house_id: 'house-blue',
      medal_type: 'GOLD',
      athlete_name: 'นายรชต ปรีชา',
      department_major: 'เทคโนโลยีสารสนเทศ',
      grade_level: 'ปวช.3',
      awarded_date: today,
      is_mvp: true,
      mvp_score_label: 'KDA 11.4 / Tournament MVP',
      certificate_no: 'TRCT-SP-2568/003',
    },
    {
      id: 'med-4',
      sport_id: 'sp-esport',
      sport_name: 'E-Sport (RoV)',
      event_name: 'E-Sport RoV 5v5 ชิงชนะเลิศ',
      house_id: 'house-green',
      medal_type: 'SILVER',
      athlete_name: 'นายจิรายุทธ อัครเดช',
      department_major: 'คอมพิวเตอร์ธุรกิจ',
      grade_level: 'ปวช.3',
      awarded_date: today,
      is_mvp: false,
      mvp_score_label: 'รองชนะเลิศอันดับ 1',
      certificate_no: 'TRCT-SP-2568/004',
    },
    {
      id: 'med-5',
      sport_id: 'sp-athletics',
      sport_name: 'กรีฑา (วิ่ง 100 ม. / 4x100 ม.)',
      event_name: 'วิ่ง 100 เมตร ชาย',
      house_id: 'house-red',
      medal_type: 'GOLD',
      athlete_name: 'นายก้องภพ มั่นคง',
      department_major: 'ช่างยนต์',
      grade_level: 'ปวช.2',
      awarded_date: today,
      is_mvp: true,
      mvp_score_label: 'สถิติ 11.18 วินาที',
      certificate_no: 'TRCT-SP-2568/005',
    },
    {
      id: 'med-6',
      sport_id: 'sp-athletics',
      sport_name: 'กรีฑา (วิ่ง 100 ม. / 4x100 ม.)',
      event_name: 'วิ่งผลัด 4x100 เมตร ชาย',
      house_id: 'house-green',
      medal_type: 'GOLD',
      athlete_name: 'นายกรวิชญ์ ไกรทอง',
      department_major: 'ช่างยนต์',
      grade_level: 'ปวช.3',
      awarded_date: today,
      is_mvp: true,
      mvp_score_label: 'สถิติ 44.62 วินาที',
      certificate_no: 'TRCT-SP-2568/006',
    },
    {
      id: 'med-7',
      sport_id: 'sp-athletics',
      sport_name: 'กรีฑา (วิ่ง 100 ม. / 4x100 ม.)',
      event_name: 'วิ่งผลัด 4x100 เมตร ชาย',
      house_id: 'house-yellow',
      medal_type: 'BRONZE',
      athlete_name: 'นายนนทวัฒน์ ศรีสุวรรณ',
      department_major: 'ช่างยนต์',
      grade_level: 'ปวช.1',
      awarded_date: today,
      is_mvp: false,
      mvp_score_label: 'อันดับ 3 ร่วม',
      certificate_no: 'TRCT-SP-2568/007',
    },
  ];

  return {
    academic_year: '2568',
    event_title: 'ตากสินระยองเกมส์ ครั้งที่ 12 (กีฬาสีและกีฬาภายใน)',
    houses,
    members,
    sports,
    matches,
    medals,
    broadcast_logs: [],
    updated_at: now,
  };
}

async function loadState(): Promise<IntramuralSportsState> {
  const fallback = buildDefaultState();
  const saved = await dbGetSetting<IntramuralSportsState | null>(SETTING_KEY, null);
  if (!saved || !Array.isArray(saved.houses) || saved.houses.length === 0) {
    await dbSetSetting(SETTING_KEY, fallback).catch(() => {});
    return fallback;
  }
  return {
    academic_year: saved.academic_year || fallback.academic_year,
    event_title: saved.event_title || fallback.event_title,
    houses: Array.isArray(saved.houses) ? saved.houses : fallback.houses,
    members: Array.isArray(saved.members) ? saved.members : fallback.members,
    sports: Array.isArray(saved.sports) ? saved.sports : fallback.sports,
    matches: Array.isArray(saved.matches) ? saved.matches : fallback.matches,
    medals: Array.isArray(saved.medals) ? saved.medals : fallback.medals,
    broadcast_logs: Array.isArray(saved.broadcast_logs) ? saved.broadcast_logs : [],
    updated_at: saved.updated_at || fallback.updated_at,
  };
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

export function createIntramuralSportsRouter(deps: IntramuralSportsRouterDeps): Router {
  const router = Router();

  // GET /api/intramural-sports/state
  router.get('/intramural-sports/state', async (_req: Request, res: Response) => {
    try {
      const state = await loadState();
      return res.json({ success: true, data: state });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถโหลดข้อมูลระบบกีฬาสีได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // POST /api/intramural-sports/houses — Create new color house
  router.post('/intramural-sports/houses', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isSportsWriteAllowed(caller)) {
        return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอสำหรับจัดการคณะสี' });
      }
      const body = req.body || {};
      const name = String(body.name || '').trim();
      if (!name) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุชื่อคณะสี' });
      }
      const state = await loadState();
      const now = new Date().toISOString();
      const newHouse: SportHouse = {
        id: `house-${Date.now().toString().slice(-6)}`,
        name,
        code: String(body.code || name.slice(0, 6)).toUpperCase(),
        color_hex: String(body.color_hex || '#7C3AED'),
        bg_soft_hex: String(body.bg_soft_hex || '#F5F3FF'),
        emblem_motto: String(body.emblem_motto || 'สามัคคี คือพลัง'),
        chairperson_name: String(body.chairperson_name || 'รอแต่งตั้งประธานสี').trim(),
        chairperson_role: String(body.chairperson_role || 'ประธานสี').trim(),
        advisor_name: String(body.advisor_name || 'รอแต่งตั้งครูที่ปรึกษาสี').trim(),
        advisor_department: String(body.advisor_department || 'ทุกแผนกวิชา').trim(),
        created_at: now,
      };
      const nextState: IntramuralSportsState = {
        ...state,
        houses: [...state.houses, newHouse],
        updated_at: now,
      };
      await dbSetSetting(SETTING_KEY, nextState);
      return res.status(201).json({ success: true, data: nextState, house: newHouse });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถสร้างคณะสีได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // PUT /api/intramural-sports/houses/:id — Update house info, chairperson, advisor
  router.put('/intramural-sports/houses/:id', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isSportsWriteAllowed(caller)) {
        return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอสำหรับแก้ไขคณะสี' });
      }
      const { id } = req.params;
      const body = req.body || {};
      const state = await loadState();
      const idx = state.houses.findIndex((h) => h.id === id);
      if (idx === -1) {
        return res.status(404).json({ success: false, error: 'ไม่พบข้อมูลคณะสีที่ต้องการแก้ไข' });
      }
      const now = new Date().toISOString();
      const current = state.houses[idx];
      const updatedHouse: SportHouse = {
        ...current,
        name: body.name !== undefined ? String(body.name).trim() || current.name : current.name,
        color_hex: body.color_hex !== undefined ? String(body.color_hex) : current.color_hex,
        bg_soft_hex: body.bg_soft_hex !== undefined ? String(body.bg_soft_hex) : current.bg_soft_hex,
        emblem_motto: body.emblem_motto !== undefined ? String(body.emblem_motto).trim() : current.emblem_motto,
        chairperson_name:
          body.chairperson_name !== undefined
            ? String(body.chairperson_name).trim()
            : current.chairperson_name,
        chairperson_role:
          body.chairperson_role !== undefined
            ? String(body.chairperson_role).trim()
            : current.chairperson_role,
        advisor_name:
          body.advisor_name !== undefined ? String(body.advisor_name).trim() : current.advisor_name,
        advisor_department:
          body.advisor_department !== undefined
            ? String(body.advisor_department).trim()
            : current.advisor_department,
      };
      const nextHouses = [...state.houses];
      nextHouses[idx] = updatedHouse;
      const nextState: IntramuralSportsState = { ...state, houses: nextHouses, updated_at: now };
      await dbSetSetting(SETTING_KEY, nextState);
      return res.json({ success: true, data: nextState, house: updatedHouse });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถอัปเดตคณะสีได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // POST /api/intramural-sports/members — Add single member or athlete manually
  router.post('/intramural-sports/members', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isSportsWriteAllowed(caller)) {
        return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอสำหรับเพิ่มสมาชิกคณะสี' });
      }
      const body = req.body || {};
      const fullName = String(body.full_name || '').trim();
      const houseId = String(body.house_id || '').trim();
      if (!fullName || !houseId) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุชื่อ-นามสกุลและคณะสี' });
      }
      const state = await loadState();
      const now = new Date().toISOString();
      const member: HouseMember = {
        id: `hm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        house_id: houseId,
        full_name: fullName,
        member_type: body.member_type === 'STAFF' ? 'STAFF' : 'STUDENT',
        department_major: String(body.department_major || 'ช่างยนต์').trim(),
        grade_level: String(body.grade_level || (body.member_type === 'STAFF' ? 'บุคลากร' : 'ปวช.1')).trim(),
        role_in_house: ['สมาชิกสี', 'นักกีฬา', 'ประธานสี', 'ครูที่ปรึกษาสี'].includes(body.role_in_house)
          ? body.role_in_house
          : 'สมาชิกสี',
        student_or_staff_code: String(body.student_or_staff_code || `ID-${Date.now().toString().slice(-6)}`).trim(),
        created_at: now,
      };
      const nextState: IntramuralSportsState = {
        ...state,
        members: [member, ...state.members],
        updated_at: now,
      };
      await dbSetSetting(SETTING_KEY, nextState);
      return res.status(201).json({ success: true, data: nextState, member });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถเพิ่มสมาชิกคณะสีได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // PUT /api/intramural-sports/members/:id — Move member between houses or edit role
  router.put('/intramural-sports/members/:id', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isSportsWriteAllowed(caller)) {
        return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอสำหรับปรับปรุงรายชื่อ' });
      }
      const { id } = req.params;
      const body = req.body || {};
      const state = await loadState();
      const idx = state.members.findIndex((m) => m.id === id);
      if (idx === -1) {
        return res.status(404).json({ success: false, error: 'ไม่พบรายชื่อสมาชิกที่ต้องการแก้ไข' });
      }
      const nextMembers = [...state.members];
      nextMembers[idx] = {
        ...nextMembers[idx],
        house_id: body.house_id ? String(body.house_id) : nextMembers[idx].house_id,
        role_in_house: body.role_in_house || nextMembers[idx].role_in_house,
      };
      const nextState: IntramuralSportsState = {
        ...state,
        members: nextMembers,
        updated_at: new Date().toISOString(),
      };
      await dbSetSetting(SETTING_KEY, nextState);
      return res.json({ success: true, data: nextState });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถย้ายคณะสีได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // POST /api/intramural-sports/allocate-random
  // สุ่มแบ่งนักเรียน/บุคลากรลงคณะสีอัตโนมัติ (สมดุลตามแผนกวิชาและระดับชั้น)
  router.post('/intramural-sports/allocate-random', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isSportsWriteAllowed(caller)) {
        return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอสำหรับการสุ่มแบ่งคณะสี' });
      }
      const state = await loadState();
      if (state.houses.length === 0) {
        return res.status(400).json({ success: false, error: 'ยังไม่มีคณะสีในระบบ' });
      }

      const includeDbRoster = Boolean(req.body?.include_college_roster);
      const keepCaptainsAndAdvisors = req.body?.keep_leaders !== false;
      const now = new Date().toISOString();

      let workingMembers: HouseMember[] = [...state.members];

      // Optionally pull real students & staff from PostgreSQL if not already in roster
      if (includeDbRoster) {
        const [dbStudents, dbUsers] = await Promise.all([
          dbListStudents().catch(() => []),
          dbListUsers().catch(() => []),
        ]);
        const existingCodes = new Set(
          workingMembers.map((m) => `${m.student_or_staff_code}|${m.full_name}`.toLowerCase())
        );

        for (const st of dbStudents.slice(0, 60)) {
          const fullName = `${st.title || ''}${st.first_name || ''} ${st.last_name || ''}`.trim();
          const key = `${st.student_code}|${fullName}`.toLowerCase();
          if (fullName && !existingCodes.has(key)) {
            existingCodes.add(key);
            workingMembers.push({
              id: `hm-st-${st.student_code}-${Math.floor(Math.random() * 1000)}`,
              house_id: state.houses[0].id,
              full_name: fullName,
              member_type: 'STUDENT',
              department_major: (st.major_name || 'ช่างยนต์').replace(/^สาขาวิชา/, '').trim(),
              grade_level: `${st.level || 'ปวช.'}${String(st.class_group || '1').split('/')[0]}`,
              role_in_house: 'สมาชิกสี',
              student_or_staff_code: st.student_code,
              created_at: now,
            });
          }
        }

        for (const usr of dbUsers.slice(0, 24)) {
          if (usr.role_code === 'STUDENT' || usr.role_code === 'PARENT') continue;
          const fullName = usr.full_name || usr.username;
          const key = `${usr.username}|${fullName}`.toLowerCase();
          if (fullName && !existingCodes.has(key)) {
            existingCodes.add(key);
            workingMembers.push({
              id: `hm-uf-${usr.id}`,
              house_id: state.houses[0].id,
              full_name: fullName,
              member_type: 'STAFF',
              department_major: usr.department?.name_th || 'บริหารงานทั่วไป',
              grade_level: 'บุคลากร',
              role_in_house: 'สมาชิกสี',
              student_or_staff_code: usr.username,
              created_at: now,
            });
          }
        }
      }

      const houseIds = state.houses.map((h) => h.id);
      const countsByHouse: Record<string, number> = {};
      houseIds.forEach((id) => {
        countsByHouse[id] = 0;
      });

      const pinned: HouseMember[] = [];
      const pool: HouseMember[] = [];

      for (const m of workingMembers) {
        if (
          keepCaptainsAndAdvisors &&
          (m.role_in_house === 'ประธานสี' || m.role_in_house === 'ครูที่ปรึกษาสี') &&
          houseIds.includes(m.house_id)
        ) {
          pinned.push(m);
          countsByHouse[m.house_id] = (countsByHouse[m.house_id] || 0) + 1;
        } else {
          pool.push(m);
        }
      }

      // Group pool by (department_major + grade_level) stratum so every major & grade level
      // is balanced across all color houses fairly!
      const strataMap = new Map<string, HouseMember[]>();
      for (const m of pool) {
        const stratumKey = `${m.member_type}::${m.department_major}::${m.grade_level}`;
        const list = strataMap.get(stratumKey) || [];
        list.push(m);
        strataMap.set(stratumKey, list);
      }

      const reallocated: HouseMember[] = [...pinned];
      const strataEntries = shuffleArray(Array.from(strataMap.entries()));

      for (const [, stratumMembers] of strataEntries) {
        const shuffled = shuffleArray(stratumMembers);
        // Track per-stratum house usage too so each major+level spreads evenly
        const stratumHouseCounts: Record<string, number> = {};
        houseIds.forEach((id) => {
          stratumHouseCounts[id] = 0;
        });

        for (const m of shuffled) {
          const sortedTargetHouses = shuffleArray(houseIds).sort((a, b) => {
            const stratumDiff = (stratumHouseCounts[a] || 0) - (stratumHouseCounts[b] || 0);
            if (stratumDiff !== 0) return stratumDiff;
            return (countsByHouse[a] || 0) - (countsByHouse[b] || 0);
          });
          const pickedHouseId = sortedTargetHouses[0];
          stratumHouseCounts[pickedHouseId] += 1;
          countsByHouse[pickedHouseId] += 1;
          reallocated.push({
            ...m,
            house_id: pickedHouseId,
          });
        }
      }

      const nextState: IntramuralSportsState = {
        ...state,
        members: reallocated,
        updated_at: now,
      };
      await dbSetSetting(SETTING_KEY, nextState);

      if (caller) {
        await deps.addAuditLog({
          id: `log-sports-alloc-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'INTRAMURAL_AUTO_ALLOCATE_HOUSES',
          target_type: 'DATA_RECORD',
          target_id: SETTING_KEY,
          details: {
            total_members: reallocated.length,
            house_counts: countsByHouse,
            include_college_roster: includeDbRoster,
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: now,
        });
      }

      return res.json({
        success: true,
        message: `สุ่มจัดคนลง ${state.houses.length} คณะสีแบบสมดุลตามแผนกวิชาและระดับชั้นสำเร็จ (${reallocated.length} คน)`,
        data: nextState,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถสุ่มแบ่งคณะสีได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // POST /api/intramural-sports/sports — Add sport category
  router.post('/intramural-sports/sports', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isSportsWriteAllowed(caller)) {
        return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอสำหรับเพิ่มชนิดกีฬา' });
      }
      const body = req.body || {};
      const name = String(body.name || '').trim();
      if (!name) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุชื่อชนิดกีฬา' });
      }
      const state = await loadState();
      const newSport: SportCategory = {
        id: `sp-${Date.now().toString().slice(-6)}`,
        name,
        category_type: ['TEAM', 'INDIVIDUAL', 'ESPORT'].includes(body.category_type)
          ? body.category_type
          : 'TEAM',
        venue_default: String(body.venue_default || 'สนามกีฬากลาง วิทยาลัยฯ').trim(),
        points_gold: Number(body.points_gold || 10),
        points_silver: Number(body.points_silver || 6),
        points_bronze: Number(body.points_bronze || 3),
        is_active: true,
      };
      const nextState: IntramuralSportsState = {
        ...state,
        sports: [...state.sports, newSport],
        updated_at: new Date().toISOString(),
      };
      await dbSetSetting(SETTING_KEY, nextState);
      return res.status(201).json({ success: true, data: nextState, sport: newSport });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถเพิ่มชนิดกีฬาได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // POST /api/intramural-sports/matches — Create new match schedule
  router.post('/intramural-sports/matches', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isSportsWriteAllowed(caller)) {
        return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอสำหรับสร้างตารางแข่งขัน' });
      }
      const body = req.body || {};
      const sportId = String(body.sport_id || '').trim();
      const houseAId = String(body.house_a_id || '').trim();
      const houseBId = String(body.house_b_id || '').trim();
      if (!sportId || !houseAId || !houseBId || houseAId === houseBId) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาเลือกชนิดกีฬาและคณะสีคู่แข่งขันที่แตกต่างกัน',
        });
      }
      const state = await loadState();
      const sport = state.sports.find((s) => s.id === sportId);
      const now = new Date().toISOString();
      const match: SportsMatch = {
        id: `match-${Date.now().toString().slice(-6)}`,
        sport_id: sportId,
        sport_name: sport?.name || String(body.sport_name || 'กีฬาภายใน'),
        match_code: String(body.match_code || `M-${state.matches.length + 1}`),
        round_name: String(body.round_name || 'รอบคัดเลือก').trim(),
        match_date: String(body.match_date || now.slice(0, 10)),
        match_time: String(body.match_time || '14:00'),
        venue: String(body.venue || sport?.venue_default || 'สนามกีฬากลาง').trim(),
        house_a_id: houseAId,
        house_b_id: houseBId,
        score_a: 0,
        score_b: 0,
        status: 'SCHEDULED',
        winner_house_id: null,
        is_medal_event: Boolean(body.is_medal_event),
        mvp_athlete_name: '',
        mvp_house_id: '',
        mvp_stat_note: '',
        updated_at: now,
      };
      const nextState: IntramuralSportsState = {
        ...state,
        matches: [match, ...state.matches],
        updated_at: now,
      };
      await dbSetSetting(SETTING_KEY, nextState);
      return res.status(201).json({ success: true, data: nextState, match });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถสร้างตารางแข่งขันได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // PUT /api/intramural-sports/matches/:id/score — Real-time Live Scoreboard & Final Result
  router.put('/intramural-sports/matches/:id/score', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isSportsWriteAllowed(caller)) {
        return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอสำหรับบันทึกคะแนน' });
      }
      const { id } = req.params;
      const body = req.body || {};
      const state = await loadState();
      const idx = state.matches.findIndex((m) => m.id === id);
      if (idx === -1) {
        return res.status(404).json({ success: false, error: 'ไม่พบคู่แข่งขันที่ต้องการอัปเดต' });
      }

      const current = state.matches[idx];
      const nextScoreA =
        body.score_a !== undefined ? Math.max(0, Math.round(Number(body.score_a))) : current.score_a;
      const nextScoreB =
        body.score_b !== undefined ? Math.max(0, Math.round(Number(body.score_b))) : current.score_b;
      const nextStatus: SportsMatchStatus = ['SCHEDULED', 'LIVE', 'FINISHED'].includes(body.status)
        ? body.status
        : current.status;

      let winnerHouseId: string | 'DRAW' | null = current.winner_house_id;
      if (nextStatus === 'FINISHED') {
        if (nextScoreA > nextScoreB) winnerHouseId = current.house_a_id;
        else if (nextScoreB > nextScoreA) winnerHouseId = current.house_b_id;
        else winnerHouseId = 'DRAW';
      } else {
        winnerHouseId = null;
      }

      const now = new Date().toISOString();
      const updatedMatch: SportsMatch = {
        ...current,
        score_a: nextScoreA,
        score_b: nextScoreB,
        status: nextStatus,
        winner_house_id: winnerHouseId,
        mvp_athlete_name:
          body.mvp_athlete_name !== undefined
            ? String(body.mvp_athlete_name).trim()
            : current.mvp_athlete_name,
        mvp_house_id:
          body.mvp_house_id !== undefined ? String(body.mvp_house_id) : current.mvp_house_id,
        mvp_stat_note:
          body.mvp_stat_note !== undefined
            ? String(body.mvp_stat_note).trim()
            : current.mvp_stat_note,
        updated_at: now,
      };

      const nextMatches = [...state.matches];
      nextMatches[idx] = updatedMatch;

      // Auto-record Gold & Silver medals if finished medal event and requested
      let nextMedals = [...state.medals];
      if (
        nextStatus === 'FINISHED' &&
        updatedMatch.is_medal_event &&
        body.auto_award_medals === true &&
        winnerHouseId &&
        winnerHouseId !== 'DRAW'
      ) {
        const loserHouseId =
          winnerHouseId === updatedMatch.house_a_id
            ? updatedMatch.house_b_id
            : updatedMatch.house_a_id;
        const eventName = `${updatedMatch.sport_name} (${updatedMatch.round_name})`;
        const alreadyAwarded = nextMedals.some((m) => m.event_name === eventName);
        if (!alreadyAwarded) {
          const seq = nextMedals.length + 1;
          nextMedals = [
            {
              id: `med-${Date.now()}-g`,
              sport_id: updatedMatch.sport_id,
              sport_name: updatedMatch.sport_name,
              event_name: eventName,
              house_id: winnerHouseId,
              medal_type: 'GOLD',
              athlete_name:
                updatedMatch.mvp_athlete_name || `ตัวแทนนักกีฬา (${updatedMatch.sport_name})`,
              department_major: 'รวมแผนกวิชา',
              grade_level: 'ปวช./ปวส.',
              awarded_date: now.slice(0, 10),
              is_mvp: Boolean(updatedMatch.mvp_athlete_name),
              mvp_score_label: updatedMatch.mvp_stat_note || 'ชนะเลิศอันดับ 1',
              certificate_no: `TRCT-SP-${state.academic_year}/${String(seq).padStart(3, '0')}`,
            },
            {
              id: `med-${Date.now()}-s`,
              sport_id: updatedMatch.sport_id,
              sport_name: updatedMatch.sport_name,
              event_name: eventName,
              house_id: loserHouseId,
              medal_type: 'SILVER',
              athlete_name: `ตัวแทนนักกีฬารองชนะเลิศ (${updatedMatch.sport_name})`,
              department_major: 'รวมแผนกวิชา',
              grade_level: 'ปวช./ปวส.',
              awarded_date: now.slice(0, 10),
              is_mvp: false,
              mvp_score_label: 'รองชนะเลิศอันดับ 1',
              certificate_no: `TRCT-SP-${state.academic_year}/${String(seq + 1).padStart(3, '0')}`,
            },
            ...nextMedals,
          ];
        }
      }

      const nextState: IntramuralSportsState = {
        ...state,
        matches: nextMatches,
        medals: nextMedals,
        updated_at: now,
      };
      await dbSetSetting(SETTING_KEY, nextState);

      if (nextStatus === 'FINISHED' && caller) {
        await deps.addAuditLog({
          id: `log-sports-score-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'INTRAMURAL_MATCH_FINALIZED',
          target_type: 'DATA_RECORD',
          target_id: updatedMatch.id,
          details: {
            sport_name: updatedMatch.sport_name,
            score: `${updatedMatch.score_a}-${updatedMatch.score_b}`,
            winner_house_id: winnerHouseId,
          },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: now,
        });
      }

      return res.json({ success: true, data: nextState, match: updatedMatch });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถอัปเดตสกอร์ได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // POST /api/intramural-sports/medals — Add medal award & athlete MVP record
  router.post('/intramural-sports/medals', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isSportsWriteAllowed(caller)) {
        return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอสำหรับบันทึกเหรียญรางวัล' });
      }
      const body = req.body || {};
      const sportId = String(body.sport_id || '').trim();
      const houseId = String(body.house_id || '').trim();
      const athleteName = String(body.athlete_name || '').trim();
      if (!sportId || !houseId || !athleteName) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุชนิดกีฬา คณะสี และชื่อนักกีฬา',
        });
      }
      const state = await loadState();
      const sport = state.sports.find((s) => s.id === sportId);
      const now = new Date().toISOString();
      const seq = state.medals.length + 1;
      const medal: MedalAwardRecord = {
        id: `med-${Date.now().toString().slice(-6)}`,
        sport_id: sportId,
        sport_name: sport?.name || String(body.sport_name || 'กีฬาภายใน'),
        event_name: String(body.event_name || sport?.name || 'รายการแข่งขัน').trim(),
        house_id: houseId,
        medal_type: ['GOLD', 'SILVER', 'BRONZE'].includes(body.medal_type) ? body.medal_type : 'GOLD',
        athlete_name: athleteName,
        department_major: String(body.department_major || 'ช่างยนต์').trim(),
        grade_level: String(body.grade_level || 'ปวช./ปวส.').trim(),
        awarded_date: String(body.awarded_date || now.slice(0, 10)),
        is_mvp: Boolean(body.is_mvp),
        mvp_score_label: String(body.mvp_score_label || '').trim(),
        certificate_no: `TRCT-SP-${state.academic_year}/${String(seq).padStart(3, '0')}`,
      };
      const nextState: IntramuralSportsState = {
        ...state,
        medals: [medal, ...state.medals],
        updated_at: now,
      };
      await dbSetSetting(SETTING_KEY, nextState);
      return res.status(201).json({ success: true, data: nextState, medal });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถบันทึกเหรียญรางวัลได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  // POST /api/intramural-sports/pr-broadcast — Send sports announcement/results to LINE OA / Telegram
  router.post('/intramural-sports/pr-broadcast', async (req: Request, res: Response) => {
    try {
      const caller = deps.getAuthUser(req);
      if (!isSportsWriteAllowed(caller)) {
        return res.status(403).json({ success: false, error: 'สิทธิ์ไม่เพียงพอสำหรับส่งประชาสัมพันธ์' });
      }
      const body = req.body || {};
      const channel: 'LINE_OA' | 'TELEGRAM' | 'BOTH' = ['LINE_OA', 'TELEGRAM', 'BOTH'].includes(
        body.channel
      )
        ? body.channel
        : 'LINE_OA';
      const posterType: 'RESULT' | 'SCHEDULE' = body.poster_type === 'SCHEDULE' ? 'SCHEDULE' : 'RESULT';
      const aspectRatio: '1:1' | '9:16' = body.aspect_ratio === '9:16' ? '9:16' : '1:1';
      const title = String(body.title || 'ประชาสัมพันธ์ผลการแข่งขันกีฬาสี').trim();
      const caption = String(body.caption || '').trim();
      if (!caption) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุข้อความประชาสัมพันธ์ก่อนส่ง' });
      }

      let apiSentCount = 0;

      if (channel === 'LINE_OA' || channel === 'BOTH') {
        const lineChannelToken = process.env.LINE_CHANNEL_ACCESS_TOKEN;
        const lineTargetId = process.env.LINE_TARGET_ID;
        const lineNotifyToken = process.env.LINE_NOTIFY_TOKEN;
        if (lineChannelToken && lineTargetId) {
          try {
            const resp = await fetch('https://api.line.me/v2/bot/message/push', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${lineChannelToken}`,
              },
              body: JSON.stringify({
                to: lineTargetId,
                messages: [{ type: 'text', text: caption.slice(0, 4900) }],
              }),
            });
            if (resp.ok) apiSentCount += 1;
          } catch {
            // Cleanly continue to fallback mode
          }
        } else if (lineNotifyToken) {
          try {
            const form = new URLSearchParams();
            form.append('message', `\n${caption.slice(0, 990)}`);
            const resp = await fetch('https://notify-api.line.me/api/notify', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                Authorization: `Bearer ${lineNotifyToken}`,
              },
              body: form.toString(),
            });
            if (resp.ok) apiSentCount += 1;
          } catch {
            // Cleanly continue to fallback mode
          }
        }
      }

      if (channel === 'TELEGRAM' || channel === 'BOTH') {
        const tgBotToken = process.env.TELEGRAM_BOT_TOKEN;
        const tgChatId = process.env.TELEGRAM_CHAT_ID;
        if (tgBotToken && tgChatId) {
          try {
            const resp = await fetch(`https://api.telegram.org/bot${tgBotToken}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: tgChatId,
                text: caption.slice(0, 4000),
              }),
            });
            if (resp.ok) apiSentCount += 1;
          } catch {
            // Cleanly continue to fallback mode
          }
        }
      }

      const deliveryMode: 'API_SENT' | 'READY_TO_SHARE' =
        apiSentCount > 0 ? 'API_SENT' : 'READY_TO_SHARE';

      const now = new Date().toISOString();
      const logEntry: PrBroadcastLog = {
        id: `pr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        channel,
        poster_type: posterType,
        aspect_ratio: aspectRatio,
        title,
        caption,
        delivery_mode: deliveryMode,
        sent_by: caller?.full_name || 'เจ้าหน้าที่ประชาสัมพันธ์กีฬา',
        sent_at: now,
      };

      const state = await loadState();
      const nextState: IntramuralSportsState = {
        ...state,
        broadcast_logs: [logEntry, ...state.broadcast_logs].slice(0, 50),
        updated_at: now,
      };
      await dbSetSetting(SETTING_KEY, nextState);

      if (caller) {
        await deps.addNotification({
          id: `ntf-sports-pr-${Date.now()}`,
          recipient_user_id: caller.id,
          title: `ประชาสัมพันธ์กีฬาสี (${channel})`,
          message:
            deliveryMode === 'API_SENT'
              ? `ส่งประกาศ "${title}" เข้าสู่ช่องทาง ${channel} เรียบร้อยแล้ว`
              : `บันทึกประกาศ "${title}" และเตรียมข้อความสำหรับแชร์เข้า ${channel} สำเร็จ (ตั้งค่า Token ใน Environment เพื่อส่งอัตโนมัติ)`,
          type: 'SYSTEM_ALERT',
          is_read: false,
          created_at: now,
        });

        await deps.addAuditLog({
          id: `log-sports-pr-${Date.now()}`,
          user_id: caller.id,
          user_name: caller.full_name,
          user_role: caller.role_code,
          action: 'INTRAMURAL_PR_BROADCAST',
          target_type: 'DATA_RECORD',
          target_id: logEntry.id,
          details: { channel, poster_type: posterType, aspect_ratio: aspectRatio, delivery_mode: deliveryMode },
          ip_address: req.ip || '127.0.0.1',
          user_agent: req.headers['user-agent'] || 'Web-Client',
          severity: 'INFO',
          is_immutable: true,
          created_at: now,
        });
      }

      return res.json({
        success: true,
        delivery_mode: deliveryMode,
        log: logEntry,
        data: nextState,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'ไม่สามารถส่งประชาสัมพันธ์ได้';
      return res.status(500).json({ success: false, error: msg });
    }
  });

  return router;
}
