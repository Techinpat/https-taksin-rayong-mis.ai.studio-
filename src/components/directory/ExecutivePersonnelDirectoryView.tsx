/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * เมนู: ทำเนียบผู้บริหารและบุคลากร (Executive & Personnel Directory — Organization Chart)
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Search,
  UserPlus,
  Edit3,
  Trash2,
  History,
  Building2,
  GraduationCap,
  Award,
  Upload,
  Check,
  X,
  Phone,
  FileText,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Crown,
  Briefcase,
  Wrench
} from 'lucide-react';
import { EnrichedAuthUser } from '../AuthLoginView.tsx';
import { AvatarImage as BaseAvatarImage } from '../AvatarImage.tsx';
import {
  AVATAR_FILE_ACCEPT,
  canUserUploadAvatarForAnyone,
  uploadAvatarDirect
} from '../../utils/avatarUpload.ts';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from '../../constants/brandingAssets.ts';

export interface DirectoryPersonItem {
  id: string;
  full_name: string;
  position_title: string;
  sub_responsibility?: string;
  order_reference?: string;
  phone?: string;
  photo_url?: string;
}

export interface DirectoryUnitGroup {
  id: string;
  code: string;
  category: 'SUPPORT_5_DEPTS' | 'ACADEMIC_MAJORS';
  name_th: string;
  subtitle_th: string;
  accent_color: string;
  head: DirectoryPersonItem;
  members: DirectoryPersonItem[];
}

export interface FormerExecutiveItem {
  id: string;
  full_name: string;
  position_title: string;
  tenure_period: string;
  order_note?: string;
  photo_url?: string;
}

export interface ExecutivePersonnelDirectoryState {
  pao_president: DirectoryPersonItem & { organization_name: string };
  college_director: DirectoryPersonItem & { organization_name: string };
  former_executives: FormerExecutiveItem[];
  support_departments: DirectoryUnitGroup[];
  academic_units: DirectoryUnitGroup[];
  updated_by?: string;
  updated_at?: string;
}

