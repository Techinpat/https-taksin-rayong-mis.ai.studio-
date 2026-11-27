import React, { useState, useEffect, useMemo } from 'react';
import {
  UserPlus,
  Users,
  BarChart3,
  FileText,
  Upload,
  Printer,
  Download,
  CheckCircle2,
  Clock,
  XCircle,
  Search,
  Award,
  Briefcase,
  GraduationCap,
  ArrowRightCircle,
  X,
  Plus,
  FileCheck2,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  COLLEGE_LOGO_SRC,
  handleCollegeLogoError,
} from '../constants/brandingAssets.ts';

interface AdmissionRecruitmentModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type ModuleTab = 'student_admission' | 'staff_recruitment' | 'analytics_export';
type StudentLevel = 'ปวช.' | 'ปวส.' | 'หลักสูตรระยะสั้น';
type StudentDocStatus = 'รอตรวจหลักฐาน' | 'ผ่านการตรวจสอบ' | 'เอกสารไม่ครบ';
type StaffCategory = 'ข้าราชการครู' | 'ข้าราชการ อบจ.' | 'พนักงานจ้าง';

interface StudentApplicant {
  id: string;
  examSeatNo: string;
  prefix: string;
  fullName: string;
  citizenId: string;
  birthDate: string;
  phone: string;
  prevSchool: string;
  gpax: number;
  level: StudentLevel;
  major: string;
  roundName: string;
  porPor1File: string;
  idCardFile: string;
  docStatus: StudentDocStatus;
  examDate: string;
  examRoom: string;
  createdAt: string;
}

interface StaffApplicant {
  id: string;
  fullName: string;
  citizenId: string;
  phone: string;
  email: string;
  category: StaffCategory;
  positionTitle: string;
  education: string;
  licenseNo: string;
  experienceYears: number;
  resumeFile: string;
  licenseFile: string;
  scoreAttitude: number; // max 30
  scoreCompetency: number; // max 40
  scoreDemo: number; // max 30
  interviewNote: string;
  interviewed: boolean;
  transferredToDirectory: boolean;
  directoryCode?: string;
  createdAt: string;
}

const STORAGE_KEY_STUDENTS = 'trct_admission_students_v1';
const STORAGE_KEY_STAFF = 'trct_admission_staff_v1';

const MAJORS_BY_LEVEL: Record<StudentLevel, string[]> = {
  'ปวช.': [
    'ช่างยนต์',
    'ช่างไฟฟ้ากำลัง',
    'ช่างเชื่อมโลหะ',
    'อิเล็กทรอนิกส์',
    'เทคโนโลยีสารสนเทศ',
    'การบัญชี',
    'คอมพิวเตอร์ธุรกิจ',
  ],
  'ปวส.': [
    'เทคนิคเครื่องกล',
    'ไฟฟ้ากำลัง',
    'เทคโนโลยีสารสนเทศ',
    'การบัญชี',
    'การจัดการธุรกิจดิจิทัล',
  ],
  'หลักสูตรระยะสั้น': [
    'ช่างเดินสายไฟฟ้าในอาคาร (75 ชม.)',
    'ซ่อมบำรุงรถจักรยานยนต์เบื้องต้น (60 ชม.)',
    'คอมพิวเตอร์และการสร้างสื่อดิจิทัล (45 ชม.)',
    'เบเกอรี่และเครื่องดื่ม (30 ชม.)',
  ],
};

const INITIAL_STUDENTS: StudentApplicant[] = [
  {
    id: 'STD-ADM-001',
    examSeatNo: '69-01-001',
    prefix: 'นาย',
    fullName: 'กิตติภพ วงศ์สวัสดิ์',
    citizenId: '1219900451234',
    birthDate: '2010-05-14',
    phone: '089-412-8891',
    prevSchool: 'โรงเรียนระยองวิทยาคม',
    gpax: 3.42,
    level: 'ปวช.',
    major: 'ช่างไฟฟ้ากำลัง',
    roundName: 'รอบโควตา 2569',
    porPor1File: 'ปพ1_กิตติภพ.pdf',
    idCardFile: 'บัตรประชาชน_กิตติภพ.jpg',
    docStatus: 'ผ่านการตรวจสอบ',
    examDate: '2026-03-15 09:00 น.',
    examRoom: 'อาคาร 2 ห้อง 2201',
    createdAt: '2026-02-10',
  },
  {
    id: 'STD-ADM-002',
    examSeatNo: '69-02-014',
    prefix: 'นางสาว',
    fullName: 'ณัฐธิดา สุขเจริญ',
    citizenId: '1219900782345',
    birthDate: '2007-11-22',
    phone: '082-774-1092',
    prevSchool: 'วิทยาลัยเทคโนโลยีตากสินระยอง',
    gpax: 3.68,
    level: 'ปวส.',
    major: 'เทคโนโลยีสารสนเทศ',
    roundName: 'รอบทั่วไป 2569',
    porPor1File: 'ปพ1_ณัฐธิดา.pdf',
    idCardFile: 'id_ณัฐธิดา.pdf',
    docStatus: 'ผ่านการตรวจสอบ',
    examDate: '2026-03-15 09:00 น.',
    examRoom: 'อาคารไอที ห้อง LAB-1',
    createdAt: '2026-02-12',
  },
  {
    id: 'STD-ADM-003',
    examSeatNo: '69-01-025',
    prefix: 'นาย',
    fullName: 'ธนากร ศรีประเสริฐ',
    citizenId: '1219900913456',
    birthDate: '2010-08-03',
    phone: '091-223-4561',
    prevSchool: 'โรงเรียนมาบตาพุดพันพิทยาคาร',
    gpax: 2.95,
    level: 'ปวช.',
    major: 'ช่างยนต์',
    roundName: 'รอบทั่วไป 2569',
    porPor1File: 'ปพ1_ธนากร.jpg',
    idCardFile: '',
    docStatus: 'รอตรวจหลักฐาน',
    examDate: '2026-03-15 09:00 น.',
    examRoom: 'อาคารช่างยนต์ ห้อง 1102',
    createdAt: '2026-02-18',
  },
  {
    id: 'STD-ADM-004',
    examSeatNo: '69-03-007',
    prefix: 'นางสาว',
    fullName: 'ปิยะพร จันทร์เพ็ญ',
    citizenId: '3210100559876',
    birthDate: '1998-04-19',
    phone: '086-991-3344',
    prevSchool: 'บุคคลทั่วไป (เขตเทศบาลนครระยอง)',
    gpax: 3.10,
    level: 'หลักสูตรระยะสั้น',
    major: 'คอมพิวเตอร์และการสร้างสื่อดิจิทัล (45 ชม.)',
    roundName: 'รุ่นที่ 1/2569',
    porPor1File: 'วุฒิเดิม_ปิยะพร.pdf',
    idCardFile: 'id_ปิยะพร.jpg',
    docStatus: 'ผ่านการตรวจสอบ',
    examDate: '2026-03-20 09:00 น.',
    examRoom: 'ศูนย์ฝึกอบรมวิชาชีพ ห้อง 304',
    createdAt: '2026-02-20',
  },
];

