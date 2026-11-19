/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Service & Router: ศูนย์สนทนาและประสานงาน (Direct Chat)
 * - Real-time WebSocket server (ws) attached to Express HTTP server on /ws/direct-chat
 * - Server-authoritative state persisted to PostgreSQL (module_entries + system_settings)
 * - Real presence tracking (online_keys broadcast on connect/disconnect)
 * - Direct integration with User Analytics Inactive Reminder -> auto-delivers to target's private DM room
 */

import { Router, type Request, type Response } from 'express';
import type http from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import {
  dbListUsers,
  dbGetUserById,
  dbListEntries,
  dbInsertEntry,
  dbGetSetting,
  dbSetSetting,
  dbInsertDirectMessage,
  dbListDirectMessages,
  dbMarkDirectMessagesRead,
  type DirectMessageRow,
  type EnrichedUser
} from '../db/pgRepository.ts';
import type { SystemAuditLog, SystemNotification } from '../types/schema.ts';
import { AUTH_COOKIE_NAME, verifyJwt } from '../utils/authHelper.ts';

export type DirectChatCategory =
  | 'EXECUTIVE_ADMIN'
  | 'TEACHER'
  | 'SUPPORT_STAFF'
  | 'GROUP_ROOM';

export interface DirectChatAttachment {
  id: string;
  name: string;
  mime_type: string;
  size_bytes: number;
  data_url: string;
  kind: 'image' | 'document';
}

export interface DirectChatMessage {
  id: string;
  room_id: string;
  room_type: 'DM' | 'GROUP' | 'BROADCAST';
  sender_id: string;
  sender_key: string;
  sender_name: string;
  sender_role: string;
  sender_position: string;
  recipient_key?: string | null;
  recipient_name?: string | null;
  text: string;
  attachments?: DirectChatAttachment[];
  is_broadcast?: boolean;
  is_system_reminder?: boolean;
  created_at: string;
}

export interface DirectChatContact {
  contact_key: string;
  user_id: string | null;
  username: string;
  full_name: string;
  position_title: string;
  department_id: string;
  department_name: string;
  category: DirectChatCategory;
  avatar_url?: string;
  is_group_room: boolean;
  room_id: string;
  member_count?: number;
}

export interface DirectChatServiceDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  addNotification: (ntf: SystemNotification) => Promise<void>;
}

const DIRECT_CHAT_DOMAIN = 'direct_chat';
const DIRECT_CHAT_ENTRY_TYPE = 'message';
const READ_CURSORS_SETTING_KEY = 'direct_chat_read_cursors';

export function normalizePersonKey(fullName: string): string {
  return String(fullName || '').trim().replace(/\s+/g, ' ');
}

export function buildDmRoomId(personKeyA: string, personKeyB: string): string {
  const a = normalizePersonKey(personKeyA);
  const b = normalizePersonKey(personKeyB);
  const sorted = [a, b].sort((x, y) => x.localeCompare(y, 'th'));
  return `dm:${sorted[0]}||${sorted[1]}`;
}

export function canUserBroadcast(user: EnrichedUser | null): boolean {
  if (!user) return false;
  if (
    user.role_code === 'SUPER_ADMIN' ||
    user.role_code === 'DEPUTY_ADMIN' ||
    user.role_code === 'DEPARTMENT_ADMIN'
  ) {
    return true;
  }
  return /หัวหน้ากลุ่มงาน|ผู้อำนวยการ|รองผู้อำนวยการ/i.test(user.position_title || '');
}

const GROUP_CHAT_ROOMS: DirectChatContact[] = [
  {
    contact_key: 'group:all-college',
    user_id: null,
    username: 'all-college',
    full_name: 'ห้องประกาศและประสานงานรวมวิทยาลัยฯ',
    position_title: 'ช่องทางการสื่อสารรวมผู้บริหาร ครู และบุคลากรทุกคน (รองรับ Broadcast)',
    department_id: 'ALL',
    department_name: 'ทุกกลุ่มงานและสาขาวิชา',
    category: 'GROUP_ROOM',
    is_group_room: true,
    room_id: 'group:all-college',
    member_count: 58
  },
  {
    contact_key: 'group:dept-resource',
    user_id: null,
    username: 'dept-resource',
    full_name: 'ห้องแชทกลุ่มงานบริหารทรัพยากร',
    position_title: 'หัวหน้ากลุ่มงาน: นางธนพร สิงห์เสนา • สารบรรณ/บุคคล/พัสดุ/การเงิน/อาคาร',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'GROUP_ROOM',
    is_group_room: true,
    room_id: 'group:dept-resource',
    member_count: 16
  },
  {
    contact_key: 'group:dept-plan',
    user_id: null,
    username: 'dept-plan',
    full_name: 'ห้องแชทกลุ่มงานแผนและงบประมาณ',
    position_title: 'หัวหน้ากลุ่มงาน: นายเตชินทร์พัฒน์ แสงประจักร • แผนงาน/ศูนย์ข้อมูล MIS/SAR',
    department_id: 'dept-plan',
    department_name: 'กลุ่มงานแผนและงบประมาณ',
    category: 'GROUP_ROOM',
    is_group_room: true,
    room_id: 'group:dept-plan',
    member_count: 5
  },
  {
    contact_key: 'group:dept-acad',
    user_id: null,
    username: 'dept-acad',
    full_name: 'ห้องแชทกลุ่มงานวิชาการและ 10 สาขาวิชา',
    position_title: 'หัวหน้ากลุ่มงาน: นางสาวศิริวดี ภูมี • หลักสูตร/วัดผล/ทะเบียน/ห้องสมุด',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'GROUP_ROOM',
    is_group_room: true,
    room_id: 'group:dept-acad',
    member_count: 30
  },
  {
    contact_key: 'group:dept-student',
    user_id: null,
    username: 'dept-student',
    full_name: 'ห้องแชทกลุ่มงานพัฒนานักเรียน นักศึกษา',
    position_title: 'หัวหน้ากลุ่มงาน: นางสาวกัญญลักษณ์ ขอบอรัญเลิศสิน • กิจกรรม/ปกครอง/แนะแนว',
    department_id: 'dept-student',
    department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    category: 'GROUP_ROOM',
    is_group_room: true,
    room_id: 'group:dept-student',
    member_count: 4
  },
  {
    contact_key: 'group:dept-strategy',
    user_id: null,
    username: 'dept-strategy',
    full_name: 'ห้องแชทกลุ่มงานกลยุทธ์และความร่วมมือ',
    position_title: 'หัวหน้ากลุ่มงาน: นางสาวภัคธินันท์ ฉัตรสิริสันต์ • MOU EEC/ศูนย์บ่มเพาะ',
    department_id: 'dept-strategy',
    department_name: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    category: 'GROUP_ROOM',
    is_group_room: true,
    room_id: 'group:dept-strategy',
    member_count: 4
  }
];

