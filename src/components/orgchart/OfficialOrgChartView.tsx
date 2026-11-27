/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Module: ผังโครงสร้างการบริหารงานวิทยาลัย (Official Organization Chart)
 * Decoupled Module Code: MOD-RESC-08 (mod-resc-08)
 *
 * Features:
 * 1. Immediate Full Rendering of the 5-Department Hierarchical Tree (Never Blank):
 *    - Pre-loaded with the complete 35-node default structure of Taksin Rayong College of Technology and Vocational Education
 *    - Top Box (Light Green): นางสาวสุปราณี เสาวคนธ์ (รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา)
 *    - Right-Indented Staff Box (Dark Blue): งานเลขานุการและสำนักงานผู้อำนวยการ
 *    - Horizontal Row of 5 Departments (Blue):
 *      1. กลุ่มงานแผนงานและงบประมาณ
 *      2. กลุ่มงานวิชาการ
 *      3. กลุ่มงานพัฒนานักเรียน นักศึกษา
 *      4. กลุ่มงานกลยุทธ์และความร่วมมือ
 *      5. กลุ่มงานบริหารทรัพยากร
 *    - Vertical Sub-Unit Lists under each Department (Gold/Yellow) with Left-Side Orthogonal Connector Lines
 * 2. 2-Mode View Toggle:
 *    - Mode 1 (COMPACT): โครงสร้างเฉพาะชื่องาน/กลุ่มงาน
 *    - Mode 2 (DIRECTORY): ทำเนียบบุคลากรตามโครงสร้าง (รูปถ่าย วงกลม/สี่เหลี่ยมแนวตั้ง + ชื่อ-สกุล + ตำแหน่ง หัวหน้างานและเจ้าหน้าที่)
 * 3. Interactive Editing, Drag & Drop Reordering, Auto-Cropped Photo Upload & Bulk Save to PostgreSQL
 * 4. Export PDF (A4 / A3 Landscape) with Official Dual Logos (College Left +5%, Rayong PAO Right)
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { EnrichedAuthUser } from '../AuthLoginView.tsx';
import { Department, User } from '../../types/schema.ts';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../../constants/brandingAssets.ts';
import {
  Network,
  Users,
  Layers,
  Camera,
  Edit3,
  Plus,
  Trash2,
  ShieldCheck,
  Printer,
  RefreshCw,
  GripVertical,
  Check,
  X,
  UserPlus,
  Sparkles,
  RectangleVertical,
  CircleDot,
  Database,
  Upload
} from 'lucide-react';
import {
  AVATAR_FILE_ACCEPT,
  canUserUploadAvatarForAnyone,
  uploadAvatarDirect
} from '../../utils/avatarUpload.ts';
import { AvatarImage } from '../AvatarImage.tsx';

export interface OrgStaffMember {
  id: string;
  full_name: string;
  position_title: string;
  photo_url?: string;
}

export interface OrgChartNode {
  id: string;
  parent_id: string | null;
  node_type: 'TOP_EXEC' | 'STAFF_UNIT' | 'DEPARTMENT' | 'SUB_UNIT';
  node_tier?: 'TOP_EXEC' | 'STAFF_UNIT' | 'DEPARTMENT' | 'SUB_UNIT';
  department_id: string | null;
  title_th: string;
  subtitle_th: string;
  color_theme: 'LIGHT_GREEN' | 'DARK_BLUE' | 'BLUE' | 'GOLD';
  sort_order: number;
  leader_name: string;
  leader_position: string;
  leader_photo_url: string;
  photo_shape: 'CIRCLE' | 'PORTRAIT';
  staff_members: OrgStaffMember[];
  updated_by?: string | null;
  updated_at?: string;
}

export interface OrgChartDelegation {
  id: string;
  user_id: string;
  full_name?: string;
  email?: string;
  role_code?: string;
  position_title?: string;
  department_id: string | null;
  department_name_th?: string;
  node_id: string | null;
  can_edit_text: boolean;
  can_upload_photo: boolean;
  can_reorder: boolean;
  granted_by?: string;
  created_at?: string;
}

/**
 * Complete 35-Node Default Structure of Taksin Rayong College of Technology and Vocational Education
 * Ensures immediate rendering on screen even before or without DB seed data.
 */