export const DEFAULT_PERSONNEL_DIRECTORY_STATE: ExecutivePersonnelDirectoryState = {
  pao_president: {
    id: 'exec-pao-president',
    full_name: 'นายปิยะ ปิตุเตชะ',
    position_title: 'นายกองค์การบริหารส่วนจังหวัดระยอง',
    organization_name: 'องค์การบริหารส่วนจังหวัดระยอง (Rayong PAO)',
    sub_responsibility: 'ผู้บริหารสูงสุดระดับองค์กรปกครองส่วนท้องถิ่นต้นสังกัด',
    order_reference: 'ผู้บริหารระดับสังกัด อบจ.ระยอง',
    photo_url: ''
  },
  college_director: {
    id: 'exec-college-director',
    full_name: 'นางสาวสุปราณี เสาวคนธ์',
    position_title: 'รักษาการในตำแหน่ง ผู้อำนวยการสถานศึกษา',
    organization_name: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    sub_responsibility: 'ผู้บริหารสถานศึกษา สังกัดกองการศึกษา ศาสนาและวัฒนธรรม อบจ.ระยอง',
    order_reference: 'ผู้บริหารสถานศึกษาปัจจุบัน',
    photo_url: ''
  },
  former_executives: [
    {
      id: 'former-exec-1',
      full_name: 'นางสาวราตรี คุ้มญาติ',
      position_title: 'อดีตผู้บริหารสถานศึกษา / รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา',
      tenure_period: 'ทำเนียบผู้บริหารยุคบุกเบิกและพัฒนาวิทยาลัยฯ ลำดับที่ 1',
      order_note: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      photo_url: ''
    },
    {
      id: 'former-exec-2',
      full_name: 'นางสาวนภาวรรณ รุ่งจำรัส',
      position_title: 'อดีตผู้บริหารสถานศึกษา / รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา',
      tenure_period: 'ทำเนียบผู้บริหารสถานศึกษา ลำดับที่ 2',
      order_note: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      photo_url: ''
    },
    {
      id: 'former-exec-3',
      full_name: 'นางสาววัชราภรณ์ สมพงษ์ผึ้ง',
      position_title: 'อดีตผู้บริหารสถานศึกษา / รักษาการในตำแหน่งผู้อำนวยการสถานศึกษา',
      tenure_period: 'ทำเนียบผู้บริหารสถานศึกษา ลำดับที่ 3',
      order_note: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      photo_url: ''
    }
  ],
  support_departments: [
    {
      id: 'sup-dept-1',
      code: 'DEPT-01',
      category: 'SUPPORT_5_DEPTS',
      name_th: '1. กลุ่มงานบริหารทรัพยากร',
      subtitle_th: 'งานบริหารทั่วไป • งานบุคลากร • งานการเงิน • งานบัญชี • งานพัสดุ • งานอาคารสถานที่ • งานทะเบียน • งานประชาสัมพันธ์',
      accent_color: '#0F2C59',
      head: {
        id: 'sup-head-1',
        full_name: 'นางธนพร สิงห์เสนา',
        position_title: 'หัวหน้ากลุ่มงานบริหารทรัพยากร',
        sub_responsibility: 'กำกับดูแลกลุ่มงานบริหารทรัพยากรและงานสนับสนุนสถานศึกษา',
        order_reference: 'คำสั่งมอบหมายหน้าที่หัวหน้ากลุ่มงาน'
      },
      members: [
        { id: 'sup-1-m01', full_name: 'นางสาวภนิตา ศรีสวัสดิ์', position_title: 'เจ้าหน้าที่งานบริหารงานทั่วไป / สำนักงานผู้อำนวยการ', sub_responsibility: 'งานสารบรรณและเลขานุการ' },
        { id: 'sup-1-m02', full_name: 'นางสาวจิราภรณ์ วงศ์สกุล', position_title: 'เจ้าหน้าที่งานบุคลากร', sub_responsibility: 'ทะเบียนประวัติและอัตรากำลังบุคลากร' },
        { id: 'sup-1-m03', full_name: 'นางสาวกมลทิพย์ รัตนากร', position_title: 'เจ้าหน้าที่งานการเงิน', sub_responsibility: 'การรับ-จ่ายเงินและใบเสร็จรับเงิน' },
        { id: 'sup-1-m04', full_name: 'นางสาวสุภาวดี ทองประเสริฐ', position_title: 'เจ้าหน้าที่งานบัญชี', sub_responsibility: 'การจัดทำบัญชีและรายงานการเงิน' },
        { id: 'sup-1-m05', full_name: 'นายอนุชา พงษ์สวัสดิ์', position_title: 'เจ้าหน้าที่งานพัสดุ', sub_responsibility: 'จัดซื้อจัดจ้างและทะเบียนครุภัณฑ์' },
        { id: 'sup-1-m06', full_name: 'นางสาวปวีณา ศรีสุวรรณ', position_title: 'เจ้าหน้าที่งานพัสดุและสินทรัพย์', sub_responsibility: 'ตรวจสอบพัสดุประจำปี' },
        { id: 'sup-1-m07', full_name: 'นายสมศักดิ์ เจริญผล', position_title: 'เจ้าหน้าที่งานอาคารสถานที่', sub_responsibility: 'ดูแลอาคารเรียนและระบบสาธารณูปโภค' },
        { id: 'sup-1-m08', full_name: 'นายวีระชัย ศรีเมือง', position_title: 'เจ้าหน้าที่งานยานพาหนะและสถานที่', sub_responsibility: 'ดูแลยานพาหนะส่วนกลางและความปลอดภัย' },
        { id: 'sup-1-m09', full_name: 'นางสาวพิมพา วัฒนชัย', position_title: 'เจ้าหน้าที่งานทะเบียน', sub_responsibility: 'ทะเบียนประวัตินักเรียน นักศึกษา (ศธ.02)' },
        { id: 'sup-1-m10', full_name: 'นางสาวรัตนาภรณ์ สายทอง', position_title: 'เจ้าหน้าที่งานประชาสัมพันธ์', sub_responsibility: 'สื่อสารองค์กรและภาพลักษณ์วิทยาลัยฯ' },
        { id: 'sup-1-m11', full_name: 'นายธนากร บุญเรือง', position_title: 'เจ้าหน้าที่เทคนิคและโสตทัศนูปกรณ์', sub_responsibility: 'ระบบโสตทัศนูปกรณ์และห้องประชุม' },
        { id: 'sup-1-m12', full_name: 'นางสาวอารยา ชัยมงคล', position_title: 'เจ้าหน้าที่ธุรการกลุ่มงานบริหารทรัพยากร', sub_responsibility: 'รับ-ส่งหนังสือราชการ (e-Saraban)' },
        { id: 'sup-1-m13', full_name: 'นายพงศกร ศรีวิไล', position_title: 'เจ้าหน้าที่ดูแลระบบภูมิทัศน์และสิ่งแวดล้อม', sub_responsibility: 'งานสวนและสิ่งแวดล้อมสถานศึกษา' },
        { id: 'sup-1-m14', full_name: 'นางสาวดวงใจ รุ่งโรจน์', position_title: 'เจ้าหน้าที่บริการทั่วไป', sub_responsibility: 'งานอาคารและสวัสดิการสถานที่' },
        { id: 'sup-1-m15', full_name: 'นายกิตติภพ แสงอรุณ', position_title: 'เจ้าหน้าที่ดูแลความปลอดภัยและจราจร', sub_responsibility: 'งานรักษาความปลอดภัยและพิกัดฉุกเฉิน' }
      ]
    },
    {
      id: 'sup-dept-2',
      code: 'DEPT-02',
      category: 'SUPPORT_5_DEPTS',
      name_th: '2. กลุ่มงานแผนและงบประมาณ',
      subtitle_th: 'งานวางแผนและงบประมาณ • งานศูนย์ข้อมูลสารสนเทศ • งานประกันคุณภาพและมาตรฐานการศึกษา',
      accent_color: '#8B1E1E',
      head: {
        id: 'sup-head-2',
        full_name: 'นายเตชินทร์พัฒน์ แสงประจักร',
        position_title: 'หัวหน้ากลุ่มงานแผนและงบประมาณ',
        sub_responsibility: 'กำกับดูแลแผนปฏิบัติการราชการ งบประมาณ และระบบสารสนเทศ (Admin)',
        order_reference: 'คำสั่งมอบหมายหน้าที่หัวหน้ากลุ่มงาน'
      },
      members: [
        { id: 'sup-2-m01', full_name: 'นางสาวกมลชนก พงศ์ไพบูลย์', position_title: 'เจ้าหน้าที่งานวางแผนและงบประมาณ', sub_responsibility: 'แผนพัฒนาการศึกษาและติดตามประเมินผลโครงการ' },
        { id: 'sup-2-m02', full_name: 'นางสาวสุนิสา แสงทอง', position_title: 'เจ้าหน้าที่งานศูนย์ข้อมูลสารสนเทศและประกันคุณภาพ', sub_responsibility: 'ระบบข้อมูลสารสนเทศ (MIS) และรายงาน SAR' }
      ]
    },
    {
      id: 'sup-dept-3',
      code: 'DEPT-03',
      category: 'SUPPORT_5_DEPTS',
      name_th: '3. กลุ่มงานวิชาการ',
      subtitle_th: 'งานพัฒนาหลักสูตรการเรียนการสอน • งานวัดผลและประเมินผล • งานวิทยบริการและห้องสมุด • งานอาชีวศึกษาทวิภาคี',
      accent_color: '#1E40AF',
      head: {
        id: 'sup-head-3',
        full_name: 'นางสาวศิริวดี ภูมี',
        position_title: 'หัวหน้ากลุ่มงานวิชาการ',
        sub_responsibility: 'กำกับดูแลการจัดการเรียนการสอน หลักสูตร วัดผล และงานวิชาการ',
        order_reference: 'คำสั่งมอบหมายหน้าที่หัวหน้ากลุ่มงาน'
      },
      members: [
        { id: 'sup-3-m01', full_name: 'นางสาววรัญญา สุขสวัสดิ์', position_title: 'เจ้าหน้าที่งานพัฒนาหลักสูตรการเรียนการสอน', sub_responsibility: 'ตารางสอน แผนการสอน 3 ตอน และนิเทศการสอน' },
        { id: 'sup-3-m02', full_name: 'นางสาวชลธิชา อินทร์ทอง', position_title: 'เจ้าหน้าที่งานวัดผลและประเมินผล', sub_responsibility: 'ระบบประมวลผลเกรด e-Grading และเชื่อมโยง ศธ.02' },
        { id: 'sup-3-m03', full_name: 'นางสาวนันทวัน เจริญสุข', position_title: 'เจ้าหน้าที่งานวิทยบริการและห้องสมุด / ทวิภาคี', sub_responsibility: 'คลังสื่อดิจิทัลและประสานงานฝึกงานสถานประกอบการ' }
      ]
    },
    {
      id: 'sup-dept-4',
      code: 'DEPT-04',
      category: 'SUPPORT_5_DEPTS',
      name_th: '4. กลุ่มงานพัฒนานักเรียน นักศึกษา',
      subtitle_th: 'งานกิจกรรมนักเรียนนักศึกษา • งานครูที่ปรึกษา • งานปกครอง • งานแนะแนวอาชีพและจัดหางาน • งานสวัสดิการพยาบาล',
      accent_color: '#047857',
      head: {
        id: 'sup-head-4',
        full_name: 'นางสาวกัญญลักษณ์ ขอบอรัญเลิศสิน',
        position_title: 'หัวหน้ากลุ่มงานพัฒนานักเรียน นักศึกษา',
        sub_responsibility: 'กำกับดูแลงานกิจกรรม งานปกครอง แนะแนว กยศ. และสวัสดิการผู้เรียน',
        order_reference: 'คำสั่งมอบหมายหน้าที่หัวหน้ากลุ่มงาน'
      },
      members: [
        { id: 'sup-4-m01', full_name: 'นายณัฐวุฒิ ศรีมงคล', position_title: 'เจ้าหน้าที่งานพัฒนานักเรียน นักศึกษา และกิจกรรม', sub_responsibility: 'ดูแลงานกิจกรรมหน้าเสาธง วินัยผู้เรียน และทุน กยศ.' }
      ]
    },
    {
      id: 'sup-dept-5',
      code: 'DEPT-05',
      category: 'SUPPORT_5_DEPTS',
      name_th: '5. กลุ่มงานกลยุทธ์และความร่วมมือ',
      subtitle_th: 'งานความร่วมมือ MOU • งานวิจัยพัฒนานวัตกรรมและสิ่งประดิษฐ์ • งานศูนย์บ่มเพาะผู้ประกอบการ • งานส่งเสริมผลิตผลการค้า',
      accent_color: '#B45309',
      head: {
        id: 'sup-head-5',
        full_name: 'นางสาวภัคธินันท์ ฉัตรสิริสันต์',
        position_title: 'หัวหน้ากลุ่มงานกลยุทธ์และความร่วมมือ',
        sub_responsibility: 'กำกับดูแลความร่วมมือสถานประกอบการ EEC วิจัยนวัตกรรม และศูนย์บ่มเพาะ',
        order_reference: 'คำสั่งมอบหมายหน้าที่หัวหน้ากลุ่มงาน'
      },
      members: [
        { id: 'sup-5-m01', full_name: 'นางสาวแพรวพรรณ วัฒนกิจ', position_title: 'เจ้าหน้าที่งานความร่วมมือและศูนย์บ่มเพาะวิสาหกิจ', sub_responsibility: 'ประสานงาน MOU สถานประกอบการและมาตรฐานวิชาชีพ' }
      ]
    }
  ],
  academic_units: [
    {
      id: 'acad-unit-core',
      code: 'CORE-01',
      category: 'ACADEMIC_MAJORS',
      name_th: 'หมวดวิชาสมรรถนะแกนกลาง (สามัญสัมพันธ์)',
      subtitle_th: 'กลุ่มวิชาภาษาไทย • ภาษาอังกฤษ • คณิตศาสตร์ • วิทยาศาสตร์ • สังคมศึกษาและพลศึกษา',
      accent_color: '#0F2C59',
      head: {
        id: 'acad-head-core',
        full_name: 'นางสาวนฤมล จันทร์ทอง',
        position_title: 'หัวหน้าหมวดวิชาสมรรถนะแกนกลาง',
        sub_responsibility: 'หัวหน้าหมวดวิชาสมรรถนะแกนกลางและบูรณาการทักษะชีวิต'
      },
      members: [
        { id: 'acad-core-m1', full_name: 'นางสาวศิริพร วงศ์สว่าง', position_title: 'ครูผู้สอนวิชาภาษาไทยและการสื่อสาร', sub_responsibility: 'หมวดวิชาสมรรถนะแกนกลาง' },
        { id: 'acad-core-m2', full_name: 'นางสาวอลิสา เกียรติขจร', position_title: 'ครูผู้สอนวิชาภาษาอังกฤษเพื่อการสื่อสารอาชีพ', sub_responsibility: 'หมวดวิชาสมรรถนะแกนกลาง' },
        { id: 'acad-core-m3', full_name: 'นายพีรพัฒน์ วัฒนกุล', position_title: 'ครูผู้สอนวิชาคณิตศาสตร์และวิทยาศาสตร์ประยุกต์', sub_responsibility: 'หมวดวิชาสมรรถนะแกนกลาง' },
        { id: 'acad-core-m4', full_name: 'นายจักรกฤษณ์ ทองแท้', position_title: 'ครูผู้สอนวิชาสังคมศึกษา พลศึกษา และหน้าที่พลเมือง', sub_responsibility: 'หมวดวิชาสมรรถนะแกนกลาง' }
      ]
    },
    {
      id: 'acad-unit-1',
      code: 'MAJ-20102',
      category: 'ACADEMIC_MAJORS',
      name_th: '1. สาขาวิชาช่างกลโรงงาน / เทคนิคการผลิต',
      subtitle_th: 'Precision Machining, CNC & Manufacturing Technology (รหัสสาขา 20102 / 30102)',
      accent_color: '#8B1E1E',
      head: {
        id: 'acad-head-1',
        full_name: 'นายวิชัย ชาญช่างกล',
        position_title: 'หัวหน้าสาขาวิชาช่างกลโรงงาน / เทคนิคการผลิต',
        sub_responsibility: 'ดูแลโรงฝึกงานเครื่องมือกลและเครื่องจักรกลซีเอ็นซี (CNC)'
      },
      members: [
        { id: 'acad-1-m1', full_name: 'นายสุรศักดิ์ พงษ์ไพบูลย์', position_title: 'ครูผู้สอนประจำสาขาวิชาช่างกลโรงงาน', sub_responsibility: 'งานเครื่องมือกลเบื้องต้นและงานวัดละเอียด' },
        { id: 'acad-1-m2', full_name: 'นายเกรียงไกร ศรีสวัสดิ์', position_title: 'ครูผู้สอนประจำสาขาวิชาเทคนิคการผลิต', sub_responsibility: 'งานเขียนแบบเครื่องกลด้วยคอมพิวเตอร์ CAD/CAM' }
      ]
    },
    {
      id: 'acad-unit-2',
      code: 'MAJ-20104',
      category: 'ACADEMIC_MAJORS',
      name_th: '2. สาขาวิชาช่างไฟฟ้ากำลัง / ไฟฟ้า',
      subtitle_th: 'Electrical Power & Industrial Control Engineering (รหัสสาขา 20104 / 30104)',
      accent_color: '#1E40AF',
      head: {
        id: 'acad-head-2',
        full_name: 'นายพงศ์พัฒน์ อัศวเดช',
        position_title: 'หัวหน้าสาขาวิชาช่างไฟฟ้ากำลัง / ไฟฟ้า',
        sub_responsibility: 'ดูแลห้องปฏิบัติการระบบไฟฟ้ากำลังและตู้ควบคุมมอเตอร์อุตสาหกรรม'
      },
      members: [
        { id: 'acad-2-m1', full_name: 'นายธีรพงษ์ วงศ์ประเสริฐ', position_title: 'ครูผู้สอนประจำสาขาวิชาช่างไฟฟ้ากำลัง', sub_responsibility: 'งานติดตั้งไฟฟ้าในอาคารและในโรงงานอุตสาหกรรม' },
        { id: 'acad-2-m2', full_name: 'นายภาณุพงศ์ เจริญรัตน์', position_title: 'ครูผู้สอนประจำสาขาวิชาไฟฟ้าและอิเล็กทรอนิกส์', sub_responsibility: 'งานเครื่องกลไฟฟ้าและการควบคุมระบบอัตโนมัติ PLC' }
      ]
    },
    {
      id: 'acad-unit-3',
      code: 'MAJ-20127',
      category: 'ACADEMIC_MAJORS',
      name_th: '3. สาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
      subtitle_th: 'Mechatronics & Industrial Robotics Automation (รหัสสาขา 20127 / 30127)',
      accent_color: '#047857',
      head: {
        id: 'acad-head-3',
        full_name: 'นายกิตติพงศ์ นวัตกรรมดี',
        position_title: 'หัวหน้าสาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์',
        sub_responsibility: 'ดูแลห้องปฏิบัติการแขนกลหุ่นยนต์อุตสาหกรรมและระบบนิวแมติกส์'
      },
      members: [
        { id: 'acad-3-m1', full_name: 'นายชานนท์ รัตนวิจิตร', position_title: 'ครูผู้สอนประจำสาขาวิชาเมคคาทรอนิกส์และหุ่นยนต์', sub_responsibility: 'งานระบบเซนเซอร์ไมโครคอนโทรลเลอร์และ IoT อุตสาหกรรม' },
        { id: 'acad-3-m2', full_name: 'นางสาวธัญชนก ศรีวิเศษ', position_title: 'ครูผู้สอนประจำสาขาวิชาเมคคาทรอนิกส์', sub_responsibility: 'งานระบบไฮดรอลิกส์และนิวแมติกส์อัตโนมัติ' }
      ]
    },
    {
      id: 'acad-unit-4',
      code: 'MAJ-20701',
      category: 'ACADEMIC_MAJORS',
      name_th: '4. สาขาวิชาการท่องเที่ยว / การโรงแรม',
      subtitle_th: 'Tourism & Hospitality Management (อุตสาหกรรมการท่องเที่ยวและบริการ EEC)',
      accent_color: '#7C3AED',
      head: {
        id: 'acad-head-4',
        full_name: 'นางสาวภัทราพร เลิศบริการ',
        position_title: 'หัวหน้าสาขาวิชาการท่องเที่ยว / การโรงแรม',
        sub_responsibility: 'ดูแลห้องปฏิบัติการโรงแรมจำลองและการนำเที่ยวเชิงอนุรักษ์ระยอง'
      },
      members: [
        { id: 'acad-4-m1', full_name: 'นางสาวชนิดาภา วงศ์สุวรรณ', position_title: 'ครูผู้สอนประจำสาขาวิชาการโรงแรม', sub_responsibility: 'งานบริการส่วนหน้า (Front Office) และงานแม่บ้านโรงแรม' },
        { id: 'acad-4-m2', full_name: 'นายอภิสิทธิ์ สายชล', position_title: 'ครูผู้สอนประจำสาขาวิชาการท่องเที่ยว', sub_responsibility: 'งานมัคคุเทศก์และการจัดนำเที่ยว' }
      ]
    },
    {
      id: 'acad-unit-5',
      code: 'MAJ-20211',
      category: 'ACADEMIC_MAJORS',
      name_th: '5. สาขาวิชาการจัดการธุรกิจค้าปลีก',
      subtitle_th: 'Modern Retail Business Management & Digital Commerce (ทวิภาคีธุรกิจค้าปลีกสมัยใหม่)',
      accent_color: '#B45309',
      head: {
        id: 'acad-head-5',
        full_name: 'นางสาวณัฐธิดา พาณิชย์เจริญ',
        position_title: 'หัวหน้าสาขาวิชาการจัดการธุรกิจค้าปลีก',
        sub_responsibility: 'ดูแลหลักสูตรอาชีวศึกษาทวิภาคีธุรกิจค้าปลีกและเทคโนโลยีธุรกิจดิจิทัล'
      },
      members: [
        { id: 'acad-5-m1', full_name: 'นางสาวปิยะฉัตร ทองดี', position_title: 'ครูผู้สอนประจำสาขาวิชาการจัดการธุรกิจค้าปลีก', sub_responsibility: 'การบริหารจัดการร้านค้าสมัยใหม่และคลังสินค้าโลจิสติกส์' },
        { id: 'acad-5-m2', full_name: 'นายวรเมธ ศรีวัฒนา', position_title: 'ครูผู้สอนประจำสาขาวิชาธุรกิจการค้าสมัยใหม่', sub_responsibility: 'การตลาดดิจิทัลและบัญชีธุรกิจค้าปลีก' }
      ]
    },
    {
      id: 'acad-unit-6',
      code: 'MAJ-20101',
      category: 'ACADEMIC_MAJORS',
      name_th: '6. สาขาวิชาช่างยนต์',
      subtitle_th: 'Automotive Technology & Mechanical Maintenance (รหัสสาขา 20101 / 30101)',
      accent_color: '#991B1B',
      head: {
        id: 'acad-head-6',
        full_name: 'นายคมสันต์ ยานยนต์กิจ',
        position_title: 'หัวหน้าสาขาวิชาช่างยนต์',
        sub_responsibility: 'ดูแลโรงฝึกงานเครื่องยนต์แก๊สโซลีน ดีเซล และระบบส่งกำลังรถยนต์'
      },
      members: [
        { id: 'acad-6-m1', full_name: 'นายสมภพ เจริญช่าง', position_title: 'ครูผู้สอนประจำสาขาวิชาช่างยนต์', sub_responsibility: 'งานเครื่องยนต์เบื้องต้นและงานซ่อมบำรุงรักษารถยนต์' },
        { id: 'acad-6-m2', full_name: 'นายเอกชัย วงศ์สมบูรณ์', position_title: 'ครูผู้สอนประจำสาขาวิชาช่างยนต์', sub_responsibility: 'งานช่วงล่าง ระบบเบรก และระบบปรับอากาศรถยนต์' }
      ]
    },
    {
      id: 'acad-unit-7',
      code: 'MAJ-EV01',
      category: 'ACADEMIC_MAJORS',
      name_th: '7. สาขาวิชาเทคนิคยานยนต์ไฟฟ้า',
      subtitle_th: 'Electric Vehicle (EV) & High-Voltage Battery Technology (อุตสาหกรรมเป้าหมายใหม่ EEC)',
      accent_color: '#0369A1',
      head: {
        id: 'acad-head-7',
        full_name: 'นายธนกฤต พลังงานสะอาด',
        position_title: 'หัวหน้าสาขาวิชาเทคนิคยานยนต์ไฟฟ้า',
        sub_responsibility: 'ดูแลศูนย์ฝึกปฏิบัติการยานยนต์ไฟฟ้า (EV) แบตเตอรี่แรงดันสูง และสถานีอัดประจุ'
      },
      members: [
        { id: 'acad-7-m1', full_name: 'นายศุภณัฐ เทคโนโลยียานยนต์', position_title: 'ครูผู้สอนประจำสาขาวิชาเทคนิคยานยนต์ไฟฟ้า', sub_responsibility: 'ระบบขับเคลื่อนมอเตอร์ไฟฟ้าและระบบจัดการแบตเตอรี่ (BMS)' },
        { id: 'acad-7-m2', full_name: 'นายปรมินทร์ ศรีระยอง', position_title: 'ครูผู้สอนประจำสาขาวิชาเทคนิคยานยนต์ไฟฟ้า', sub_responsibility: 'สถานีอัดประจุไฟฟ้า (EV Charger) และความปลอดภัยไฟฟ้าแรงดันสูง' }
      ]
    }
  ]
};

