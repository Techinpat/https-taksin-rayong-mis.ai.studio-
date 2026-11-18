/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Academic Registry & ศธ.02 Bulk Importer (Dept of Academic Affairs & Super Admin Only)
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import * as XLSX from 'xlsx';
import {
  MajorProgram,
  StudentMasterRecord,
  TuitionReceiptItem,
  LoanDetails
} from '../types/phase4Schema.ts';
import {
  GraduationCap,
  Upload,
  Download,
  Plus,
  Search,
  Edit3,
  Trash2,
  BookOpen,
  Users,
  CheckCircle2,
  AlertCircle,
  X,
  FileSpreadsheet,
  KeyRound,
  Wallet
} from 'lucide-react';

interface StudentRegistryViewProps {
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

interface ParsedImportRow {
  student_code: string;
  citizen_id?: string;
  birth_date?: string;
  title?: string;
  first_name: string;
  last_name?: string;
  major_code?: string;
  major_name?: string;
  level?: string;
  class_group?: string;
  gpa?: number | string;
  attendance_rate?: number | string;
  conduct_points?: number | string;
  parent_name?: string;
  parent_phone?: string;
  loan_status?: string;
  loan_type?: string;
  loan_contract_no?: string;
  loan_amount?: number | string;
  receipt_no?: string;
  tuition_amount?: number | string;
  tuition_semester?: string;
}

function pickCell(row: Record<string, any>, candidates: string[]): string {
  const keys = Object.keys(row);
  for (const cand of candidates) {
    const exact = keys.find((k) => k.trim().toLowerCase() === cand.toLowerCase());
    if (exact !== undefined && row[exact] !== undefined && row[exact] !== null && String(row[exact]).trim() !== '') {
      return String(row[exact]).trim();
    }
  }
  for (const cand of candidates) {
    const partial = keys.find((k) => k.trim().toLowerCase().includes(cand.toLowerCase()));
    if (partial !== undefined && row[partial] !== undefined && row[partial] !== null && String(row[partial]).trim() !== '') {
      return String(row[partial]).trim();
    }
  }
  return '';
}

export const StudentRegistryView: React.FC<StudentRegistryViewProps> = ({ onShowToast }) => {
  const [subTab, setSubTab] = useState<'students' | 'majors'>('students');
  const [majors, setMajors] = useState<MajorProgram[]>([]);
  const [students, setStudents] = useState<StudentMasterRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchQ, setSearchQ] = useState('');
  const [filterLevel, setFilterLevel] = useState('');
  const [filterMajorId, setFilterMajorId] = useState('');

  // Excel / CSV Import States
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<ParsedImportRow[] | null>(null);
  const [importFileName, setImportFileName] = useState('');
  const [importing, setImporting] = useState(false);

  // Single Student Add / Edit Modal
  const [studentModalOpen, setStudentModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Partial<StudentMasterRecord> | null>(null);
  const [savingStudent, setSavingStudent] = useState(false);
  const [confirmDeleteStudentId, setConfirmDeleteStudentId] = useState<string | null>(null);

  // Major Add / Edit Form
  const [majorModalOpen, setMajorModalOpen] = useState(false);
  const [editingMajor, setEditingMajor] = useState<Partial<MajorProgram>>({
    major_code: '',
    major_name_th: '',
    level: 'ปวช.',
    year_level: 'ปวช. 1',
    class_group: '1/1',
    advisor_name: ''
  });
  const [savingMajor, setSavingMajor] = useState(false);
  const [confirmDeleteMajorId, setConfirmDeleteMajorId] = useState<string | null>(null);

  const fetchRegistry = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQ.trim()) params.set('q', searchQ.trim());
      if (filterLevel) params.set('level', filterLevel);
      if (filterMajorId) params.set('major_id', filterMajorId);

