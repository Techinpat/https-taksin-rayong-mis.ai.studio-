/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Phase 3: Five Main Department Modules & Official Order Generator (.docx) (Prompts 9-18)
 */

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Briefcase,
  Target,
  DollarSign,
  GraduationCap,
  FileSpreadsheet,
  Award,
  Users,
  Heart,
  RefreshCw,
  Handshake,
  Boxes,
  FileText,
  Link2,
  Activity,
  Database,
  Layers,
  CheckCircle2
} from 'lucide-react';
import { User, Department, SystemModule } from '../../types/schema';
import {
  StrategicPlan,
  ProjectProposal,
  BudgetEncumbrance,
  MaterialRequisitionSurvey,
  InternalControlPKDocument,
  CurriculumProgram,
  TeacherScheduleSlot,
  TeachingSupervisionRecord,
  DigitalLibraryAndResearch,
  StudentAdmissionRecord,
  CourseGradeRecord,
  StudentOneStopRequest,
  SarQualityIndicator,
  InternshipPartnerCompany,
  StudentInternshipLogbook,
  FlagAssemblyDailyRecord,
  StudentDisciplineRecord,
  StudentWelfareClaim,
  HomeVisitRecord,
  IndividualEducationPlan,
  ClassAdvisorSummary
} from '../../types/phase3Schema';

import {
  MouAgreement,
  SkillStandardExam,
  IncubatorProject,
  SarabanDocument,
  PersonnelHrisRecord,
  AssetInventoryItem,
  ProcurementRequisition,
  FacilityAndVehicleBooking
} from '../../types/phase3ExtendedSchema';

import { Prompt9ProjectsView } from './Prompt9ProjectsView';
import { Prompt10BudgetLpaView } from './Prompt10BudgetLpaView';
import { Prompt11AcademicView } from './Prompt11AcademicView';
import { Prompt12RegistrarView } from './Prompt12RegistrarView';
import { Prompt13QualityInternshipView } from './Prompt13QualityInternshipView';
import { Prompt14StudentAffairsView } from './Prompt14StudentAffairsView';
import { Prompt15GuidanceAdvisorView } from './Prompt15GuidanceAdvisorView';
import { Prompt16StrategyMouView } from './Prompt16StrategyMouView';
import { Prompt17ResourceBackOfficeView } from './Prompt17ResourceBackOfficeView';
import { Prompt18OfficialOrderGeneratorView } from './Prompt18OfficialOrderGeneratorView';
import { Std02WebhookSyncView } from '../std02/Std02WebhookSyncView';
import { StudentRegistryView } from '../StudentRegistryView';
import { TrctEduSmartView } from '../edusmart/TrctEduSmartView';
import { EnrichedAuthUser } from '../AuthLoginView';

interface OperationsConsoleProps {
  currentUser: User;
  departments: Department[];
  modules: SystemModule[];
  onRefreshParent: () => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
  onNavigateToCanvas?: () => void;
  onNavigateTab?: (tab: string) => void;
  initialSubTab?: string;
}

interface SharedAcademicOverview {
  students_count: number;
  majors_count: number;
  admissions_count: number;
  grade_records_count: number;
  curriculums_count: number;
  schedule_slots_count: number;
  std02_mappings_count: number;
  edusmart_checkins_count: number;
  edusmart_plans_count: number;
  last_synced_at: string;
}