interface SeedChatContact {
  username: string;
  full_name: string;
  position_title: string;
  department_id: string;
  department_name: string;
  category: Exclude<DirectChatCategory, 'GROUP_ROOM'>;
}

const DEFAULT_STAFF_CONTACTS: SeedChatContact[] = [
  // ผู้บริหาร / แอดมิน
  {
    username: 'director.supranee',
    full_name: 'นางสาวสุปราณี เสาวคนธ์',
    position_title: 'รักษาการในตำแหน่ง ผู้อำนวยการสถานศึกษา',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'EXECUTIVE_ADMIN'
  },
  {
    username: 'thanaporn.s',
    full_name: 'นางธนพร สิงห์เสนา',
    position_title: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'EXECUTIVE_ADMIN'
  },
  {
    username: 'techinpat.s',
    full_name: 'นายเตชินทร์พัฒน์ แสงประจักร',
    position_title: 'หัวหน้ากลุ่มงานแผนและงบประมาณ / ผู้ดูแลระบบหลัก',
    department_id: 'dept-plan',
    department_name: 'กลุ่มงานแผนและงบประมาณ',
    category: 'EXECUTIVE_ADMIN'
  },
  {
    username: 'siriwadee.p',
    full_name: 'นางสาวศิริวดี ภูมี',
    position_title: 'หัวหน้ากลุ่มงานวิชาการ',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'EXECUTIVE_ADMIN'
  },
  {
    username: 'kanyalak.k',
    full_name: 'นางสาวกัญญลักษณ์ ขอบอรัญเลิศสิน',
    position_title: 'หัวหน้ากลุ่มงานพัฒนานักเรียน นักศึกษา',
    department_id: 'dept-student',
    department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    category: 'EXECUTIVE_ADMIN'
  },
  {
    username: 'pakthinan.c',
    full_name: 'นางสาวภัคธินันท์ ฉัตรสิริสันต์',
    position_title: 'หัวหน้ากลุ่มงานกลยุทธ์และความร่วมมือ',
    department_id: 'dept-strategy',
    department_name: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    category: 'EXECUTIVE_ADMIN'
  },

  // เจ้าหน้าที่สายสนับสนุน
  {
    username: 'phanita.s',
    full_name: 'นางสาวภนิตา ศรีสวัสดิ์',
    position_title: 'เจ้าหน้าที่งานบริหารงานทั่วไป / สำนักงานผู้อำนวยการ',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'jiraporn.w',
    full_name: 'นางสาวจิราภรณ์ วงศ์สกุล',
    position_title: 'เจ้าหน้าที่งานบุคลากร',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'kamolthip.r',
    full_name: 'นางสาวกมลทิพย์ รัตนากร',
    position_title: 'เจ้าหน้าที่งานการเงิน',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'supawadee.t',
    full_name: 'นางสาวสุภาวดี ทองประเสริฐ',
    position_title: 'เจ้าหน้าที่งานบัญชี',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'anucha.p',
    full_name: 'นายอนุชา พงษ์สวัสดิ์',
    position_title: 'เจ้าหน้าที่งานพัสดุ',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'paweena.s',
    full_name: 'นางสาวปวีณา ศรีสุวรรณ',
    position_title: 'เจ้าหน้าที่งานพัสดุและสินทรัพย์',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'somsak.j',
    full_name: 'นายสมศักดิ์ เจริญผล',
    position_title: 'เจ้าหน้าที่งานอาคารสถานที่',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'weerachai.s',
    full_name: 'นายวีระชัย ศรีเมือง',
    position_title: 'เจ้าหน้าที่งานยานพาหนะและสถานที่',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'pimpa.w',
    full_name: 'นางสาวพิมพา วัฒนชัย',
    position_title: 'เจ้าหน้าที่งานทะเบียน',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'pongsakorn.sv',
    full_name: 'นายพงศกร ศรีวิไล',
    position_title: 'เจ้าหน้าที่ดูแลระบบภูมิทัศน์และสิ่งแวดล้อม',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'duangjai.r',
    full_name: 'นางสาวดวงใจ รุ่งโรจน์',
    position_title: 'เจ้าหน้าที่บริการทั่วไป',
    department_id: 'dept-resource',
    department_name: 'กลุ่มงานบริหารทรัพยากร',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'kamonchanok.p',
    full_name: 'นางสาวกมลชนก พงศ์ไพบูลย์',
    position_title: 'เจ้าหน้าที่งานวางแผนและงบประมาณ',
    department_id: 'dept-plan',
    department_name: 'กลุ่มงานแผนและงบประมาณ',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'sunisa.s',
    full_name: 'นางสาวสุนิสา แสงทอง',
    position_title: 'เจ้าหน้าที่งานศูนย์ข้อมูลสารสนเทศและประกันคุณภาพ',
    department_id: 'dept-plan',
    department_name: 'กลุ่มงานแผนและงบประมาณ',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'waranya.s',
    full_name: 'นางสาววรัญญา สุขสวัสดิ์',
    position_title: 'เจ้าหน้าที่งานพัฒนาหลักสูตรการเรียนการสอน',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'chonthicha.i',
    full_name: 'นางสาวชลธิชา อินทร์ทอง',
    position_title: 'เจ้าหน้าที่งานวัดผลและประเมินผล',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'nanthawan.j',
    full_name: 'นางสาวนันทวัน เจริญสุข',
    position_title: 'เจ้าหน้าที่งานวิทยบริการและห้องสมุด / ทวิภาคี',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'nattawut.s',
    full_name: 'นายณัฐวุฒิ ศรีมงคล',
    position_title: 'เจ้าหน้าที่งานพัฒนานักเรียน นักศึกษา และกิจกรรม',
    department_id: 'dept-student',
    department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'somchai.n',
    full_name: 'นายสมชาย นิยมธรรม',
    position_title: 'เจ้าหน้าที่งานสวัสดิการพยาบาลและเยี่ยมบ้าน',
    department_id: 'dept-student',
    department_name: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'praewpan.w',
    full_name: 'นางสาวแพรวพรรณ วัฒนกิจ',
    position_title: 'เจ้าหน้าที่งานความร่วมมือและศูนย์บ่มเพาะวิสาหกิจ',
    department_id: 'dept-strategy',
    department_name: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    category: 'SUPPORT_STAFF'
  },
  {
    username: 'krit.w',
    full_name: 'นายกฤตภาส วรโชติ',
    position_title: 'เจ้าหน้าที่งานวิจัยพัฒนานวัตกรรมและสิ่งประดิษฐ์',
    department_id: 'dept-strategy',
    department_name: 'กลุ่มงานกลยุทธ์และความร่วมมือ',
    category: 'SUPPORT_STAFF'
  },

  // ครูผู้สอน (10 สาขาวิชา + หมวดวิชาสมรรถนะแกนกลาง)
  {
    username: 'komsan.y',
    full_name: 'นายคมสันต์ ยานยนต์กิจ',
    position_title: 'หัวหน้าสาขาวิชาช่างยนต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'sompop.j',
    full_name: 'นายสมภพ เจริญช่าง',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างยนต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'ekachai.w',
    full_name: 'นายเอกชัย วงศ์สมบูรณ์',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างยนต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'wichai.c',
    full_name: 'นายวิชัย ชาญช่างกล',
    position_title: 'หัวหน้าสาขาวิชาช่างกลโรงงาน / เทคนิคการผลิต',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'surasak.p',
    full_name: 'นายสุรศักดิ์ พงษ์ไพบูลย์',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างกลโรงงาน',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'kriengkrai.s',
    full_name: 'นายเกรียงไกร ศรีสวัสดิ์',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเทคนิคการผลิต',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'thanakorn.sw',
    full_name: 'นายธนากร ศรีวิชัย',
    position_title: 'หัวหน้าสาขาวิชาช่างเชื่อมโลหะ',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'prakit.w',
    full_name: 'นายประกิต วงศ์ช่างเชื่อม',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างเชื่อมโลหะ',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'pongpat.a',
    full_name: 'นายพงศ์พัฒน์ อัศวเดช',
    position_title: 'หัวหน้าสาขาวิชาช่างไฟฟ้ากำลัง / ไฟฟ้า',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'teerapong.w',
    full_name: 'นายธีรพงษ์ วงศ์ประเสริฐ',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างไฟฟ้ากำลัง',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'panupong.j',
    full_name: 'นายภาณุพงศ์ เจริญรัตน์',
    position_title: 'ครูผู้สอนประจำสาขาวิชาไฟฟ้าและอิเล็กทรอนิกส์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'anucha.tk',
    full_name: 'นายอนุชา ทองคำ',
    position_title: 'หัวหน้าสาขาวิชาช่างอิเล็กทรอนิกส์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'suriya.e',
    full_name: 'นายสุริยะ แสงอิเล็กทรอนิกส์',
    position_title: 'ครูผู้สอนประจำสาขาวิชาช่างอิเล็กทรอนิกส์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'kittipong.n',
    full_name: 'นายกิตติพงศ์ นวัตกรรมดี',
    position_title: 'หัวหน้าสาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'chanon.r',
    full_name: 'นายชานนท์ รัตนวิจิตร',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'thanyachanok.s',
    full_name: 'นางสาวธัญชนก ศรีวิเศษ',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเมคคาทรอนิกส์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'thanakrit.ev',
    full_name: 'นายธนกฤต พลังงานสะอาด',
    position_title: 'หัวหน้าสาขาวิชาเทคนิคยานยนต์ไฟฟ้า',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'supanat.ev',
    full_name: 'นายศุภณัฐ เทคโนโลยียานยนต์',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเทคนิคยานยนต์ไฟฟ้า',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'poramin.sr',
    full_name: 'นายปรมินทร์ ศรีระยอง',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเทคนิคยานยนต์ไฟฟ้า',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'araya.tp',
    full_name: 'นางสาวอารยา ทองประเสริฐ',
    position_title: 'ครูผู้สอนประจำสาขาวิชาเทคโนโลยีธุรกิจดิจิทัลและสารสนเทศ',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'peerapat.wk',
    full_name: 'นายพีรพัฒน์ วัฒนกุล',
    position_title: 'ครูผู้สอนวิชาคณิตศาสตร์และเทคโนโลยีสารสนเทศประยุกต์',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'nattida.p',
    full_name: 'นางสาวณัฐธิดา พาณิชย์เจริญ',
    position_title: 'หัวหน้าสาขาวิชาการจัดการธุรกิจค้าปลีก',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'piyachat.t',
    full_name: 'นางสาวปิยะฉัตร ทองดี',
    position_title: 'ครูผู้สอนประจำสาขาวิชาการจัดการธุรกิจค้าปลีก',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'worameth.s',
    full_name: 'นายวรเมธ ศรีวัฒนา',
    position_title: 'ครูผู้สอนประจำสาขาวิชาธุรกิจการค้าสมัยใหม่',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'pattraporn.l',
    full_name: 'นางสาวภัทราพร เลิศบริการ',
    position_title: 'หัวหน้าสาขาวิชาการท่องเที่ยว / การโรงแรม',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'chanidapa.w',
    full_name: 'นางสาวชนิดาภา วงศ์สุวรรณ',
    position_title: 'ครูผู้สอนประจำสาขาวิชาการโรงแรม',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'apisit.s',
    full_name: 'นายอภิสิทธิ์ สายชล',
    position_title: 'ครูผู้สอนประจำสาขาวิชาการท่องเที่ยว',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'narumon.j',
    full_name: 'นางสาวนฤมล จันทร์ทอง',
    position_title: 'หัวหน้าหมวดวิชาสมรรถนะแกนกลาง',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'siriporn.w',
    full_name: 'นางสาวศิริพร วงศ์สว่าง',
    position_title: 'ครูผู้สอนวิชาภาษาไทยและการสื่อสาร',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'alisa.k',
    full_name: 'นางสาวอลิสา เกียรติขจร',
    position_title: 'ครูผู้สอนวิชาภาษาอังกฤษเพื่อการสื่อสารอาชีพ',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  },
  {
    username: 'jakkrit.t',
    full_name: 'นายจักรกฤษณ์ ทองแท้',
    position_title: 'ครูผู้สอนวิชาสังคมศึกษา พลศึกษา และหน้าที่พลเมือง',
    department_id: 'dept-acad',
    department_name: 'กลุ่มงานวิชาการ',
    category: 'TEACHER'
  }
];