      const [majRes, stuRes] = await Promise.all([
        fetch('/api/majors').then((r) => r.json()),
        fetch(`/api/students?${params.toString()}`).then((r) => r.json())
      ]);
      if (majRes.success && Array.isArray(majRes.data)) setMajors(majRes.data);
      if (stuRes.success && Array.isArray(stuRes.data)) setStudents(stuRes.data);
    } catch (err) {
      console.error('Failed to load registry:', err);
    } finally {
      setLoading(false);
    }
  }, [searchQ, filterLevel, filterMajorId]);

  useEffect(() => {
    fetchRegistry();
  }, [fetchRegistry]);

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFileName(file.name);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array', cellDates: false });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, any>>(firstSheet, { defval: '' });

      const mapped: ParsedImportRow[] = rawRows
        .map((r) => {
          const fullNameFallback = pickCell(r, ['ชื่อ-นามสกุล', 'ชื่อ-สกุล', 'fullname']);
          let firstName = pickCell(r, ['first_name', 'ชื่อจริง', 'ชื่อ']);
          let lastName = pickCell(r, ['last_name', 'นามสกุล', 'สกุล']);
          if (!firstName && fullNameFallback) {
            const parts = fullNameFallback.split(/\s+/);
            firstName = parts[0] || '';
            lastName = parts.slice(1).join(' ');
          }
          return {
            student_code: pickCell(r, ['student_code', 'รหัสนักเรียน', 'รหัสนักศึกษา', 'รหัสประจำตัว', 'std_code']),
            citizen_id: pickCell(r, ['citizen_id', 'เลขบัตรประชาชน', 'เลขประจำตัวประชาชน', 'เลขบัตร', 'pid']),
            birth_date: pickCell(r, ['birth_date', 'วันเดือนปีเกิด', 'วันเกิด', 'dob']),
            title: pickCell(r, ['title', 'คำนำหน้า', 'คำนำหน้าชื่อ']),
            first_name: firstName,
            last_name: lastName,
            major_code: pickCell(r, ['major_code', 'รหัสสาขา', 'รหัสสาขาวิชา']) || 'TECH-01',
            major_name: pickCell(r, ['major_name', 'สาขาวิชา', 'สาขางาน', 'branch']) || 'ช่างเทคนิคอุตสาหกรรม',
            level: pickCell(r, ['level', 'ระดับชั้น', 'ระดับการศึกษา', 'ระดับ']) || 'ปวช.',
            class_group: pickCell(r, ['class_group', 'กลุ่มเรียน', 'ห้อง', 'ชั้น/ห้อง']) || '1/1',
            gpa: pickCell(r, ['gpa', 'gpax', 'เกรดเฉลี่ย']) || '0',
            attendance_rate: pickCell(r, ['attendance_rate', 'เข้าเรียน', 'ร้อยละเข้าแถว', 'การเข้าเรียน']) || '100',
            conduct_points: pickCell(r, ['conduct_points', 'ความประพฤติ', 'คะแนนความประพฤติ']) || '100',
            parent_name: pickCell(r, ['parent_name', 'ผู้ปกครอง', 'ชื่อผู้ปกครอง']),
            parent_phone: pickCell(r, ['parent_phone', 'เบอร์ผู้ปกครอง', 'โทรผู้ปกครอง', 'เบอร์โทร']),
            loan_status: pickCell(r, ['loan_status', 'กยศ', 'สถานะ กยศ.', 'กู้ยืม']) || 'ไม่ได้กู้ยืม',
            loan_type: pickCell(r, ['loan_type', 'ประเภทกู้ยืม']) || 'กยศ.',
            loan_contract_no: pickCell(r, ['loan_contract_no', 'เลขที่สัญญา กยศ.', 'เลขที่สัญญา']),
            loan_amount: pickCell(r, ['loan_amount', 'วงเงิน กยศ.', 'ยอดอนุมัติ กยศ.']) || '0',
            receipt_no: pickCell(r, ['receipt_no', 'เลขที่ใบเสร็จ', 'ใบเสร็จค่าเทอม']),
            tuition_amount: pickCell(r, ['tuition_amount', 'ค่าเทอม', 'ยอดชำระค่าเทอม']) || '0',
            tuition_semester: pickCell(r, ['tuition_semester', 'ภาคเรียน']) || '1/2568'
          };
        })
        .filter((row) => row.student_code && row.first_name);

      if (mapped.length === 0) {
        onShowToast('ไม่พบคอลัมน์รหัสนักเรียนและชื่อนักเรียนที่ถูกต้องในไฟล์ กรุณาใช้ไฟล์รูปแบบ ศธ.02 หรือดาวน์โหลดเทมเพลต', 'error');
        setImportPreview(null);
      } else {
        setImportPreview(mapped);
      }
    } catch (err) {
      console.error('Excel parse error:', err);
      onShowToast('ไม่สามารถอ่านไฟล์ Excel/CSV ได้ กรุณาตรวจสอบรูปแบบไฟล์', 'error');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview || importPreview.length === 0) return;
    setImporting(true);
    try {
      const res = await fetch('/api/students/import-std02', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: importPreview })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'นำเข้าข้อมูลไม่สำเร็จ');
      onShowToast(json.message);
      setImportPreview(null);
      setImportFileName('');
      await fetchRegistry();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดระหว่างนำเข้าข้อมูล', 'error');
    } finally {
      setImporting(false);
    }
  };

  const handleDownloadTemplate = () => {
    const sampleRows = [
      {
        รหัสนักเรียน: '6820101001',
        เลขบัตรประชาชน: '1219900456781',
        วันเดือนปีเกิด: '14/05/2551',
        คำนำหน้า: 'นาย',
        ชื่อ: 'ธนากร',
        นามสกุล: 'สุวรรณศรี',
        รหัสสาขา: '20101',
        สาขาวิชา: 'ช่างยนต์',
        ระดับชั้น: 'ปวช.',
        กลุ่มเรียน: '1/1',
        เกรดเฉลี่ย: 3.45,
        เข้าเรียน: 96,
        คะแนนความประพฤติ: 100,
        ชื่อผู้ปกครอง: 'นางสมพร สุวรรณศรี',
        เบอร์ผู้ปกครอง: '081-234-5678',
        'สถานะ กยศ.': 'อนุมัติแล้ว',
        'เลขที่สัญญา กยศ.': 'SLF-2568-001',
        'วงเงิน กยศ.': 12000,
        เลขที่ใบเสร็จ: 'RC-2568-0001',
        ค่าเทอม: 3500,
        ภาคเรียน: '1/2568'
      },
      {
        รหัสนักเรียน: '6830901002',
        เลขบัตรประชาชน: '1219900456799',
        วันเดือนปีเกิด: '22/08/2549',
        คำนำหน้า: 'นางสาว',
        ชื่อ: 'ปิยะธิดา',
        นามสกุล: 'จันทร์เพ็ญ',
        รหัสสาขา: '30901',
        สาขาวิชา: 'เทคโนโลยีสารสนเทศ',
        ระดับชั้น: 'ปวส.',
        กลุ่มเรียน: '1/1',
        เกรดเฉลี่ย: 3.82,
        เข้าเรียน: 99,
        คะแนนความประพฤติ: 100,
        ชื่อผู้ปกครอง: 'นายสมศักดิ์ จันทร์เพ็ญ',
        เบอร์ผู้ปกครอง: '089-876-5432',
        'สถานะ กยศ.': 'ไม่ได้กู้ยืม',
        'เลขที่สัญญา กยศ.': '',
        'วงเงิน กยศ.': 0,
        เลขที่ใบเสร็จ: 'RC-2568-0002',
        ค่าเทอม: 4200,
        ภาคเรียน: '1/2568'
      }
    ];
    const ws = XLSX.utils.json_to_sheet(sampleRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'STD02_Import');
    XLSX.writeFile(wb, 'std02_student_import_template.xlsx');
  };

  const openNewStudentModal = () => {
    const firstMajor = majors[0];
    setEditingStudent({
      student_code: '',
      citizen_id: '',
      birth_date: '',
      title: 'นาย',
      first_name: '',
      last_name: '',
      major_id: firstMajor?.id || null,
      major_code: firstMajor?.major_code || '20101',
      major_name: firstMajor?.major_name_th || 'ช่างยนต์',
      level: firstMajor?.level || 'ปวช.',
      class_group: firstMajor?.class_group || '1/1',
      gpa: 0,
      attendance_rate: 100,
      conduct_points: 100,
      parent_name: '',
      parent_phone: '',
      loan_status: 'ไม่ได้กู้ยืม',
      loan_details: {
        loan_status: 'ไม่ได้กู้ยืม',
        loan_type: 'กยศ.',
        contract_no: '',
        academic_year: '2568',
        approved_amount: 0,
        disbursed_status: '-',
        remarks: ''
      },
      tuition_receipts: []
    });
    setStudentModalOpen(true);
  };

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent?.student_code || !editingStudent?.first_name) return;
    setSavingStudent(true);
    try {
      const method = editingStudent.id ? 'PUT' : 'POST';
      const url = editingStudent.id ? `/api/students/${editingStudent.id}` : '/api/students';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingStudent)
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'บันทึกข้อมูลไม่สำเร็จ');
      onShowToast(json.message);
      setStudentModalOpen(false);
      setEditingStudent(null);
      await fetchRegistry();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึก', 'error');
    } finally {
      setSavingStudent(false);
    }
  };

  const handleDeleteStudent = async (id: string) => {
    try {
      const res = await fetch(`/api/students/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'ลบข้อมูลไม่สำเร็จ');
      setConfirmDeleteStudentId(null);
      onShowToast(json.message);
      await fetchRegistry();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    }
  };

  const handleSaveMajor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMajor.major_code || !editingMajor.major_name_th) return;
    setSavingMajor(true);
    try {
      const method = editingMajor.id ? 'PUT' : 'POST';
      const url = editingMajor.id ? `/api/majors/${editingMajor.id}` : '/api/majors';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingMajor)
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'บันทึกสาขาวิชาไม่สำเร็จ');
      onShowToast(json.message);
      setMajorModalOpen(false);
      await fetchRegistry();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSavingMajor(false);
    }
  };

  const handleDeleteMajor = async (id: string) => {
    try {
      const res = await fetch(`/api/majors/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'ลบสาขาวิชาไม่สำเร็จ');
      setConfirmDeleteMajorId(null);
      onShowToast(json.message);
      await fetchRegistry();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    }
  };

  const addReceiptRowToEditingStudent = () => {
    if (!editingStudent) return;
    const nextReceipt: TuitionReceiptItem = {
      id: `rcpt-${Date.now()}`,
      receipt_no: `RC-2568-${String(Math.floor(1000 + Math.random() * 9000))}`,
      semester: '1/2568',
      academic_year: '2568',
      description: 'ค่าบำรุงการศึกษาและลงทะเบียนเรียน',
      amount: 3500,
      paid_date: new Date().toISOString().split('T')[0],
      payment_method: 'ชำระเงินสด / โอนเงิน',
      status: 'PAID'
    };
    setEditingStudent({
      ...editingStudent,
      tuition_receipts: [...(editingStudent.tuition_receipts || []), nextReceipt]
    });
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="px-2.5 py-0.5 rounded bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">
                กลุ่มงานวิชาการ • งานทะเบียนและวัดผล
              </span>
              <span className="px-2.5 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold">
                รองรับไฟล์ ศธ.02 (.xlsx / .xls / .csv)
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <GraduationCap className="w-6 h-6 text-sky-600" />
              <span>ทะเบียนนักเรียนและสาขาวิชา (นำเข้าข้อมูล ศธ.02)</span>
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              นำเข้ารายชื่อนักเรียนจำนวนมากจากไฟล์ ศธ.02 จัดการสาขาวิชา ปวช./ปวส./กลุ่มเรียน และสร้างบัญชีล็อกอินสำหรับนักเรียนและผู้ปกครองให้อัตโนมัติ
            </p>
          </div>

          <div className="flex items-center gap-3 tabular-nums shrink-0">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-center">
              <div className="text-xs text-slate-500 font-semibold">จำนวนนักเรียนในระบบ</div>
              <div className="text-xl font-bold text-sky-700 font-mono">{students.length}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-center">
              <div className="text-xs text-slate-500 font-semibold">สาขาวิชา/กลุ่มเรียน</div>
              <div className="text-xl font-bold text-emerald-700 font-mono">{majors.length}</div>
            </div>
          </div>
        </div>

        {/* Sub-tab Switcher */}
        <div className="flex flex-wrap items-center gap-2 mt-5 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setSubTab('students')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              subTab === 'students'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>รายชื่อนักเรียน & นำเข้าไฟล์ ศธ.02</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('majors')}
            className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition cursor-pointer ${
              subTab === 'majors'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>สาขาวิชา ระดับชั้น (ปวช./ปวส.) และกลุ่มเรียน</span>
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* SUBTAB 1: STUDENTS LIST & ศธ.02 EXCEL IMPORT                        */}
      {/* ==================================================================== */}
      {subTab === 'students' && (
        <div className="space-y-6">
          {/* Upload Action Bar */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>อัปโหลดไฟล์ Excel / CSV (ศธ.02)</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold flex items-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 text-sky-600" />
                <span>ดาวน์โหลดเทมเพลต ศธ.02 (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={openNewStudentModal}
                className="px-3.5 py-2.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>เพิ่มนักเรียนรายคน</span>
              </button>
            </div>

            <div className="text-xs text-slate-600 flex items-center gap-1.5">
              <KeyRound className="w-4 h-4 text-amber-600 shrink-0" />
              <span>ระบบจะสร้างบัญชีล็อกอินสำหรับ <strong>นักเรียน</strong> และ <strong>ผู้ปกครอง</strong> ให้อัตโนมัติเมื่อนำเข้าข้อมูล</span>
            </div>
          </div>

          {/* Import Preview Panel */}
          {importPreview && (
            <div className="bg-emerald-50/70 border-2 border-emerald-300 rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-base text-emerald-950 flex items-center gap-2">
                    <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
                    <span>ตรวจสอบข้อมูลก่อนนำเข้า: {importFileName} ({importPreview.length} รายการ)</span>
                  </h3>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    แสดงตัวอย่าง 5 รายการแรก • เมื่อกดยืนยัน ระบบจะบันทึกข้อมูลนักเรียน สาขาวิชา และสร้างบัญชีนักเรียน+ผู้ปกครองทั้งหมดลง PostgreSQL
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setImportPreview(null);
                      setImportFileName('');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="button"
                    onClick={handleConfirmImport}
                    disabled={importing}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{importing ? 'กำลังนำเข้าข้อมูล...' : `ยืนยันนำเข้า ${importPreview.length} คน`}</span>
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto bg-white rounded-xl border border-emerald-200">
                <table className="w-full text-left text-xs text-slate-800">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-2.5 px-3 font-bold">รหัสนักเรียน</th>
                      <th className="py-2.5 px-3 font-bold">ชื่อ-นามสกุล</th>
                      <th className="py-2.5 px-3 font-bold">เลขบัตรประชาชน</th>
                      <th className="py-2.5 px-3 font-bold">วันเกิด</th>
                      <th className="py-2.5 px-3 font-bold">สาขา / ระดับ / กลุ่ม</th>
                      <th className="py-2.5 px-3 font-bold">GPA</th>
                      <th className="py-2.5 px-3 font-bold">กยศ.</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {importPreview.slice(0, 5).map((r, i) => (
                      <tr key={i}>
                        <td className="py-2 px-3 font-mono font-bold text-sky-700">{r.student_code}</td>
                        <td className="py-2 px-3 font-semibold">{r.title}{r.first_name} {r.last_name}</td>
                        <td className="py-2 px-3 font-mono">{r.citizen_id || '-'}</td>
                        <td className="py-2 px-3 font-mono">{r.birth_date || '-'}</td>
                        <td className="py-2 px-3">{r.major_name} ({r.level} {r.class_group})</td>
                        <td className="py-2 px-3 font-mono">{r.gpa}</td>
                        <td className="py-2 px-3">{r.loan_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Search & Filters + Student Table */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-2 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="ค้นหารหัสนักเรียน, ชื่อ-นามสกุล, เลขบัตรประชาชน หรือสาขาวิชา..."
                  className="w-full pl-10 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>
              <select
                value={filterLevel}
                onChange={(e) => setFilterLevel(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800"
              >
                <option value="">ทุกระดับชั้น (ปวช. / ปวส.)</option>
                <option value="ปวช.">ปวช.</option>
                <option value="ปวส.">ปวส.</option>
              </select>
              <select
                value={filterMajorId}
                onChange={(e) => setFilterMajorId(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs text-slate-800"
              >
                <option value="">ทุกสาขาวิชา / กลุ่มเรียน</option>
                {majors.map((m) => (
                  <option key={m.id} value={m.id}>
                    [{m.major_code}] {m.major_name_th} ({m.level} {m.class_group})
                  </option>
                ))}
              </select>
            </div>

            {loading ? (
              <div className="py-10 text-center text-xs text-slate-500">กำลังโหลดทะเบียนนักเรียนจาก PostgreSQL...</div>
            ) : students.length === 0 ? (
              <div className="py-12 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300 space-y-2">
                <AlertCircle className="w-8 h-8 text-slate-400 mx-auto" />
                <div className="text-sm font-bold text-slate-700">ยังไม่มีข้อมูลนักเรียนในฐานข้อมูล</div>
                <p className="text-xs text-slate-500">
                  กดปุ่ม "อัปโหลดไฟล์ Excel / CSV (ศธ.02)" หรือ "เพิ่มนักเรียนรายคน" ด้านบนเพื่อเริ่มต้น
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs text-slate-800">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="py-3 px-3 font-bold">รหัสนักเรียน</th>
                      <th className="py-3 px-3 font-bold">ชื่อ-นามสกุล</th>
                      <th className="py-3 px-3 font-bold">สาขาวิชา / กลุ่มเรียน</th>
                      <th className="py-3 px-3 font-bold text-center">GPA</th>
                      <th className="py-3 px-3 font-bold text-center">เข้าเรียน</th>
                      <th className="py-3 px-3 font-bold">กยศ. / ใบเสร็จ</th>
                      <th className="py-3 px-3 font-bold text-right">จัดการ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {students.map((s) => (
                      <tr key={s.id} className="hover:bg-sky-50/40 transition">
                        <td className="py-2.5 px-3 font-mono font-bold text-sky-700">{s.student_code}</td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900">{s.title}{s.first_name} {s.last_name}</div>
                          <div className="text-[11px] text-slate-500 font-mono">
                            ปชช: {s.citizen_id || '-'} • เกิด: {s.birth_date || '-'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800">{s.major_name || s.major_code}</div>
                          <div className="text-[11px] text-slate-500">{s.level} กลุ่ม {s.class_group}</div>
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-bold text-amber-700">
                          {Number(s.gpa ?? 0).toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-emerald-700 font-bold">
                          {Number(s.attendance_rate ?? 0)}%
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-800">{s.loan_status}</div>
                          <div className="text-[11px] text-slate-500">
                            ใบเสร็จ: {s.tuition_receipts?.length || 0} รายการ
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right whitespace-nowrap">
                          {confirmDeleteStudentId === s.id ? (
                            <span className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteStudent(s.id)}
                                className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                              >
                                ยืนยันลบ
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteStudentId(null)}
                                className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStudent(s);
                                  setStudentModalOpen(true);
                                }}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-sky-50 text-sky-700 cursor-pointer"
                                title="แก้ไขข้อมูลนักเรียน กยศ. และใบเสร็จค่าเทอม"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteStudentId(s.id)}
                                className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
                                title="ลบนักเรียน"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* SUBTAB 2: MAJORS / LEVELS / CLASS GROUPS                             */}
      {/* ==================================================================== */}
      {subTab === 'majors' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-base text-slate-900">
                โครงสร้างสาขาวิชา ระดับชั้น (ปวช. / ปวส.) และกลุ่มเรียน
              </h3>
              <p className="text-xs text-slate-500">
                กำหนดสาขาวิชา ระดับชั้น และกลุ่มเรียนสำหรับเชื่อมโยงกับข้อมูลนักเรียน ศธ.02
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditingMajor({
                  major_code: '',
                  major_name_th: '',
                  level: 'ปวช.',
                  year_level: 'ปวช. 1',
                  class_group: '1/1',
                  advisor_name: ''
                });
                setMajorModalOpen(true);
              }}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer self-start"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่มสาขาวิชา / กลุ่มเรียน</span>
            </button>
          </div>

          {majors.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
              ยังไม่มีข้อมูลสาขาวิชา สามารถกดเพิ่มสาขาวิชาหรือนำเข้าไฟล์ ศธ.02 เพื่อสร้างให้อัตโนมัติ
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs text-slate-800">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-3 px-4 font-bold">รหัสสาขา</th>
                    <th className="py-3 px-4 font-bold">ชื่อสาขาวิชา</th>
                    <th className="py-3 px-4 font-bold">ระดับชั้น</th>
                    <th className="py-3 px-4 font-bold">กลุ่มเรียน</th>
                    <th className="py-3 px-4 font-bold">ครูที่ปรึกษา</th>
                    <th className="py-3 px-4 font-bold text-center">จำนวนนักเรียน</th>
                    <th className="py-3 px-4 font-bold text-right">จัดการ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {majors.map((m) => (
                    <tr key={m.id} className="hover:bg-emerald-50/30">
                      <td className="py-2.5 px-4 font-mono font-bold text-emerald-700">{m.major_code}</td>
                      <td className="py-2.5 px-4 font-bold text-slate-900">{m.major_name_th}</td>
                      <td className="py-2.5 px-4">{m.level} ({m.year_level})</td>
                      <td className="py-2.5 px-4 font-mono">{m.class_group}</td>
                      <td className="py-2.5 px-4 text-slate-600">{m.advisor_name || '-'}</td>
                      <td className="py-2.5 px-4 text-center font-mono font-bold text-sky-700">
                        {m.student_count ?? 0}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {confirmDeleteMajorId === m.id ? (
                          <span className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteMajor(m.id)}
                              className="px-2 py-1 rounded bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                            >
                              ยืนยันลบ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMajorId(null)}
                              className="px-2 py-1 rounded bg-slate-200 text-slate-700 text-[11px] font-bold cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingMajor(m);
                                setMajorModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-sky-50 text-sky-700 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteMajorId(m.id)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-rose-50 text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: ADD / EDIT STUDENT + กยศ. + TUITION RECEIPTS                 */}
      {/* ==================================================================== */}
      {studentModalOpen && editingStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {editingStudent.id ? 'แก้ไขข้อมูลนักเรียน & กยศ./ใบเสร็จค่าเทอม' : 'เพิ่มนักเรียนใหม่ลงฐานข้อมูล'}
              </h3>
              <button
                type="button"
                onClick={() => setStudentModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveStudent} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">รหัสนักเรียน *</label>
                  <input
                    type="text"
                    required
                    value={editingStudent.student_code || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, student_code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">เลขบัตรประชาชน 13 หลัก</label>
                  <input
                    type="text"
                    value={editingStudent.citizen_id || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, citizen_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">วันเกิด (YYYY-MM-DD หรือ วว/ดด/พ.ศ.)</label>
                  <input
                    type="text"
                    value={editingStudent.birth_date || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, birth_date: e.target.value })}
                    placeholder="2008-05-15"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">คำนำหน้า</label>
                  <input
                    type="text"
                    value={editingStudent.title || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, title: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อจริง *</label>
                  <input
                    type="text"
                    required
                    value={editingStudent.first_name || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, first_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">นามสกุล</label>
                  <input
                    type="text"
                    value={editingStudent.last_name || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, last_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">รหัสสาขา</label>
                  <input
                    type="text"
                    value={editingStudent.major_code || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, major_code: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อสาขาวิชา</label>
                  <input
                    type="text"
                    value={editingStudent.major_name || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, major_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ระดับชั้น</label>
                  <select
                    value={editingStudent.level || 'ปวช.'}
                    onChange={(e) => setEditingStudent({ ...editingStudent, level: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  >
                    <option value="ปวช.">ปวช.</option>
                    <option value="ปวส.">ปวส.</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">กลุ่มเรียน</label>
                  <input
                    type="text"
                    value={editingStudent.class_group || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, class_group: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">เกรดเฉลี่ย (GPA)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="4"
                    value={editingStudent.gpa ?? 0}
                    onChange={(e) => setEditingStudent({ ...editingStudent, gpa: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">การเข้าเรียน (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    value={editingStudent.attendance_rate ?? 100}
                    onChange={(e) => setEditingStudent({ ...editingStudent, attendance_rate: Number(e.target.value) })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อผู้ปกครอง</label>
                  <input
                    type="text"
                    value={editingStudent.parent_name || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, parent_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">เบอร์ผู้ปกครอง</label>
                  <input
                    type="text"
                    value={editingStudent.parent_phone || ''}
                    onChange={(e) => setEditingStudent({ ...editingStudent, parent_phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
              </div>

              {/* กยศ. Loan Info */}
              <div className="p-4 bg-sky-50/70 border border-sky-200 rounded-xl space-y-3">
                <div className="font-bold text-xs text-sky-900 flex items-center gap-1.5">
                  <Wallet className="w-4 h-4 text-sky-700" />
                  <span>สถานะกู้ยืมเงิน กยศ. / กรอ.</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">สถานะ กยศ.</label>
                    <select
                      value={editingStudent.loan_status || 'ไม่ได้กู้ยืม'}
                      onChange={(e) => {
                        const val = e.target.value;
                        const prevDetails = (editingStudent.loan_details || {}) as LoanDetails;
                        setEditingStudent({
                          ...editingStudent,
                          loan_status: val,
                          loan_details: { ...prevDetails, loan_status: val }
                        });
                      }}
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                    >
                      <option value="ไม่ได้กู้ยืม">ไม่ได้กู้ยืม</option>
                      <option value="รอตรวจสอบ">รอตรวจสอบ</option>
                      <option value="อนุมัติแล้ว">อนุมัติแล้ว</option>
                      <option value="อยู่ระหว่างโอนเงิน">อยู่ระหว่างโอนเงิน</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">เลขที่สัญญา กยศ.</label>
                    <input
                      type="text"
                      value={editingStudent.loan_details?.contract_no || ''}
                      onChange={(e) =>
                        setEditingStudent({
                          ...editingStudent,
                          loan_details: {
                            ...(editingStudent.loan_details || { loan_status: editingStudent.loan_status || 'ไม่ได้กู้ยืม' }),
                            contract_no: e.target.value
                          }
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">วงเงินที่ได้รับอนุมัติ (บาท)</label>
                    <input
                      type="number"
                      value={editingStudent.loan_details?.approved_amount ?? 0}
                      onChange={(e) =>
                        setEditingStudent({
                          ...editingStudent,
                          loan_details: {
                            ...(editingStudent.loan_details || { loan_status: editingStudent.loan_status || 'ไม่ได้กู้ยืม' }),
                            approved_amount: Number(e.target.value)
                          }
                        })
                      }
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Tuition Receipts */}
              <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-emerald-950">ใบเสร็จรับเงินค่าเทอม</span>
                  <button
                    type="button"
                    onClick={addReceiptRowToEditingStudent}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-bold cursor-pointer"
                  >
                    + เพิ่มใบเสร็จค่าเทอม
                  </button>
                </div>
                {(editingStudent.tuition_receipts || []).map((rc, idx) => (
                  <div key={rc.id || idx} className="grid grid-cols-4 gap-2 bg-white p-2 rounded-lg border border-emerald-200">
                    <input
                      type="text"
                      value={rc.receipt_no}
                      onChange={(e) => {
                        const list = [...(editingStudent.tuition_receipts || [])];
                        list[idx] = { ...list[idx], receipt_no: e.target.value };
                        setEditingStudent({ ...editingStudent, tuition_receipts: list });
                      }}
                      placeholder="เลขที่ใบเสร็จ"
                      className="px-2 py-1 border border-slate-300 rounded text-xs font-mono"
                    />
                    <input
                      type="text"
                      value={rc.semester}
                      onChange={(e) => {
                        const list = [...(editingStudent.tuition_receipts || [])];
                        list[idx] = { ...list[idx], semester: e.target.value };
                        setEditingStudent({ ...editingStudent, tuition_receipts: list });
                      }}
                      placeholder="ภาคเรียน"
                      className="px-2 py-1 border border-slate-300 rounded text-xs font-mono"
                    />
                    <input
                      type="number"
                      value={rc.amount}
                      onChange={(e) => {
                        const list = [...(editingStudent.tuition_receipts || [])];
                        list[idx] = { ...list[idx], amount: Number(e.target.value) };
                        setEditingStudent({ ...editingStudent, tuition_receipts: list });
                      }}
                      placeholder="จำนวนเงิน"
                      className="px-2 py-1 border border-slate-300 rounded text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const list = (editingStudent.tuition_receipts || []).filter((_, i) => i !== idx);
                        setEditingStudent({ ...editingStudent, tuition_receipts: list });
                      }}
                      className="text-rose-600 text-xs font-bold cursor-pointer"
                    >
                      ลบรายการ
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setStudentModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingStudent}
                  className="px-5 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {savingStudent ? 'กำลังบันทึก...' : 'บันทึกข้อมูลนักเรียน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: ADD / EDIT MAJOR                                              */}
      {/* ==================================================================== */}
      {majorModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-bold text-base text-slate-900">
                {editingMajor.id ? 'แก้ไขสาขาวิชา / กลุ่มเรียน' : 'เพิ่มสาขาวิชา / กลุ่มเรียนใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setMajorModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveMajor} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">รหัสสาขาวิชา *</label>
                  <input
                    type="text"
                    required
                    value={editingMajor.major_code || ''}
                    onChange={(e) => setEditingMajor({ ...editingMajor, major_code: e.target.value })}
                    placeholder="เช่น 20101"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ระดับชั้น *</label>
                  <select
                    value={editingMajor.level || 'ปวช.'}
                    onChange={(e) => setEditingMajor({ ...editingMajor, level: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  >
                    <option value="ปวช.">ปวช.</option>
                    <option value="ปวส.">ปวส.</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อสาขาวิชา *</label>
                <input
                  type="text"
                  required
                  value={editingMajor.major_name_th || ''}
                  onChange={(e) => setEditingMajor({ ...editingMajor, major_name_th: e.target.value })}
                  placeholder="เช่น ช่างยนต์ / เทคโนโลยีสารสนเทศ"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">กลุ่มเรียน</label>
                  <input
                    type="text"
                    value={editingMajor.class_group || ''}
                    onChange={(e) => setEditingMajor({ ...editingMajor, class_group: e.target.value })}
                    placeholder="เช่น 1/1"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">ชื่อครูที่ปรึกษา</label>
                  <input
                    type="text"
                    value={editingMajor.advisor_name || ''}
                    onChange={(e) => setEditingMajor({ ...editingMajor, advisor_name: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setMajorModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={savingMajor}
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-50"
                >
                  {savingMajor ? 'กำลังบันทึก...' : 'บันทึกสาขาวิชา'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