export const OperationsConsole: React.FC<OperationsConsoleProps> = ({
  currentUser,
  departments,
  modules,
  onRefreshParent,
  onShowToast,
  onNavigateToCanvas,
  onNavigateTab,
  initialSubTab = 'prompt18'
}) => {
  const [activeSubTab, setActiveSubTab] = useState<string>(initialSubTab);
  const [loading, setLoading] = useState<boolean>(true);
  const [isSyncingAllShared, setIsSyncingAllShared] = useState<boolean>(false);
  const [sharedOverview, setSharedOverview] = useState<SharedAcademicOverview | null>(null);

  useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Phase 3 States (Prompts 9-15)
  const [strategicPlans, setStrategicPlans] = useState<StrategicPlan[]>([]);
  const [projectProposals, setProjectProposals] = useState<ProjectProposal[]>([]);
  const [budgetEncumbrances, setBudgetEncumbrances] = useState<BudgetEncumbrance[]>([]);
  const [materialSurveys, setMaterialSurveys] = useState<MaterialRequisitionSurvey[]>([]);
  const [internalControlDocs, setInternalControlDocs] = useState<InternalControlPKDocument[]>([]);
  const [curriculumPrograms, setCurriculumPrograms] = useState<CurriculumProgram[]>([]);
  const [scheduleSlots, setScheduleSlots] = useState<TeacherScheduleSlot[]>([]);
  const [supervisions, setSupervisions] = useState<TeachingSupervisionRecord[]>([]);
  const [libraryItems, setLibraryItems] = useState<DigitalLibraryAndResearch[]>([]);
  const [admissions, setAdmissions] = useState<StudentAdmissionRecord[]>([]);
  const [gradeRecords, setGradeRecords] = useState<CourseGradeRecord[]>([]);
  const [oneStopRequests, setOneStopRequests] = useState<StudentOneStopRequest[]>([]);
  const [sarIndicators, setSarIndicators] = useState<SarQualityIndicator[]>([]);
  const [internshipCompanies, setInternshipCompanies] = useState<InternshipPartnerCompany[]>([]);
  const [internshipLogbooks, setInternshipLogbooks] = useState<StudentInternshipLogbook[]>([]);
  const [flagAssemblyRecords, setFlagAssemblyRecords] = useState<FlagAssemblyDailyRecord[]>([]);
  const [disciplineRecords, setDisciplineRecords] = useState<StudentDisciplineRecord[]>([]);
  const [welfareClaims, setWelfareClaims] = useState<StudentWelfareClaim[]>([]);
  const [homeVisits, setHomeVisits] = useState<HomeVisitRecord[]>([]);
  const [ieps, setIeps] = useState<IndividualEducationPlan[]>([]);
  const [advisorSummaries, setAdvisorSummaries] = useState<ClassAdvisorSummary[]>([]);

  // Phase 3 Extended States (Prompts 16-17)
  const [mous, setMous] = useState<MouAgreement[]>([]);
  const [skillExams, setSkillExams] = useState<SkillStandardExam[]>([]);
  const [incubators, setIncubators] = useState<IncubatorProject[]>([]);
  const [sarabanDocs, setSarabanDocs] = useState<SarabanDocument[]>([]);
  const [personnel, setPersonnel] = useState<PersonnelHrisRecord[]>([]);
  const [assets, setAssets] = useState<AssetInventoryItem[]>([]);
  const [procurements, setProcurements] = useState<ProcurementRequisition[]>([]);
  const [facilityBookings, setFacilityBookings] = useState<FacilityAndVehicleBooking[]>([]);

  const fetchAllData = useCallback(async () => {
    try {
      const [res1, res2, resShared] = await Promise.all([
        fetch('/api/operations/all').then((r) => r.json()),
        fetch('/api/extended-operations/all').then((r) => r.json()),
        fetch('/api/shared-academic/overview')
          .then((r) => r.json())
          .catch(() => ({ success: false }))
      ]);

      if (res1.success && res1.data) {
        const d = res1.data;
        if (d.strategicPlans) setStrategicPlans(d.strategicPlans);
        if (d.projectProposals) setProjectProposals(d.projectProposals);
        if (d.budgetEncumbrances) setBudgetEncumbrances(d.budgetEncumbrances);
        if (d.materialSurveys) setMaterialSurveys(d.materialSurveys);
        if (d.internalControlDocs) setInternalControlDocs(d.internalControlDocs);
        if (d.curriculumPrograms) setCurriculumPrograms(d.curriculumPrograms);
        if (d.scheduleSlots) setScheduleSlots(d.scheduleSlots);
        if (d.supervisions) setSupervisions(d.supervisions);
        if (d.libraryItems) setLibraryItems(d.libraryItems);
        if (d.admissions) setAdmissions(d.admissions);
        if (d.gradeRecords) setGradeRecords(d.gradeRecords);
        if (d.oneStopRequests) setOneStopRequests(d.oneStopRequests);
        if (d.sarIndicators) setSarIndicators(d.sarIndicators);
        if (d.internshipCompanies) setInternshipCompanies(d.internshipCompanies);
        if (d.internshipLogbooks) setInternshipLogbooks(d.internshipLogbooks);
        if (d.flagAssemblyRecords) setFlagAssemblyRecords(d.flagAssemblyRecords);
        if (d.disciplineRecords) setDisciplineRecords(d.disciplineRecords);
        if (d.welfareClaims) setWelfareClaims(d.welfareClaims);
        if (d.homeVisits) setHomeVisits(d.homeVisits);
        if (d.ieps) setIeps(d.ieps);
        if (d.advisorSummaries) setAdvisorSummaries(d.advisorSummaries);
      }

      if (res2.success && res2.data) {
        const ext = res2.data;
        if (ext.mous) setMous(ext.mous);
        if (ext.skillExams) setSkillExams(ext.skillExams);
        if (ext.incubators) setIncubators(ext.incubators);
        if (ext.sarabanDocs) setSarabanDocs(ext.sarabanDocs);
        if (ext.hrisPersonnel) setPersonnel(ext.hrisPersonnel);
        if (ext.assetItems) setAssets(ext.assetItems);
        if (ext.procurements) setProcurements(ext.procurements);
        if (ext.facilityBookings) setFacilityBookings(ext.facilityBookings);
      }

      if (resShared?.success && resShared?.data) {
        setSharedOverview(resShared.data);
      }
    } catch (err) {
      console.error('Failed to fetch operations data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAllData();
  }, [fetchAllData]);

  const handleSyncAllSharedAcademic = async () => {
    setIsSyncingAllShared(true);
    try {
      const res = await fetch('/api/shared-academic/sync-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      const json = await res.json();
      await fetchAllData();
      onRefreshParent();
      if (json.success) {
        onShowToast(json.message);
      } else {
        onShowToast(json.error || 'ซิงค์ฐานข้อมูลกลางไม่สำเร็จ', 'error');
      }
    } catch {
      onShowToast('เกิดข้อผิดพลาดขณะซิงค์ฐานข้อมูลกลางร่วมกันทุกโมดูล', 'error');
    } finally {
      setIsSyncingAllShared(false);
    }
  };

  const allSubTabs = [
    {
      id: 'std02_sync_mod',
      deptId: 'dept-acad',
      label: 'เชื่อมต่อระบบ ศธ.02 (STD02 Sync & Validator)',
      badge: 'MOD-ACAD-08',
      dept: 'แอดมินหลัก & วิชาการ',
      icon: Link2,
      highlight: true
    },
    {
      id: 'student_registry_mod',
      deptId: 'dept-acad',
      label: 'ทะเบียนนักเรียน & สาขาวิชา ศธ.02',
      badge: 'MOD-ACAD-03',
      dept: 'แอดมินหลัก & วิชาการ',
      icon: Users,
      highlight: true
    },
    {
      id: 'edusmart_mod',
      deptId: 'dept-acad',
      label: 'TRCT EduSmart (ควบคุมการเรียนการสอน 10 สาขา)',
      badge: 'MOD-ACAD-09',
      dept: 'แอดมินหลัก & วิชาการ',
      icon: Activity,
      highlight: true
    },
    {
      id: 'prompt11',
      deptId: 'dept-acad',
      label: 'หลักสูตร 10 สาขา & นิเทศการสอน',
      badge: 'MOD-ACAD-01',
      dept: 'วิชาการ',
      icon: GraduationCap
    },
    {
      id: 'prompt12',
      deptId: 'dept-acad',
      label: 'ทะเบียน & e-Grading (ศธ.02)',
      badge: 'MOD-ACAD-02',
      dept: 'วิชาการ',
      icon: FileSpreadsheet
    },
    {
      id: 'prompt13',
      deptId: 'dept-acad',
      label: 'ประกันคุณภาพ & ฝึกงานทวิภาคี',
      badge: 'MOD-ACAD-04',
      dept: 'วิชาการ',
      icon: Award
    },
    {
      id: 'prompt18',
      deptId: 'ALL_MANAGEMENT',
      label: 'คำสั่งแต่งตั้ง/มอบหมาย (.docx)',
      badge: 'Prompt 18',
      dept: 'ซิงค์จากระบบ',
      icon: FileText
    },
    {
      id: 'prompt16',
      deptId: 'dept-strategy',
      label: 'MOU & ศูนย์บ่มเพาะ',
      badge: 'Prompt 16',
      dept: 'กลยุทธ์และความร่วมมือ',
      icon: Handshake
    },
    {
      id: 'prompt17',
      deptId: 'dept-resource',
      label: 'Back-Office & สารบรรณ',
      badge: 'Prompt 17',
      dept: 'บริหารทรัพยากร',
      icon: Boxes
    },
    {
      id: 'prompt9',
      deptId: 'dept-plan',
      label: 'โครงการ & แผนงาน M&E',
      badge: 'Prompt 9',
      dept: 'แผนงานและงบประมาณ',
      icon: Target
    },
    {
      id: 'prompt10',
      deptId: 'dept-plan',
      label: 'งบประมาณ & LPA',
      badge: 'Prompt 10',
      dept: 'แผนงานและงบประมาณ',
      icon: DollarSign
    },
    {
      id: 'prompt14',
      deptId: 'dept-student',
      label: 'กิจกรรม & วินัย ศธ.2538',
      badge: 'Prompt 14',
      dept: 'พัฒนานักเรียนฯ',
      icon: Users
    },
    {
      id: 'prompt15',
      deptId: 'dept-student',
      label: 'แนะแนว & เยี่ยมบ้าน GPS',
      badge: 'Prompt 15',
      dept: 'พัฒนานักเรียนฯ',
      icon: Heart
    }
  ];

  const isExecutiveOrSuper = ['SUPER_ADMIN', 'DEPUTY_ADMIN'].includes(currentUser.role_code);
  const isAcademicOrAdmin =
    isExecutiveOrSuper || currentUser.department_id === 'dept-acad';

  const subTabs = useMemo(
    () =>
      allSubTabs.filter((tab) => {
        if (isExecutiveOrSuper) return true;
        if (!currentUser.department_id) {
          return tab.deptId !== 'ALL_MANAGEMENT' || currentUser.role_code === 'DEPARTMENT_ADMIN';
        }
        if (tab.deptId === currentUser.department_id) return true;
        if (tab.deptId === 'ALL_MANAGEMENT' && currentUser.role_code === 'DEPARTMENT_ADMIN') return true;
        return false;
      }),
    [isExecutiveOrSuper, currentUser.department_id, currentUser.role_code]
  );

  useEffect(() => {
    if (subTabs.length > 0 && !subTabs.some((t) => t.id === activeSubTab)) {
      setActiveSubTab(subTabs[0].id);
    }
  }, [subTabs, activeSubTab]);

  // Aggregated Key Metrics
  const totalStudentsInBranches =
    sharedOverview?.students_count ||
    admissions.length ||
    curriculumPrograms.reduce((acc, p) => acc + p.active_students_count, 0) ||
    10;
  const totalEncumberedAmount = budgetEncumbrances.reduce((acc, b) => acc + b.encumbered_amount, 0);
  const activeMousCount = mous.filter((m) => m.status === 'ACTIVE' || m.status === 'EXPIRING_SOON').length || 3;

  const sharedAcademicModuleCards = [
    {
      id: 'std02_sync_mod',
      code: 'MOD-ACAD-08',
      title: 'เชื่อมต่อระบบ ศธ.02 (STD02 Sync & Validator)',
      desc: 'ดึงข้อมูล (Pull) • ส่งข้อมูล (Push) • Smart Validator 13 หลัก/รหัสไม่ซ้ำ/10 สาขา สอศ. • นำเข้า/ส่งออก CSV',
      statLabel: `${sharedOverview?.students_count ?? admissions.length} รายชื่อพร้อมซิงค์`,
      color: 'from-[#0F2C59] to-[#8B1E1E]',
      icon: Link2
    },
    {
      id: 'student_registry_mod',
      code: 'MOD-ACAD-03',
      title: 'ทะเบียนนักเรียนและสาขาวิชา ศธ.02',
      desc: 'ฐานข้อมูลกลางนักเรียน ปวช./ปวส. 10 สาขาวิชา สอศ. • ประวัติ กยศ. • ใบเสร็จค่าเทอม',
      statLabel: `${sharedOverview?.students_count ?? admissions.length} คน • ${sharedOverview?.majors_count ?? 10} สาขา`,
      color: 'from-indigo-700 to-sky-700',
      icon: Users
    },
    {
      id: 'prompt12',
      code: 'MOD-ACAD-02',
      title: 'งานทะเบียน & วัดผล e-Grading (ศธ.02)',
      desc: 'บันทึกคะแนนกลางภาค/ปลายภาค/ปฏิบัติ • ตัดเกรดอัตโนมัติ (มส. < 80%) • ซิงค์ GPA สู่ทะเบียนกลาง',
      statLabel: `${sharedOverview?.grade_records_count ?? gradeRecords.length} รายการเกรด`,
      color: 'from-emerald-700 to-teal-700',
      icon: FileSpreadsheet
    },
    {
      id: 'prompt11',
      code: 'MOD-ACAD-01',
      title: 'บริหารหลักสูตร 10 สาขา & ตารางสอน',
      desc: 'โครงสร้างหลักสูตรฐานสมรรถนะ 10 สาขา สอศ. • ตารางสอนครู • แจ้งสอนแทน • นิเทศการสอน',
      statLabel: `${sharedOverview?.curriculums_count ?? curriculumPrograms.length} หลักสูตร • ${sharedOverview?.schedule_slots_count ?? scheduleSlots.length} คาบสอน`,
      color: 'from-amber-600 to-orange-700',
      icon: GraduationCap
    },
    {
      id: 'edusmart_mod',
      code: 'MOD-ACAD-09',
      title: 'TRCT EduSmart (ควบคุมการเรียนการสอน 10 สาขา)',
      desc: 'บอร์ดติดตามการสอนสด 10 สาขา • แผนการสอน 3 ตอน • เช็คอิน 2 สเต็ป GPS • Face Liveness 4 ท่าทาง',
      statLabel: `${sharedOverview?.edusmart_checkins_count ?? 4} คาบสอนสด • 10 สาขาวิชา`,
      color: 'from-[#8B1E1E] to-[#0F2C59]',
      icon: Activity
    },
    {
      id: 'prompt13',
      code: 'MOD-ACAD-04',
      title: 'ประกันคุณภาพ (SAR) & อาชีวศึกษาทวิภาคี',
      desc: 'ตัวบ่งชี้คุณภาพสถานศึกษา • ทะเบียนสถานประกอบการฝึกงาน EEC • สมุดบันทึกการฝึกงาน',
      statLabel: `${sarIndicators.length} ตัวบ่งชี้ • ${internshipCompanies.length} สถานประกอบการ`,
      color: 'from-purple-700 to-indigo-800',
      icon: Award
    }
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner & Quick KPI Ribbon */}
      <div className="bg-gradient-to-br from-white via-sky-50/70 to-indigo-50/50 border border-slate-200 rounded-3xl p-6 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-sky-200/20 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2 mb-1.5 flex-wrap">
              <span className="px-3 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 text-xs font-bold uppercase tracking-wider">
                ระบบงานกลุ่มงาน & โมดูลบูรณาการ
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1">
                <Database className="w-3.5 h-3.5" />
                <span>ใช้ฐานข้อมูลกลางร่วมกันทั้งหมด (Unified PostgreSQL)</span>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2.5">
              <Briefcase className="w-6 h-6 text-indigo-600" />
              <span>ศูนย์รวมโมดูลปฏิบัติการ สำหรับแอดมินหลัก & กลุ่มงานวิชาการ</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-3xl leading-relaxed">
              เชื่อมต่อและเลือกใช้โมดูลงานวิชาการ ทะเบียนนักเรียน ศธ.02 ระบบตรวจสอบและซิงค์ข้อมูลอัตโนมัติ (STD02 Sync) ระบบวัดผล e-Grading และระบบควบคุมการเรียนการสอน TRCT EduSmart โดยใช้ฐานข้อมูลชุดเดียวกันทั้งหมด
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap self-start lg:self-center">
            <button
              type="button"
              disabled={isSyncingAllShared}
              onClick={handleSyncAllSharedAcademic}
              className="px-4 py-2 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-extrabold flex items-center gap-2 transition cursor-pointer shadow-xs disabled:opacity-50"
            >
              <Layers className={`w-3.5 h-3.5 text-amber-300 ${isSyncingAllShared ? 'animate-spin' : ''}`} />
              <span>
                {isSyncingAllShared
                  ? 'กำลังซิงค์ข้อมูลทุกโมดูล...'
                  : 'ซิงค์ฐานข้อมูลกลางร่วมกันทุกโมดูล'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                fetchAllData();
                onRefreshParent();
                onShowToast('อัปเดตข้อมูลสถิติโมดูลปฏิบัติการล่าสุดแล้ว');
              }}
              className="px-4 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold flex items-center gap-2 transition cursor-pointer shadow-xs"
            >
              <RefreshCw className="w-3.5 h-3.5 text-indigo-600" />
              <span>รีเฟรชข้อมูล</span>
            </button>
          </div>
        </div>

        {/* KPI Counter Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3 mt-6 pt-5 border-t border-slate-200/80 relative z-10">
          <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
            <span className="text-[11px] text-slate-500 block font-semibold">ฐานข้อมูลนักศึกษากลาง (10 สาขา สอศ.)</span>
            <span className="text-base sm:text-lg font-bold font-mono text-slate-900 mt-0.5 block">
              {totalStudentsInBranches.toLocaleString()} คน
            </span>
            <span className="text-[11px] text-emerald-600 font-semibold">ซิงค์ร่วม ศธ.02 • ทะเบียน • EduSmart</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
            <span className="text-[11px] text-slate-500 block font-semibold">รายการวัดผล e-Grading & ศธ.02</span>
            <span className="text-base sm:text-lg font-bold font-mono text-indigo-700 mt-0.5 block">
              {sharedOverview?.grade_records_count ?? gradeRecords.length} รายการ
            </span>
            <span className="text-[11px] text-slate-500">เชื่อมโยง GPA & เวลาเรียนอัตโนมัติ</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
            <span className="text-[11px] text-slate-500 block font-semibold">งบผูกพันกันเงินไว้</span>
            <span className="text-base sm:text-lg font-bold font-mono text-amber-600 mt-0.5 block">
              ฿{(totalEncumberedAmount / 1000000).toFixed(2)}M
            </span>
            <span className="text-[11px] text-slate-500">ระบบ Encumbrance</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
            <span className="text-[11px] text-slate-500 block font-semibold">สัญญาความร่วมมือ MOU</span>
            <span className="text-base sm:text-lg font-bold font-mono text-purple-600 mt-0.5 block">
              {activeMousCount} ฉบับ
            </span>
            <span className="text-[11px] text-slate-500">มาบตาพุด & EEC</span>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-3 col-span-2 sm:col-span-1 shadow-xs">
            <span className="text-[11px] text-slate-500 block font-semibold">หนังสือสารบรรณ & คำสั่ง</span>
            <span className="text-base sm:text-lg font-bold font-mono text-sky-600 mt-0.5 block">
              {sarabanDocs.length} ฉบับ • .docx
            </span>
            <span className="text-[11px] text-indigo-600 font-semibold">ซิงค์สดผังโครงสร้างองค์กร</span>
          </div>
        </div>
      </div>

      {/* Shared Academic & Admin Module Launcher Hub (Visible for Super Admin & Academic Affairs) */}
      {isAcademicOrAdmin && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#8B1E1E]" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  โมดูลงานสำหรับแอดมินหลักและกลุ่มงานวิชาการ (คลิกเลือกใช้โมดูล • ข้อมูลเชื่อมโยงกันทั้งหมด)
                </h3>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                เลือกโมดูลที่ต้องการใช้งานด้านล่าง ข้อมูลนักศึกษา สาขาวิชา ตารางสอน และผลการเรียนจะอัปเดตถึงกันโดยอัตโนมัติ
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold self-start sm:self-center">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Shared Academic Data Pool Active</span>
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {sharedAcademicModuleCards.map((card) => {
              const CardIcon = card.icon;
              const isSelected = activeSubTab === card.id;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => setActiveSubTab(card.id)}
                  className={`text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                    isSelected
                      ? 'bg-gradient-to-br from-slate-900 to-[#0F2C59] text-white border-[#0F2C59] shadow-md'
                      : 'bg-slate-50/70 hover:bg-white text-slate-800 border-slate-200 hover:border-indigo-300 hover:shadow-xs'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${
                          isSelected
                            ? 'bg-amber-400 text-[#0F2C59]'
                            : 'bg-indigo-100 text-indigo-800'
                        }`}
                      >
                        {card.code}
                      </span>
                      <span
                        className={`text-[11px] font-bold font-mono ${
                          isSelected ? 'text-emerald-300' : 'text-emerald-700'
                        }`}
                      >
                        {card.statLabel}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 pt-0.5">
                      <div
                        className={`w-8 h-8 rounded-xl bg-gradient-to-br ${card.color} text-white flex items-center justify-center shrink-0`}
                      >
                        <CardIcon className="w-4 h-4" />
                      </div>
                      <div className="text-xs sm:text-sm font-extrabold leading-snug">
                        {card.title}
                      </div>
                    </div>
                    <p
                      className={`text-[11px] leading-relaxed ${
                        isSelected ? 'text-slate-200' : 'text-slate-500'
                      }`}
                    >
                      {card.desc}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-200/30 text-[11px] font-extrabold">
                    <span className={isSelected ? 'text-amber-300' : 'text-[#0F2C59]'}>
                      {isSelected ? '● กำลังเปิดใช้งานโมดูลนี้' : 'คลิกเพื่อเลือกใช้โมดูลนี้ →'}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] ${
                        isSelected
                          ? 'bg-white/15 text-white'
                          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}
                    >
                      Shared DB
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Horizontal Sub-Tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 shadow-xs">
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {subTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveSubTab(tab.id)}
                className={`flex-shrink-0 px-4 py-2.5 rounded-xl font-semibold text-xs flex items-center gap-2 transition-all cursor-pointer ${
                  isActive
                    ? tab.highlight
                      ? 'bg-gradient-to-r from-[#0F2C59] to-[#8B1E1E] text-white shadow-sm border border-[#0F2C59]'
                      : 'bg-indigo-600 text-white shadow-sm border border-indigo-600'
                    : 'bg-slate-50 hover:bg-sky-50 text-slate-700 hover:text-sky-700 border border-slate-200'
                }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : tab.highlight ? 'text-[#8B1E1E]' : 'text-slate-500'}`} />
                <div className="text-left">
                  <div className="leading-tight flex items-center gap-1.5">
                    <span>{tab.label}</span>
                  </div>
                  <div className={`text-[10px] ${isActive ? 'text-amber-200' : 'text-slate-500'}`}>
                    {tab.badge} • {tab.dept}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Active Sub-Tab View */}
      {loading ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-600 shadow-xs">
          <div className="w-8 h-8 border-3 border-sky-200 border-t-sky-600 rounded-full animate-spin mx-auto mb-3" />
          <div className="text-xs font-medium">กำลังโหลดข้อมูลระบบปฏิบัติการและฐานข้อมูลกลาง...</div>
        </div>
      ) : (
        <>
          {activeSubTab === 'std02_sync_mod' && (
            <Std02WebhookSyncView
              currentUser={currentUser as EnrichedAuthUser}
              onShowToast={onShowToast}
              onSharedDataChanged={() => {
                fetchAllData();
                onRefreshParent();
              }}
              onSwitchAcademicModule={(targetSubTab) => setActiveSubTab(targetSubTab)}
            />
          )}

          {activeSubTab === 'student_registry_mod' && (
            <StudentRegistryView
              onShowToast={(msg, type) => {
                onShowToast(msg, type);
                fetchAllData();
              }}
            />
          )}

          {activeSubTab === 'edusmart_mod' && (
            <TrctEduSmartView
              currentUser={currentUser as EnrichedAuthUser}
              onNavigateTab={(tab) => {
                if (tab === 'std02_sync') setActiveSubTab('std02_sync_mod');
                else if (tab === 'student_registry') setActiveSubTab('student_registry_mod');
                else if (onNavigateTab) onNavigateTab(tab);
              }}
              onShowToast={(msg, type) => {
                onShowToast(msg, type);
                fetchAllData();
              }}
            />
          )}

          {activeSubTab === 'prompt18' && (
            <Prompt18OfficialOrderGeneratorView
              currentUser={currentUser}
              departments={departments}
              modules={modules}
              onShowToast={onShowToast}
              onNavigateToCanvas={onNavigateToCanvas}
            />
          )}

          {activeSubTab === 'prompt16' && (
            <Prompt16StrategyMouView
              mous={mous}
              exams={skillExams}
              incubators={incubators}
              currentUser={currentUser}
              onRefresh={fetchAllData}
              onShowToast={onShowToast}
            />
          )}

          {activeSubTab === 'prompt17' && (
            <Prompt17ResourceBackOfficeView
              sarabanDocs={sarabanDocs}
              personnel={personnel}
              assets={assets}
              procurements={procurements}
              bookings={facilityBookings}
              currentUser={currentUser}
              onRefresh={fetchAllData}
              onShowToast={onShowToast}
            />
          )}

          {activeSubTab === 'prompt9' && (
            <Prompt9ProjectsView
              plans={strategicPlans}
              projects={projectProposals}
              currentUser={currentUser}
              onRefresh={fetchAllData}
              onShowToast={onShowToast}
            />
          )}

          {activeSubTab === 'prompt10' && (
            <Prompt10BudgetLpaView
              budgets={budgetEncumbrances}
              surveys={materialSurveys}
              pkDocs={internalControlDocs}
              currentUser={currentUser}
              onRefresh={fetchAllData}
              onShowToast={onShowToast}
            />
          )}

          {activeSubTab === 'prompt11' && (
            <Prompt11AcademicView
              programs={curriculumPrograms}
              slots={scheduleSlots}
              supervisions={supervisions}
              libraryItems={libraryItems}
              currentUser={currentUser}
              onRefresh={fetchAllData}
              onShowToast={onShowToast}
            />
          )}

          {activeSubTab === 'prompt12' && (
            <Prompt12RegistrarView
              admissions={admissions}
              grades={gradeRecords}
              requests={oneStopRequests}
              currentUser={currentUser}
              onRefresh={fetchAllData}
              onShowToast={onShowToast}
            />
          )}

          {activeSubTab === 'prompt13' && (
            <Prompt13QualityInternshipView
              indicators={sarIndicators}
              companies={internshipCompanies}
              logbooks={internshipLogbooks}
              currentUser={currentUser}
              onRefresh={fetchAllData}
              onShowToast={onShowToast}
            />
          )}

          {activeSubTab === 'prompt14' && (
            <Prompt14StudentAffairsView
              flagRecords={flagAssemblyRecords}
              disciplineRecords={disciplineRecords}
              claims={welfareClaims}
              currentUser={currentUser}
              onRefresh={fetchAllData}
              onShowToast={onShowToast}
            />
          )}

          {activeSubTab === 'prompt15' && (
            <Prompt15GuidanceAdvisorView
              visits={homeVisits}
              ieps={ieps}
              advisorSummaries={advisorSummaries}
              currentUser={currentUser}
              onRefresh={fetchAllData}
              onShowToast={onShowToast}
            />
          )}
        </>
      )}
    </div>
  );
};