export interface ExecutivePersonnelDirectoryViewProps {
  currentUser: EnrichedAuthUser;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

type DirectoryTabType = 'SUPPORT_5_DEPTS' | 'ACADEMIC_MAJORS';

interface EditModalTarget {
  mode: 'ADD_MEMBER' | 'EDIT_MEMBER' | 'EDIT_HEAD' | 'EDIT_TOP_EXEC' | 'ADD_FORMER_EXEC' | 'EDIT_FORMER_EXEC';
  unitId?: string;
  execKey?: 'pao_president' | 'college_director';
  personId?: string;
  full_name: string;
  position_title: string;
  sub_responsibility: string;
  order_reference: string;
  phone: string;
  photo_url: string;
  makeHeadOfUnit?: boolean;
}

const AvatarImage: React.FC<{
  avatarUrl?: string;
  fullName: string;
  sizeClassName: string;
}> = ({ avatarUrl, fullName, sizeClassName }) => {
  const cleanName = fullName
    .replace(/^(นาย|นางสาว|นาง|ว่าที่ร้อยตรี|ดร\.)\s*/g, '')
    .trim();
  const initials = (cleanName || fullName || 'บ').slice(0, 2);
  return (
    <BaseAvatarImage
      src={avatarUrl}
      alt={fullName}
      initials={initials}
      imgClassName={`${sizeClassName} object-cover bg-white`}
      fallbackClassName={`${sizeClassName} flex items-center justify-center font-extrabold bg-[#0F2C59] text-amber-300`}
    />
  );
};

export const ExecutivePersonnelDirectoryView: React.FC<ExecutivePersonnelDirectoryViewProps> = ({
  currentUser,
  onShowToast
}) => {
  const [directory, setDirectory] = useState<ExecutivePersonnelDirectoryState>(
    DEFAULT_PERSONNEL_DIRECTORY_STATE
  );
  const [activeCategoryTab, setActiveCategoryTab] = useState<DirectoryTabType>('SUPPORT_5_DEPTS');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showFormerExecutivesModal, setShowFormerExecutivesModal] = useState<boolean>(false);
  const [editModal, setEditModal] = useState<EditModalTarget | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState<boolean>(false);
  const [expandedUnitIds, setExpandedUnitIds] = useState<Record<string, boolean>>({});

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const canManageDirectory = useMemo(() => {
    return (
      ['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN'].includes(currentUser.role_code) ||
      canUserUploadAvatarForAnyone(currentUser)
    );
  }, [currentUser]);