export const DEFAULT_ORG_CHART_NODES: OrgChartNode[] = [
  // LEVEL 1: TOP EXECUTIVE (LIGHT GREEN)
  {
    id: 'org-top-exec',
    parent_id: null,
    node_type: 'TOP_EXEC',
    department_id: null,
    title_th: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    subtitle_th: 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา',
    color_theme: 'LIGHT_GREEN',
    sort_order: 1,
    leader_name: 'นางสาวสุปราณี เสาวคนธ์',
    leader_position: 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  // LEVEL 2: RIGHT-INDENTED STAFF UNIT (DARK BLUE)
  {
    id: 'org-staff-sec',
    parent_id: 'org-top-exec',
    node_type: 'STAFF_UNIT',
    department_id: 'dept-resource',
    title_th: 'งานเลขานุการและสำนักงานผู้อำนวยการ',
    subtitle_th: 'ฝ่ายเลขานุการผู้บริหารและประสานงานกลาง',
    color_theme: 'DARK_BLUE',
    sort_order: 1,
    leader_name: 'นางสาวภนิตา ศรีสวัสดิ์',
    leader_position: 'หัวหน้าสำนักงานผู้อำนวยการ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: [
      { id: 'st-sec-1', full_name: 'นางสาวจิราภรณ์ วงศ์สกุล', position_title: 'เจ้าหน้าที่บริหารงานทั่วไป' }
    ]
  },

  // LEVEL 3: 5 HORIZONTAL DEPARTMENTS (BLUE)
  {
    id: 'org-dept-plan',
    parent_id: 'org-top-exec',
    node_type: 'DEPARTMENT',
    department_id: 'dept-plan',
    title_th: '1. กลุ่มงานแผนงานและงบประมาณ',
    subtitle_th: 'Planning and Budget Department',
    color_theme: 'BLUE',
    sort_order: 1,
    leader_name: 'นางสาววิภาวี ศรีสุวรรณ',
    leader_position: 'หัวหน้ากลุ่มงานแผนงานและงบประมาณ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-dept-acad',
    parent_id: 'org-top-exec',
    node_type: 'DEPARTMENT',
    department_id: 'dept-acad',
    title_th: '2. กลุ่มงานวิชาการ',
    subtitle_th: 'Academic Affairs Department',
    color_theme: 'BLUE',
    sort_order: 2,
    leader_name: 'นายกิตติพงศ์ วงศ์สวัสดิ์',
    leader_position: 'หัวหน้ากลุ่มงานวิชาการ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-dept-student',
    parent_id: 'org-top-exec',
    node_type: 'DEPARTMENT',
    department_id: 'dept-student',
    title_th: '3. กลุ่มงานพัฒนานักเรียน นักศึกษา',
    subtitle_th: 'Student Development & Affairs Department',
    color_theme: 'BLUE',
    sort_order: 3,
    leader_name: 'นายประเสริฐ ทองคำ',
    leader_position: 'หัวหน้ากลุ่มงานพัฒนานักเรียน นักศึกษา',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-dept-strategy',
    parent_id: 'org-top-exec',
    node_type: 'DEPARTMENT',
    department_id: 'dept-strategy',
    title_th: '4. กลุ่มงานกลยุทธ์และความร่วมมือ',
    subtitle_th: 'Strategy and Partnerships Department',
    color_theme: 'BLUE',
    sort_order: 4,
    leader_name: 'ดร.นภัสสร เกียรติขจร',
    leader_position: 'หัวหน้ากลุ่มงานกลยุทธ์และความร่วมมือ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-dept-resource',
    parent_id: 'org-top-exec',
    node_type: 'DEPARTMENT',
    department_id: 'dept-resource',
    title_th: '5. กลุ่มงานบริหารทรัพยากร',
    subtitle_th: 'Resource Management Department',
    color_theme: 'BLUE',
    sort_order: 5,
    leader_name: 'นางสาวชุติมา รัตนโชติ',
    leader_position: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },

  // LEVEL 4: SUB-UNITS UNDER DEPT 1 (กลุ่มงานแผนงานและงบประมาณ - GOLD)
  {
    id: 'org-sub-plan-1',
    parent_id: 'org-dept-plan',
    node_type: 'SUB_UNIT',
    department_id: 'dept-plan',
    title_th: 'งานวางแผนและงบประมาณ',
    subtitle_th: 'แผนพัฒนาการศึกษาและแผนปฏิบัติการประจำปี',
    color_theme: 'GOLD',
    sort_order: 1,
    leader_name: 'นางสาวกมลชนก พงศ์ไพบูลย์',
    leader_position: 'หัวหน้างานวางแผนและงบประมาณ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: [
      { id: 'st-p1-1', full_name: 'นางสาวสุนิสา แสงทอง', position_title: 'เจ้าหน้าที่วิเคราะห์นโยบายและแผน' }
    ]
  },
  {
    id: 'org-sub-plan-2',
    parent_id: 'org-dept-plan',
    node_type: 'SUB_UNIT',
    department_id: 'dept-plan',
    title_th: 'งานงบประมาณและระบบกันเงิน',
    subtitle_th: 'บริหารงบประมาณและเบิกจ่ายโครงการ',
    color_theme: 'GOLD',
    sort_order: 2,
    leader_name: 'นางสาวปิยะดา เจริญทรัพย์',
    leader_position: 'หัวหน้างานงบประมาณ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: [
      { id: 'st-p2-1', full_name: 'นายวรวุฒิ ศรีประเสริฐ', position_title: 'เจ้าหน้าที่งบประมาณ' }
    ]
  },
  {
    id: 'org-sub-plan-3',
    parent_id: 'org-dept-plan',
    node_type: 'SUB_UNIT',
    department_id: 'dept-plan',
    title_th: 'งานสำรวจความต้องการวัสดุฝึก/ครุภัณฑ์',
    subtitle_th: 'สำรวจความต้องการวัสดุฝึก 7 สาขาวิชา',
    color_theme: 'GOLD',
    sort_order: 3,
    leader_name: 'นายธนากร ศรีวิชัย',
    leader_position: 'หัวหน้างานสำรวจวัสดุฝึก',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-plan-4',
    parent_id: 'org-dept-plan',
    node_type: 'SUB_UNIT',
    department_id: 'dept-plan',
    title_th: 'งานควบคุมภายในและบริหารความเสี่ยง',
    subtitle_th: 'รายงานการควบคุมภายใน ปค.1, ปค.4, ปค.5',
    color_theme: 'GOLD',
    sort_order: 4,
    leader_name: 'นางสาวศิริพร วัฒนากูล',
    leader_position: 'หัวหน้างานควบคุมภายใน',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-plan-5',
    parent_id: 'org-dept-plan',
    node_type: 'SUB_UNIT',
    department_id: 'dept-plan',
    title_th: 'งานประเมินมาตรฐานประสิทธิภาพ อปท. (LPA)',
    subtitle_th: 'ตรวจประเมินประสิทธิภาพสถานศึกษา สังกัด อบจ.',
    color_theme: 'GOLD',
    sort_order: 5,
    leader_name: 'นางสาวสุภาวดี รัตนพงศ์',
    leader_position: 'หัวหน้างานประเมิน LPA',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },

  // LEVEL 4: SUB-UNITS UNDER DEPT 2 (กลุ่มงานวิชาการ - GOLD)
  {
    id: 'org-sub-acad-1',
    parent_id: 'org-dept-acad',
    node_type: 'SUB_UNIT',
    department_id: 'dept-acad',
    title_th: 'งานพัฒนาหลักสูตรการเรียนการสอน',
    subtitle_th: 'บริหารหลักสูตร ปวช./ปวส. และตารางเรียนตารางสอน',
    color_theme: 'GOLD',
    sort_order: 1,
    leader_name: 'นายณัฐพล อินทร์สว่าง',
    leader_position: 'หัวหน้างานพัฒนาหลักสูตรฯ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: [
      { id: 'st-a1-1', full_name: 'นางสาวชลธิชา ทองใบ', position_title: 'เจ้าหน้าที่งานหลักสูตร' }
    ]
  },
  {
    id: 'org-sub-acad-2',
    parent_id: 'org-dept-acad',
    node_type: 'SUB_UNIT',
    department_id: 'dept-acad',
    title_th: 'งานนิเทศการจัดการเรียนรู้',
    subtitle_th: 'นิเทศการสอนและพัฒนาสื่อการเรียนรู้',
    color_theme: 'GOLD',
    sort_order: 2,
    leader_name: 'นางสาวอารยา ทองประเสริฐ',
    leader_position: 'หัวหน้างานนิเทศการสอน',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-acad-3',
    parent_id: 'org-dept-acad',
    node_type: 'SUB_UNIT',
    department_id: 'dept-acad',
    title_th: 'งานวิทยบริการและห้องสมุดดิจิทัล',
    subtitle_th: 'บริการแหล่งเรียนรู้และห้องสมุดอิเล็กทรอนิกส์',
    color_theme: 'GOLD',
    sort_order: 3,
    leader_name: 'นางสาวนันทิดา ศรีมงคล',
    leader_position: 'หัวหน้างานวิทยบริการและห้องสมุด',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-acad-4',
    parent_id: 'org-dept-acad',
    node_type: 'SUB_UNIT',
    department_id: 'dept-acad',
    title_th: 'งานวัดผลและประเมินผล',
    subtitle_th: 'ประเมินผลการเรียนและตรวจสอบเกรดเฉลี่ย',
    color_theme: 'GOLD',
    sort_order: 4,
    leader_name: 'นายวรเมธ พิทักษ์กุล',
    leader_position: 'หัวหน้างานวัดผลและประเมินผล',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-acad-5',
    parent_id: 'org-dept-acad',
    node_type: 'SUB_UNIT',
    department_id: 'dept-acad',
    title_th: 'งานทะเบียนนักเรียน นักศึกษา (ศธ.02)',
    subtitle_th: 'รับสมัคร รายงานตัว และฐานข้อมูลทะเบียน ศธ.02',
    color_theme: 'GOLD',
    sort_order: 5,
    leader_name: 'นางสาวพิมพ์ชนก สุขสวัสดิ์',
    leader_position: 'หัวหน้างานทะเบียน',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: [
      { id: 'st-a5-1', full_name: 'นางสาวเมธาวี ศรีสมบูรณ์', position_title: 'นายทะเบียนนักเรียน' }
    ]
  },
  {
    id: 'org-sub-acad-6',
    parent_id: 'org-dept-acad',
    node_type: 'SUB_UNIT',
    department_id: 'dept-acad',
    title_th: 'งานประกันคุณภาพและมาตรฐานการศึกษา',
    subtitle_th: 'การประเมินคุณภาพภายใน (SAR) และ สมศ.',
    color_theme: 'GOLD',
    sort_order: 6,
    leader_name: 'นางสาวดวงกมล เลิศวิทยา',
    leader_position: 'หัวหน้างานประกันคุณภาพฯ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-acad-7',
    parent_id: 'org-dept-acad',
    node_type: 'SUB_UNIT',
    department_id: 'dept-acad',
    title_th: 'งานอาชีวศึกษาระบบทวิภาคีและฝึกงาน',
    subtitle_th: 'ฝึกงานและฝึกอาชีพในสถานประกอบการ',
    color_theme: 'GOLD',
    sort_order: 7,
    leader_name: 'นายพงศกร วัฒนชัย',
    leader_position: 'หัวหน้างานอาชีวศึกษาระบบทวิภาคี',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },

  // LEVEL 4: SUB-UNITS UNDER DEPT 3 (กลุ่มงานพัฒนานักเรียน นักศึกษา - GOLD)
  {
    id: 'org-sub-stud-1',
    parent_id: 'org-dept-student',
    node_type: 'SUB_UNIT',
    department_id: 'dept-student',
    title_th: 'งานกิจกรรมนักเรียน นักศึกษา (อวท./ลูกเสือ/รด.)',
    subtitle_th: 'กิจกรรมหน้าเสาธง ชมรมวิชาชีพ ลูกเสือวิสามัญ และ รด.',
    color_theme: 'GOLD',
    sort_order: 1,
    leader_name: 'นายเกรียงไกร ชัยมงคล',
    leader_position: 'หัวหน้างานกิจกรรมนักเรียนฯ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-stud-2',
    parent_id: 'org-dept-student',
    node_type: 'SUB_UNIT',
    department_id: 'dept-student',
    title_th: 'งานปกครองและวินัยนักเรียน นักศึกษา',
    subtitle_th: 'ดูแลระเบียบวินัย คะแนนความประพฤติ และความปลอดภัย',
    color_theme: 'GOLD',
    sort_order: 2,
    leader_name: 'ว่าที่ ร.ต. ทรงพล เดชะคุปต์',
    leader_position: 'หัวหน้างานปกครอง',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: [
      { id: 'st-s2-1', full_name: 'นายชัยวัฒน์ กล้าหาญ', position_title: 'เจ้าหน้าที่งานปกครอง' }
    ]
  },
  {
    id: 'org-sub-stud-3',
    parent_id: 'org-dept-student',
    node_type: 'SUB_UNIT',
    department_id: 'dept-student',
    title_th: 'งานสวัสดิการพยาบาลและทุนการศึกษา',
    subtitle_th: 'ทุนการศึกษา กยศ. ประกันอุบัติเหตุ และปฐมพยาบาล',
    color_theme: 'GOLD',
    sort_order: 3,
    leader_name: 'นางสาวมณีรัตน์ ศรีสะอาด',
    leader_position: 'หัวหน้างานสวัสดิการนักเรียนฯ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-stud-4',
    parent_id: 'org-dept-student',
    node_type: 'SUB_UNIT',
    department_id: 'dept-student',
    title_th: 'งานแนะแนวอาชีพและการจัดหางาน (เยี่ยมบ้าน GPS)',
    subtitle_th: 'แนะแนวการศึกษาต่อ อาชีพ และระบบเยี่ยมบ้านนักเรียน',
    color_theme: 'GOLD',
    sort_order: 4,
    leader_name: 'นางสาวกุลธิดา วงศ์สุวรรณ',
    leader_position: 'หัวหน้างานแนะแนวอาชีพฯ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-stud-5',
    parent_id: 'org-dept-student',
    node_type: 'SUB_UNIT',
    department_id: 'dept-student',
    title_th: 'งานครูที่ปรึกษาและประสานงานผู้ปกครอง',
    subtitle_th: 'ดูแลช่วยเหลือนักเรียนรายบุคคลและเครือข่ายผู้ปกครอง',
    color_theme: 'GOLD',
    sort_order: 5,
    leader_name: 'นางสาวพรทิพย์ จันทร์เพ็ญ',
    leader_position: 'หัวหน้างานครูที่ปรึกษา',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },

  // LEVEL 4: SUB-UNITS UNDER DEPT 4 (กลุ่มงานกลยุทธ์และความร่วมมือ - GOLD)
  {
    id: 'org-sub-strat-1',
    parent_id: 'org-dept-strategy',
    node_type: 'SUB_UNIT',
    department_id: 'dept-strategy',
    title_th: 'งานความร่วมมือและเครือข่ายสถานประกอบการ (MOU)',
    subtitle_th: 'ความร่วมมือภาครัฐ เอกชน และภาคอุตสาหกรรม EEC',
    color_theme: 'GOLD',
    sort_order: 1,
    leader_name: 'นายอัครเดช บวรศักดิ์',
    leader_position: 'หัวหน้างานความร่วมมือ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-strat-2',
    parent_id: 'org-dept-strategy',
    node_type: 'SUB_UNIT',
    department_id: 'dept-strategy',
    title_th: 'งานศูนย์ทดสอบมาตรฐานฝีมือแรงงานและคุณวุฒิวิชาชีพ',
    subtitle_th: 'ทดสอบสมรรถนะวิชาชีพและมาตรฐานฝีมือแรงงาน',
    color_theme: 'GOLD',
    sort_order: 2,
    leader_name: 'นายธีรภัทร รุ่งเรือง',
    leader_position: 'หัวหน้างานศูนย์ทดสอบฯ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-strat-3',
    parent_id: 'org-dept-strategy',
    node_type: 'SUB_UNIT',
    department_id: 'dept-strategy',
    title_th: 'งานวิจัย พัฒนานวัตกรรม และศูนย์บ่มเพาะวิสาหกิจ',
    subtitle_th: 'สิ่งประดิษฐ์คนรุ่นใหม่ นวัตกรรม และศูนย์บ่มเพาะผู้ประกอบการ',
    color_theme: 'GOLD',
    sort_order: 3,
    leader_name: 'นางสาววรรณวิภา โชติช่วง',
    leader_position: 'หัวหน้างานศูนย์บ่มเพาะวิสาหกิจ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-strat-4',
    parent_id: 'org-dept-strategy',
    node_type: 'SUB_UNIT',
    department_id: 'dept-strategy',
    title_th: 'งานประชาสัมพันธ์และสื่อสารองค์กร',
    subtitle_th: 'สื่อสารภาพลักษณ์และประชาสัมพันธ์ข่าวสารวิทยาลัย',
    color_theme: 'GOLD',
    sort_order: 4,
    leader_name: 'นางสาวพัชรีภรณ์ สายชล',
    leader_position: 'หัวหน้างานประชาสัมพันธ์',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },

  // LEVEL 4: SUB-UNITS UNDER DEPT 5 (กลุ่มงานบริหารทรัพยากร - GOLD)
  {
    id: 'org-sub-resc-1',
    parent_id: 'org-dept-resource',
    node_type: 'SUB_UNIT',
    department_id: 'dept-resource',
    title_th: 'งานบริหารงานทั่วไปและสารบรรณ (e-Saraban)',
    subtitle_th: 'ธุรการกลางและระบบสารบรรณอิเล็กทรอนิกส์',
    color_theme: 'GOLD',
    sort_order: 1,
    leader_name: 'นางสาวภนิตา ศรีสวัสดิ์',
    leader_position: 'หัวหน้างานบริหารงานทั่วไป',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: [
      { id: 'st-r1-1', full_name: 'นางสาวกานดา สุขใจ', position_title: 'เจ้าหน้าที่ธุรการและสารบรรณ' }
    ]
  },
  {
    id: 'org-sub-resc-2',
    parent_id: 'org-dept-resource',
    node_type: 'SUB_UNIT',
    department_id: 'dept-resource',
    title_th: 'งานบุคลากรและพัฒนาทรัพยากรบุคคล (HRIS)',
    subtitle_th: 'ทะเบียนประวัติบุคลากร ลงเวลาปฏิบัติราชการ และการลา',
    color_theme: 'GOLD',
    sort_order: 2,
    leader_name: 'นางสาวรัตนาภรณ์ มีสุข',
    leader_position: 'หัวหน้างานบุคลากร',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-resc-3',
    parent_id: 'org-dept-resource',
    node_type: 'SUB_UNIT',
    department_id: 'dept-resource',
    title_th: 'งานพัสดุและทะเบียนสินทรัพย์ครุภัณฑ์',
    subtitle_th: 'จัดซื้อจัดจ้าง พัสดุกลาง และครุภัณฑ์ QR Code',
    color_theme: 'GOLD',
    sort_order: 3,
    leader_name: 'นายอนุชา วงศ์เจริญ',
    leader_position: 'หัวหน้างานพัสดุ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-resc-4',
    parent_id: 'org-dept-resource',
    node_type: 'SUB_UNIT',
    department_id: 'dept-resource',
    title_th: 'งานการเงินและบัญชี',
    subtitle_th: 'การเงิน การบัญชี และเบิกจ่ายงบประมาณ อบจ.ระยอง',
    color_theme: 'GOLD',
    sort_order: 4,
    leader_name: 'นางสาวเบญจมาศ ทองดี',
    leader_position: 'หัวหน้างานการเงินและบัญชี',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  },
  {
    id: 'org-sub-resc-5',
    parent_id: 'org-dept-resource',
    node_type: 'SUB_UNIT',
    department_id: 'dept-resource',
    title_th: 'งานอาคารสถานที่ ยานพาหนะ และติดตามพิกัด GPS',
    subtitle_th: 'อาคารสถานที่ ยานพาหนะ และระบบติดตามพิกัดความปลอดภัย',
    color_theme: 'GOLD',
    sort_order: 5,
    leader_name: 'นายสมศักดิ์ พิทักษ์ทรัพย์',
    leader_position: 'หัวหน้างานอาคารสถานที่และยานพาหนะ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: [
      { id: 'st-r5-1', full_name: 'นายวิชัย ขับดี', position_title: 'พนักงานขับรถยนต์ราชการ' }
    ]
  },
  {
    id: 'org-sub-resc-6',
    parent_id: 'org-dept-resource',
    node_type: 'SUB_UNIT',
    department_id: 'dept-resource',
    title_th: 'งานศูนย์ข้อมูลสารสนเทศและคำสั่งราชการ',
    subtitle_th: 'ระบบเครือข่าย ฐานข้อมูล และจัดทำคำสั่งมอบหมายงาน',
    color_theme: 'GOLD',
    sort_order: 6,
    leader_name: 'นายเตชินท์ แสงประจักษ์',
    leader_position: 'หัวหน้างานศูนย์ข้อมูลสารสนเทศ',
    leader_photo_url: '',
    photo_shape: 'PORTRAIT',
    staff_members: []
  }
];