const INITIAL_STAFF: StaffApplicant[] = [
  {
    id: 'HR-REC-001',
    fullName: 'ว่าที่ ร.ต. ธีรภัทร พงษ์พิพัฒน์',
    citizenId: '1219800112233',
    phone: '081-556-7789',
    email: 'theerapat.p@example.com',
    category: 'ข้าราชการ อบจ.',
    positionTitle: 'ครูผู้ช่วย สาขาช่างไฟฟ้ากำลัง',
    education: 'ค.อ.บ. วิศวกรรมไฟฟ้า (มจพ.)',
    licenseNo: 'B-650041298',
    experienceYears: 4,
    resumeFile: 'Resume_Theerapat.pdf',
    licenseFile: 'License_B650041298.pdf',
    scoreAttitude: 27,
    scoreCompetency: 36,
    scoreDemo: 26,
    interviewNote: 'มีประสบการณ์สอนปฏิบัติการ PLC และผ่านการอบรมมาตรฐานฝีมือแรงงาน',
    interviewed: true,
    transferredToDirectory: true,
    directoryCode: 'TRCT-EMP-2569-041',
    createdAt: '2026-02-05',
  },
  {
    id: 'HR-REC-002',
    fullName: 'นางสาวศิริกัญญา มณีรัตน์',
    citizenId: '1200400889911',
    phone: '089-772-3310',
    email: 'sirikanya.m@example.com',
    category: 'พนักงานจ้าง',
    positionTitle: 'เจ้าหน้าที่ธุรการและงานทะเบียน (สนับสนุนการสอน)',
    education: 'บธ.บ. การจัดการทรัพยากรมนุษย์',
    licenseNo: '-',
    experienceYears: 2,
    resumeFile: 'Resume_Sirikanya.pdf',
    licenseFile: '',
    scoreAttitude: 26,
    scoreCompetency: 33,
    scoreDemo: 24,
    interviewNote: 'คล่องแคล่วในการใช้ระบบสารสนเทศและงานสารบรรณ',
    interviewed: true,
    transferredToDirectory: false,
    createdAt: '2026-02-11',
  },
  {
    id: 'HR-REC-003',
    fullName: 'นายวรเมธ อินทรวิชัย',
    citizenId: '1219900334455',
    phone: '095-441-2200',
    email: 'woramet.i@example.com',
    category: 'ข้าราชการครู',
    positionTitle: 'ครู สาขาเทคโนโลยีสารสนเทศ',
    education: 'วท.ม. วิทยาการคอมพิวเตอร์',
    licenseNo: 'A-640088912',
    experienceYears: 6,
    resumeFile: 'CV_Woramet.pdf',
    licenseFile: 'TeachingLicense_Woramet.pdf',
    scoreAttitude: 0,
    scoreCompetency: 0,
    scoreDemo: 0,
    interviewNote: '',
    interviewed: false,
    transferredToDirectory: false,
    createdAt: '2026-02-19',
  },
];