function classifyContactCategory(
  roleCode: string,
  positionTitle: string
): Exclude<DirectChatCategory, 'GROUP_ROOM'> {
  if (
    roleCode === 'SUPER_ADMIN' ||
    roleCode === 'DEPUTY_ADMIN' ||
    roleCode === 'DEPARTMENT_ADMIN' ||
    /ผู้อำนวยการ|รองผู้อำนวยการ|หัวหน้ากลุ่มงาน|ผู้บริหาร|แอดมิน/i.test(positionTitle)
  ) {
    return 'EXECUTIVE_ADMIN';
  }
  if (
    roleCode === 'TEACHER' ||
    roleCode === 'MODULE_LEAD' ||
    /ครู|อาจารย์|หัวหน้าสาขา|หัวหน้าหมวด/i.test(positionTitle)
  ) {
    return 'TEACHER';
  }
  return 'SUPPORT_STAFF';
}

function mapDeptIdToThaiName(deptId?: string | null): string {
  switch (deptId) {
    case 'dept-resource':
      return 'กลุ่มงานบริหารทรัพยากร';
    case 'dept-plan':
      return 'กลุ่มงานแผนและงบประมาณ';
    case 'dept-acad':
      return 'กลุ่มงานวิชาการ';
    case 'dept-student':
      return 'กลุ่มงานพัฒนานักเรียน นักศึกษา';
    case 'dept-strategy':
      return 'กลุ่มงานกลยุทธ์และความร่วมมือ';
    default:
      return 'กลุ่มงานวิชาการ';
  }
}