interface OfficialOrgChartViewProps {
  currentUser: EnrichedAuthUser;
  departments: Department[];
  users: User[];
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
  onDepartmentsChanged?: () => Promise<void> | void;
}

/**
 * Smart client-side image auto-crop & resize helper (produces clean data URL)
 */
async function autoCropImageFile(file: File, targetWidth = 320, targetHeight = 400): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('ไม่สามารถประมวลผลรูปภาพได้'));
          return;
        }

        const srcRatio = img.width / img.height;
        const dstRatio = targetWidth / targetHeight;
        let sx = 0;
        let sy = 0;
        let sw = img.width;
        let sh = img.height;

        if (srcRatio > dstRatio) {
          sw = img.height * dstRatio;
          sx = (img.width - sw) / 2;
        } else {
          sh = img.width / dstRatio;
          sy = (img.height - sh) / 2;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, sx, sy, sw, sh, 0, 0, targetWidth, targetHeight);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => reject(new Error('ไฟล์รูปภาพไม่ถูกต้อง'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.readAsDataURL(file);
  });
}

export const OfficialOrgChartView: React.FC<OfficialOrgChartViewProps> = ({
  currentUser,
  departments,
  users,
  onShowToast,
  onDepartmentsChanged
}) => {
  // Immediately initialize with the Default Structure so the chart is NEVER blank!
  const [nodes, setNodes] = useState<OrgChartNode[]>(DEFAULT_ORG_CHART_NODES);
  const [delegations, setDelegations] = useState<OrgChartDelegation[]>([]);
  const [canManageDelegations, setCanManageDelegations] = useState<boolean>(
    currentUser.role_code === 'SUPER_ADMIN' || currentUser.role_code === 'DEPUTY_ADMIN'
  );
  const [syncingDb, setSyncingDb] = useState<boolean>(false);
  const [savingAllToDb, setSavingAllToDb] = useState<boolean>(false);

  // View Modes: 'COMPACT' (โหมดที่ 1: โครงสร้างเฉพาะชื่องาน) | 'DIRECTORY' (โหมดที่ 2: ทำเนียบบุคลากร)
  const [viewMode, setViewMode] = useState<'COMPACT' | 'DIRECTORY'>('COMPACT');
  const [globalPhotoShape, setGlobalPhotoShape] = useState<'CIRCLE' | 'PORTRAIT'>('PORTRAIT');
  const [paperSize, setPaperSize] = useState<'A3' | 'A4'>('A3');

  // Inline / Modal Editing State
  const [editingNode, setEditingNode] = useState<OrgChartNode | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSubtitle, setEditSubtitle] = useState('');
  const [editLeaderName, setEditLeaderName] = useState('');
  const [editLeaderPosition, setEditLeaderPosition] = useState('');
  const [editLeaderPhoto, setEditLeaderPhoto] = useState('');
  const [editStaffList, setEditStaffList] = useState<OrgStaffMember[]>([]);
  const [editParentId, setEditParentId] = useState<string>('');
  const [editDepartmentId, setEditDepartmentId] = useState<string>('');
  const [savingNode, setSavingNode] = useState(false);

  // Add New Sub-Unit Modal State
  const [addingToDeptNode, setAddingToDeptNode] = useState<OrgChartNode | null>(null);
  const [newSubUnitTitle, setNewSubUnitTitle] = useState('');
  const [newSubUnitLeader, setNewSubUnitLeader] = useState('');
  const [newSubUnitPosition, setNewSubUnitPosition] = useState('หัวหน้างาน');
  const [creatingSubUnit, setCreatingSubUnit] = useState(false);

  // Dynamic Department Manager Modal States (Add / Dissolve Department)
  const [isAddDeptModalOpen, setIsAddDeptModalOpen] = useState(false);
  const [newDeptCode, setNewDeptCode] = useState('');
  const [newDeptNameTh, setNewDeptNameTh] = useState('');
  const [newDeptNameEn, setNewDeptNameEn] = useState('');
  const [newDeptHeadTitle, setNewDeptHeadTitle] = useState('');
  const [newDeptLeaderName, setNewDeptLeaderName] = useState('');
  const [creatingDept, setCreatingDept] = useState(false);

  const [dissolveDeptNode, setDissolveDeptNode] = useState<OrgChartNode | null>(null);
  const [dissolveReassignDeptId, setDissolveReassignDeptId] = useState<string>('');
  const [dissolveReasonText, setDissolveReasonText] = useState('ปรับปรุงโครงสร้างการบริหารงานวิทยาลัยฯ');
  const [dissolvingDeptLoading, setDissolvingDeptLoading] = useState(false);

  // Delegated Permissions Modal State
  const [isDelegationModalOpen, setIsDelegationModalOpen] = useState(false);
  const [availableUsers, setAvailableUsers] = useState<User[]>(users);
  const [selectedDelegateUserId, setSelectedDelegateUserId] = useState('');
  const [selectedDelegateDeptId, setSelectedDelegateDeptId] = useState<string>('');
  const [delegateCanEditText, setDelegateCanEditText] = useState(true);
  const [delegateCanUploadPhoto, setDelegateCanUploadPhoto] = useState(true);
  const [delegateCanReorder, setDelegateCanReorder] = useState(true);
  const [savingDelegation, setSavingDelegation] = useState(false);

  // Drag & Drop State
  const [draggedNodeId, setDraggedNodeId] = useState<string | null>(null);
  const [dragOverTargetId, setDragOverTargetId] = useState<string | null>(null);

  // Hidden file input ref for quick photo upload
  const quickPhotoInputRef = useRef<HTMLInputElement | null>(null);
  const [quickPhotoTargetNode, setQuickPhotoTargetNode] = useState<OrgChartNode | null>(null);
  const [quickPhotoTargetStaffId, setQuickPhotoTargetStaffId] = useState<string | undefined>(undefined);
  const [uploadingPhotoNodeId, setUploadingPhotoNodeId] = useState<string | null>(null);

  const canManageGlobalDepartments =
    currentUser.role_code === 'SUPER_ADMIN' ||
    currentUser.role_code === 'DEPUTY_ADMIN' ||
    (currentUser.department_id === 'dept-resource' &&
      (['DEPARTMENT_ADMIN', 'MODULE_LEAD'].includes(currentUser.role_code) ||
        /บุคลากร|บุคคล|ทรัพยากร|hr/i.test(`${currentUser.position_title || ''} ${currentUser.username || ''}`)));

  const normalizeAndMergeDbNodes = useCallback((dbRows: Array<Record<string, any>>): OrgChartNode[] => {
    if (!Array.isArray(dbRows) || dbRows.length === 0) {
      return DEFAULT_ORG_CHART_NODES;
    }

    const defaultMap = new Map<string, OrgChartNode>();
    for (const d of DEFAULT_ORG_CHART_NODES) {
      defaultMap.set(d.id, d);
    }

    const normalizedFromDb: OrgChartNode[] = dbRows.map((raw) => {
      const id = String(raw.id);
      const fallback = defaultMap.get(id);
      const resolvedType = (raw.node_type || raw.node_tier || fallback?.node_type || 'SUB_UNIT') as OrgChartNode['node_type'];
      const parsedStaff = Array.isArray(raw.staff_members)
        ? raw.staff_members
        : typeof raw.staff_members === 'string'
          ? (() => {
              try {
                return JSON.parse(raw.staff_members);
              } catch {
                return [];
              }
            })()
          : [];

      const rawLeaderName = String(raw.leader_name || '').trim();
      const useFallbackLeader =
        !rawLeaderName ||
        rawLeaderName === 'ผู้อำนวยการวิทยาลัย' ||
        rawLeaderName === 'นายสมเกียรติ สว่างอารมณ์' ||
        rawLeaderName.startsWith('หัวหน้างาน') ||
        rawLeaderName.startsWith('หัวหน้ากลุ่มงาน');

      return {
        id,
        parent_id: raw.parent_id !== undefined ? raw.parent_id : fallback?.parent_id ?? null,
        node_type: resolvedType,
        node_tier: resolvedType,
        department_id: raw.department_id || fallback?.department_id || null,
        title_th: String(raw.title_th || fallback?.title_th || 'หน่วยงาน'),
        subtitle_th:
          id === 'org-top-exec' &&
          (!raw.subtitle_th || raw.subtitle_th === 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง')
            ? 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา'
            : String(raw.subtitle_th || fallback?.subtitle_th || ''),
        color_theme: (raw.color_theme || fallback?.color_theme || 'GOLD') as OrgChartNode['color_theme'],
        sort_order: Number(raw.sort_order ?? fallback?.sort_order ?? 1),
        leader_name: useFallbackLeader && fallback?.leader_name ? fallback.leader_name : rawLeaderName,
        leader_position:
          id === 'org-top-exec' &&
          (!raw.leader_position || raw.leader_position === 'ผู้อำนวยการสถานศึกษา สังกัด อบจ.ระยอง')
            ? 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา'
            : String(raw.leader_position || fallback?.leader_position || 'หัวหน้างาน'),
        leader_photo_url: String(raw.leader_photo_url || raw.leader_avatar_url || fallback?.leader_photo_url || ''),
        photo_shape: (raw.photo_shape || fallback?.photo_shape || 'PORTRAIT') as 'CIRCLE' | 'PORTRAIT',
        staff_members:
          parsedStaff.length > 0 ? parsedStaff : fallback?.staff_members ? [...fallback.staff_members] : []
      };
    });

    // Respect DB deletions/restructuring: when DB already has nodes, only ensure top exec exists
    const existingIds = new Set(normalizedFromDb.map((n) => n.id));
    if (!existingIds.has('org-top-exec')) {
      normalizedFromDb.unshift(DEFAULT_ORG_CHART_NODES[0]);
    }

    return normalizedFromDb;
  }, []);

  const fetchOrgChart = useCallback(async () => {
    setSyncingDb(true);
    try {
      const res = await fetch('/api/org-chart');
      const json = await res.json();
      if (json.success && json.data) {
        const dbNodes = Array.isArray(json.data.nodes) ? json.data.nodes : [];
        setNodes(normalizeAndMergeDbNodes(dbNodes));
        setDelegations(json.data.delegations || []);
        if (json.data.can_manage_delegations !== undefined) {
          setCanManageDelegations(Boolean(json.data.can_manage_delegations));
        } else if (json.data.permissions?.canManageDelegations !== undefined) {
          setCanManageDelegations(Boolean(json.data.permissions.canManageDelegations));
        }
      }
    } catch (err) {
      console.warn('Using pre-loaded default organization chart structure:', err);
    } finally {
      setSyncingDb(false);
    }
  }, [normalizeAndMergeDbNodes]);

  useEffect(() => {
    fetchOrgChart();
  }, [fetchOrgChart]);

  useEffect(() => {
    if (users.length > 0) {
      setAvailableUsers(users);
    } else if (canManageDelegations) {
      fetch('/api/users')
        .then((r) => r.json())
        .then((j) => {
          if (j.success && Array.isArray(j.data)) setAvailableUsers(j.data);
        })
        .catch(() => {});
    }
  }, [users, canManageDelegations]);

  // Check if currentUser has permission to edit or upload photos on a given node:
  // - Super Admin, Deputy Admin, Department Admin, and HR Staff can upload/change photos for ANY staff member.
  // - General staff can upload/change their OWN photo (if they are the leader or a staff member of the box), or if delegated.
  const canUserEditNode = useCallback(
    (node: OrgChartNode): { canEdit: boolean; canUpload: boolean; canReorder: boolean } => {
      if (currentUser.role_code === 'SUPER_ADMIN' || currentUser.role_code === 'DEPUTY_ADMIN') {
        return { canEdit: true, canUpload: true, canReorder: true };
      }
      if (canUserUploadAvatarForAnyone(currentUser)) {
        const isOwnDeptOrHr =
          currentUser.department_id === 'dept-resource' ||
          currentUser.department_id === node.department_id ||
          (currentUser.position_title || '').includes('บุคลากร');
        return {
          canEdit: true,
          canUpload: true,
          canReorder: isOwnDeptOrHr
        };
      }

      const myName = (currentUser.full_name || '').trim();
      const isSelfLeader = Boolean(myName && (node.leader_name || '').trim() === myName);
      const isSelfStaff =
        Boolean(myName) &&
        Array.isArray(node.staff_members) &&
        node.staff_members.some((st) => (st.full_name || '').trim() === myName);

      if (isSelfLeader || isSelfStaff) {
        return { canEdit: false, canUpload: true, canReorder: false };
      }

      const matchingDelegations = delegations.filter(
        (d) =>
          d.user_id === currentUser.id &&
          (d.node_id === node.id ||
            (d.department_id && d.department_id === node.department_id) ||
            (!d.node_id && !d.department_id))
      );
      if (matchingDelegations.length > 0) {
        return {
          canEdit: matchingDelegations.some((d) => d.can_edit_text),
          canUpload: matchingDelegations.some((d) => d.can_upload_photo),
          canReorder: matchingDelegations.some((d) => d.can_reorder)
        };
      }
      return { canEdit: false, canUpload: false, canReorder: false };
    },
    [currentUser, delegations]
  );

  // Save all current nodes in state to PostgreSQL
  const handleSaveAllToPostgres = async () => {
    setSavingAllToDb(true);
    try {
      const res = await fetch('/api/org-chart/save-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nodes })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'ไม่สามารถบันทึกผังองค์กรลงฐานข้อมูลได้');
      }
      if (Array.isArray(json.data) && json.data.length > 0) {
        setNodes(normalizeAndMergeDbNodes(json.data));
      }
      onShowToast(json.message || 'บันทึกผังโครงสร้างองค์กรลงฐานข้อมูล PostgreSQL (Supabase) สำเร็จแล้ว');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก', 'error');
    } finally {
      setSavingAllToDb(false);
    }
  };

  const openEditModal = (node: OrgChartNode) => {
    const perms = canUserEditNode(node);
    if (!perms.canEdit && !perms.canUpload) {
      onShowToast('คุณไม่มีสิทธิ์แก้ไขกล่องงานนี้ (ต้องได้รับมอบหมายสิทธิ์จาก Super Admin หรือหัวหน้ากลุ่มงาน)', 'error');
      return;
    }
    setEditingNode(node);
    setEditTitle(node.title_th);
    setEditSubtitle(node.subtitle_th || '');
    setEditLeaderName(node.leader_name || '');
    setEditLeaderPosition(node.leader_position || '');
    setEditLeaderPhoto(node.leader_photo_url || '');
    setEditStaffList(Array.isArray(node.staff_members) ? [...node.staff_members] : []);
    setEditParentId(node.parent_id || '');
    setEditDepartmentId(node.department_id || '');
  };

  const handleSaveNode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingNode) return;
    setSavingNode(true);

    const resolvedParentId =
      editingNode.node_type === 'SUB_UNIT' && editParentId
        ? editParentId
        : editingNode.parent_id;
    const resolvedDeptId =
      editingNode.node_type === 'SUB_UNIT' && editDepartmentId
        ? editDepartmentId
        : editingNode.department_id;

    const updatedLocalNode: OrgChartNode = {
      ...editingNode,
      parent_id: resolvedParentId,
      department_id: resolvedDeptId,
      title_th: editTitle.trim(),
      subtitle_th: editSubtitle.trim(),
      leader_name: editLeaderName.trim(),
      leader_position: editLeaderPosition.trim(),
      leader_photo_url: editLeaderPhoto,
      photo_shape: globalPhotoShape,
      staff_members: editStaffList
    };

    // Immediately update UI state
    setNodes((prev) => prev.map((n) => (n.id === editingNode.id ? updatedLocalNode : n)));

    try {
      const res = await fetch(`/api/org-chart/nodes/${editingNode.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          node_type: editingNode.node_type,
          parent_id: resolvedParentId,
          department_id: resolvedDeptId,
          color_theme: editingNode.color_theme,
          sort_order: editingNode.sort_order,
          title_th: updatedLocalNode.title_th,
          subtitle_th: updatedLocalNode.subtitle_th,
          leader_name: updatedLocalNode.leader_name,
          leader_position: updatedLocalNode.leader_position,
          leader_photo_url: updatedLocalNode.leader_photo_url,
          leader_avatar_url: updatedLocalNode.leader_photo_url,
          photo_shape: globalPhotoShape,
          staff_members: editStaffList
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'บันทึกข้อมูลผังองค์กรไม่สำเร็จ');
      }

      // Sync department name/leader back to departments table when editing a DEPARTMENT node
      if (editingNode.node_type === 'DEPARTMENT' && editingNode.department_id) {
        await fetch(`/api/departments/${editingNode.department_id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name_th: updatedLocalNode.title_th,
            head_title: updatedLocalNode.leader_position || `หัวหน้า${updatedLocalNode.title_th}`,
            leader_name: updatedLocalNode.leader_name,
            leader_position: updatedLocalNode.leader_position
          })
        }).catch(() => {});
        await onDepartmentsChanged?.();
        window.dispatchEvent(new CustomEvent('trct:departments-updated'));
      }

      onShowToast(`บันทึกข้อมูล "${updatedLocalNode.title_th}" ลงฐานข้อมูล PostgreSQL สำเร็จ`);
      setEditingNode(null);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'บันทึกในหน้าจอแล้ว (รอซิงค์ฐานข้อมูล)', 'error');
      setEditingNode(null);
    } finally {
      setSavingNode(false);
    }
  };

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDeptNameTh.trim()) return;
    setCreatingDept(true);
    try {
      const res = await fetch('/api/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: newDeptCode.trim() || undefined,
          name_th: newDeptNameTh.trim(),
          name_en: newDeptNameEn.trim() || newDeptNameTh.trim(),
          head_title: newDeptHeadTitle.trim() || `หัวหน้า${newDeptNameTh.trim()}`,
          leader_name: newDeptLeaderName.trim() || 'รอระบุหัวหน้ากลุ่มงาน',
          leader_position: newDeptHeadTitle.trim() || `หัวหน้า${newDeptNameTh.trim()}`
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'ไม่สามารถเพิ่มกลุ่มงานหลักได้');
      }
      setIsAddDeptModalOpen(false);
      setNewDeptCode('');
      setNewDeptNameTh('');
      setNewDeptNameEn('');
      setNewDeptHeadTitle('');
      setNewDeptLeaderName('');
      await fetchOrgChart();
      await onDepartmentsChanged?.();
      window.dispatchEvent(new CustomEvent('trct:departments-updated'));
      onShowToast(json.message || 'เพิ่มกลุ่มงานหลักในผังโครงสร้างสำเร็จ');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'ไม่สามารถเพิ่มกลุ่มงานหลักได้', 'error');
    } finally {
      setCreatingDept(false);
    }
  };

  const handleConfirmDissolveDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dissolveDeptNode?.department_id || !dissolveReassignDeptId) return;
    setDissolvingDeptLoading(true);
    try {
      const res = await fetch(`/api/departments/${dissolveDeptNode.department_id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reassign_to_dept_id: dissolveReassignDeptId,
          reason: dissolveReasonText.trim()
        })
      });
      const json = await res.json();
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || 'ไม่สามารถยุบกลุ่มงานได้');
      }
      setDissolveDeptNode(null);
      setEditingNode(null);
      await fetchOrgChart();
      await onDepartmentsChanged?.();
      window.dispatchEvent(new CustomEvent('trct:departments-updated'));
      onShowToast(json.message || 'ยุบกลุ่มงานและโอนย้ายงานย่อยเรียบร้อยแล้ว');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'ไม่สามารถยุบกลุ่มงานได้', 'error');
    } finally {
      setDissolvingDeptLoading(false);
    }
  };

  const handleQuickPhotoButtonClick = (
    node: OrgChartNode,
    e: React.MouseEvent,
    staffId?: string
  ) => {
    e.stopPropagation();
    const perms = canUserEditNode(node);
    if (!perms.canUpload) {
      onShowToast(
        'คุณไม่มีสิทธิ์อัปโหลดรูปภาพของบุคลากรท่านนี้ (บุคลากรทั่วไปเปลี่ยนได้เฉพาะรูปของตนเอง)',
        'error'
      );
      return;
    }
    setQuickPhotoTargetNode(node);
    setQuickPhotoTargetStaffId(staffId);
    quickPhotoInputRef.current?.click();
  };

  const handleQuickPhotoSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !quickPhotoTargetNode) return;
    const targetNode = quickPhotoTargetNode;
    const targetStaffId = quickPhotoTargetStaffId;
    setUploadingPhotoNodeId(targetNode.id);

    try {
      const uploadRes = await uploadAvatarDirect(file, {
        targetNodeId: targetNode.id,
        targetStaffId,
        leaderName: targetNode.leader_name,
        nodePayload: targetNode as unknown as Record<string, unknown>,
        width: 360,
        height: 440
      });

      const publicUrl = uploadRes.publicUrl;

      setNodes((prev) =>
        prev.map((n) => {
          if (n.id !== targetNode.id) return n;
          if (targetStaffId && Array.isArray(n.staff_members)) {
            return {
              ...n,
              staff_members: n.staff_members.map((st) =>
                st.id === targetStaffId ? { ...st, photo_url: publicUrl } : st
              )
            };
          }
          return { ...n, leader_photo_url: publicUrl };
        })
      );

      onShowToast(
        uploadRes.message ||
          `อัปโหลดรูปโปรไฟล์ของ "${targetNode.title_th}" เข้าสู่ Supabase Storage (college-assets/avatars/) สำเร็จแล้ว`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'อัปโหลดรูปไม่สำเร็จ', 'error');
    } finally {
      e.target.value = '';
      setQuickPhotoTargetNode(null);
      setQuickPhotoTargetStaffId(undefined);
      setUploadingPhotoNodeId(null);
    }
  };

  // Drag & Drop handlers for Sub-Units
  const handleDragStart = (e: React.DragEvent, node: OrgChartNode) => {
    const perms = canUserEditNode(node);
    if (!perms.canReorder) {
      e.preventDefault();
      return;
    }
    setDraggedNodeId(node.id);
    e.dataTransfer.setData('text/plain', node.id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent, targetId: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverTargetId !== targetId) {
      setDragOverTargetId(targetId);
    }
  };

  const handleDropOnSubUnit = async (e: React.DragEvent, targetNode: OrgChartNode) => {
    e.preventDefault();
    setDragOverTargetId(null);
    const sourceId = draggedNodeId || e.dataTransfer.getData('text/plain');
    setDraggedNodeId(null);
    if (!sourceId || sourceId === targetNode.id) return;

    const sourceNode = nodes.find((n) => n.id === sourceId);
    if (!sourceNode || sourceNode.node_type !== 'SUB_UNIT') return;

    const targetParentId = targetNode.node_type === 'DEPARTMENT' ? targetNode.id : targetNode.parent_id;
    const targetDeptId = targetNode.department_id;

    const siblings = nodes
      .filter((n) => n.node_type === 'SUB_UNIT' && n.parent_id === targetParentId && n.id !== sourceNode.id)
      .sort((a, b) => a.sort_order - b.sort_order);

    const targetIndex =
      targetNode.node_type === 'DEPARTMENT'
        ? siblings.length
        : Math.max(0, siblings.findIndex((s) => s.id === targetNode.id));

    siblings.splice(targetIndex, 0, {
      ...sourceNode,
      parent_id: targetParentId,
      department_id: targetDeptId
    });

    const updates = siblings.map((item, idx) => ({
      id: item.id,
      parent_id: targetParentId || item.parent_id || '',
      department_id: targetDeptId,
      sort_order: idx + 1
    }));

    // Update local state immediately so the user sees instant drag-and-drop reordering
    const updateMap = new Map(updates.map((u) => [u.id, u]));
    setNodes((prev) =>
      prev.map((n) => {
        const u = updateMap.get(n.id);
        if (!u) return n;
        return {
          ...n,
          parent_id: u.parent_id,
          department_id: u.department_id,
          sort_order: u.sort_order
        };
      })
    );

    try {
      const res = await fetch('/api/org-chart/reorder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates })
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'จัดเรียงลำดับงานไม่สำเร็จ');
      }
      onShowToast('จัดเรียงลำดับโครงสร้างงานและบันทึกลง PostgreSQL สำเร็จ');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'จัดเรียงบนหน้าจอแล้ว', 'error');
    }
  };

  const handleCreateSubUnit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addingToDeptNode || !newSubUnitTitle.trim()) return;
    setCreatingSubUnit(true);

    const deptSubUnits = nodes.filter((n) => n.parent_id === addingToDeptNode.id);
    const optimisticNode: OrgChartNode = {
      id: `org-sub-${Date.now()}`,
      parent_id: addingToDeptNode.id,
      node_type: 'SUB_UNIT',
      department_id: addingToDeptNode.department_id,
      title_th: newSubUnitTitle.trim(),
      subtitle_th: '',
      color_theme: 'GOLD',
      sort_order: deptSubUnits.length + 1,
      leader_name: newSubUnitLeader.trim() || 'หัวหน้างาน',
      leader_position: newSubUnitPosition.trim() || `หัวหน้า${newSubUnitTitle.trim()}`,
      leader_photo_url: '',
      photo_shape: globalPhotoShape,
      staff_members: []
    };

    setNodes((prev) => [...prev, optimisticNode]);

    try {
      const res = await fetch('/api/org-chart/nodes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parent_id: addingToDeptNode.id,
          node_type: 'SUB_UNIT',
          department_id: addingToDeptNode.department_id,
          title_th: optimisticNode.title_th,
          color_theme: 'GOLD',
          sort_order: optimisticNode.sort_order,
          leader_name: optimisticNode.leader_name,
          leader_position: optimisticNode.leader_position
        })
      });
      const json = await res.json();
      if (res.ok && json.success && json.data) {
        setNodes((prev) =>
          prev.map((n) => (n.id === optimisticNode.id ? { ...optimisticNode, id: json.data.id } : n))
        );
      }
      onShowToast(`เพิ่ม "${optimisticNode.title_th}" ใน ${addingToDeptNode.title_th} สำเร็จ`);
      setAddingToDeptNode(null);
      setNewSubUnitTitle('');
      setNewSubUnitLeader('');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setCreatingSubUnit(false);
    }
  };

  const handleDeleteSubUnit = async (node: OrgChartNode) => {
    setNodes((prev) => prev.filter((n) => n.id !== node.id));
    setEditingNode(null);
    try {
      await fetch(`/api/org-chart/nodes/${node.id}`, { method: 'DELETE' });
      onShowToast(`ลบ "${node.title_th}" ออกจากผังโครงสร้างแล้ว`);
    } catch {
      onShowToast(`ลบ "${node.title_th}" ออกจากหน้าจอแล้ว`);
    }
  };

  const handleAddDelegation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDelegateUserId) return;
    setSavingDelegation(true);
    try {
      const selectedUserObj = availableUsers.find((u) => u.id === selectedDelegateUserId);
      const res = await fetch('/api/org-chart/delegations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: selectedDelegateUserId,
          user_name: selectedUserObj?.full_name || '',
          department_id: selectedDelegateDeptId || null,
          node_id: null,
          can_edit_text: delegateCanEditText,
          can_upload_photo: delegateCanUploadPhoto,
          can_reorder: delegateCanReorder
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'มอบหมายสิทธิ์ไม่สำเร็จ');
      onShowToast('บันทึกการมอบหมายสิทธิ์แก้ไขผังองค์กรลงฐานข้อมูลสำเร็จ');
      setSelectedDelegateUserId('');
      await fetchOrgChart();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSavingDelegation(false);
    }
  };

  const handleRemoveDelegation = async (id: string) => {
    try {
      const res = await fetch(`/api/org-chart/delegations/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        onShowToast('ยกเลิกสิทธิ์การแก้ไขผังองค์กรเรียบร้อย');
        await fetchOrgChart();
      }
    } catch {
      onShowToast('ไม่สามารถยกเลิกสิทธิ์ได้', 'error');
    }
  };

  const handleExportPdf = () => {
    window.print();
  };

  // Partition nodes into hierarchy levels (guaranteed non-empty via DEFAULT_ORG_CHART_NODES)
  const topExecNode =
    nodes.find((n) => (n.node_type || n.node_tier) === 'TOP_EXEC') || DEFAULT_ORG_CHART_NODES[0];
  const staffUnitNode =
    nodes.find((n) => (n.node_type || n.node_tier) === 'STAFF_UNIT') || DEFAULT_ORG_CHART_NODES[1];
  const departmentNodes = nodes
    .filter((n) => (n.node_type || n.node_tier) === 'DEPARTMENT')
    .sort((a, b) => a.sort_order - b.sort_order);

  const renderAvatar = (
    photoUrl: string | undefined,
    fallbackName: string,
    shape: 'CIRCLE' | 'PORTRAIT',
    size: 'md' | 'sm' = 'md'
  ) => {
    const initials = (fallbackName || 'บุคลากร')
      .replace(/^(นาย|นางสาว|นาง|ดร\.|ว่าที่ ร\.ต\.)\s*/g, '')
      .slice(0, 2);
    const dimClasses =
      shape === 'CIRCLE'
        ? size === 'md'
          ? 'w-14 h-14 rounded-full'
          : 'w-9 h-9 rounded-full'
        : size === 'md'
          ? 'w-14 h-[70px] rounded-lg'
          : 'w-9 h-11 rounded-md';

    return (
      <div
        className={`${dimClasses} overflow-hidden bg-gradient-to-br from-slate-700 to-slate-900 text-white font-bold flex items-center justify-center text-xs border-2 border-white shadow-sm shrink-0`}
      >
        <AvatarImage
          src={photoUrl}
          alt={fallbackName}
          initials={initials}
          imgClassName="w-full h-full object-cover bg-slate-100"
          fallbackClassName="w-full h-full flex items-center justify-center text-xs font-bold text-white"
        />
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Dynamic @page Landscape Print Rule for A4 / A3 Export */}
      <style>{`
        @media print {
          @page {
            size: ${paperSize} landscape;
            margin: 8mm;
          }
          body {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            background: #ffffff !important;
          }
          header, aside, footer, .no-print {
            display: none !important;
          }
          .org-chart-print-sheet {
            box-shadow: none !important;
            border: none !important;
            padding: 0 !important;
            width: 100% !important;
            overflow: visible !important;
          }
        }
      `}</style>

      {/* Hidden File Input for Quick Photo Upload (.jpg, .png, .webp) */}
      <input
        ref={quickPhotoInputRef}
        type="file"
        accept={AVATAR_FILE_ACCEPT}
        className="hidden"
        onChange={handleQuickPhotoSelected}
      />

      {/* Top Action & Mode Switcher Bar (Hidden when printing) */}
      <div className="no-print bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
              MOD-RESC-08 • ผังโครงสร้าง {departmentNodes.length} กลุ่มงานหลัก
            </span>
            <span className="px-2.5 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">
              แสดงผลครบ {nodes.length} กล่องงาน
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 mt-1 flex items-center gap-2">
            <Network className="w-6 h-6 text-sky-700 shrink-0" />
            <span>ผังโครงสร้างการบริหารงานวิทยาลัย (Official Organization Chart)</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            คลิกปุ่มดินสอหรือดับเบิลคลิกที่กล่องเพื่อแก้ไขข้อความ/รูปภาพ • ลากและวาง (Drag & Drop) กล่องสีเหลืองทองเพื่อย้ายลำดับงาน
          </p>
        </div>

        {/* Controls: View Mode Toggle, Photo Frame Shape, Save to DB, Delegations, Export PDF */}
        <div className="flex flex-wrap items-center gap-2">
          {/* 2-Mode Switcher */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode('COMPACT')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'COMPACT'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>โหมดที่ 1: โครงสร้างเฉพาะชื่องาน</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('DIRECTORY')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                viewMode === 'DIRECTORY'
                  ? 'bg-sky-600 text-white shadow-xs'
                  : 'text-slate-700 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>โหมดที่ 2: ทำเนียบบุคลากร</span>
            </button>
          </div>

          {/* Photo Shape Selector (Visible in Mode 2) */}
          {viewMode === 'DIRECTORY' && (
            <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200">
              <button
                type="button"
                onClick={() => setGlobalPhotoShape('PORTRAIT')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  globalPhotoShape === 'PORTRAIT'
                    ? 'bg-white text-amber-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="กรอบรูปสี่เหลี่ยมแนวตั้ง"
              >
                <RectangleVertical className="w-3.5 h-3.5" />
                <span>กรอบแนวตั้ง</span>
              </button>
              <button
                type="button"
                onClick={() => setGlobalPhotoShape('CIRCLE')}
                className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  globalPhotoShape === 'CIRCLE'
                    ? 'bg-white text-amber-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
                title="กรอบรูปวงกลม"
              >
                <CircleDot className="w-3.5 h-3.5" />
                <span>กรอบวงกลม</span>
              </button>
            </div>
          )}

          {/* Add Main Department Button (Admin / HR) */}
          {canManageGlobalDepartments && (
            <button
              type="button"
              onClick={() => {
                setNewDeptCode(`DEPT-${String(departmentNodes.length + 1).padStart(2, '0')}`);
                setNewDeptNameTh('');
                setNewDeptNameEn('');
                setNewDeptHeadTitle('');
                setNewDeptLeaderName('');
                setIsAddDeptModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#8B1E1E] text-white text-xs font-bold shadow-xs transition cursor-pointer"
              title="เพิ่มกลุ่มงานหลักใหม่ในผังโครงสร้างองค์กร"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>เพิ่มกลุ่มงานหลัก</span>
            </button>
          )}

          {/* Save All to PostgreSQL Button */}
          <button
            type="button"
            onClick={handleSaveAllToPostgres}
            disabled={savingAllToDb}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
            title="บันทึกผังโครงสร้างทั้งหมดลงฐานข้อมูล PostgreSQL (Supabase)"
          >
            <Database className={`w-3.5 h-3.5 ${savingAllToDb ? 'animate-bounce' : ''}`} />
            <span>{savingAllToDb ? 'กำลังบันทึก...' : 'บันทึกลงฐานข้อมูล PostgreSQL'}</span>
          </button>

          {/* Delegated Permissions Button (Super Admin / Deputy Admin / HR Dept Admin) */}
          {canManageDelegations && (
            <button
              type="button"
              onClick={() => setIsDelegationModalOpen(true)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 text-xs font-bold transition cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-indigo-600" />
              <span>มอบสิทธิ์แก้ไข ({delegations.length})</span>
            </button>
          )}

          {/* Paper Size & Export PDF Button */}
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-xl p-1">
            <select
              value={paperSize}
              onChange={(e) => setPaperSize(e.target.value as 'A3' | 'A4')}
              className="px-2 py-1 text-xs font-bold text-slate-800 bg-white border border-slate-200 rounded-lg focus:outline-none"
              aria-label="เลือกขนาดกระดาษ PDF"
            >
              <option value="A3">A3 แนวนอน</option>
              <option value="A4">A4 แนวนอน</option>
            </select>
            <button
              type="button"
              onClick={handleExportPdf}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>ส่งออกเป็นไฟล์ PDF</span>
            </button>
          </div>

          <button
            type="button"
            onClick={fetchOrgChart}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition cursor-pointer"
            title="ซิงค์ข้อมูลจากฐานข้อมูล"
          >
            <RefreshCw className={`w-4 h-4 ${syncingDb ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Main Organization Chart Canvas (Print-Ready Sheet - Always Renders Immediately!) */}
      <div className="org-chart-print-sheet bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm overflow-x-auto">
        {/* Official Institutional Header (Always visible on Screen & PDF Print) */}
        <div className="flex flex-col items-center justify-center text-center pb-6 mb-6 border-b border-slate-200">
          <div className="flex items-center justify-center gap-4 mb-2.5">
            <img
              src={COLLEGE_LOGO_SRC}
              data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
              onError={handleCollegeLogoError}
              alt="ตราสัญลักษณ์ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
              className="w-[71px] h-[71px] rounded-full overflow-hidden object-cover bg-white border-2 border-sky-300 shadow-xs shrink-0"
            />
            <img
              src={PAO_RAYONG_LOGO_SRC}
              data-supabase-src={SUPABASE_PAO_LOGO_URL}
              onError={handlePaoLogoError}
              alt="ตราสัญลักษณ์ องค์การบริหารส่วนจังหวัดระยอง"
              className="w-[68px] h-[68px] rounded-full overflow-hidden object-cover bg-white border-2 border-amber-300 shadow-xs shrink-0"
            />
          </div>
          <h1 className="text-[clamp(1.1rem,2.2vw,1.6rem)] font-extrabold text-slate-900 whitespace-nowrap tracking-tight">
            วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
          </h1>
          <p className="text-xs sm:text-sm font-bold text-slate-700 mt-0.5">
            ผังโครงสร้างการบริหารงานสถานศึกษา สังกัดองค์การบริหารส่วนจังหวัดระยอง
          </p>
        </div>

        {/* Hierarchical Tree Container */}
        <div className="min-w-[1120px] flex flex-col items-center select-none pb-4">
          {/* =====================================================================
              LEVEL 1: TOP EXECUTIVE BOX (LIGHT GREEN)
              นางสาวสุปราณี เสาวคนธ์ (รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา)
             ===================================================================== */}
          {topExecNode && (
            <div className="relative flex flex-col items-center">
              <div
                onDoubleClick={() => openEditModal(topExecNode)}
                className="group relative bg-gradient-to-b from-[#dcfce7] to-[#bbf7d0] border-2 border-[#16a34a] rounded-xl px-7 py-3.5 shadow-md text-center min-w-[380px] max-w-[480px] cursor-pointer hover:shadow-lg transition"
                title="คลิกปุ่มแก้ไข หรือดับเบิลคลิกเพื่อแก้ไขข้อมูลผู้บริหารสูงสุด"
              >
                {canUserEditNode(topExecNode).canEdit && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openEditModal(topExecNode);
                    }}
                    className="no-print absolute top-2 right-2 p-1.5 rounded-lg bg-white/90 hover:bg-white text-emerald-800 shadow-xs transition cursor-pointer"
                    title="แก้ไขข้อมูลผู้บริหาร"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                )}

                <div className="text-sm font-bold text-[#065f46] whitespace-nowrap">
                  {topExecNode.title_th}
                </div>
                <div className="text-sm sm:text-base font-bold text-[#064e3b] mt-0.5">
                  {topExecNode.leader_name || 'นางสาวสุปราณี เสาวคนธ์'}
                </div>
                <div className="text-[13px] font-normal text-[#047857]">
                  ({topExecNode.leader_position || topExecNode.subtitle_th || 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา'})
                </div>

                {viewMode === 'DIRECTORY' && (
                  <div className="mt-3 pt-2.5 border-t border-emerald-400/60 flex flex-col items-center gap-2">
                    <div className="flex items-center justify-center gap-3 text-left">
                      <div
                        onClick={(e) => handleQuickPhotoButtonClick(topExecNode, e)}
                        className="relative group/avatar cursor-pointer"
                        title="คลิกเพื่ออัปโหลดรูปถ่ายโปรไฟล์ (.jpg, .png, .webp)"
                      >
                        {renderAvatar(
                          topExecNode.leader_photo_url,
                          topExecNode.leader_name || 'สุปราณี',
                          globalPhotoShape,
                          'md'
                        )}
                        {canUserEditNode(topExecNode).canUpload && (
                          <span className="no-print absolute -bottom-1 -right-1 bg-emerald-700 text-white p-1 rounded-full shadow">
                            <Camera className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                      <div>
                        <div className="text-sm font-bold text-slate-900">
                          {topExecNode.leader_name || 'นางสาวสุปราณี เสาวคนธ์'}
                        </div>
                        <div className="text-[13px] font-normal text-emerald-900">
                          {topExecNode.leader_position || 'รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา'}
                        </div>
                        {canUserEditNode(topExecNode).canUpload && (
                          <button
                            type="button"
                            onClick={(e) => handleQuickPhotoButtonClick(topExecNode, e)}
                            className="no-print mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold shadow-2xs transition cursor-pointer"
                          >
                            <Upload className="w-2.5 h-2.5" />
                            <span>
                              {uploadingPhotoNodeId === topExecNode.id
                                ? 'กำลังอัปโหลด...'
                                : 'อัปโหลดรูปถ่ายโปรไฟล์'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Orthogonal Vertical Trunk Segment 1 (Top Box -> Staff Unit Branch) */}
              <div className="w-[2px] h-7 bg-slate-700" />
            </div>
          )}

          {/* =====================================================================
              LEVEL 2: RIGHT-INDENTED STAFF UNIT BOX (DARK BLUE)
              งานเลขานุการและสำนักงานผู้อำนวยการ
             ===================================================================== */}
          {staffUnitNode && (
            <div className="relative w-full flex justify-center items-center">
              {/* Continuous Vertical Center Trunk passing through Level 2 */}
              <div className="w-[2px] h-20 bg-slate-700" />

              {/* Orthogonal Right-Angle Branch Line to Dark Blue Box */}
              <div className="absolute left-1/2 top-1/2 -translate-y-1/2 flex items-center">
                {/* Horizontal connector line from center trunk to the right */}
                <div className="w-14 sm:w-20 h-[2px] bg-slate-700" />

                {/* Dark Blue Box: งานเลขานุการและสำนักงานผู้อำนวยการ */}
                <div
                  onDoubleClick={() => openEditModal(staffUnitNode)}
                  className="group relative bg-gradient-to-b from-[#1e3a8a] to-[#172554] text-white border-2 border-[#1e40af] rounded-xl px-5 py-2.5 shadow-md min-w-[270px] max-w-[350px] cursor-pointer hover:shadow-lg transition"
                  title="คลิกปุ่มแก้ไข หรือดับเบิลคลิกเพื่อแก้ไขข้อมูลงานเลขานุการฯ"
                >
                  {canUserEditNode(staffUnitNode).canEdit && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(staffUnitNode);
                      }}
                      className="no-print absolute top-1.5 right-1.5 p-1 rounded-md bg-white/20 hover:bg-white/30 text-white transition cursor-pointer"
                      title="แก้ไขข้อมูล"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <div className="text-sm sm:text-base font-bold text-center tracking-wide pr-4">
                    {staffUnitNode.title_th}
                  </div>

                  {viewMode === 'DIRECTORY' && (
                    <div className="mt-2 pt-2 border-t border-blue-400/30 flex items-center gap-2.5">
                      <div
                        onClick={(e) => handleQuickPhotoButtonClick(staffUnitNode, e)}
                        className="relative group/avatar cursor-pointer shrink-0"
                        title="คลิกเพื่ออัปโหลดรูปถ่ายโปรไฟล์ (.jpg, .png, .webp)"
                      >
                        {renderAvatar(
                          staffUnitNode.leader_photo_url,
                          staffUnitNode.leader_name,
                          globalPhotoShape,
                          'sm'
                        )}
                        {canUserEditNode(staffUnitNode).canUpload && (
                          <span className="no-print absolute -bottom-1 -right-1 bg-sky-500 text-white p-0.5 rounded-full">
                            <Camera className="w-2.5 h-2.5" />
                          </span>
                        )}
                      </div>
                      <div className="text-left min-w-0">
                        <div className="text-[13px] font-normal text-white truncate">
                          {staffUnitNode.leader_name}
                        </div>
                        <div className="text-[10px] font-normal text-sky-200 truncate">
                          {staffUnitNode.leader_position}
                        </div>
                        {canUserEditNode(staffUnitNode).canUpload && (
                          <button
                            type="button"
                            onClick={(e) => handleQuickPhotoButtonClick(staffUnitNode, e)}
                            className="no-print mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/90 hover:bg-sky-400 text-white text-[10px] font-bold transition cursor-pointer"
                          >
                            <Upload className="w-2.5 h-2.5" />
                            <span>
                              {uploadingPhotoNodeId === staffUnitNode.id
                                ? 'กำลังอัปโหลด...'
                                : 'อัปโหลดรูปถ่ายโปรไฟล์'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* =====================================================================
              LEVEL 3 & 4: DYNAMIC DEPARTMENTS (BLUE) + VERTICAL SUB-UNIT LISTS (GOLD)
              Connected via Orthogonal Horizontal Bus Line & Left-Side Vertical Trunks
             ===================================================================== */}
          <div className="w-full pt-0">
            <div
              className="grid gap-4 items-start relative w-full"
              style={{
                gridTemplateColumns: `repeat(${Math.max(1, departmentNodes.length)}, minmax(210px, 1fr))`
              }}
            >
              {departmentNodes.map((deptNode, deptIdx) => {
                const subUnits = nodes
                  .filter(
                    (n) =>
                      (n.node_type || n.node_tier) === 'SUB_UNIT' &&
                      (n.parent_id === deptNode.id ||
                        (deptNode.department_id && n.department_id === deptNode.department_id))
                  )
                  .sort((a, b) => a.sort_order - b.sort_order);
                const deptPerms = canUserEditNode(deptNode);
                const isFirstCol = deptIdx === 0;
                const isLastCol = deptIdx === departmentNodes.length - 1;

                return (
                  <div
                    key={deptNode.id}
                    className="flex flex-col items-center relative"
                    onDragOver={(e) => handleDragOver(e, deptNode.id)}
                    onDrop={(e) => handleDropOnSubUnit(e, deptNode)}
                  >
                    {/* Orthogonal Horizontal Bus Bar Segment across the 5 columns */}
                    <div className="w-full h-6 relative flex justify-center">
                      {!isFirstCol && (
                        <div className="absolute top-0 left-0 w-1/2 h-[2px] bg-slate-700" />
                      )}
                      {!isLastCol && (
                        <div className="absolute top-0 right-0 w-1/2 h-[2px] bg-slate-700" />
                      )}
                      <div className="w-[2px] h-full bg-slate-700" />
                    </div>

                    {/* LEVEL 3: DEPARTMENT BOX (BLUE) */}
                    <div
                      onDoubleClick={() => openEditModal(deptNode)}
                      className={`group relative w-full bg-gradient-to-b from-[#2563eb] to-[#1d4ed8] text-white border-2 ${
                        dragOverTargetId === deptNode.id
                          ? 'border-amber-400 ring-2 ring-amber-300'
                          : 'border-[#1e40af]'
                      } rounded-xl px-3 py-3 shadow-md cursor-pointer hover:shadow-lg transition`}
                      title="คลิกปุ่มแก้ไข หรือดับเบิลคลิกเพื่อแก้ไขชื่อกลุ่มงานหรือหัวหน้ากลุ่มงาน"
                    >
                      {deptPerms.canEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(deptNode);
                          }}
                          className="no-print absolute top-1.5 right-1.5 p-1 rounded-md bg-white/20 hover:bg-white/30 text-white transition cursor-pointer"
                          title="แก้ไขกลุ่มงาน"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      )}

                      <div className="text-sm sm:text-base font-bold text-center leading-snug pr-4">
                        {deptNode.title_th}
                      </div>

                      {viewMode === 'DIRECTORY' && (
                        <div className="mt-2.5 pt-2 border-t border-blue-400/40 flex items-center gap-2.5">
                          <div
                            onClick={(e) => handleQuickPhotoButtonClick(deptNode, e)}
                            className="relative group/avatar cursor-pointer shrink-0"
                            title="คลิกเพื่ออัปโหลดรูปหัวหน้ากลุ่มงาน (.jpg, .png, .webp)"
                          >
                            {renderAvatar(
                              deptNode.leader_photo_url,
                              deptNode.leader_name,
                              globalPhotoShape,
                              'sm'
                            )}
                            {deptPerms.canUpload && (
                              <span className="no-print absolute -bottom-1 -right-1 bg-amber-500 text-white p-0.5 rounded-full">
                                <Camera className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </div>
                          <div className="text-left min-w-0">
                            <div className="text-[13px] font-normal text-white leading-tight">
                              {deptNode.leader_name || 'รอระบุหัวหน้ากลุ่มงาน'}
                            </div>
                            <div className="text-[10px] font-normal text-sky-100 leading-tight mt-0.5">
                              {deptNode.leader_position || 'หัวหน้ากลุ่มงาน'}
                            </div>
                            {deptPerms.canUpload && (
                              <button
                                type="button"
                                onClick={(e) => handleQuickPhotoButtonClick(deptNode, e)}
                                className="no-print mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/20 hover:bg-white/30 text-white text-[10px] font-bold transition cursor-pointer"
                              >
                                <Upload className="w-2.5 h-2.5" />
                                <span>
                                  {uploadingPhotoNodeId === deptNode.id
                                    ? 'กำลังอัปโหลด...'
                                    : 'อัปโหลดรูปถ่ายโปรไฟล์'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* LEVEL 4: VERTICAL SUB-UNIT LIST (GOLD BOXES) WITH LEFT-SIDE ORTHOGONAL LINE */}
                    <div className="w-full pl-3 pr-0.5 pt-2 relative">
                      {subUnits.map((subNode, sIdx) => {
                        const subPerms = canUserEditNode(subNode);
                        const isLastSub = sIdx === subUnits.length - 1;
                        const isDragTarget = dragOverTargetId === subNode.id;

                        return (
                          <div
                            key={subNode.id}
                            draggable={subPerms.canReorder}
                            onDragStart={(e) => handleDragStart(e, subNode)}
                            onDragOver={(e) => handleDragOver(e, subNode.id)}
                            onDrop={(e) => handleDropOnSubUnit(e, subNode)}
                            onDoubleClick={() => openEditModal(subNode)}
                            className="relative pl-4 pb-2.5 group/sub"
                          >
                            {/* Left-side Vertical Orthogonal Trunk Line */}
                            <div
                              className={`absolute left-0 top-0 w-[2px] bg-slate-700 ${
                                isLastSub ? 'h-5' : 'h-full'
                              }`}
                            />
                            {/* Horizontal Orthogonal Right-Angle Tick into the Gold Box */}
                            <div className="absolute left-0 top-5 w-4 h-[2px] bg-slate-700" />

                            {/* GOLD BOX (งานย่อยภายใต้กลุ่มงาน) */}
                            <div
                              className={`relative w-full bg-gradient-to-b from-[#fef3c7] to-[#fde68a] border-2 ${
                                isDragTarget
                                  ? 'border-sky-600 ring-2 ring-sky-300'
                                  : 'border-[#d97706]'
                              } rounded-xl px-3 py-2 text-slate-900 shadow-xs hover:shadow-md transition cursor-pointer`}
                              title="คลิกปุ่มแก้ไข หรือดับเบิลคลิกเพื่อแก้ไข • ลากเพื่อย้ายลำดับงาน"
                            >
                              <div className="flex items-start justify-between gap-1.5">
                                <div className="flex items-start gap-1 min-w-0">
                                  {subPerms.canReorder && (
                                    <GripVertical className="no-print w-3.5 h-3.5 text-amber-700/70 shrink-0 mt-0.5 cursor-grab active:cursor-grabbing" />
                                  )}
                                  <span className="text-[13px] font-normal text-[#78350f] leading-snug">
                                    {subNode.title_th}
                                  </span>
                                </div>

                                {(subPerms.canEdit || subPerms.canUpload) && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openEditModal(subNode);
                                    }}
                                    className="no-print p-1 rounded bg-amber-500/20 hover:bg-amber-500/40 text-amber-950 shrink-0 transition cursor-pointer"
                                    title="แก้ไขข้อมูล/บุคลากรในงานนี้"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>

                              {/* Mode 2: Personnel Directory inside Sub-Unit */}
                              {viewMode === 'DIRECTORY' && (
                                <div className="mt-2 pt-2 border-t border-amber-400/60 space-y-1.5">
                                  {/* Unit Head */}
                                  <div className="flex items-center gap-2">
                                    <div
                                      onClick={(e) => handleQuickPhotoButtonClick(subNode, e)}
                                      className="relative group/avatar cursor-pointer shrink-0"
                                      title="คลิกเพื่ออัปโหลดรูปหัวหน้างาน (.jpg, .png, .webp)"
                                    >
                                      {renderAvatar(
                                        subNode.leader_photo_url,
                                        subNode.leader_name,
                                        globalPhotoShape,
                                        'sm'
                                      )}
                                      {subPerms.canUpload && (
                                        <span className="no-print absolute -bottom-1 -right-1 bg-amber-700 text-white p-0.5 rounded-full">
                                          <Camera className="w-2.5 h-2.5" />
                                        </span>
                                      )}
                                    </div>
                                    <div className="min-w-0 text-left">
                                      <div className="text-[10px] font-normal text-slate-900 leading-tight">
                                        {subNode.leader_name || 'รอระบุหัวหน้างาน'}
                                      </div>
                                      <div className="text-[9px] font-normal text-amber-900 leading-tight">
                                        {subNode.leader_position || `หัวหน้า${subNode.title_th}`}
                                      </div>
                                      {subPerms.canUpload && (
                                        <button
                                          type="button"
                                          onClick={(e) => handleQuickPhotoButtonClick(subNode, e)}
                                          className="no-print mt-0.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-600/90 hover:bg-amber-700 text-white text-[9px] font-normal transition cursor-pointer"
                                        >
                                          <Upload className="w-2.5 h-2.5" />
                                          <span>
                                            {uploadingPhotoNodeId === subNode.id
                                              ? 'กำลังอัปโหลด...'
                                              : 'อัปโหลดรูปถ่ายโปรไฟล์'}
                                          </span>
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {/* Unit Staff Members (Ordered below Unit Head) */}
                                  {Array.isArray(subNode.staff_members) &&
                                    subNode.staff_members.length > 0 && (
                                      <div className="pl-2 border-l-2 border-amber-400/70 space-y-1 pt-1">
                                        {subNode.staff_members.map((st) => (
                                          <div
                                            key={st.id}
                                            className="flex items-center gap-1.5 bg-white/70 rounded-lg px-2 py-1"
                                          >
                                            <div
                                              onClick={(e) =>
                                                handleQuickPhotoButtonClick(subNode, e, st.id)
                                              }
                                              className="relative cursor-pointer shrink-0"
                                              title="คลิกเพื่ออัปโหลดรูปถ่ายโปรไฟล์เจ้าหน้าที่"
                                            >
                                              {renderAvatar(
                                                st.photo_url,
                                                st.full_name,
                                                globalPhotoShape,
                                                'sm'
                                              )}
                                            </div>
                                            <div className="min-w-0 text-left">
                                              <div className="text-[10px] font-normal text-slate-800 leading-tight">
                                                {st.full_name}
                                              </div>
                                              <div className="text-[9px] font-normal text-slate-600 leading-tight">
                                                {st.position_title || 'เจ้าหน้าที่ปฏิบัติงาน'}
                                              </div>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })}

                      {/* Add Sub-Unit Button for Permitted Admins */}
                      {deptPerms.canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setAddingToDeptNode(deptNode);
                            setNewSubUnitTitle('');
                            setNewSubUnitLeader('');
                            setNewSubUnitPosition('หัวหน้างาน');
                          }}
                          className="no-print mt-1 ml-4 w-[calc(100%-1rem)] py-1.5 px-2.5 rounded-xl border border-dashed border-amber-400 bg-amber-50/50 hover:bg-amber-100/70 text-amber-900 text-[11px] font-bold flex items-center justify-center gap-1 transition cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>เพิ่มงานในกลุ่มงานนี้</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* =====================================================================
          MODAL 1: EDIT NODE & PERSONNEL DIRECTORY
         ===================================================================== */}
      {editingNode && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2.5 py-0.5 rounded-md border border-sky-200">
                  แก้ไขข้อมูลโครงสร้างและบุคลากร
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-1">
                  {editingNode.title_th}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingNode(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNode} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ชื่อหน่วยงาน / กลุ่มงาน / งานย่อย
                  </label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    disabled={!canUserEditNode(editingNode).canEdit}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-sky-600 disabled:bg-slate-100"
                  />
                </div>

                {editingNode.node_type === 'TOP_EXEC' && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ตำแหน่งบริหารสูงสุด (บรรทัดรอง)
                    </label>
                    <input
                      type="text"
                      value={editSubtitle}
                      onChange={(e) => setEditSubtitle(e.target.value)}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-sky-600"
                    />
                  </div>
                )}

                {editingNode.node_type === 'SUB_UNIT' && canManageGlobalDepartments && (
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      ย้ายงานย่อยข้ามกลุ่มงาน (สังกัดกลุ่มงานหลัก)
                    </label>
                    <select
                      value={editParentId}
                      onChange={(e) => {
                        const chosenParent = e.target.value;
                        setEditParentId(chosenParent);
                        const matchedDeptNode = departmentNodes.find((d) => d.id === chosenParent);
                        if (matchedDeptNode?.department_id) {
                          setEditDepartmentId(matchedDeptNode.department_id);
                        }
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 bg-white focus:outline-none focus:border-sky-600"
                    >
                      {departmentNodes.map((dn) => (
                        <option key={dn.id} value={dn.id}>
                          {dn.title_th}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ชื่อ-นามสกุล ผู้บริหาร / หัวหน้างาน
                  </label>
                  <input
                    type="text"
                    value={editLeaderName}
                    onChange={(e) => setEditLeaderName(e.target.value)}
                    disabled={!canUserEditNode(editingNode).canEdit}
                    placeholder="เช่น นางสาวสุปราณี เสาวคนธ์"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-sky-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ตำแหน่ง
                  </label>
                  <input
                    type="text"
                    value={editLeaderPosition}
                    onChange={(e) => setEditLeaderPosition(e.target.value)}
                    disabled={!canUserEditNode(editingNode).canEdit}
                    placeholder="เช่น รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-900 focus:outline-none focus:border-sky-600"
                  />
                </div>
              </div>

              {/* Leader Photo Upload with Automatic Canvas Resize & Supabase Storage Upload */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {renderAvatar(editLeaderPhoto, editLeaderName || editTitle, globalPhotoShape, 'md')}
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      รูปถ่ายโปรไฟล์หัวหน้างาน (Supabase Storage: college-assets/avatars/)
                    </div>
                    <p className="text-[11px] text-slate-500">
                      รองรับไฟล์ .jpg, .png, .webp ปรับขนาดอัตโนมัติและบันทึก Public URL ลงฐานข้อมูลทันที
                    </p>
                  </div>
                </div>
                {canUserEditNode(editingNode).canUpload && (
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="px-3 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer flex items-center gap-1.5 shadow-xs whitespace-nowrap">
                      <Upload className="w-3.5 h-3.5" />
                      <span>อัปโหลดรูปถ่ายโปรไฟล์</span>
                      <input
                        type="file"
                        accept={AVATAR_FILE_ACCEPT}
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file || !editingNode) return;
                          try {
                            const uploadRes = await uploadAvatarDirect(file, {
                              targetNodeId: editingNode.id,
                              leaderName: editLeaderName || editingNode.leader_name,
                              nodePayload: {
                                ...editingNode,
                                title_th: editTitle,
                                subtitle_th: editSubtitle,
                                leader_name: editLeaderName,
                                leader_position: editLeaderPosition,
                                staff_members: editStaffList
                              },
                              width: 360,
                              height: 440
                            });
                            setEditLeaderPhoto(uploadRes.publicUrl);
                            setNodes((prev) =>
                              prev.map((n) =>
                                n.id === editingNode.id
                                  ? { ...n, leader_photo_url: uploadRes.publicUrl }
                                  : n
                              )
                            );
                            onShowToast(
                              uploadRes.message ||
                                'อัปโหลดรูปถ่ายโปรไฟล์เข้าสู่ Supabase Storage (college-assets/avatars/) สำเร็จแล้ว'
                            );
                          } catch (err) {
                            onShowToast(
                              err instanceof Error ? err.message : 'รูปภาพไม่ถูกต้อง',
                              'error'
                            );
                          } finally {
                            e.target.value = '';
                          }
                        }}
                      />
                    </label>
                    {editLeaderPhoto && (
                      <button
                        type="button"
                        onClick={() => setEditLeaderPhoto('')}
                        className="p-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                        title="ลบรูปภาพ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Staff Members inside this Unit */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Users className="w-4 h-4 text-sky-600" />
                    <span>รายชื่อเจ้าหน้าที่ในฝ่าย ({editStaffList.length} คน)</span>
                  </label>
                  {canUserEditNode(editingNode).canEdit && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditStaffList((prev) => [
                          ...prev,
                          {
                            id: `st-${Date.now()}`,
                            full_name: '',
                            position_title: 'เจ้าหน้าที่ปฏิบัติงาน',
                            photo_url: ''
                          }
                        ])
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span>เพิ่มบุคลากรในฝ่าย</span>
                    </button>
                  )}
                </div>

                {editStaffList.length === 0 ? (
                  <p className="text-xs text-slate-500 bg-slate-50 p-3 rounded-xl border border-dashed border-slate-200 text-center">
                    ยังไม่มีรายชื่อเจ้าหน้าที่ย่อยในงานนี้ (กดปุ่ม &ldquo;เพิ่มบุคลากรในฝ่าย&rdquo; ด้านบนเพื่อเพิ่มได้)
                  </p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {editStaffList.map((st, idx) => (
                      <div
                        key={st.id}
                        className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-2.5"
                      >
                        <label
                          className="relative cursor-pointer shrink-0"
                          title="คลิกเพื่ออัปโหลดรูปถ่ายโปรไฟล์เจ้าหน้าที่ (.jpg, .png, .webp)"
                        >
                          {renderAvatar(st.photo_url, st.full_name || 'จน', globalPhotoShape, 'sm')}
                          <input
                            type="file"
                            accept={AVATAR_FILE_ACCEPT}
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file || !editingNode) return;
                              try {
                                const uploadRes = await uploadAvatarDirect(file, {
                                  targetNodeId: editingNode.id,
                                  targetStaffId: st.id,
                                  leaderName: st.full_name,
                                  nodePayload: {
                                    ...editingNode,
                                    staff_members: editStaffList
                                  },
                                  width: 360,
                                  height: 440
                                });
                                setEditStaffList((prev) =>
                                  prev.map((item, i) =>
                                    i === idx ? { ...item, photo_url: uploadRes.publicUrl } : item
                                  )
                                );
                                onShowToast('อัปโหลดรูปถ่ายโปรไฟล์เจ้าหน้าที่เข้าสู่ Supabase Storage สำเร็จแล้ว');
                              } catch (err) {
                                onShowToast(
                                  err instanceof Error ? err.message : 'อัปโหลดรูปไม่สำเร็จ',
                                  'error'
                                );
                              } finally {
                                e.target.value = '';
                              }
                            }}
                          />
                        </label>
                        <input
                          type="text"
                          value={st.full_name}
                          onChange={(e) =>
                            setEditStaffList((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, full_name: e.target.value } : item
                              )
                            )
                          }
                          placeholder="ชื่อ-นามสกุล เจ้าหน้าที่"
                          className="flex-1 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900"
                        />
                        <input
                          type="text"
                          value={st.position_title}
                          onChange={(e) =>
                            setEditStaffList((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, position_title: e.target.value } : item
                              )
                            )
                          }
                          placeholder="ตำแหน่ง"
                          className="w-36 px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setEditStaffList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="p-1.5 text-slate-400 hover:text-rose-600"
                          title="ลบรายชื่อนี้"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                {editingNode.node_type === 'SUB_UNIT' &&
                (currentUser.role_code === 'SUPER_ADMIN' ||
                  currentUser.role_code === 'DEPUTY_ADMIN' ||
                  canManageGlobalDepartments) ? (
                  <button
                    type="button"
                    onClick={() => handleDeleteSubUnit(editingNode)}
                    className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ลบกล่องงานนี้</span>
                  </button>
                ) : editingNode.node_type === 'DEPARTMENT' &&
                  editingNode.department_id &&
                  canManageGlobalDepartments &&
                  departmentNodes.length > 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      const fallbackTarget = departments.find(
                        (d) => d.id !== editingNode.department_id
                      );
                      setDissolveDeptNode(editingNode);
                      setDissolveReassignDeptId(fallbackTarget?.id || '');
                      setDissolveReasonText('ปรับปรุงโครงสร้างการบริหารงานวิทยาลัยฯ');
                    }}
                    className="px-3 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>ลบ/ยุบกลุ่มงานหลักนี้</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingNode(null)}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={savingNode}
                    className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <Check className="w-4 h-4" />
                    <span>{savingNode ? 'กำลังบันทึก...' : 'บันทึกข้อมูลลง PostgreSQL'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: ADD NEW SUB-UNIT TO DEPARTMENT
         ===================================================================== */}
      {addingToDeptNode && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-0.5 rounded-md border border-amber-200">
                  เพิ่มงานย่อยใหม่ภายใต้กลุ่มงาน
                </span>
                <h3 className="text-base font-extrabold text-slate-900 mt-1">
                  {addingToDeptNode.title_th}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setAddingToDeptNode(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateSubUnit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ชื่องานใหม่ (กล่องสีเหลืองทอง)
                </label>
                <input
                  type="text"
                  required
                  value={newSubUnitTitle}
                  onChange={(e) => setNewSubUnitTitle(e.target.value)}
                  placeholder="เช่น งานประกันคุณภาพและมาตรฐานการศึกษา"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ชื่อ-นามสกุล หัวหน้างาน (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={newSubUnitLeader}
                  onChange={(e) => setNewSubUnitLeader(e.target.value)}
                  placeholder="ระบุชื่อหัวหน้างาน"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  ตำแหน่ง
                </label>
                <input
                  type="text"
                  value={newSubUnitPosition}
                  onChange={(e) => setNewSubUnitPosition(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-900"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddingToDeptNode(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-xs font-bold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={creatingSubUnit}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>{creatingSubUnit ? 'กำลังเพิ่ม...' : 'เพิ่มงานลงผังองค์กร'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 3: DELEGATED RBAC PERMISSIONS (Super Admin / HR Admin)
         ===================================================================== */}
      {isDelegationModalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold text-indigo-800 bg-indigo-50 px-2.5 py-0.5 rounded-md border border-indigo-200 flex items-center gap-1 w-fit">
                  <Sparkles className="w-3 h-3" />
                  <span>Delegated Organization Chart Permissions</span>
                </span>
                <h3 className="text-lg font-extrabold text-slate-900 mt-1">
                  ตั้งค่าการมอบหมายสิทธิ์แก้ไขผังองค์กรและอัปโหลดรูปบุคลากร
                </h3>
                <p className="text-xs text-slate-600">
                  ผู้ดูแลระบบสูงสุด (Super Admin) สามารถมอบหมายให้เจ้าหน้าที่งานบุคลากร หรือหัวหน้ากลุ่มงาน ช่วยอัปเดตข้อมูลและรูปภาพในส่วนงานที่รับผิดชอบได้
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDelegationModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleAddDelegation}
              className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    เลือกบุคลากรที่ต้องการมอบหมายสิทธิ์
                  </label>
                  <select
                    required
                    value={selectedDelegateUserId}
                    onChange={(e) => setSelectedDelegateUserId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                  >
                    <option value="">-- เลือกผู้ใช้งานในระบบ --</option>
                    {availableUsers
                      .filter((u) => u.role_code !== 'STUDENT' && u.role_code !== 'PARENT')
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.full_name} ({u.position_title || u.role_code})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    ขอบเขตกลุ่มงานที่อนุญาตให้แก้ไข
                  </label>
                  <select
                    value={selectedDelegateDeptId}
                    onChange={(e) => setSelectedDelegateDeptId(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-xl text-xs text-slate-900"
                  >
                    <option value="">ทุกกลุ่มงาน (เช่น เจ้าหน้าที่งานบุคลากร)</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        เฉพาะ {d.name_th}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-800">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={delegateCanEditText}
                      onChange={(e) => setDelegateCanEditText(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>แก้ไขชื่อ-ตำแหน่ง</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={delegateCanUploadPhoto}
                      onChange={(e) => setDelegateCanUploadPhoto(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>อัปโหลด/เปลี่ยนรูปโปรไฟล์</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={delegateCanReorder}
                      onChange={(e) => setDelegateCanReorder(e.target.checked)}
                      className="rounded text-indigo-600"
                    />
                    <span>ลากจัดเรียงลำดับงาน (Drag & Drop)</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingDelegation || !selectedDelegateUserId}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>บันทึกการมอบสิทธิ์</span>
                </button>
              </div>
            </form>

            {/* Active Delegations Table */}
            <div className="space-y-2">
              <div className="text-xs font-bold text-slate-800">
                รายชื่อผู้ได้รับมอบหมายสิทธิ์ปัจจุบัน ({delegations.length} รายการ)
              </div>
              {delegations.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
                  ยังไม่มีการมอบหมายสิทธิ์เพิ่มเติม (ปัจจุบัน Super Admin, รองผู้อำนวยการ และหัวหน้ากลุ่มงานบริหารทรัพยากร มีสิทธิ์แก้ไขได้โดยอัตโนมัติ)
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {delegations.map((del) => (
                    <div
                      key={del.id}
                      className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="text-xs font-bold text-slate-900">
                          {del.full_name || del.user_id}{' '}
                          <span className="text-slate-500 font-normal">
                            ({del.position_title || del.role_code})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 mt-0.5 flex flex-wrap items-center gap-2">
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                            {del.department_name_th
                              ? `เฉพาะ ${del.department_name_th}`
                              : 'ทุกกลุ่มงาน (ระดับงานบุคลากร)'}
                          </span>
                          {del.can_edit_text && <span>• แก้ไขชื่อ/ตำแหน่ง</span>}
                          {del.can_upload_photo && <span>• อัปโหลดรูปภาพ</span>}
                          {del.can_reorder && <span>• จัดเรียงกล่องงาน</span>}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveDelegation(del.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50"
                        title="ยกเลิกสิทธิ์"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 4: ADD NEW DEPARTMENT (Admin / HR)
         ===================================================================== */}
      {isAddDeptModalOpen && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold text-sky-800 bg-sky-50 px-2.5 py-0.5 rounded-md border border-sky-200">
                  ปรับโครงสร้างกลุ่มงานหลัก
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-1">
                  เพิ่มกลุ่มงานหลักใหม่ในผังองค์กร
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsAddDeptModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateDepartment} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">รหัสกลุ่มงาน</label>
                <input
                  type="text"
                  required
                  value={newDeptCode}
                  onChange={(e) => setNewDeptCode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ชื่อกลุ่มงานหลัก (ภาษาไทย)
                </label>
                <input
                  type="text"
                  required
                  value={newDeptNameTh}
                  onChange={(e) => setNewDeptNameTh(e.target.value)}
                  placeholder="เช่น 6. กลุ่มงานพัฒนาวิชาชีพและนวัตกรรม"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  ชื่อภาษาอังกฤษ (ถ้ามี)
                </label>
                <input
                  type="text"
                  value={newDeptNameEn}
                  onChange={(e) => setNewDeptNameEn(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">หัวหน้ากลุ่มงาน</label>
                  <input
                    type="text"
                    value={newDeptLeaderName}
                    onChange={(e) => setNewDeptLeaderName(e.target.value)}
                    placeholder="ชื่อ-สกุล"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">ตำแหน่ง</label>
                  <input
                    type="text"
                    value={newDeptHeadTitle}
                    onChange={(e) => setNewDeptHeadTitle(e.target.value)}
                    placeholder="หัวหน้ากลุ่มงาน..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddDeptModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={creatingDept}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#8B1E1E] text-white font-bold"
                >
                  {creatingDept ? 'กำลังเพิ่ม...' : 'เพิ่มกลุ่มงานหลัก'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 5: DISSOLVE / DELETE DEPARTMENT & REASSIGN SUB-UNITS
         ===================================================================== */}
      {dissolveDeptNode && (
        <div className="no-print fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-rose-200 rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-0.5 rounded-md border border-rose-200">
                  ยุบ / ลบกลุ่มงานหลักอย่างปลอดภัย
                </span>
                <h3 className="text-base font-bold text-slate-900 mt-1">
                  {dissolveDeptNode.title_th}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDissolveDeptNode(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmDissolveDepartment} className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900">
                งานย่อยทั้งหมด โมดูลงาน และบุคลากรในกลุ่มงานนี้จะถูกโอนย้ายไปยังกลุ่มงานปลายทางที่เลือกทันทีโดยข้อมูลไม่สูญหาย
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  เลือกกลุ่มงานปลายทางที่รับโอนย้ายงานทั้งหมด
                </label>
                <select
                  required
                  value={dissolveReassignDeptId}
                  onChange={(e) => setDissolveReassignDeptId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white text-slate-900 font-semibold"
                >
                  {departments
                    .filter((d) => d.id !== dissolveDeptNode.department_id)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.code}: {d.name_th}
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">เหตุผล / คำสั่งปรับโครงสร้าง</label>
                <input
                  type="text"
                  value={dissolveReasonText}
                  onChange={(e) => setDissolveReasonText(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDissolveDeptNode(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-bold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={dissolvingDeptLoading || !dissolveReassignDeptId}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold"
                >
                  {dissolvingDeptLoading ? 'กำลังโอนย้าย...' : 'ยืนยันยุบกลุ่มงาน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