function downloadCsvWithBom(filename: string, headers: string[], rows: (string | number)[][]) {
  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' +
    [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const AdmissionRecruitmentModule: React.FC<AdmissionRecruitmentModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeTab, setActiveTab] = useState<ModuleTab>('student_admission');
  const [students, setStudents] = useState<StudentApplicant[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_STUDENTS);
      return saved ? JSON.parse(saved) : INITIAL_STUDENTS;
    } catch {
      return INITIAL_STUDENTS;
    }
  });
  const [staffList, setStaffList] = useState<StaffApplicant[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_STAFF);
      return saved ? JSON.parse(saved) : INITIAL_STAFF;
    } catch {
      return INITIAL_STAFF;
    }
  });

  // Search & filters
  const [studentSearch, setStudentSearch] = useState('');
  const [studentLevelFilter, setStudentLevelFilter] = useState<'ALL' | StudentLevel>('ALL');
  const [staffSearch, setStaffSearch] = useState('');
  const [staffCatFilter, setStaffCatFilter] = useState<'ALL' | StaffCategory>('ALL');

  // Student application form state
  const [stuPrefix, setStuPrefix] = useState('นาย');
  const [stuFullName, setStuFullName] = useState('');
  const [stuCitizenId, setStuCitizenId] = useState('');
  const [stuBirthDate, setStuBirthDate] = useState('2010-01-01');
  const [stuPhone, setStuPhone] = useState('');
  const [stuPrevSchool, setStuPrevSchool] = useState('');
  const [stuGpax, setStuGpax] = useState('3.00');
  const [stuLevel, setStuLevel] = useState<StudentLevel>('ปวช.');
  const [stuMajor, setStuMajor] = useState(MAJORS_BY_LEVEL['ปวช.'][0]);
  const [stuRound, setStuRound] = useState('รอบทั่วไป 2569');
  const [stuPorPor1, setStuPorPor1] = useState('');
  const [stuIdCard, setStuIdCard] = useState('');

  // Staff application form state
  const [stfFullName, setStfFullName] = useState('');
  const [stfCitizenId, setStfCitizenId] = useState('');
  const [stfPhone, setStfPhone] = useState('');
  const [stfEmail, setStfEmail] = useState('');
  const [stfCategory, setStfCategory] = useState<StaffCategory>('ข้าราชการ อบจ.');
  const [stfPosition, setStfPosition] = useState('');
  const [stfEducation, setStfEducation] = useState('');
  const [stfLicenseNo, setStfLicenseNo] = useState('');
  const [stfExpYears, setStfExpYears] = useState('1');
  const [stfResume, setStfResume] = useState('');
  const [stfLicenseFile, setStfLicenseFile] = useState('');

  // Modals
  const [printCardStudent, setPrintCardStudent] = useState<StudentApplicant | null>(null);
  const [interviewStaff, setInterviewStaff] = useState<StaffApplicant | null>(null);
  const [scoreAttitude, setScoreAttitude] = useState(25);
  const [scoreCompetency, setScoreCompetency] = useState(32);
  const [scoreDemo, setScoreDemo] = useState(25);
  const [interviewNote, setInterviewNote] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_STUDENTS, JSON.stringify(students));
    } catch {
      // ignore storage quota errors
    }
  }, [students]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_STAFF, JSON.stringify(staffList));
    } catch {
      // ignore storage quota errors
    }
  }, [staffList]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return students.filter((s) => {
      if (studentLevelFilter !== 'ALL' && s.level !== studentLevelFilter) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.examSeatNo.toLowerCase().includes(q) ||
        s.major.toLowerCase().includes(q) ||
        s.citizenId.includes(q)
      );
    });
  }, [students, studentSearch, studentLevelFilter]);

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return staffList.filter((st) => {
      if (staffCatFilter !== 'ALL' && st.category !== staffCatFilter) return false;
      if (!q) return true;
      return (
        st.fullName.toLowerCase().includes(q) ||
        st.positionTitle.toLowerCase().includes(q) ||
        st.category.toLowerCase().includes(q)
      );
    });
  }, [staffList, staffSearch, staffCatFilter]);

  const analyticsSummary = useMemo(() => {
    const byLevel: Record<StudentLevel, number> = {
      'ปวช.': 0,
      'ปวส.': 0,
      'หลักสูตรระยะสั้น': 0,
    };
    const byMajor: Record<string, number> = {};
    students.forEach((s) => {
      byLevel[s.level] = (byLevel[s.level] || 0) + 1;
      byMajor[s.major] = (byMajor[s.major] || 0) + 1;
    });

    const byStaffCat: Record<StaffCategory, { total: number; passed: number; transferred: number }> = {
      'ข้าราชการครู': { total: 0, passed: 0, transferred: 0 },
      'ข้าราชการ อบจ.': { total: 0, passed: 0, transferred: 0 },
      'พนักงานจ้าง': { total: 0, passed: 0, transferred: 0 },
    };
    staffList.forEach((st) => {
      const totalScore = st.scoreAttitude + st.scoreCompetency + st.scoreDemo;
      byStaffCat[st.category].total += 1;
      if (st.interviewed && totalScore >= 70) byStaffCat[st.category].passed += 1;
      if (st.transferredToDirectory) byStaffCat[st.category].transferred += 1;
    });

    return {
      totalStudents: students.length,
      verifiedStudents: students.filter((s) => s.docStatus === 'ผ่านการตรวจสอบ').length,
      totalStaff: staffList.length,
      transferredStaff: staffList.filter((s) => s.transferredToDirectory).length,
      byLevel,
      majorEntries: Object.entries(byMajor).sort((a, b) => b[1] - a[1]),
      byStaffCat,
    };
  }, [students, staffList]);

  const handleStudentLevelChange = (level: StudentLevel) => {
    setStuLevel(level);
    setStuMajor(MAJORS_BY_LEVEL[level][0]);
  };

  const handleSubmitStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stuFullName.trim() || !stuCitizenId.trim()) {
      onShowToast?.('กรุณากรอกชื่อ-สกุล และเลขบัตรประชาชนให้ครบถ้วน', 'error');
      return;
    }
    const nextNum = students.length + 1;
    const levelCode = stuLevel === 'ปวช.' ? '01' : stuLevel === 'ปวส.' ? '02' : '03';
    const hasBothDocs = Boolean(stuPorPor1 && stuIdCard);
    const newStudent: StudentApplicant = {
      id: `STD-ADM-${String(nextNum).padStart(3, '0')}`,
      examSeatNo: `69-${levelCode}-${String(nextNum).padStart(3, '0')}`,
      prefix: stuPrefix,
      fullName: stuFullName.trim(),
      citizenId: stuCitizenId.trim(),
      birthDate: stuBirthDate,
      phone: stuPhone.trim() || '-',
      prevSchool: stuPrevSchool.trim() || '-',
      gpax: Math.min(4, Math.max(0, Number(stuGpax) || 0)),
      level: stuLevel,
      major: stuMajor,
      roundName: stuRound,
      porPor1File: stuPorPor1,
      idCardFile: stuIdCard,
      docStatus: hasBothDocs ? 'ผ่านการตรวจสอบ' : 'รอตรวจหลักฐาน',
      examDate: '2026-03-15 09:00 น.',
      examRoom: stuLevel === 'ปวส.' ? 'อาคารไอที ห้อง LAB-1' : 'อาคาร 2 ห้อง 2201',
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setStudents((prev) => [newStudent, ...prev]);
    setStuFullName('');
    setStuCitizenId('');
    setStuPhone('');
    setStuPrevSchool('');
    setStuPorPor1('');
    setStuIdCard('');
    onShowToast?.(`บันทึกใบสมัคร ${newStudent.prefix}${newStudent.fullName} เรียบร้อยแล้ว`, 'success');
  };

  const handleUpdateDocStatus = (id: string, status: StudentDocStatus) => {
    setStudents((prev) => prev.map((s) => (s.id === id ? { ...s, docStatus: status } : s)));
    onShowToast?.(`อัปเดตสถานะหลักฐานเป็น "${status}" แล้ว`, 'success');
  };

  const handleSubmitStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!stfFullName.trim() || !stfPosition.trim()) {
      onShowToast?.('กรุณากรอกชื่อ-สกุล และตำแหน่งที่สมัคร', 'error');
      return;
    }
    const nextNum = staffList.length + 1;
    const newStaff: StaffApplicant = {
      id: `HR-REC-${String(nextNum).padStart(3, '0')}`,
      fullName: stfFullName.trim(),
      citizenId: stfCitizenId.trim() || '-',
      phone: stfPhone.trim() || '-',
      email: stfEmail.trim() || '-',
      category: stfCategory,
      positionTitle: stfPosition.trim(),
      education: stfEducation.trim() || '-',
      licenseNo: stfLicenseNo.trim() || '-',
      experienceYears: Math.max(0, Number(stfExpYears) || 0),
      resumeFile: stfResume,
      licenseFile: stfLicenseFile,
      scoreAttitude: 0,
      scoreCompetency: 0,
      scoreDemo: 0,
      interviewNote: '',
      interviewed: false,
      transferredToDirectory: false,
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setStaffList((prev) => [newStaff, ...prev]);
    setStfFullName('');
    setStfCitizenId('');
    setStfPhone('');
    setStfEmail('');
    setStfPosition('');
    setStfEducation('');
    setStfLicenseNo('');
    setStfResume('');
    setStfLicenseFile('');
    onShowToast?.(`บันทึกข้อมูลผู้สมัครบุคลากร ${newStaff.fullName} เรียบร้อยแล้ว`, 'success');
  };

  const openInterviewModal = (staff: StaffApplicant) => {
    setInterviewStaff(staff);
    setScoreAttitude(staff.interviewed ? staff.scoreAttitude : 25);
    setScoreCompetency(staff.interviewed ? staff.scoreCompetency : 32);
    setScoreDemo(staff.interviewed ? staff.scoreDemo : 25);
    setInterviewNote(staff.interviewNote || '');
  };

  const handleSaveInterview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!interviewStaff) return;
    setStaffList((prev) =>
      prev.map((st) =>
        st.id === interviewStaff.id
          ? {
              ...st,
              scoreAttitude: Math.min(30, Math.max(0, scoreAttitude)),
              scoreCompetency: Math.min(40, Math.max(0, scoreCompetency)),
              scoreDemo: Math.min(30, Math.max(0, scoreDemo)),
              interviewNote,
              interviewed: true,
            }
          : st
      )
    );
    setInterviewStaff(null);
    onShowToast?.('บันทึกคะแนนสัมภาษณ์เรียบร้อยแล้ว', 'success');
  };

  const handleTransferToDirectory = (staff: StaffApplicant) => {
    const total = staff.scoreAttitude + staff.scoreCompetency + staff.scoreDemo;
    if (!staff.interviewed || total < 70) {
      onShowToast?.('ต้องบันทึกผลสัมภาษณ์และได้คะแนนรวมอย่างน้อย 70 คะแนนจึงจะโอนเข้าทำเนียบบุคลากรได้', 'error');
      return;
    }
    const dirCode = `TRCT-EMP-2569-${String(Math.floor(100 + Math.random() * 899))}`;
    setStaffList((prev) =>
      prev.map((st) =>
        st.id === staff.id
          ? { ...st, transferredToDirectory: true, directoryCode: dirCode }
          : st
      )
    );
    onShowToast?.(
      `โอนข้อมูล "${staff.fullName}" เข้าทำเนียบบุคลากรแล้ว (รหัส ${dirCode})`,
      'success'
    );
  };

  const handleExportStudentsCsv = () => {
    downloadCsvWithBom(
      `trct-student-applicants-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'รหัสผู้สมัคร',
        'เลขประจำตัวสอบ',
        'คำนำหน้า',
        'ชื่อ-สกุล',
        'เลขบัตรประชาชน',
        'ระดับชั้น',
        'สาขาวิชา',
        'รอบรับสมัคร',
        'GPAX',
        'สถานศึกษาเดิม',
        'ไฟล์ ปพ.1',
        'ไฟล์บัตรประชาชน',
        'สถานะหลักฐาน',
      ],
      students.map((s) => [
        s.id,
        s.examSeatNo,
        s.prefix,
        s.fullName,
        `'${s.citizenId}`,
        s.level,
        s.major,
        s.roundName,
        s.gpax.toFixed(2),
        s.prevSchool,
        s.porPor1File || '-',
        s.idCardFile || '-',
        s.docStatus,
      ])
    );
    onShowToast?.('ส่งออกไฟล์ CSV ผู้สมัครนักเรียน นักศึกษา เรียบร้อยแล้ว', 'success');
  };

  const handleExportStaffCsv = () => {
    downloadCsvWithBom(
      `trct-staff-recruitment-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'รหัสผู้สมัคร',
        'ชื่อ-สกุล',
        'ประเภทตำแหน่ง',
        'ตำแหน่งที่สมัคร',
        'วุฒิการศึกษา',
        'เลขใบประกอบวิชาชีพ',
        'คะแนนบุคลิกภาพ(30)',
        'คะแนนวิชาชีพ(40)',
        'คะแนนสาธิต(30)',
        'คะแนนรวม(100)',
        'สถานะโอนทำเนียบบุคลากร',
        'รหัสทำเนียบบุคลากร',
      ],
      staffList.map((st) => [
        st.id,
        st.fullName,
        st.category,
        st.positionTitle,
        st.education,
        st.licenseNo,
        st.scoreAttitude,
        st.scoreCompetency,
        st.scoreDemo,
        st.scoreAttitude + st.scoreCompetency + st.scoreDemo,
        st.transferredToDirectory ? 'โอนข้อมูลแล้ว' : 'ยังไม่โอน',
        st.directoryCode || '-',
      ])
    );
    onShowToast?.('ส่งออกไฟล์ CSV ผู้สมัครบุคลากร เรียบร้อยแล้ว', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="print:hidden bg-gradient-to-r from-slate-900 via-blue-900 to-indigo-900 rounded-2xl p-6 text-white shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <UserPlus className="w-6 h-6 text-sky-200" />
            </div>
            <div>
              <h1 className="text-xl lg:text-2xl font-bold tracking-tight">
                ระบบรับสมัครนักเรียน นักศึกษา และบุคลากร (Admission &amp; Recruitment)
              </h1>
              <p className="text-sm text-sky-100/90 mt-1">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง | ผู้ปฏิบัติงาน: {currentUser.full_name}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('student_admission')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'student_admission'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              รับสมัคร นร./นศ.
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('staff_recruitment')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'staff_recruitment'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <Briefcase className="w-4 h-4" />
              รับสมัครครู/เจ้าหน้าที่
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('analytics_export')}
              className={`px-4 py-2 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
                activeTab === 'analytics_export'
                  ? 'bg-white text-blue-900 shadow-sm'
                  : 'bg-white/10 text-white hover:bg-white/20'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              สถิติ &amp; ส่งออก CSV
            </button>
          </div>
        </div>
      </div>

      {/* TAB 1: STUDENT ADMISSION */}
      {activeTab === 'student_admission' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Application Form */}
          <form
            onSubmit={handleSubmitStudent}
            className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-600" />
                แบบฟอร์มรับสมัครนักเรียน นักศึกษาใหม่
              </h2>
              <span className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold">
                ปีการศึกษา 2569
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">คำนำหน้า</label>
                <select
                  value={stuPrefix}
                  onChange={(e) => setStuPrefix(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="นาย">นาย</option>
                  <option value="นางสาว">นางสาว</option>
                  <option value="นาง">นาง</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ชื่อ-นามสกุล <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={stuFullName}
                  onChange={(e) => setStuFullName(e.target.value)}
                  placeholder="ระบุชื่อ-นามสกุล"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  เลขบัตรประชาชน 13 หลัก <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  maxLength={13}
                  value={stuCitizenId}
                  onChange={(e) => setStuCitizenId(e.target.value)}
                  placeholder="12199xxxxxxxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">วันเดือนปีเกิด</label>
                <input
                  type="date"
                  value={stuBirthDate}
                  onChange={(e) => setStuBirthDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เบอร์โทรศัพท์</label>
                <input
                  type="text"
                  value={stuPhone}
                  onChange={(e) => setStuPhone(e.target.value)}
                  placeholder="08x-xxx-xxxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เกรดเฉลี่ย (GPAX)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="4"
                  value={stuGpax}
                  onChange={(e) => setStuGpax(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">สถานศึกษาเดิม</label>
              <input
                type="text"
                value={stuPrevSchool}
                onChange={(e) => setStuPrevSchool(e.target.value)}
                placeholder="ชื่อโรงเรียน / วิทยาลัยเดิม"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ระดับการศึกษา</label>
                <select
                  value={stuLevel}
                  onChange={(e) => handleStudentLevelChange(e.target.value as StudentLevel)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ปวช.">ปวช. (ประกาศนียบัตรวิชาชีพ)</option>
                  <option value="ปวส.">ปวส. (ประกาศนียบัตรวิชาชีพชั้นสูง)</option>
                  <option value="หลักสูตรระยะสั้น">หลักสูตรระยะสั้น</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">รอบการรับสมัคร</label>
                <select
                  value={stuRound}
                  onChange={(e) => setStuRound(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="รอบโควตา 2569">รอบโควตา 2569</option>
                  <option value="รอบทั่วไป 2569">รอบทั่วไป 2569</option>
                  <option value="รุ่นที่ 1/2569">รุ่นที่ 1/2569</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">สาขาวิชา / หลักสูตรที่สมัคร</label>
              <select
                value={stuMajor}
                onChange={(e) => setStuMajor(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                {MAJORS_BY_LEVEL[stuLevel].map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            {/* File Uploads */}
            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-3">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-blue-600" />
                อัปโหลดหลักฐานประกอบการสมัคร
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">1. ใบแสดงผลการเรียน (ปพ.1)</label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setStuPorPor1(e.target.files?.[0]?.name || '')}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold hover:file:bg-blue-100"
                />
                {stuPorPor1 && (
                  <p className="text-xs text-emerald-700 mt-1 flex items-center gap-1">
                    <FileCheck2 className="w-3.5 h-3.5" /> {stuPorPor1}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">2. สำเนาบัตรประจำตัวประชาชน</label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setStuIdCard(e.target.files?.[0]?.name || '')}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-blue-50 file:text-blue-700 file:font-semibold hover:file:bg-blue-100"
                />
                {stuIdCard && (
                  <p className="text-xs text-emerald-700 mt-1 flex items-center gap-1">
                    <FileCheck2 className="w-3.5 h-3.5" /> {stuIdCard}
                  </p>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition shadow-sm"
            >
              บันทึกใบสมัครและออกเลขประจำตัวสอบ
            </button>
          </form>

          {/* Applicants List */}
          <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                รายชื่อผู้สมัครเรียน ({filteredStudents.length} รายการ)
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={studentSearch}
                    onChange={(e) => setStudentSearch(e.target.value)}
                    placeholder="ค้นหาชื่อ / เลขสอบ / สาขา..."
                    className="pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-sm w-56"
                  />
                </div>
                <select
                  value={studentLevelFilter}
                  onChange={(e) => setStudentLevelFilter(e.target.value as 'ALL' | StudentLevel)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ALL">ทุกระดับชั้น</option>
                  <option value="ปวช.">ปวช.</option>
                  <option value="ปวส.">ปวส.</option>
                  <option value="หลักสูตรระยะสั้น">หลักสูตรระยะสั้น</option>
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 text-slate-600 text-xs uppercase border-y border-slate-200">
                  <tr>
                    <th className="py-2.5 px-3">เลขสอบ / ผู้สมัคร</th>
                    <th className="py-2.5 px-3">ระดับ / สาขา</th>
                    <th className="py-2.5 px-3">หลักฐาน (ปพ.1 / บัตรฯ)</th>
                    <th className="py-2.5 px-3">สถานะ</th>
                    <th className="py-2.5 px-3 text-right">จัดการ / พิมพ์</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((stu) => (
                    <tr key={stu.id} className="hover:bg-slate-50/80">
                      <td className="py-3 px-3">
                        <div className="font-bold text-blue-700 text-xs">{stu.examSeatNo}</div>
                        <div className="font-semibold text-slate-900">
                          {stu.prefix}
                          {stu.fullName}
                        </div>
                        <div className="text-xs text-slate-500">
                          GPAX {stu.gpax.toFixed(2)} • {stu.prevSchool}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-semibold mb-1">
                          {stu.level}
                        </span>
                        <div className="text-xs text-slate-700 font-medium">{stu.major}</div>
                      </td>
                      <td className="py-3 px-3 text-xs space-y-1">
                        <div className={stu.porPor1File ? 'text-emerald-700' : 'text-rose-600'}>
                          ปพ.1: {stu.porPor1File || 'ยังไม่แนบ'}
                        </div>
                        <div className={stu.idCardFile ? 'text-emerald-700' : 'text-rose-600'}>
                          บัตรฯ: {stu.idCardFile || 'ยังไม่แนบ'}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <select
                          value={stu.docStatus}
                          onChange={(e) =>
                            handleUpdateDocStatus(stu.id, e.target.value as StudentDocStatus)
                          }
                          className={`text-xs font-semibold px-2.5 py-1 rounded-lg border ${
                            stu.docStatus === 'ผ่านการตรวจสอบ'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : stu.docStatus === 'เอกสารไม่ครบ'
                                ? 'bg-rose-50 text-rose-700 border-rose-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          <option value="รอตรวจหลักฐาน">รอตรวจหลักฐาน</option>
                          <option value="ผ่านการตรวจสอบ">ผ่านการตรวจสอบ</option>
                          <option value="เอกสารไม่ครบ">เอกสารไม่ครบ</option>
                        </select>
                      </td>
                      <td className="py-3 px-3 text-right">
                        <button
                          type="button"
                          onClick={() => setPrintCardStudent(stu)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          บัตรเข้าสอบ A4
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: STAFF RECRUITMENT */}
      {activeTab === 'staff_recruitment' && (
        <div className="print:hidden grid grid-cols-1 xl:grid-cols-12 gap-6">
          <form
            onSubmit={handleSubmitStaff}
            className="xl:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4 h-fit"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-indigo-600" />
                รับสมัครครูและเจ้าหน้าที่สนับสนุนการสอน
              </h2>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ชื่อ-นามสกุล (พร้อมคำนำหน้า/ยศ) <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={stfFullName}
                onChange={(e) => setStfFullName(e.target.value)}
                placeholder="เช่น นายสมชาย ใจดี"
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ประเภทตำแหน่ง</label>
                <select
                  value={stfCategory}
                  onChange={(e) => setStfCategory(e.target.value as StaffCategory)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ข้าราชการครู">ข้าราชการครู</option>
                  <option value="ข้าราชการ อบจ.">ข้าราชการ อบจ.</option>
                  <option value="พนักงานจ้าง">พนักงานจ้าง</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ตำแหน่ง / สาขาที่สมัคร <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={stfPosition}
                  onChange={(e) => setStfPosition(e.target.value)}
                  placeholder="เช่น ครูผู้ช่วย ช่างยนต์"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เลขบัตรประชาชน</label>
                <input
                  type="text"
                  maxLength={13}
                  value={stfCitizenId}
                  onChange={(e) => setStfCitizenId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เบอร์โทร / อีเมล</label>
                <input
                  type="text"
                  value={stfPhone}
                  onChange={(e) => setStfPhone(e.target.value)}
                  placeholder="08x-xxx-xxxx"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">วุฒิการศึกษาสูงสุด</label>
                <input
                  type="text"
                  value={stfEducation}
                  onChange={(e) => setStfEducation(e.target.value)}
                  placeholder="เช่น ค.อ.บ. เครื่องกล"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">เลขใบประกอบวิชาชีพ</label>
                <input
                  type="text"
                  value={stfLicenseNo}
                  onChange={(e) => setStfLicenseNo(e.target.value)}
                  placeholder="ระบุเลขที่ หรือ -"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">ประสบการณ์ (ปี)</label>
                <input
                  type="number"
                  min="0"
                  value={stfExpYears}
                  onChange={(e) => setStfExpYears(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">อีเมลติดต่อ</label>
                <input
                  type="email"
                  value={stfEmail}
                  onChange={(e) => setStfEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 space-y-3">
              <div className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-indigo-600" />
                อัปโหลด Resume และใบประกอบวิชาชีพ
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">Resume / ประวัติการทำงาน (PDF)</label>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => setStfResume(e.target.files?.[0]?.name || '')}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold"
                />
                {stfResume && <p className="text-xs text-emerald-700 mt-1">แนบแล้ว: {stfResume}</p>}
              </div>
              <div>
                <label className="block text-xs text-slate-600 mb-1">ใบอนุญาตประกอบวิชาชีพครู (ถ้ามี)</label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setStfLicenseFile(e.target.files?.[0]?.name || '')}
                  className="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:text-indigo-700 file:font-semibold"
                />
                {stfLicenseFile && (
                  <p className="text-xs text-emerald-700 mt-1">แนบแล้ว: {stfLicenseFile}</p>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition"
            >
              บันทึกใบสมัครบุคลากร
            </button>
          </form>

          {/* Staff Table */}
          <div className="xl:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-bold text-slate-900">
                บัญชีผู้สมัครบุคลากร &amp; การประเมินสัมภาษณ์ ({filteredStaff.length})
              </h2>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ / ตำแหน่ง..."
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm w-48"
                />
                <select
                  value={staffCatFilter}
                  onChange={(e) => setStaffCatFilter(e.target.value as 'ALL' | StaffCategory)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ALL">ทุกประเภท</option>
                  <option value="ข้าราชการครู">ข้าราชการครู</option>
                  <option value="ข้าราชการ อบจ.">ข้าราชการ อบจ.</option>
                  <option value="พนักงานจ้าง">พนักงานจ้าง</option>
                </select>
              </div>
            </div>

            <div className="space-y-3">
              {filteredStaff.map((st) => {
                const totalScore = st.scoreAttitude + st.scoreCompetency + st.scoreDemo;
                const isPassed = st.interviewed && totalScore >= 70;
                return (
                  <div
                    key={st.id}
                    className="border border-slate-200 rounded-xl p-4 hover:border-indigo-200 transition bg-slate-50/40"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-800">
                            {st.category}
                          </span>
                          <span className="text-xs text-slate-500">{st.id}</span>
                          {st.transferredToDirectory && (
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3" />
                              โอนเข้าทำเนียบบุคลากรแล้ว ({st.directoryCode})
                            </span>
                          )}
                        </div>
                        <h3 className="font-bold text-slate-900 mt-1">{st.fullName}</h3>
                        <p className="text-xs text-slate-600">
                          ตำแหน่ง: <span className="font-semibold">{st.positionTitle}</span> • วุฒิ:{' '}
                          {st.education}
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          ใบประกอบฯ: {st.licenseNo} • Resume: {st.resumeFile || '-'}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        {st.interviewed ? (
                          <div className="text-right">
                            <span
                              className={`text-sm font-bold ${
                                isPassed ? 'text-emerald-700' : 'text-rose-600'
                              }`}
                            >
                              คะแนนรวม {totalScore}/100 ({isPassed ? 'ผ่านเกณฑ์' : 'ไม่ผ่านเกณฑ์'})
                            </span>
                            <div className="text-[11px] text-slate-500">
                              บุคลิก {st.scoreAttitude} + วิชาชีพ {st.scoreCompetency} + สาธิต{' '}
                              {st.scoreDemo}
                            </div>
                          </div>
                        ) : (
                          <span className="text-xs px-2.5 py-1 rounded-lg bg-amber-50 text-amber-700 font-semibold flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5" /> รอบันทึกผลสัมภาษณ์
                          </span>
                        )}

                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => openInterviewModal(st)}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700"
                          >
                            บันทึกคะแนนสัมภาษณ์
                          </button>
                          {!st.transferredToDirectory && (
                            <button
                              type="button"
                              onClick={() => handleTransferToDirectory(st)}
                              disabled={!isPassed}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition ${
                                isPassed
                                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                                  : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                              }`}
                            >
                              <ArrowRightCircle className="w-3.5 h-3.5" />
                              โอนเข้าทำเนียบบุคลากร
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ANALYTICS & CSV EXPORT */}
      {activeTab === 'analytics_export' && (
        <div className="print:hidden space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">ผู้สมัครนักเรียน/นักศึกษา</div>
              <div className="text-2xl font-bold text-slate-900 mt-1">
                {analyticsSummary.totalStudents} คน
              </div>
              <div className="text-xs text-emerald-600 mt-1">
                ผ่านตรวจหลักฐาน {analyticsSummary.verifiedStudents} คน
              </div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">ปวช. / ปวส. / ระยะสั้น</div>
              <div className="text-lg font-bold text-blue-700 mt-1">
                {analyticsSummary.byLevel['ปวช.']} / {analyticsSummary.byLevel['ปวส.']} /{' '}
                {analyticsSummary.byLevel['หลักสูตรระยะสั้น']}
              </div>
              <div className="text-xs text-slate-500 mt-1">แยกตามระดับการศึกษา</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">ผู้สมัครครูและเจ้าหน้าที่</div>
              <div className="text-2xl font-bold text-indigo-700 mt-1">
                {analyticsSummary.totalStaff} คน
              </div>
              <div className="text-xs text-slate-500 mt-1">ข้าราชการครู / อบจ. / พนักงานจ้าง</div>
            </div>
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <div className="text-xs font-semibold text-slate-500">โอนเข้าทำเนียบบุคลากรแล้ว</div>
              <div className="text-2xl font-bold text-emerald-700 mt-1">
                {analyticsSummary.transferredStaff} คน
              </div>
              <div className="text-xs text-slate-500 mt-1">พร้อมปฏิบัติงานในระบบ</div>
            </div>
          </div>

          {/* Charts + Export */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900">สถิติผู้สมัครนักศึกษาแยกตามสาขาวิชา</h3>
                <button
                  type="button"
                  onClick={handleExportStudentsCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  ส่งออก CSV นักศึกษา
                </button>
              </div>
              <div className="space-y-3">
                {analyticsSummary.majorEntries.map(([major, count]) => {
                  const pct = Math.round(
                    (count / Math.max(1, analyticsSummary.totalStudents)) * 100
                  );
                  return (
                    <div key={major}>
                      <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                        <span>{major}</span>
                        <span>
                          {count} คน ({pct}%)
                        </span>
                      </div>
                      <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-600 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-slate-900">สถิติผู้สมัครบุคลากรแยกตามประเภทตำแหน่ง</h3>
                <button
                  type="button"
                  onClick={handleExportStaffCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  ส่งออก CSV บุคลากร
                </button>
              </div>
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-xs text-slate-600 border-y border-slate-200">
                  <tr>
                    <th className="py-2 px-3 text-left">ประเภทตำแหน่ง</th>
                    <th className="py-2 px-3 text-center">สมัครทั้งหมด</th>
                    <th className="py-2 px-3 text-center">ผ่านสัมภาษณ์</th>
                    <th className="py-2 px-3 text-center">โอนเข้าทำเนียบฯ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(Object.keys(analyticsSummary.byStaffCat) as StaffCategory[]).map((cat) => {
                    const row = analyticsSummary.byStaffCat[cat];
                    return (
                      <tr key={cat}>
                        <td className="py-2.5 px-3 font-semibold text-slate-800">{cat}</td>
                        <td className="py-2.5 px-3 text-center">{row.total}</td>
                        <td className="py-2.5 px-3 text-center text-blue-700 font-semibold">
                          {row.passed}
                        </td>
                        <td className="py-2.5 px-3 text-center text-emerald-700 font-semibold">
                          {row.transferred}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* INTERVIEW SCORE MODAL */}
      {interviewStaff && (
        <div className="print:hidden fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveInterview}
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900">บันทึกคะแนนสัมภาษณ์บุคลากร</h3>
                <p className="text-xs text-slate-500">
                  {interviewStaff.fullName} ({interviewStaff.positionTitle})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setInterviewStaff(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  บุคลิกภาพ/ทัศนคติ (30)
                </label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={scoreAttitude}
                  onChange={(e) => setScoreAttitude(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  ความรู้วิชาชีพ (40)
                </label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={scoreCompetency}
                  onChange={(e) => setScoreCompetency(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  สาธิตการสอน/งาน (30)
                </label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={scoreDemo}
                  onChange={(e) => setScoreDemo(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-700">คะแนนรวมสุทธิ (เกณฑ์ผ่าน 70):</span>
              <span
                className={`text-lg font-bold ${
                  scoreAttitude + scoreCompetency + scoreDemo >= 70
                    ? 'text-emerald-700'
                    : 'text-rose-600'
                }`}
              >
                {scoreAttitude + scoreCompetency + scoreDemo} / 100
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                ความเห็นคณะกรรมการสัมภาษณ์
              </label>
              <textarea
                rows={3}
                value={interviewNote}
                onChange={(e) => setInterviewNote(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                placeholder="บันทึกข้อสังเกตหรือความเหมาะสม..."
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInterviewStaff(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold text-slate-600"
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
              >
                บันทึกผลสัมภาษณ์
              </button>
            </div>
          </form>
        </div>
      )}

      {/* PRINT A4 EXAM ADMISSION CARD MODAL */}
      {printCardStudent && (
        <div className="fixed inset-0 z-50 bg-slate-900/70 flex items-center justify-center p-4 overflow-y-auto print:static print:bg-white print:p-0">
          <div className="bg-white rounded-2xl shadow-2xl max-w-[210mm] w-full p-6 print:shadow-none print:rounded-none">
            <div className="print:hidden flex items-center justify-between border-b border-slate-200 pb-3 mb-4">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Printer className="w-4 h-4 text-blue-600" />
                ตัวอย่างบัตรประจำตัวผู้เข้าสอบ (ขนาด A4)
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" /> พิมพ์เอกสาร (A4)
                </button>
                <button
                  type="button"
                  onClick={() => setPrintCardStudent(null)}
                  className="p-2 rounded-xl border border-slate-200 hover:bg-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* A4 Printable Sheet */}
            <div className="border-2 border-slate-800 p-8 space-y-6 text-slate-900 bg-white">
              <div className="flex items-center justify-between border-b-2 border-slate-800 pb-4">
                <div className="flex items-center gap-4">
                  <img
                    src={COLLEGE_LOGO_SRC}
                    alt="TRCT Logo"
                    onError={handleCollegeLogoError}
                    className="w-16 h-16 object-contain"
                  />
                  <div>
                    <h2 className="text-lg font-bold">
                      วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                    </h2>
                    <p className="text-sm text-slate-700">
                      สังกัดองค์การบริหารส่วนจังหวัดระยอง | บัตรประจำตัวผู้เข้าสอบคัดเลือก
                    </p>
                  </div>
                </div>
                <div className="text-right border border-slate-800 px-4 py-2">
                  <div className="text-xs text-slate-600">เลขประจำตัวสอบ</div>
                  <div className="text-xl font-bold tracking-wider">
                    {printCardStudent.examSeatNo}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-12 gap-6 items-start">
                <div className="col-span-9 space-y-2.5 text-sm">
                  <div>
                    <span className="font-bold">ชื่อ - นามสกุล:</span> {printCardStudent.prefix}
                    {printCardStudent.fullName}
                  </div>
                  <div>
                    <span className="font-bold">เลขประจำตัวประชาชน:</span>{' '}
                    {printCardStudent.citizenId}
                  </div>
                  <div>
                    <span className="font-bold">ระดับการศึกษาที่สมัคร:</span>{' '}
                    {printCardStudent.level} ({printCardStudent.roundName})
                  </div>
                  <div>
                    <span className="font-bold">สาขาวิชา / หลักสูตร:</span>{' '}
                    {printCardStudent.major}
                  </div>
                  <div>
                    <span className="font-bold">สถานศึกษาเดิม:</span>{' '}
                    {printCardStudent.prevSchool} (GPAX {printCardStudent.gpax.toFixed(2)})
                  </div>
                  <div>
                    <span className="font-bold">วัน-เวลาสอบ:</span> {printCardStudent.examDate}
                  </div>
                  <div>
                    <span className="font-bold">สถานที่สอบ / ห้องสอบ:</span>{' '}
                    {printCardStudent.examRoom}
                  </div>
                  <div>
                    <span className="font-bold">สถานะการตรวจหลักฐาน:</span>{' '}
                    {printCardStudent.docStatus}
                  </div>
                </div>
                <div className="col-span-3 border border-slate-700 h-36 flex flex-col items-center justify-center text-xs text-slate-500 text-center p-2">
                  ติดรูปถ่าย
                  <br />1 นิ้ว / 1.5 นิ้ว
                  <br />
                  (ถ่ายไว้ไม่เกิน 6 เดือน)
                </div>
              </div>

              <div className="border-t border-slate-300 pt-4 text-xs text-slate-700 space-y-1">
                <div className="font-bold">ข้อปฏิบัติสำหรับผู้เข้าสอบ:</div>
                <p>1. นำบัตรประจำตัวผู้เข้าสอบฉบับนี้พร้อมบัตรประจำตัวประชาชนตัวจริงมาแสดงในวันสอบ</p>
                <p>2. แต่งกายชุดนักเรียน/นักศึกษา หรือชุดสุภาพเรียบร้อย และเข้าห้องสอบก่อนเวลา 15 นาที</p>
              </div>

              <div className="grid grid-cols-2 gap-8 pt-6 text-center text-sm">
                <div>
                  <div className="border-b border-dotted border-slate-600 w-48 mx-auto mb-1 h-8" />
                  <div>({printCardStudent.prefix}{printCardStudent.fullName})</div>
                  <div className="text-xs text-slate-600">ลายมือชื่อผู้เข้าสอบ</div>
                </div>
                <div>
                  <div className="border-b border-dotted border-slate-600 w-48 mx-auto mb-1 h-8" />
                  <div>(นายทะเบียน / งานรับสมัครนักเรียน นักศึกษา)</div>
                  <div className="text-xs text-slate-600">ผู้ตรวจสอบและออกบัตร</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