function parseCookiesHeader(cookieHeader?: string): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const key = part.slice(0, idx).trim();
      const val = decodeURIComponent(part.slice(idx + 1).trim());
      result[key] = val;
    }
  }
  return result;
}

interface WsClientSession {
  userId: string;
  personKey: string;
  fullName: string;
  roleCode: string;
  username: string;
}

export function createDirectChatService(deps: DirectChatServiceDeps) {
  const router = Router();
  const wss = new WebSocketServer({ noServer: true });
  const activeClients = new Map<WebSocket, WsClientSession>();

  const getOnlineKeys = (): string[] => {
    const keys = new Set<string>();
    for (const session of activeClients.values()) {
      if (session.personKey) keys.add(session.personKey);
      if (session.userId) keys.add(session.userId);
      if (session.username) keys.add(session.username);
    }
    return Array.from(keys);
  };

  const broadcastWsEvent = (payload: Record<string, unknown>) => {
    const serialized = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.send(serialized);
        } catch {
          // Ignore broken socket
        }
      }
    }
  };

  const broadcastPresence = () => {
    broadcastWsEvent({
      type: 'presence:updated',
      online_keys: getOnlineKeys(),
      timestamp: new Date().toISOString()
    });
  };

  const attachWebSocketServer = (httpServer: http.Server) => {
    httpServer.on('upgrade', async (req, socket, head) => {
      try {
        const urlObj = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
        if (urlObj.pathname !== '/ws/direct-chat') {
          return;
        }

        const queryToken = urlObj.searchParams.get('token');
        const cookies = parseCookiesHeader(req.headers.cookie);
        const token = queryToken || cookies[AUTH_COOKIE_NAME] || null;
        const claims = token ? verifyJwt(token) : null;

        if (!claims?.userId) {
          socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');
          socket.destroy();
          return;
        }

        const dbUser = await dbGetUserById(claims.userId).catch(() => null);
        const fullName = dbUser?.full_name || claims.username || claims.email || claims.userId;
        const session: WsClientSession = {
          userId: claims.userId,
          personKey: normalizePersonKey(fullName),
          fullName,
          roleCode: dbUser?.role_code || claims.roleCode,
          username: dbUser?.username || claims.username
        };

        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req, session);
        });
      } catch {
        socket.destroy();
      }
    });

    wss.on('connection', (ws: WebSocket, _req: http.IncomingMessage, session: WsClientSession) => {
      activeClients.set(ws, session);
      try {
        ws.send(
          JSON.stringify({
            type: 'ws:connected',
            self_key: session.personKey,
            online_keys: getOnlineKeys()
          })
        );
      } catch {
        // Ignore
      }
      broadcastPresence();

      ws.on('message', (raw) => {
        try {
          const parsed = JSON.parse(String(raw || '{}'));
          if (parsed?.type === 'ping') {
            ws.send(JSON.stringify({ type: 'pong', online_keys: getOnlineKeys() }));
          }
        } catch {
          // Ignore malformed WS frame
        }
      });

      ws.on('close', () => {
        activeClients.delete(ws);
        broadcastPresence();
      });

      ws.on('error', () => {
        activeClients.delete(ws);
      });
    });
  };

  // Called automatically from User Analytics ("ส่งข้อความแจ้งเตือน") to drop directly into recipient's private DM chat!
  const pushSystemReminderToDirectChat = async (params: {
    senderUser: EnrichedUser;
    targetUserId?: string | null;
    targetName: string;
    targetPosition?: string;
    departmentName?: string;
    message: string;
  }): Promise<DirectChatMessage> => {
    const senderKey = normalizePersonKey(params.senderUser.full_name);
    const recipientKey = normalizePersonKey(params.targetName);
    const roomId = buildDmRoomId(senderKey, recipientKey);
    const now = new Date().toISOString();

    const chatMsg: DirectChatMessage = {
      id: `dmsg-rem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      room_id: roomId,
      room_type: 'DM',
      sender_id: params.senderUser.id,
      sender_key: senderKey,
      sender_name: params.senderUser.full_name,
      sender_role: params.senderUser.role_code,
      sender_position: params.senderUser.position_title || 'ผู้ดูแลระบบหลัก (Super Admin)',
      recipient_key: recipientKey,
      recipient_name: params.targetName,
      text: params.message,
      attachments: [],
      is_broadcast: false,
      is_system_reminder: true,
      created_at: now
    };

    await dbInsertEntry(
      DIRECT_CHAT_DOMAIN,
      DIRECT_CHAT_ENTRY_TYPE,
      `แจ้งเตือนอัตโนมัติถึง ${params.targetName}`,
      'DELIVERED',
      chatMsg,
      params.senderUser.id
    );

    await dbInsertDirectMessage({
      sender_id: params.senderUser.id,
      sender_name: params.senderUser.full_name,
      receiver_id: params.targetUserId || recipientKey,
      department_room: roomId,
      message_text: params.message,
      attachment_url: null,
      is_read: false
    }).catch(() => {});

    broadcastWsEvent({
      type: 'message:created',
      message: chatMsg
    });

    return chatMsg;
  };

  // Helper: Require authenticated staff/teacher/executive user
  const requireStaffCaller = (req: Request, res: Response): EnrichedUser | null => {
    const caller = deps.getAuthUser(req);
    if (!caller) {
      res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งานศูนย์สนทนา' });
      return null;
    }
    if (
      caller.role_code === 'STUDENT' ||
      caller.role_code === 'PARENT' ||
      caller.login_mode === 'EXTERNAL_GUEST'
    ) {
      res.status(403).json({
        success: false,
        error: 'ศูนย์สนทนาและประสานงาน (Direct Chat) สงวนสิทธิ์สำหรับบุคลากร ครู และผู้บริหารวิทยาลัยฯ'
      });
      return null;
    }
    return caller;
  };

  // GET /api/direct-chat/bootstrap
  router.get('/direct-chat/bootstrap', async (req: Request, res: Response) => {
    const caller = requireStaffCaller(req, res);
    if (!caller) return;

    try {
      const selfKey = normalizePersonKey(caller.full_name);

      const [dbUsers, rawMessages, pgDirectMessages, allReadCursors, directoryState] = await Promise.all([
        dbListUsers().catch(() => [] as EnrichedUser[]),
        dbListEntries<DirectChatMessage>(DIRECT_CHAT_DOMAIN, DIRECT_CHAT_ENTRY_TYPE).catch(() => []),
        dbListDirectMessages(500).catch(() => [] as DirectMessageRow[]),
        dbGetSetting<Record<string, Record<string, string>>>(READ_CURSORS_SETTING_KEY, {}).catch(
          () => ({} as Record<string, Record<string, string>>)
        ),
        dbGetSetting<any>('personnel_directory_state', null).catch(() => null)
      ]);

      // Build unified deduplicated contact list (personnel + group rooms)
      const byPersonKey = new Map<string, DirectChatContact>();

      // 1) Baseline TRCT staff & teachers roster
      for (const s of DEFAULT_STAFF_CONTACTS) {
        const key = normalizePersonKey(s.full_name);
        if (key === selfKey) continue;
        byPersonKey.set(key, {
          contact_key: key,
          user_id: null,
          username: s.username,
          full_name: s.full_name,
          position_title: s.position_title,
          department_id: s.department_id,
          department_name: s.department_name,
          category: s.category,
          is_group_room: false,
          room_id: buildDmRoomId(selfKey, key)
        });
      }

      // 2) Merge directory state entries if any new members were added
      if (directoryState) {
        const supportDepts = Array.isArray(directoryState.support_departments)
          ? directoryState.support_departments
          : [];
        for (const dept of supportDepts) {
          const deptId =
            dept.id === 'sup-dept-1'
              ? 'dept-resource'
              : dept.id === 'sup-dept-2'
              ? 'dept-plan'
              : dept.id === 'sup-dept-3'
              ? 'dept-acad'
              : dept.id === 'sup-dept-4'
              ? 'dept-student'
              : 'dept-strategy';
          const deptName = mapDeptIdToThaiName(deptId);
          const people = [dept.head, ...(Array.isArray(dept.members) ? dept.members : [])].filter(
            Boolean
          );
          for (const p of people) {
            const key = normalizePersonKey(p.full_name);
            if (!key || key === selfKey || byPersonKey.has(key)) continue;
            byPersonKey.set(key, {
              contact_key: key,
              user_id: null,
              username: p.id || 'staff',
              full_name: p.full_name,
              position_title: p.position_title || 'บุคลากรสายสนับสนุน',
              department_id: deptId,
              department_name: deptName,
              category: classifyContactCategory('STAFF', p.position_title || ''),
              avatar_url: p.photo_url || undefined,
              is_group_room: false,
              room_id: buildDmRoomId(selfKey, key)
            });
          }
        }
      }

      // 3) Merge real PostgreSQL staff/teacher/executive accounts
      const staffDbUsers = dbUsers.filter(
        (u) =>
          u.role_code !== 'STUDENT' &&
          u.role_code !== 'PARENT' &&
          u.login_mode !== 'EXTERNAL_GUEST' &&
          u.status !== 'deleted'
      );

      for (const u of staffDbUsers) {
        const key = normalizePersonKey(u.full_name);
        if (!key || key === selfKey || u.id === caller.id) continue;
        const existing = byPersonKey.get(key);
        if (existing) {
          existing.user_id = u.id;
          existing.username = u.username || existing.username;
          existing.avatar_url = u.avatar_url || existing.avatar_url;
          if (
            u.role_code === 'SUPER_ADMIN' ||
            u.role_code === 'DEPUTY_ADMIN' ||
            u.role_code === 'DEPARTMENT_ADMIN'
          ) {
            existing.category = 'EXECUTIVE_ADMIN';
          }
        } else {
          byPersonKey.set(key, {
            contact_key: key,
            user_id: u.id,
            username: u.username,
            full_name: u.full_name,
            position_title: u.position_title || 'บุคลากรวิทยาลัยฯ',
            department_id: u.department_id || 'dept-acad',
            department_name: mapDeptIdToThaiName(u.department_id),
            category: classifyContactCategory(u.role_code, u.position_title || ''),
            avatar_url: u.avatar_url || undefined,
            is_group_room: false,
            room_id: buildDmRoomId(selfKey, key)
          });
        }
      }

      const contacts: DirectChatContact[] = [
        ...Array.from(byPersonKey.values()).sort((a, b) =>
          a.full_name.localeCompare(b.full_name, 'th')
        ),
        ...GROUP_CHAT_ROOMS
      ];

      // Merge any rows from public.direct_messages that are not already present in rawMessages
      const mergedMessages: DirectChatMessage[] = rawMessages.filter(
        (m): m is DirectChatMessage => Boolean(m && m.id && m.room_id)
      );
      for (const row of pgDirectMessages) {
        const rowTs = new Date(row.created_at).getTime();
        const alreadyExists = mergedMessages.some(
          (m) =>
            m.id === row.id ||
            (m.sender_id === row.sender_id &&
              m.text === row.message_text &&
              Math.abs(new Date(m.created_at).getTime() - rowTs) < 5000)
        );
        if (alreadyExists) continue;
        const senderKey = normalizePersonKey(row.sender_name || row.sender_id);
        const isBroadcast = row.receiver_id === 'ALL';
        const isGroupRoom = !isBroadcast && Boolean(row.department_room?.startsWith('group:'));
        const receiverKey = isBroadcast || isGroupRoom ? null : normalizePersonKey(row.receiver_id);
        const roomId = isBroadcast
          ? row.department_room || 'group:all-college'
          : isGroupRoom
          ? String(row.department_room)
          : row.department_room || buildDmRoomId(senderKey, receiverKey || row.receiver_id);
        mergedMessages.push({
          id: row.id,
          room_id: roomId,
          room_type: isBroadcast ? 'BROADCAST' : isGroupRoom ? 'GROUP' : 'DM',
          sender_id: row.sender_id,
          sender_key: senderKey,
          sender_name: row.sender_name,
          sender_role: 'STAFF',
          sender_position: 'บุคลากรวิทยาลัยฯ',
          recipient_key: receiverKey,
          recipient_name: isBroadcast ? 'บุคลากรและครูทุกคน (Broadcast)' : isGroupRoom ? null : row.receiver_id,
          text: row.message_text,
          attachments: row.attachment_url
            ? [
                {
                  id: `att-${row.id}`,
                  name: 'ไฟล์แนบ',
                  mime_type: row.attachment_url.startsWith('data:image/') ? 'image/png' : 'application/octet-stream',
                  size_bytes: 0,
                  data_url: row.attachment_url,
                  kind: row.attachment_url.startsWith('data:image/') ? 'image' : 'document'
                }
              ]
            : [],
          is_broadcast: isBroadcast,
          is_system_reminder: false,
          created_at: row.created_at
        });
      }

      // Filter messages visible to caller (all group rooms + broadcasts + DMs involving caller)
      const visibleMessages = mergedMessages
        .filter((m) => {
          if (m.room_id.startsWith('group:')) return true;
          if (m.is_broadcast) return true;
          if (m.sender_key === selfKey || m.recipient_key === selfKey) return true;
          if (m.sender_id === caller.id) return true;
          if (m.room_id.startsWith('dm:')) {
            const pair = m.room_id.slice(3).split('||');
            return pair.includes(selfKey);
          }
          return false;
        })
        .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());

      const userReadCursors = allReadCursors[selfKey] || {};
      const onlineKeys = Array.from(new Set([...getOnlineKeys(), selfKey, caller.id]));

      return res.json({
        success: true,
        data: {
          self_key: selfKey,
          can_broadcast: canUserBroadcast(caller),
          contacts,
          messages: visibleMessages,
          read_cursors: userReadCursors,
          online_keys: onlineKeys
        }
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถโหลดข้อมูลศูนย์สนทนาได้'
      });
    }
  });

  // POST /api/direct-chat/messages
  router.post('/direct-chat/messages', async (req: Request, res: Response) => {
    const caller = requireStaffCaller(req, res);
    if (!caller) return;

    try {
      const roomId = String(req.body?.room_id || '').trim();
      const recipientKey = req.body?.recipient_key
        ? normalizePersonKey(String(req.body.recipient_key))
        : null;
      const recipientName = req.body?.recipient_name ? String(req.body.recipient_name).trim() : null;
      const text = String(req.body?.text || '').trim();
      const rawAttachments = Array.isArray(req.body?.attachments) ? req.body.attachments : [];

      if (!roomId) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุห้องสนทนา' });
      }
      if (!text && rawAttachments.length === 0) {
        return res.status(400).json({ success: false, error: 'กรุณาพิมพ์ข้อความหรือแนบไฟล์ก่อนส่ง' });
      }

      const attachments: DirectChatAttachment[] = rawAttachments.slice(0, 5).map((att: any, idx: number) => ({
        id: String(att.id || `att-${Date.now()}-${idx}`),
        name: String(att.name || 'attachment').slice(0, 160),
        mime_type: String(att.mime_type || 'application/octet-stream'),
        size_bytes: Number(att.size_bytes || 0),
        data_url: String(att.data_url || ''),
        kind: String(att.mime_type || '').startsWith('image/') ? 'image' : 'document'
      }));

      const selfKey = normalizePersonKey(caller.full_name);
      const isGroup = roomId.startsWith('group:');
      const canonicalRoomId = isGroup
        ? roomId
        : recipientKey
        ? buildDmRoomId(selfKey, recipientKey)
        : roomId;

      const now = new Date().toISOString();
      const chatMsg: DirectChatMessage = {
        id: `dmsg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        room_id: canonicalRoomId,
        room_type: isGroup ? 'GROUP' : 'DM',
        sender_id: caller.id,
        sender_key: selfKey,
        sender_name: caller.full_name,
        sender_role: caller.role_code,
        sender_position: caller.position_title || 'บุคลากรวิทยาลัยฯ',
        recipient_key: isGroup ? null : recipientKey,
        recipient_name: isGroup ? null : recipientName,
        text,
        attachments,
        is_broadcast: false,
        is_system_reminder: false,
        created_at: now
      };

      await dbInsertEntry(
        DIRECT_CHAT_DOMAIN,
        DIRECT_CHAT_ENTRY_TYPE,
        isGroup ? `แชทกลุ่ม ${canonicalRoomId}` : `แชทส่วนตัว ${caller.full_name} → ${recipientName || recipientKey}`,
        'SENT',
        chatMsg,
        caller.id
      );

      await dbInsertDirectMessage({
        sender_id: caller.id,
        sender_name: caller.full_name,
        receiver_id: isGroup ? canonicalRoomId : recipientKey || canonicalRoomId,
        department_room: canonicalRoomId,
        message_text: chatMsg.text || (attachments[0]?.name ? `[ไฟล์แนบ] ${attachments[0].name}` : ''),
        attachment_url: attachments[0]?.data_url || null,
        is_read: false
      }).catch(() => {});

      // Mark sender's own read cursor up to now
      const allCursors = await dbGetSetting<Record<string, Record<string, string>>>(
        READ_CURSORS_SETTING_KEY,
        {}
      ).catch(() => ({} as Record<string, Record<string, string>>));
      const nextCursors = {
        ...allCursors,
        [selfKey]: {
          ...(allCursors[selfKey] || {}),
          [canonicalRoomId]: now
        }
      };
      await dbSetSetting(READ_CURSORS_SETTING_KEY, nextCursors).catch(() => {});

      broadcastWsEvent({
        type: 'message:created',
        message: chatMsg
      });

      return res.json({
        success: true,
        data: chatMsg
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถส่งข้อความได้'
      });
    }
  });

  // POST /api/direct-chat/broadcast (เฉพาะแอดมินหลัก แอดมินรอง และหัวหน้ากลุ่มงาน)
  router.post('/direct-chat/broadcast', async (req: Request, res: Response) => {
    const caller = requireStaffCaller(req, res);
    if (!caller) return;

    if (!canUserBroadcast(caller)) {
      return res.status(403).json({
        success: false,
        error: 'สงวนสิทธิ์เฉพาะแอดมินหลัก และหัวหน้ากลุ่มงานเท่านั้นในการส่งข้อความประกาศด่วนถึงทุกคน'
      });
    }

    try {
      const title = String(req.body?.title || 'ประกาศด่วนจากผู้บริหาร / หัวหน้ากลุ่มงาน').trim();
      const text = String(req.body?.text || '').trim();
      const rawAttachments = Array.isArray(req.body?.attachments) ? req.body.attachments : [];

      if (!text && rawAttachments.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'กรุณาระบุข้อความประกาศด่วนก่อนส่ง'
        });
      }

      const attachments: DirectChatAttachment[] = rawAttachments.slice(0, 5).map((att: any, idx: number) => ({
        id: String(att.id || `batt-${Date.now()}-${idx}`),
        name: String(att.name || 'attachment').slice(0, 160),
        mime_type: String(att.mime_type || 'application/octet-stream'),
        size_bytes: Number(att.size_bytes || 0),
        data_url: String(att.data_url || ''),
        kind: String(att.mime_type || '').startsWith('image/') ? 'image' : 'document'
      }));

      const selfKey = normalizePersonKey(caller.full_name);
      const now = new Date().toISOString();
      const fullText = title ? `【${title}】\n${text}` : text;

      const broadcastMsg: DirectChatMessage = {
        id: `dbcast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        room_id: 'group:all-college',
        room_type: 'BROADCAST',
        sender_id: caller.id,
        sender_key: selfKey,
        sender_name: caller.full_name,
        sender_role: caller.role_code,
        sender_position: caller.position_title || 'ผู้บริหาร / หัวหน้ากลุ่มงาน',
        recipient_key: null,
        recipient_name: 'บุคลากรและครูทุกคน (Broadcast)',
        text: fullText,
        attachments,
        is_broadcast: true,
        is_system_reminder: false,
        created_at: now
      };

      await dbInsertEntry(
        DIRECT_CHAT_DOMAIN,
        DIRECT_CHAT_ENTRY_TYPE,
        `ประกาศด่วน (Broadcast): ${title}`,
        'BROADCAST',
        broadcastMsg,
        caller.id
      );

      await dbInsertDirectMessage({
        sender_id: caller.id,
        sender_name: caller.full_name,
        receiver_id: 'ALL',
        department_room: 'group:all-college',
        message_text: fullText,
        attachment_url: attachments[0]?.data_url || null,
        is_read: false
      }).catch(() => {});

      await deps.addNotification({
        id: `ntf-bcast-${Date.now()}`,
        recipient_user_id: 'ALL',
        title: `ประกาศด่วน (Broadcast): ${title}`,
        message: `${caller.full_name}: ${text.slice(0, 180)}`,
        type: 'SYSTEM_ALERT',
        link_url: '/direct_chat',
        is_read: false,
        created_at: now
      });

      await deps.addAuditLog({
        id: `log-bcast-${Date.now()}`,
        user_id: caller.id,
        user_name: caller.full_name,
        user_role: caller.role_code,
        action: 'DIRECT_CHAT_BROADCAST_SENT',
        target_type: 'DATA_RECORD',
        target_id: broadcastMsg.id,
        details: { title, preview: text.slice(0, 120), attachments_count: attachments.length },
        ip_address: req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'Web-Client',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      broadcastWsEvent({
        type: 'broadcast:created',
        message: broadcastMsg
      });

      return res.json({
        success: true,
        message: 'ส่งข้อความประกาศด่วน (Broadcast) ถึงบุคลากรทุกคนเรียบร้อยแล้ว',
        data: broadcastMsg
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถส่งประกาศด่วนได้'
      });
    }
  });

  // POST /api/direct-chat/read
  router.post('/direct-chat/read', async (req: Request, res: Response) => {
    const caller = requireStaffCaller(req, res);
    if (!caller) return;

    try {
      const roomId = String(req.body?.room_id || '').trim();
      if (!roomId) {
        return res.status(400).json({ success: false, error: 'Missing room_id' });
      }
      const selfKey = normalizePersonKey(caller.full_name);
      const now = new Date().toISOString();

      const allCursors = await dbGetSetting<Record<string, Record<string, string>>>(
        READ_CURSORS_SETTING_KEY,
        {}
      ).catch(() => ({} as Record<string, Record<string, string>>));
      const nextCursors = {
        ...allCursors,
        [selfKey]: {
          ...(allCursors[selfKey] || {}),
          [roomId]: now
        }
      };
      await dbSetSetting(READ_CURSORS_SETTING_KEY, nextCursors);
      await dbMarkDirectMessagesRead({ department_room: roomId }).catch(() => {});

      return res.json({
        success: true,
        read_at: now
      });
    } catch (err: any) {
      return res.status(500).json({
        success: false,
        error: err?.message || 'ไม่สามารถอัปเดตสถานะอ่านข้อความได้'
      });
    }
  });

  return {
    router,
    attachWebSocketServer,
    pushSystemReminderToDirectChat
  };
}