  const loadDirectoryState = useCallback(async () => {
    try {
      const res = await fetch('/api/personnel-directory/state');
      const json = await res.json();
      if (json.success && json.data && json.data.pao_president && json.data.college_director) {
        setDirectory(json.data);
      }
    } catch (err) {
      console.warn('Using default personnel directory state:', err);
    }
  }, []);

  useEffect(() => {
    loadDirectoryState();
  }, [loadDirectoryState]);

  const persistDirectoryState = async (
    nextState: ExecutivePersonnelDirectoryState,
    toastMessage?: string
  ) => {
    setDirectory(nextState);
    setIsSaving(true);
    try {
      const res = await fetch('/api/personnel-directory/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ directory: nextState })
      });
      const json = await res.json();
      if (json.success) {
        onShowToast(toastMessage || 'อัปเดตข้อมูลทำเนียบผู้บริหารและบุคลากรเรียบร้อยแล้ว');
      } else {
        onShowToast(json.error || 'บันทึกข้อมูลไม่สำเร็จ', 'error');
      }
    } catch {
      onShowToast('บันทึกการเปลี่ยนแปลงในหน้าจอแล้ว (รอซิงค์เซิร์ฟเวอร์)', 'success');
    } finally {
      setIsSaving(false);
    }
  };

  // Total counts
  const totalSupportPersonnelCount = useMemo(() => {
    return directory.support_departments.reduce(
      (acc, d) => acc + 1 + d.members.length,
      0
    );
  }, [directory.support_departments]);

  const totalAcademicPersonnelCount = useMemo(() => {
    return directory.academic_units.reduce(
      (acc, u) => acc + 1 + u.members.length,
      0
    );
  }, [directory.academic_units]);

  // Filter logic for Search
  const cleanSearch = searchQuery.trim().toLowerCase();

  const filterUnitsBySearch = useCallback(
    (units: DirectoryUnitGroup[]) => {
      if (!cleanSearch) return units;
      return units
        .map((unit) => {
          const unitMatches =
            unit.name_th.toLowerCase().includes(cleanSearch) ||
            unit.subtitle_th.toLowerCase().includes(cleanSearch) ||
            unit.head.full_name.toLowerCase().includes(cleanSearch) ||
            unit.head.position_title.toLowerCase().includes(cleanSearch);

          const matchedMembers = unit.members.filter(
            (m) =>
              m.full_name.toLowerCase().includes(cleanSearch) ||
              m.position_title.toLowerCase().includes(cleanSearch) ||
              (m.sub_responsibility || '').toLowerCase().includes(cleanSearch)
          );

          if (unitMatches) {
            return unit;
          }
          if (matchedMembers.length > 0) {
            return {
              ...unit,
              members: matchedMembers
            };
          }
          return null;
        })
        .filter(Boolean) as DirectoryUnitGroup[];
    },
    [cleanSearch]
  );

  const filteredSupportDepts = useMemo(
    () => filterUnitsBySearch(directory.support_departments),
    [directory.support_departments, filterUnitsBySearch]
  );

  const filteredAcademicUnits = useMemo(
    () => filterUnitsBySearch(directory.academic_units),
    [directory.academic_units, filterUnitsBySearch]
  );

  const handleOpenGeneralAddModal = () => {
    const defaultList =
      activeCategoryTab === 'SUPPORT_5_DEPTS'
        ? directory.support_departments
        : directory.academic_units;
    const defaultUnitId = defaultList[0]?.id || 'sup-dept-1';
    setEditModal({
      mode: 'ADD_MEMBER',
      unitId: defaultUnitId,
      full_name: '',
      position_title:
        activeCategoryTab === 'SUPPORT_5_DEPTS'
          ? 'เจ้าหน้าที่ประจำกลุ่มงาน'
          : 'ครูผู้สอนประจำสาขาวิชา',
      sub_responsibility: '',
      order_reference: `คำสั่งวิทยาลัยฯ พ.ศ. ${new Date().getFullYear() + 543}`,
      phone: '',
      photo_url: '',
      makeHeadOfUnit: false
    });
  };

  const handlePhotoFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editModal) return;
    setIsUploadingPhoto(true);
    try {
      const result = await uploadAvatarDirect(file, {
        targetStaffId: editModal.personId || `dir-${Date.now()}`
      });
      setEditModal((prev) => (prev ? { ...prev, photo_url: result.publicUrl } : null));
      onShowToast('อัปโหลดและปรับขนาดรูปถ่ายโปรไฟล์สำเร็จ');
    } catch (err: any) {
      onShowToast(err?.message || 'อัปโหลดรูปภาพไม่สำเร็จ', 'error');
    } finally {
      setIsUploadingPhoto(false);
    }
  };

  const handleSaveEditModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal) return;
    if (!editModal.full_name.trim()) {
      onShowToast('กรุณากรอกชื่อ-นามสกุลบุคลากร', 'error');
      return;
    }

    const cleanPerson: DirectoryPersonItem = {
      id: editModal.personId || `person-${Date.now()}`,
      full_name: editModal.full_name.trim(),
      position_title: editModal.position_title.trim() || 'บุคลากรวิทยาลัยฯ',
      sub_responsibility: editModal.sub_responsibility.trim(),
      order_reference: editModal.order_reference.trim(),
      phone: editModal.phone.trim(),
      photo_url: editModal.photo_url
    };

    const next = structuredClone(directory);

    if (editModal.mode === 'EDIT_TOP_EXEC' && editModal.execKey) {
      next[editModal.execKey] = {
        ...next[editModal.execKey],
        ...cleanPerson
      };
    } else if (editModal.mode === 'ADD_FORMER_EXEC') {
      next.former_executives.push({
        id: `former-${Date.now()}`,
        full_name: cleanPerson.full_name,
        position_title: cleanPerson.position_title,
        tenure_period: cleanPerson.sub_responsibility || 'อดีตผู้บริหารสถานศึกษา',
        order_note: cleanPerson.order_reference,
        photo_url: cleanPerson.photo_url
      });
    } else if (editModal.mode === 'EDIT_FORMER_EXEC' && editModal.personId) {
      next.former_executives = next.former_executives.map((f) =>
        f.id === editModal.personId
          ? {
              ...f,
              full_name: cleanPerson.full_name,
              position_title: cleanPerson.position_title,
              tenure_period: cleanPerson.sub_responsibility || f.tenure_period,
              order_note: cleanPerson.order_reference,
              photo_url: cleanPerson.photo_url
            }
          : f
      );
    } else if (editModal.unitId) {
      const updateUnitList = (list: DirectoryUnitGroup[]) =>
        list.map((unit) => {
          if (unit.id !== editModal.unitId) return unit;
          if (editModal.mode === 'EDIT_HEAD' || editModal.makeHeadOfUnit) {
            return {
              ...unit,
              head: cleanPerson
            };
          }
          if (editModal.mode === 'EDIT_MEMBER' && editModal.personId) {
            return {
              ...unit,
              members: unit.members.map((m) => (m.id === editModal.personId ? cleanPerson : m))
            };
          }
          // ADD_MEMBER
          return {
            ...unit,
            members: [...unit.members, cleanPerson]
          };
        });

      next.support_departments = updateUnitList(next.support_departments);
      next.academic_units = updateUnitList(next.academic_units);
    }

    setEditModal(null);
    await persistDirectoryState(
      next,
      `บันทึกรายชื่อ "${cleanPerson.full_name}" ลงฐานข้อมูลทำเนียบบุคลากรเรียบร้อยแล้ว`
    );
  };

  const handleDeleteMember = async (unitId: string, personId: string, fullName: string) => {
    const next = structuredClone(directory);
    const stripFromList = (list: DirectoryUnitGroup[]) =>
      list.map((u) =>
        u.id === unitId
          ? { ...u, members: u.members.filter((m) => m.id !== personId) }
          : u
      );
    next.support_departments = stripFromList(next.support_departments);
    next.academic_units = stripFromList(next.academic_units);
    await persistDirectoryState(next, `ลบรายชื่อ "${fullName}" ออกจากทำเนียบเรียบร้อยแล้ว`);
  };

  const handleDeleteFormerExec = async (id: string, fullName: string) => {
    const next = structuredClone(directory);
    next.former_executives = next.former_executives.filter((f) => f.id !== id);
    await persistDirectoryState(next, `ลบรายชื่อ "${fullName}" ออกจากทำเนียบผู้บริหารในอดีตแล้ว`);
  };

  const handleResetDefaultDirectory = async () => {
    await persistDirectoryState(
      DEFAULT_PERSONNEL_DIRECTORY_STATE,
      'รีเซ็ตข้อมูลทำเนียบผู้บริหารและบุคลากรกลับเป็นค่ามาตรฐานของวิทยาลัยฯ เรียบร้อยแล้ว'
    );
  };

  return (
    <div className="space-y-6 font-sans">
      {/* Top Institutional Banner & Action Toolbar */}
      <div className="rounded-3xl bg-gradient-to-r from-[#0F2C59] via-[#163A70] to-[#8B1E1E] text-white p-6 shadow-md border border-slate-200/20 relative overflow-hidden">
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
              <div className="text-xs text-amber-300 font-bold tracking-wide">
                สังกัดกองการศึกษา ศาสนาและวัฒนธรรม • องค์การบริหารส่วนจังหวัดระยอง
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight mt-0.5">
                ทำเนียบผู้บริหารและบุคลากร (Organization Chart & Personnel Directory)
              </h1>
              <p className="text-xs sm:text-sm text-slate-200 mt-0.5">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง • โครงสร้างผู้บริหาร สายสนับสนุน 5 กลุ่มงาน และสายวิชาการ 8 หมวด/สาขาวิชา
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              type="button"
              onClick={() => setShowFormerExecutivesModal(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0F2C59] text-xs font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <History className="w-4 h-4" />
              <span>ทำเนียบผู้บริหารในอดีต ({directory.former_executives.length} ท่าน)</span>
            </button>

            <button
              type="button"
              onClick={handleOpenGeneralAddModal}
              className="px-4 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-[#0F2C59] text-xs font-extrabold flex items-center gap-2 shadow-sm transition cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-[#8B1E1E]" />
              <span>เพิ่ม/แก้ไขรายชื่อบุคลากร</span>
            </button>

            {canManageDirectory && (
              <button
                type="button"
                onClick={handleResetDefaultDirectory}
                title="คืนค่าทำเนียบมาตรฐานเริ่มต้น"
                className="p-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 text-xs font-bold transition cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* =====================================================================
          1. ส่วนบนสุด (ทำเนียบผู้บริหาร — Top-Level Organization Chart Tree)
         ===================================================================== */}
      <section className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4 mb-6">
          <div>
            <div className="text-xs font-bold text-[#8B1E1E] uppercase tracking-wider">
              ส่วนที่ 1 • โครงสร้างทำเนียบผู้บริหารสูงสุด
            </div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mt-0.5">
              แผนผังผู้บริหารระดับสังกัด (อบจ.ระยอง) และผู้บริหารสถานศึกษาปัจจุบัน
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setShowFormerExecutivesModal(true)}
            className="self-start sm:self-center px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-amber-50 text-slate-800 hover:text-[#8B1E1E] border border-slate-200 text-xs font-bold flex items-center gap-2 transition cursor-pointer"
          >
            <History className="w-4 h-4 text-[#8B1E1E]" />
            <span>ดูทำเนียบผู้บริหารในอดีต (3 ท่าน)</span>
          </button>
        </div>

        {/* Visual Organization Chart Hierarchy */}
        <div className="flex flex-col items-center">
          {/* Level 1: นายปิยะ ปิตุเตชะ (นายกองค์การบริหารส่วนจังหวัดระยอง) */}
          <div className="w-full max-w-xl bg-gradient-to-br from-[#0F2C59] to-[#1E3A8A] text-white rounded-2xl p-5 shadow-md border-2 border-amber-400/80 relative">
            <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
              <div className="relative shrink-0">
                <AvatarImage
                  avatarUrl={directory.pao_president.photo_url}
                  fullName={directory.pao_president.full_name}
                  sizeClassName="w-20 h-20 rounded-2xl border-2 border-amber-300 shadow-md text-lg"
                />
                <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-amber-400 text-[#0F2C59] flex items-center justify-center shadow-xs">
                  <Crown className="w-4 h-4" />
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-bold text-amber-300 tracking-wide">
                  ผู้บริหารระดับสังกัด • องค์การบริหารส่วนจังหวัดระยอง
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                  {directory.pao_president.full_name}
                </h3>
                <div className="text-sm font-bold text-sky-200 mt-0.5">
                  {directory.pao_president.position_title}
                </div>
                <p className="text-xs text-slate-300 mt-1">
                  {directory.pao_president.sub_responsibility}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setEditModal({
                    mode: 'EDIT_TOP_EXEC',
                    execKey: 'pao_president',
                    personId: directory.pao_president.id,
                    full_name: directory.pao_president.full_name,
                    position_title: directory.pao_president.position_title,
                    sub_responsibility: directory.pao_president.sub_responsibility || '',
                    order_reference: directory.pao_president.order_reference || '',
                    phone: directory.pao_president.phone || '',
                    photo_url: directory.pao_president.photo_url || ''
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                title="แก้ไขข้อมูลหรืออัปโหลดรูปผู้บริหาร"
              >
                <Edit3 className="w-3.5 h-3.5 text-amber-300" />
                <span>แก้ไข</span>
              </button>
            </div>
          </div>

          {/* Vertical Connector Line */}
          <div className="w-0.5 h-8 bg-slate-300 relative">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500 border-2 border-white absolute -bottom-1 -left-1" />
          </div>

          {/* Level 2: นางสาวสุปราณี เสาวคนธ์ (รักษาการในตำแหน่ง ผู้อำนวยการสถานศึกษา) */}
          <div className="w-full max-w-xl bg-gradient-to-br from-[#8B1E1E] to-[#631414] text-white rounded-2xl p-5 shadow-md border-2 border-amber-300/80 relative">
            <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
              <div className="relative shrink-0">
                <AvatarImage
                  avatarUrl={directory.college_director.photo_url}
                  fullName={directory.college_director.full_name}
                  sizeClassName="w-20 h-20 rounded-2xl border-2 border-amber-300 shadow-md text-lg"
                />
                <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center shadow-xs">
                  <Award className="w-4 h-4" />
                </span>
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-[11px] font-bold text-amber-300 tracking-wide">
                  ผู้บริหารสถานศึกษาปัจจุบัน • วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white mt-0.5">
                  {directory.college_director.full_name}
                </h3>
                <div className="text-sm font-bold text-amber-200 mt-0.5">
                  {directory.college_director.position_title}
                </div>
                <p className="text-xs text-rose-100/90 mt-1">
                  {directory.college_director.sub_responsibility}
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setEditModal({
                    mode: 'EDIT_TOP_EXEC',
                    execKey: 'college_director',
                    personId: directory.college_director.id,
                    full_name: directory.college_director.full_name,
                    position_title: directory.college_director.position_title,
                    sub_responsibility: directory.college_director.sub_responsibility || '',
                    order_reference: directory.college_director.order_reference || '',
                    phone: directory.college_director.phone || '',
                    photo_url: directory.college_director.photo_url || ''
                  })
                }
                className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1.5 transition cursor-pointer shrink-0"
                title="แก้ไขข้อมูลหรืออัปโหลดรูปผู้อำนวยการสถานศึกษา"
              >
                <Edit3 className="w-3.5 h-3.5 text-amber-300" />
                <span>แก้ไข</span>
              </button>
            </div>
          </div>

          {/* Vertical Branch Line down to Support & Academic Divisions */}
          <div className="w-0.5 h-7 bg-slate-300" />
          <div className="w-full max-w-2xl border-t-2 border-slate-300 flex justify-around pt-3 text-xs font-bold text-slate-600">
            <div className="flex items-center gap-1.5 text-[#0F2C59]">
              <Briefcase className="w-4 h-4" />
              <span>สายสนับสนุน 5 กลุ่มงาน ({totalSupportPersonnelCount} คน)</span>
            </div>
            <div className="flex items-center gap-1.5 text-[#8B1E1E]">
              <GraduationCap className="w-4 h-4" />
              <span>สายวิชาการ หมวดวิชา & 7 สาขาวิชา ({totalAcademicPersonnelCount} คน)</span>
            </div>
          </div>
        </div>
      </section>

      {/* =====================================================================
          4. แถบค้นหาชื่อบุคลากร/ตำแหน่ง และสลับแท็บสายสนับสนุน / สายวิชาการ
         ===================================================================== */}
      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        {/* Category Switcher Tabs */}
        <div className="flex items-center gap-2 p-1.5 bg-slate-100 rounded-xl overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveCategoryTab('SUPPORT_5_DEPTS')}
            className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
              activeCategoryTab === 'SUPPORT_5_DEPTS'
                ? 'bg-[#0F2C59] text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>แท็บที่ 1: โครงสร้างสายสนับสนุน (5 กลุ่มงาน • {totalSupportPersonnelCount} คน)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveCategoryTab('ACADEMIC_MAJORS')}
            className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-extrabold flex items-center gap-2 transition cursor-pointer whitespace-nowrap ${
              activeCategoryTab === 'ACADEMIC_MAJORS'
                ? 'bg-[#8B1E1E] text-white shadow-sm'
                : 'text-slate-700 hover:text-slate-900'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            <span>แท็บที่ 2: โครงสร้างสายวิชาการ (หมวดวิชาและ 7 สาขาวิชา • {totalAcademicPersonnelCount} คน)</span>
          </button>
        </div>

        {/* Search Input + Quick Add Button */}
        <div className="flex items-center gap-2.5 flex-1 lg:max-w-lg">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาชื่อบุคลากร, ตำแหน่ง, กลุ่มงาน หรือสาขาวิชา..."
              className="w-full pl-9 pr-8 py-2.5 rounded-xl border border-slate-300 bg-slate-50 focus:bg-white text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleOpenGeneralAddModal}
            className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center gap-1.5 shrink-0 transition cursor-pointer shadow-xs"
          >
            <UserPlus className="w-4 h-4 text-amber-300" />
            <span>เพิ่ม/แก้ไขรายชื่อบุคลากร</span>
          </button>
        </div>
      </div>

      {/* =====================================================================
          2. แท็บที่ 1: โครงสร้างสายสนับสนุน (5 กลุ่มงาน)
         ===================================================================== */}
      {activeCategoryTab === 'SUPPORT_5_DEPTS' && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Building2 className="w-5 h-5 text-[#0F2C59]" />
                <span>โครงสร้างสายสนับสนุน 5 กลุ่มงานหลัก</span>
              </h2>
              <p className="text-xs text-slate-600">
                แสดงรายชื่อหัวหน้ากลุ่มงานทั้ง 5 กลุ่มงาน พร้อมรายชื่อบุคลากรในสังกัด (สามารถคลิกเพิ่ม/แก้ไขรายชื่อหรืออัปโหลดรูปโปรไฟล์ได้ทันที)
              </p>
            </div>
            <div className="text-xs text-slate-500 font-semibold">
              รวมหัวหน้ากลุ่มงาน 5 ท่าน · บุคลากรสายสนับสนุน{' '}
              {directory.support_departments.reduce((a, b) => a + b.members.length, 0)} คน
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {filteredSupportDepts.map((dept) => {
              const isExpanded = expandedUnitIds[dept.id] ?? true;
              return (
                <div
                  key={dept.id}
                  className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between"
                >
                  <div>
                    {/* Department Header Banner */}
                    <div
                      className="px-5 py-4 text-white flex items-start justify-between gap-3"
                      style={{ backgroundColor: dept.accent_color }}
                    >
                      <div>
                        <div className="text-[11px] font-mono text-amber-300 font-bold">
                          {dept.code} · บุคลากรในสังกัด {dept.members.length} คน (รวมหัวหน้ากลุ่มงานเป็น {dept.members.length + 1} คน)
                        </div>
                        <h3 className="text-base sm:text-lg font-extrabold tracking-tight mt-0.5">
                          {dept.name_th}
                        </h3>
                        <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">
                          {dept.subtitle_th}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setEditModal({
                            mode: 'ADD_MEMBER',
                            unitId: dept.id,
                            full_name: '',
                            position_title: `เจ้าหน้าที่${dept.name_th.replace(/^\d+\.\s*/, '')}`,
                            sub_responsibility: '',
                            order_reference: '',
                            phone: '',
                            photo_url: '',
                            makeHeadOfUnit: false
                          })
                        }
                        className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 shrink-0 transition cursor-pointer"
                      >
                        <UserPlus className="w-3.5 h-3.5 text-amber-300" />
                        <span>เพิ่มบุคลากร</span>
                      </button>
                    </div>

                    {/* Department Head Card */}
                    <div className="p-4 bg-amber-50/60 border-b border-amber-200/70 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <AvatarImage
                          avatarUrl={dept.head.photo_url}
                          fullName={dept.head.full_name}
                          sizeClassName="w-14 h-14 rounded-2xl border-2 border-amber-400 shadow-xs text-sm shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-[11px] font-extrabold text-amber-800 uppercase">
                            หัวหน้ากลุ่มงาน
                          </div>
                          <div className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                            {dept.head.full_name}
                          </div>
                          <div className="text-xs font-semibold text-slate-700">
                            {dept.head.position_title}
                          </div>
                          {dept.head.sub_responsibility && (
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {dept.head.sub_responsibility}
                            </div>
                          )}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() =>
                          setEditModal({
                            mode: 'EDIT_HEAD',
                            unitId: dept.id,
                            personId: dept.head.id,
                            full_name: dept.head.full_name,
                            position_title: dept.head.position_title,
                            sub_responsibility: dept.head.sub_responsibility || '',
                            order_reference: dept.head.order_reference || '',
                            phone: dept.head.phone || '',
                            photo_url: dept.head.photo_url || '',
                            makeHeadOfUnit: true
                          })
                        }
                        className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-amber-100 text-slate-700 border border-amber-300 text-xs font-bold flex items-center gap-1 shrink-0 transition cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-amber-700" />
                        <span>แก้ไขหัวหน้า</span>
                      </button>
                    </div>

                    {/* Staff Members List */}
                    <div className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between text-xs font-bold text-slate-600 pb-1">
                        <span>รายชื่อบุคลากรในสังกัด ({dept.members.length} คน)</span>
                        {dept.members.length > 5 && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedUnitIds((prev) => ({
                                ...prev,
                                [dept.id]: !isExpanded
                              }))
                            }
                            className="text-xs font-bold text-[#0F2C59] hover:underline flex items-center gap-1 cursor-pointer"
                          >
                            <span>{isExpanded ? 'ย่อรายชื่อ' : `ดูครบทั้ง ${dept.members.length} คน`}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-3.5 h-3.5" />
                            ) : (
                              <ChevronDown className="w-3.5 h-3.5" />
                            )}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {(isExpanded ? dept.members : dept.members.slice(0, 6)).map(
                          (member, idx) => (
                            <div
                              key={member.id}
                              className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-slate-300 transition flex items-start justify-between gap-2 group"
                            >
                              <div className="flex items-start gap-2.5 min-w-0">
                                <AvatarImage
                                  avatarUrl={member.photo_url}
                                  fullName={member.full_name}
                                  sizeClassName="w-9 h-9 rounded-xl border border-slate-300 text-xs shrink-0 mt-0.5"
                                />
                                <div className="min-w-0">
                                  <div className="text-xs font-extrabold text-slate-900 truncate">
                                    {idx + 1}. {member.full_name}
                                  </div>
                                  <div className="text-[11px] font-semibold text-slate-600 leading-snug">
                                    {member.position_title}
                                  </div>
                                  {member.sub_responsibility && (
                                    <div className="text-[10px] text-slate-500 mt-0.5">
                                      {member.sub_responsibility}
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditModal({
                                      mode: 'EDIT_MEMBER',
                                      unitId: dept.id,
                                      personId: member.id,
                                      full_name: member.full_name,
                                      position_title: member.position_title,
                                      sub_responsibility: member.sub_responsibility || '',
                                      order_reference: member.order_reference || '',
                                      phone: member.phone || '',
                                      photo_url: member.photo_url || '',
                                      makeHeadOfUnit: false
                                    })
                                  }
                                  className="p-1 rounded-lg hover:bg-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
                                  title="แก้ไขรายชื่อ/ตำแหน่ง"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteMember(dept.id, member.id, member.full_name)
                                  }
                                  className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                                  title="ลบรายชื่อ"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* =====================================================================
          3. แท็บที่ 2: โครงสร้างสายวิชาการ (หมวดวิชาสมรรถนะแกนกลาง & 7 กลุ่มสาขาวิชา)
         ===================================================================== */}
      {activeCategoryTab === 'ACADEMIC_MAJORS' && (
        <section className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <Wrench className="w-5 h-5 text-[#8B1E1E]" />
                <span>โครงสร้างสายวิชาการ (หมวดวิชาสมรรถนะแกนกลาง และ 7 กลุ่มสาขาวิชา)</span>
              </h2>
              <p className="text-xs text-slate-600">
                แสดงรายชื่อหัวหน้าหมวดวิชาสมรรถนะแกนกลาง (นางสาวนฤมล จันทร์ทอง) และหัวหน้าสาขาวิชาพร้อมครูผู้สอนทั้ง 7 กลุ่มสาขาวิชา
              </p>
            </div>
            <div className="text-xs text-slate-500 font-semibold">
              รวม 1 หมวดวิชาแกนกลาง · 7 กลุ่มสาขาวิชา · บุคลากรสายวิชาการรวม {totalAcademicPersonnelCount} คน
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
            {filteredAcademicUnits.map((unit) => (
              <div
                key={unit.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs flex flex-col justify-between"
              >
                <div>
                  {/* Major / Academic Unit Header */}
                  <div
                    className="px-5 py-4 text-white flex items-start justify-between gap-3"
                    style={{ backgroundColor: unit.accent_color }}
                  >
                    <div>
                      <div className="text-[11px] font-mono text-amber-300 font-bold">
                        {unit.code} · หัวหน้าสาขา 1 ท่าน · ครูผู้สอน {unit.members.length} ท่าน
                      </div>
                      <h3 className="text-base sm:text-lg font-extrabold tracking-tight mt-0.5">
                        {unit.name_th}
                      </h3>
                      <p className="text-xs text-slate-200 mt-0.5 leading-relaxed">
                        {unit.subtitle_th}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setEditModal({
                          mode: 'ADD_MEMBER',
                          unitId: unit.id,
                          full_name: '',
                          position_title: `ครูผู้สอนประจำ${unit.name_th.replace(/^\d+\.\s*/, '')}`,
                          sub_responsibility: '',
                          order_reference: '',
                          phone: '',
                          photo_url: '',
                          makeHeadOfUnit: false
                        })
                      }
                      className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold flex items-center gap-1 shrink-0 transition cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-amber-300" />
                      <span>เพิ่มครูผู้สอน</span>
                    </button>
                  </div>

                  {/* Head of Major / Department */}
                  <div className="p-4 bg-sky-50/60 border-b border-sky-200/70 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <AvatarImage
                        avatarUrl={unit.head.photo_url}
                        fullName={unit.head.full_name}
                        sizeClassName="w-14 h-14 rounded-2xl border-2 border-[#0F2C59] shadow-xs text-sm shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-extrabold text-[#0F2C59] uppercase">
                          {unit.id === 'acad-unit-core' ? 'หัวหน้าหมวดวิชา' : 'หัวหน้าสาขาวิชา'}
                        </div>
                        <div className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                          {unit.head.full_name}
                        </div>
                        <div className="text-xs font-semibold text-slate-700">
                          {unit.head.position_title}
                        </div>
                        {unit.head.sub_responsibility && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {unit.head.sub_responsibility}
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setEditModal({
                          mode: 'EDIT_HEAD',
                          unitId: unit.id,
                          personId: unit.head.id,
                          full_name: unit.head.full_name,
                          position_title: unit.head.position_title,
                          sub_responsibility: unit.head.sub_responsibility || '',
                          order_reference: unit.head.order_reference || '',
                          phone: unit.head.phone || '',
                          photo_url: unit.head.photo_url || '',
                          makeHeadOfUnit: true
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-sky-100 text-slate-700 border border-sky-300 text-xs font-bold flex items-center gap-1 shrink-0 transition cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#0F2C59]" />
                      <span>แก้ไขหัวหน้า</span>
                    </button>
                  </div>

                  {/* Instructors List */}
                  <div className="p-4 space-y-2.5">
                    <div className="text-xs font-bold text-slate-600 pb-1">
                      รายชื่อครูผู้สอนประจำหมวด/สาขาวิชา ({unit.members.length} ท่าน)
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {unit.members.map((teacher, idx) => (
                        <div
                          key={teacher.id}
                          className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white hover:border-slate-300 transition flex items-start justify-between gap-2 group"
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <AvatarImage
                              avatarUrl={teacher.photo_url}
                              fullName={teacher.full_name}
                              sizeClassName="w-9 h-9 rounded-xl border border-slate-300 text-xs shrink-0 mt-0.5"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-slate-900 truncate">
                                {idx + 1}. {teacher.full_name}
                              </div>
                              <div className="text-[11px] font-semibold text-slate-600 leading-snug">
                                {teacher.position_title}
                              </div>
                              {teacher.sub_responsibility && (
                                <div className="text-[10px] text-slate-500 mt-0.5">
                                  {teacher.sub_responsibility}
                                    </div>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 opacity-80 group-hover:opacity-100">
                            <button
                              type="button"
                              onClick={() =>
                                setEditModal({
                                  mode: 'EDIT_MEMBER',
                                  unitId: unit.id,
                                  personId: teacher.id,
                                  full_name: teacher.full_name,
                                  position_title: teacher.position_title,
                                  sub_responsibility: teacher.sub_responsibility || '',
                                  order_reference: teacher.order_reference || '',
                                  phone: teacher.phone || '',
                                  photo_url: teacher.photo_url || '',
                                  makeHeadOfUnit: false
                                })
                              }
                              className="p-1 rounded-lg hover:bg-slate-200 text-slate-500 hover:text-slate-900 cursor-pointer"
                              title="แก้ไขรายชื่อครูผู้สอน"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteMember(unit.id, teacher.id, teacher.full_name)
                              }
                              className="p-1 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="ลบรายชื่อ"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* =====================================================================
          Modal: ทำเนียบผู้บริหารในอดีต (Former Executives Directory)
         ===================================================================== */}
      {showFormerExecutivesModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white border border-slate-200 rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-100 text-[#8B1E1E] flex items-center justify-center shrink-0">
                  <History className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-[#8B1E1E] uppercase">
                    Historical Executive Honor Roll
                  </div>
                  <h3 className="text-lg font-extrabold text-slate-900">
                    ทำเนียบผู้บริหารสถานศึกษาในอดีต
                  </h3>
                  <p className="text-xs text-slate-500">
                    วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowFormerExecutivesModal(false)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {directory.former_executives.map((exec, index) => (
                <div
                  key={exec.id}
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <AvatarImage
                      avatarUrl={exec.photo_url}
                      fullName={exec.full_name}
                      sizeClassName="w-14 h-14 rounded-2xl border-2 border-amber-400 text-sm shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-[11px] font-bold text-amber-800">
                        ลำดับที่ {index + 1} · {exec.tenure_period}
                      </div>
                      <h4 className="text-base font-extrabold text-slate-900 truncate">
                        {exec.full_name}
                      </h4>
                      <div className="text-xs font-semibold text-slate-700">
                        {exec.position_title}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setShowFormerExecutivesModal(false);
                        setEditModal({
                          mode: 'EDIT_FORMER_EXEC',
                          personId: exec.id,
                          full_name: exec.full_name,
                          position_title: exec.position_title,
                          sub_responsibility: exec.tenure_period,
                          order_reference: exec.order_note || '',
                          phone: '',
                          photo_url: exec.photo_url || ''
                        });
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>แก้ไข</span>
                    </button>
                    {canManageDirectory && (
                      <button
                        type="button"
                        onClick={() => handleDeleteFormerExec(exec.id, exec.full_name)}
                        className="p-1.5 rounded-lg hover:bg-rose-50 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="ลบรายชื่อ"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  setShowFormerExecutivesModal(false);
                  setEditModal({
                    mode: 'ADD_FORMER_EXEC',
                    full_name: '',
                    position_title: 'อดีตผู้บริหารสถานศึกษา',
                    sub_responsibility: `ทำเนียบผู้บริหารสถานศึกษา ลำดับที่ ${directory.former_executives.length + 1}`,
                    order_reference: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
                    phone: '',
                    photo_url: ''
                  });
                }}
                className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-amber-300" />
                <span>เพิ่มรายชื่อผู้บริหารในอดีต</span>
              </button>

              <button
                type="button"
                onClick={() => setShowFormerExecutivesModal(false)}
                className="px-5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
              >
                ปิดหน้าต่าง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          Modal: เพิ่ม / แก้ไขรายชื่อบุคลากร (Add / Edit Personnel Modal)
         ===================================================================== */}
      {editModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSaveEditModal}
            className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <div>
                <div className="text-xs font-bold text-[#8B1E1E] uppercase">
                  Personnel Directory Manager
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">
                  {editModal.mode === 'ADD_MEMBER'
                    ? 'เพิ่มรายชื่อบุคลากร / ครูผู้สอน'
                    : editModal.mode === 'EDIT_HEAD'
                    ? 'แก้ไขข้อมูลหัวหน้ากลุ่มงาน / หัวหน้าสาขาวิชา'
                    : editModal.mode === 'EDIT_TOP_EXEC'
                    ? 'แก้ไขข้อมูลผู้บริหารสูงสุด'
                    : 'แก้ไขข้อมูลบุคลากร'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditModal(null)}
                className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Profile Photo Upload */}
            <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-slate-50 border border-slate-200">
              <AvatarImage
                avatarUrl={editModal.photo_url}
                fullName={editModal.full_name || 'บุคลากร'}
                sizeClassName="w-16 h-16 rounded-2xl border-2 border-[#0F2C59] text-base shrink-0"
              />
              <div className="space-y-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept={AVATAR_FILE_ACCEPT}
                  className="hidden"
                  onChange={handlePhotoFileChange}
                />
                <button
                  type="button"
                  disabled={isUploadingPhoto}
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3.5 py-1.5 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5 text-amber-300" />
                  <span>
                    {isUploadingPhoto ? 'กำลังอัปโหลด...' : 'อัปโหลดรูปถ่ายโปรไฟล์'}
                  </span>
                </button>
                <p className="text-[11px] text-slate-500">
                  รองรับไฟล์ .jpg, .png, .webp ปรับขนาดอัตโนมัติ
                </p>
              </div>
            </div>

            {/* Select Target Unit when Adding/Editing Unit Personnel */}
            {(editModal.mode === 'ADD_MEMBER' ||
              editModal.mode === 'EDIT_MEMBER' ||
              editModal.mode === 'EDIT_HEAD') && (
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700">
                  สังกัดกลุ่มงาน (สายสนับสนุน) หรือ หมวด/สาขาวิชา (สายวิชาการ)
                </label>
                <select
                  value={editModal.unitId || ''}
                  onChange={(e) =>
                    setEditModal((prev) =>
                      prev ? { ...prev, unitId: e.target.value } : null
                    )
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm font-semibold text-slate-900"
                >
                  <optgroup label="สายสนับสนุน (5 กลุ่มงาน)">
                    {directory.support_departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name_th} (หัวหน้า: {d.head.full_name})
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="สายวิชาการ (หมวดวิชาและ 7 สาขาวิชา)">
                    {directory.academic_units.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name_th} (หัวหน้า: {u.head.full_name})
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
            )}

            {/* Option to set as Head of selected Department/Major */}
            {editModal.mode === 'ADD_MEMBER' && (
              <label className="flex items-center gap-2 text-xs font-bold text-[#0F2C59] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editModal.makeHeadOfUnit)}
                  onChange={(e) =>
                    setEditModal((prev) =>
                      prev ? { ...prev, makeHeadOfUnit: e.target.checked } : null
                    )
                  }
                  className="rounded border-slate-300"
                />
                <span>แต่งตั้งเป็นหัวหน้ากลุ่มงาน / หัวหน้าสาขาวิชานี้ (แทนคนเดิมตามคำสั่งใหม่)</span>
              </label>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                ชื่อ-นามสกุล (พร้อมคำนำหน้า) *
              </label>
              <input
                type="text"
                required
                value={editModal.full_name}
                onChange={(e) =>
                  setEditModal((prev) =>
                    prev ? { ...prev, full_name: e.target.value } : null
                  )
                }
                placeholder="เช่น นางสาวสุปราณี เสาวคนธ์"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                ตำแหน่งปัจจุบัน *
              </label>
              <input
                type="text"
                required
                value={editModal.position_title}
                onChange={(e) =>
                  setEditModal((prev) =>
                    prev ? { ...prev, position_title: e.target.value } : null
                  )
                }
                placeholder="เช่น หัวหน้ากลุ่มงานวิชาการ / ครูผู้สอนประจำสาขาวิชา"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-bold text-slate-700">
                งานที่รับผิดชอบ / รายวิชาที่สอน
              </label>
              <input
                type="text"
                value={editModal.sub_responsibility}
                onChange={(e) =>
                  setEditModal((prev) =>
                    prev ? { ...prev, sub_responsibility: e.target.value } : null
                  )
                }
                placeholder="ระบุงานย่อยในกลุ่มงาน หรือวิชาที่รับผิดชอบ"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-[#0F2C59]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5 text-slate-400" />
                  <span>อ้างอิงเลขที่คำสั่งแต่งตั้ง</span>
                </label>
                <input
                  type="text"
                  value={editModal.order_reference}
                  onChange={(e) =>
                    setEditModal((prev) =>
                      prev ? { ...prev, order_reference: e.target.value } : null
                    )
                  }
                  placeholder="เช่น คำสั่ง วทอ. ที่ .../2568"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-slate-400" />
                  <span>เบอร์โทรศัพท์ติดต่อ</span>
                </label>
                <input
                  type="text"
                  value={editModal.phone}
                  onChange={(e) =>
                    setEditModal((prev) =>
                      prev ? { ...prev, phone: e.target.value } : null
                    )
                  }
                  placeholder="08X-XXX-XXXX"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditModal(null)}
                className="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-50"
              >
                <Check className="w-4 h-4 text-amber-300" />
                <span>{isSaving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลบุคลากร'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
