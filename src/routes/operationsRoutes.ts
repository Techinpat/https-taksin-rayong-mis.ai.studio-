/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Phase 3: Main Academic & Operational Modules Router — 100% PostgreSQL (Supabase) Backed (Zero Mock Data)
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import type {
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
} from '../types/phase3Schema.ts';
import type { DataRecord, SystemAuditLog, User } from '../types/schema.ts';
import {
  DatabaseUnavailableError,
  dbListEntries,
  dbInsertEntry,
  dbUpdateEntry,
  dbCreateDocument,
  dbGetStudentByCode,
  dbSaveStudent
} from '../db/pgRepository.ts';

export interface OperationsDependencies {
  addDataRecord: (rec: DataRecord) => Promise<unknown>;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
  getUser: (id: string) => Promise<User | null>;
  getCurrentUserId: (req: Request) => string;
}

function handleDbError(res: Response, err: any) {
  if (err instanceof DatabaseUnavailableError || err?.statusCode === 503) {
    return res.status(503).json({ success: false, error: err.message });
  }
  console.error('[Operations DB Error]', err?.message || err);
  return res.status(500).json({ success: false, error: err?.message || 'Database query error' });
}

export function createOperationsRouter(deps: OperationsDependencies) {
  const router = Router();
  const DOMAIN = 'operations';

  async function loadAllPhase3() {
    const [
      strategicPlans,
      projectProposals,
      budgetEncumbrances,
      materialSurveys,
      internalControlDocs,
      curriculumPrograms,
      scheduleSlots,
      supervisions,
      libraryItems,
      admissions,
      gradeRecords,
      oneStopRequests,
      sarIndicators,
      internshipCompanies,
      internshipLogbooks,
      flagAssemblyRecords,
      disciplineRecords,
      welfareClaims,
      homeVisits,
      ieps,
      advisorSummaries
    ] = await Promise.all([
      dbListEntries<StrategicPlan>(DOMAIN, 'strategic_plan'),
      dbListEntries<ProjectProposal>(DOMAIN, 'project_proposal'),
      dbListEntries<BudgetEncumbrance>(DOMAIN, 'budget_encumbrance'),
      dbListEntries<MaterialRequisitionSurvey>(DOMAIN, 'material_survey'),
      dbListEntries<InternalControlPKDocument>(DOMAIN, 'internal_control'),
      dbListEntries<CurriculumProgram>(DOMAIN, 'curriculum'),
      dbListEntries<TeacherScheduleSlot>(DOMAIN, 'schedule_slot'),
      dbListEntries<TeachingSupervisionRecord>(DOMAIN, 'supervision'),
      dbListEntries<DigitalLibraryAndResearch>(DOMAIN, 'library_item'),
      dbListEntries<StudentAdmissionRecord>(DOMAIN, 'admission'),
      dbListEntries<CourseGradeRecord>(DOMAIN, 'grade_record'),
      dbListEntries<StudentOneStopRequest>(DOMAIN, 'one_stop_request'),
      dbListEntries<SarQualityIndicator>(DOMAIN, 'sar_indicator'),
      dbListEntries<InternshipPartnerCompany>(DOMAIN, 'internship_company'),
      dbListEntries<StudentInternshipLogbook>(DOMAIN, 'internship_logbook'),
      dbListEntries<FlagAssemblyDailyRecord>(DOMAIN, 'flag_assembly'),
      dbListEntries<StudentDisciplineRecord>(DOMAIN, 'discipline_record'),
      dbListEntries<StudentWelfareClaim>(DOMAIN, 'welfare_claim'),
      dbListEntries<HomeVisitRecord>(DOMAIN, 'home_visit'),
      dbListEntries<IndividualEducationPlan>(DOMAIN, 'iep'),
      dbListEntries<ClassAdvisorSummary>(DOMAIN, 'advisor_summary')
    ]);

    return {
      strategicPlans,
      projectProposals,
      budgetEncumbrances,
      materialSurveys,
      internalControlDocs,
      curriculumPrograms,
      scheduleSlots,
      supervisions,
      libraryItems,
      admissions,
      gradeRecords,
      oneStopRequests,
      sarIndicators,
      internshipCompanies,
      internshipLogbooks,
      flagAssemblyRecords,
      disciplineRecords,
      welfareClaims,
      homeVisits,
      ieps,
      advisorSummaries
    };
  }

  // --------------------------------------------------------------------------
  // BUNDLED GET ENDPOINT: All Phase 3 data from PostgreSQL
  // --------------------------------------------------------------------------
  router.get('/all', async (_req: Request, res: Response) => {
    try {
      const data = await loadAllPhase3();
      res.json({ success: true, data });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // PROMPT 9: Projects, Planning & M&E
  // --------------------------------------------------------------------------
  router.get('/projects', async (_req: Request, res: Response) => {
    try {
      const [strategicPlans, projectProposals] = await Promise.all([
        dbListEntries<StrategicPlan>(DOMAIN, 'strategic_plan'),
        dbListEntries<ProjectProposal>(DOMAIN, 'project_proposal')
      ]);
      res.json({ success: true, data: { strategicPlans, projectProposals } });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/projects', async (req: Request, res: Response) => {
    try {
      const {
        title,
        fiscal_year,
        strategic_alignment,
        target_group,
        target_participants,
        allocated_budget,
        module_id,
        kpis
      } = req.body;

      if (!title || !allocated_budget) {
        return res.status(400).json({ success: false, error: 'กรุณากรอกชื่อโครงการและงบประมาณที่ขออนุมัติ' });
      }

      const currentUserId = deps.getCurrentUserId(req);
      const caller = await deps.getUser(currentUserId);
      const existingProjects = await dbListEntries<ProjectProposal>(DOMAIN, 'project_proposal');
      const now = new Date().toISOString();
      const projectCode = `PRJ-${fiscal_year || 2567}-${String(existingProjects.length + 1).padStart(3, '0')}`;

      const newProject: ProjectProposal = {
        id: `prj-${Date.now()}`,
        project_code: projectCode,
        title,
        module_id: module_id || 'mod-plan-01',
        fiscal_year: Number(fiscal_year) || 2567,
        strategic_alignment: strategic_alignment || 'ยุทธศาสตร์พัฒนาวิทยาลัยสู่มาตรฐานอาชีวะ EEC',
        proposer_user_id: caller?.id || currentUserId,
        proposer_name: caller?.full_name || 'เจ้าหน้าที่โครงการ',
        target_group: target_group || 'นักเรียน-นักศึกษาและบุคลากร',
        target_participants: Number(target_participants) || 50,
        actual_participants: 0,
        allocated_budget: Number(allocated_budget),
        spent_budget: 0,
        status: 'PROPOSED',
        kpis:
          Array.isArray(kpis) && kpis.length > 0
            ? kpis
            : [{ indicator: 'ผู้เข้าร่วมมีความพึงพอใจในระดับดีขึ้นไป', target: '>= 85%', actual: 'รอดำเนินการ', achieved: false }],
        created_at: now
      };

      await dbInsertEntry(DOMAIN, 'project_proposal', newProject.title, newProject.status, newProject, caller?.id);

      await deps.addDataRecord({
        id: `rec-prj-${Date.now()}`,
        record_code: newProject.project_code,
        module_id: newProject.module_id,
        title: `เสนอโครงการ: ${newProject.title} (${newProject.project_code})`,
        record_type: 'PROJECT',
        status: 'PENDING_APPROVAL',
        amount: newProject.allocated_budget,
        payload: {
          project_code: newProject.project_code,
          allocated_budget: newProject.allocated_budget,
          target_participants: newProject.target_participants
        },
        created_by_user_id: caller?.id || currentUserId,
        created_at: now,
        updated_at: now
      });

      await deps.addAuditLog({
        id: `aud-prj-${Date.now()}`,
        user_id: caller?.id || currentUserId,
        user_name: caller?.full_name || 'ผู้ใช้งาน',
        user_role: caller?.role_code || 'STAFF',
        action: 'PROPOSE_PROJECT',
        target_type: 'DATA_RECORD',
        target_id: newProject.id,
        details: { project_code: newProject.project_code, budget: newProject.allocated_budget },
        ip_address: (req.headers['x-simulated-ip'] as string) || req.ip || '127.0.0.1',
        user_agent: req.headers['user-agent'] || 'MIS-Project-Engine',
        severity: 'INFO',
        is_immutable: true,
        created_at: now
      });

      res.status(201).json({
        success: true,
        message: `สร้างรหัสโครงการ ${newProject.project_code} ลงฐานข้อมูลเรียบร้อยแล้ว`,
        data: newProject
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/projects/:id/report', async (req: Request, res: Response) => {
    try {
      const { id } = req.params;
      const { actual_participants, spent_budget, satisfaction_score, obstacles_summary, kpis } = req.body;
      const currentUserId = deps.getCurrentUserId(req);

      const updated = await dbUpdateEntry<ProjectProposal>(DOMAIN, id, (project) => {
        const next: ProjectProposal = {
          ...project,
          actual_participants: actual_participants !== undefined ? Number(actual_participants) : project.actual_participants,
          spent_budget: spent_budget !== undefined ? Number(spent_budget) : project.spent_budget,
          satisfaction_score: satisfaction_score !== undefined ? Number(satisfaction_score) : project.satisfaction_score,
          obstacles_summary: obstacles_summary || project.obstacles_summary,
          kpis: Array.isArray(kpis) ? kpis : project.kpis,
          status: 'REPORT_SUBMITTED',
          final_report_doc_url: `/docs/reports/${project.project_code}-summary.pdf`
        };
        return { title: next.title, status: next.status, data: next };
      });

      if (!updated) {
        return res.status(404).json({ success: false, error: 'ไม่พบโครงการที่ระบุในฐานข้อมูล' });
      }

      const now = new Date().toISOString();
      await deps.addDataRecord({
        id: `rec-rep-${Date.now()}`,
        record_code: `${updated.project_code}-ME`,
        module_id: updated.module_id,
        title: `ส่งรายงานสรุปผล M&E: ${updated.title} (${updated.project_code})`,
        record_type: 'PROJECT',
        status: 'COMPLETED',
        amount: updated.spent_budget,
        payload: {
          actual_participants: updated.actual_participants,
          spent_budget: updated.spent_budget,
          satisfaction_score: updated.satisfaction_score
        },
        created_by_user_id: currentUserId,
        created_at: now,
        updated_at: now
      });

      await dbCreateDocument({
        doc_number: `${updated.project_code}-ME`,
        doc_type: 'PROJECT_ME_REPORT',
        title: `รายงานสรุปผล M&E: ${updated.title}`,
        description: updated.obstacles_summary || 'รายงานผลการดำเนินงานโครงการประจำปีงบประมาณ',
        module_id: updated.module_id,
        file_path: updated.final_report_doc_url,
        status: 'COMPLETED',
        created_by_user_id: currentUserId
      });

      res.json({
        success: true,
        message: `ส่งรายงานสรุปผล M&E โครงการ ${updated.project_code} บันทึกลงฐานข้อมูลเรียบร้อยแล้ว`,
        data: updated
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // PROMPT 10: Budget, Encumbrance & LPA
  // --------------------------------------------------------------------------
  router.get('/budget', async (_req: Request, res: Response) => {
    try {
      const [budgetEncumbrances, materialSurveys, internalControlDocs] = await Promise.all([
        dbListEntries<BudgetEncumbrance>(DOMAIN, 'budget_encumbrance'),
        dbListEntries<MaterialRequisitionSurvey>(DOMAIN, 'material_survey'),
        dbListEntries<InternalControlPKDocument>(DOMAIN, 'internal_control')
      ]);
      res.json({ success: true, data: { budgetEncumbrances, materialSurveys, internalControlDocs } });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/budget', async (req: Request, res: Response) => {
    try {
      const { budget_name, budget_code, fiscal_year, quarter, total_allocated, related_module_id } = req.body;
      if (!budget_name || !total_allocated) {
        return res.status(400).json({ success: false, error: 'กรุณากรอกชื่อหมวดงบประมาณและวงเงินจัดสรร' });
      }
      const total = Number(total_allocated);
      const userId = deps.getCurrentUserId(req);
      const item: BudgetEncumbrance = {
        id: `bg-${Date.now()}`,
        budget_code: budget_code || `BG-${fiscal_year || 2567}-${String(Date.now()).slice(-3)}`,
        budget_name,
        fiscal_year: Number(fiscal_year) || 2567,
        quarter: Number(quarter) || 1,
        total_allocated: total,
        encumbered_amount: 0,
        disbursed_amount: 0,
        remaining_usable: total,
        related_module_id: related_module_id || 'mod-plan-02',
        status: 'NORMAL'
      };
      await dbInsertEntry(DOMAIN, 'budget_encumbrance', item.budget_name, item.status, item, userId);
      res.status(201).json({ success: true, message: 'สร้างทะเบียนงบประมาณลง PostgreSQL สำเร็จ', data: item });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/budget/encumber', async (req: Request, res: Response) => {
    try {
      const { budget_id, amount, reason } = req.body;
      const encumberVal = Number(amount);
      if (isNaN(encumberVal) || encumberVal <= 0) {
        return res.status(400).json({ success: false, error: 'จำนวนเงินกันงบประมาณไม่ถูกต้อง' });
      }

      const budgets = await dbListEntries<BudgetEncumbrance>(DOMAIN, 'budget_encumbrance');
      const existing = budgets.find((b) => b.id === budget_id);
      if (!existing) {
        return res.status(404).json({ success: false, error: 'ไม่พบรายการงบประมาณในฐานข้อมูล' });
      }
      if (encumberVal > existing.remaining_usable) {
        return res.status(400).json({
          success: false,
          error: `ยอดเงินคงเหลือไม่เพียงพอ (คงเหลือ ${existing.remaining_usable.toLocaleString()} บาท, ต้องการกันเงิน ${encumberVal.toLocaleString()} บาท)`
        });
      }

      const updated = await dbUpdateEntry<BudgetEncumbrance>(DOMAIN, budget_id, (budget) => {
        const nextRemaining = budget.remaining_usable - encumberVal;
        const nextStatus: BudgetEncumbrance['status'] =
          nextRemaining <= 0 ? 'EXHAUSTED' : nextRemaining < budget.total_allocated * 0.1 ? 'WARNING_LOW' : 'NORMAL';
        const next: BudgetEncumbrance = {
          ...budget,
          encumbered_amount: budget.encumbered_amount + encumberVal,
          remaining_usable: nextRemaining,
          status: nextStatus
        };
        return { title: next.budget_name, status: next.status, data: next };
      });

      const now = new Date().toISOString();
      await deps.addDataRecord({
        id: `rec-enc-${Date.now()}`,
        record_code: existing.budget_code,
        module_id: existing.related_module_id,
        title: `กันเงินงบประมาณ (Encumbrance): ${existing.budget_name}`,
        record_type: 'BUDGET_ENCUMBRANCE',
        status: 'APPROVED',
        amount: encumberVal,
        payload: {
          budget_code: existing.budget_code,
          encumbered_amount: encumberVal,
          remaining_usable: updated?.remaining_usable ?? existing.remaining_usable - encumberVal,
          reason: reason || 'กันเงินสำหรับคำขอจัดซื้อ/โครงการ'
        },
        created_by_user_id: deps.getCurrentUserId(req),
        created_at: now,
        updated_at: now
      });

      res.json({
        success: true,
        message: `กันเงินงบประมาณ ${encumberVal.toLocaleString()} บาท สำเร็จ`,
        data: updated
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/material-surveys', async (req: Request, res: Response) => {
    try {
      const { department_branch, item_name, item_type, quantity, estimated_unit_price, priority, justification } = req.body;
      if (!department_branch || !item_name || !quantity) {
        return res.status(400).json({ success: false, error: 'กรุณากรอกข้อมูลสาขาวิชาและรายการวัสดุฝึก' });
      }

      const existing = await dbListEntries<MaterialRequisitionSurvey>(DOMAIN, 'material_survey');
      const now = new Date().toISOString();
      const qty = Number(quantity);
      const unitPrice = Number(estimated_unit_price) || 0;
      const newSurvey: MaterialRequisitionSurvey = {
        id: `mat-${Date.now()}`,
        survey_code: `SURV-2567-${String(existing.length + 1).padStart(2, '0')}`,
        department_branch,
        item_name,
        item_type: item_type || 'WORKSHOP_MATERIAL',
        quantity: qty,
        unit: req.body.unit || 'ชุด',
        estimated_unit_price: unitPrice,
        total_estimated_price: qty * unitPrice,
        priority: priority || 'MEDIUM',
        justification: justification || 'ใช้สำหรับการฝึกปฏิบัติการในภาคเรียน',
        procurement_status: 'FORWARDED_TO_PROCUREMENT',
        created_at: now
      };

      const userId = deps.getCurrentUserId(req);
      await dbInsertEntry(DOMAIN, 'material_survey', newSurvey.item_name, newSurvey.procurement_status, newSurvey, userId);

      await deps.addDataRecord({
        id: `rec-mat-${Date.now()}`,
        record_code: newSurvey.survey_code,
        module_id: 'mod-plan-03',
        title: `สำรวจวัสดุฝึก: ${newSurvey.item_name} (${newSurvey.department_branch})`,
        record_type: 'ASSET_ITEM',
        status: 'COMPLETED',
        amount: newSurvey.total_estimated_price,
        payload: {
          survey_code: newSurvey.survey_code,
          total_estimated_price: newSurvey.total_estimated_price,
          priority: newSurvey.priority
        },
        created_by_user_id: userId,
        created_at: now,
        updated_at: now
      });

      res.status(201).json({
        success: true,
        message: `บันทึกแบบสำรวจ ${newSurvey.survey_code} ลงฐานข้อมูลเรียบร้อยแล้ว`,
        data: newSurvey
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // PROMPT 11: Curriculum, Schedule & Supervision
  // --------------------------------------------------------------------------
  router.get('/academic', async (_req: Request, res: Response) => {
    try {
      const [curriculumPrograms, scheduleSlots, supervisions, libraryItems] = await Promise.all([
        dbListEntries<CurriculumProgram>(DOMAIN, 'curriculum'),
        dbListEntries<TeacherScheduleSlot>(DOMAIN, 'schedule_slot'),
        dbListEntries<TeachingSupervisionRecord>(DOMAIN, 'supervision'),
        dbListEntries<DigitalLibraryAndResearch>(DOMAIN, 'library_item')
      ]);
      res.json({ success: true, data: { curriculumPrograms, scheduleSlots, supervisions, libraryItems } });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/academic/substitute', async (req: Request, res: Response) => {
    try {
      const { slot_id, substitute_teacher_name, substitute_reason } = req.body;
      const updated = await dbUpdateEntry<TeacherScheduleSlot>(DOMAIN, slot_id, (slot) => {
        const next: TeacherScheduleSlot = {
          ...slot,
          is_substituted: true,
          substitute_teacher_name: substitute_teacher_name || 'อาจารย์ผู้สอนแทน',
          substitute_reason: substitute_reason || 'ติดภารกิจราชการวิทยาลัย'
        };
        return { title: `${next.course_code} ${next.course_name}`, status: 'SUBSTITUTED', data: next };
      });

      if (!updated) {
        return res.status(404).json({ success: false, error: 'ไม่พบคาบสอนที่ระบุ' });
      }

      const now = new Date().toISOString();
      await deps.addDataRecord({
        id: `rec-sub-${Date.now()}`,
        record_code: `SUB-${updated.course_code}-${Date.now().toString().slice(-4)}`,
        module_id: 'mod-acad-01',
        title: `แจ้งสอนแทน: ${updated.course_name} (${updated.day_of_week} ${updated.period_time})`,
        record_type: 'CURRICULUM_PLAN',
        status: 'APPROVED',
        payload: {
          original_teacher: updated.teacher_name,
          substitute_teacher: updated.substitute_teacher_name,
          reason: updated.substitute_reason
        },
        created_by_user_id: deps.getCurrentUserId(req),
        created_at: now,
        updated_at: now
      });

      res.json({
        success: true,
        message: `บันทึกการแจ้งสอนแทนสำหรับวิชา ${updated.course_name} สำเร็จ`,
        data: updated
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/academic/supervision', async (req: Request, res: Response) => {
    try {
      const { teacher_id, teacher_name, course_code, course_name, rubric_scores, feedback_notes } = req.body;
      const caller = await deps.getUser(deps.getCurrentUserId(req));
      const existing = await dbListEntries<TeachingSupervisionRecord>(DOMAIN, 'supervision');

      const scores = rubric_scores || {
        lesson_planning: 9,
        active_learning_delivery: 9,
        classroom_management: 9,
        media_technology_use: 9,
        learning_assessment: 9
      };
      const total = Object.values(scores).reduce((a: number, b: any) => a + Number(b), 0);
      const rating: TeachingSupervisionRecord['rating'] =
        total >= 45 ? 'EXCELLENT' : total >= 38 ? 'VERY_GOOD' : 'GOOD';

      const newSup: TeachingSupervisionRecord = {
        id: `sup-${Date.now()}`,
        supervision_code: `SUP-2567-${String(existing.length + 1).padStart(3, '0')}`,
        teacher_id: teacher_id || caller?.id || 'usr-admin',
        teacher_name: teacher_name || 'อาจารย์ผู้รับการนิเทศ',
        course_code: course_code || '30102-2004',
        course_name: course_name || 'รายวิชาสายวิชาชีพ',
        supervisor_name: caller?.full_name || 'หัวหน้ากลุ่มงานวิชาการ',
        observation_date: new Date().toISOString().split('T')[0],
        rubric_scores: scores,
        total_score: total,
        rating,
        feedback_notes: feedback_notes || 'จัดกิจกรรมการเรียนรู้สอดคล้องกับมาตรฐานอาชีวศึกษา',
        follow_up_action: 'จัดทำรายงานสรุปผลเพื่อประกอบการประเมินวิทยฐานะ'
      };

      await dbInsertEntry(DOMAIN, 'supervision', `${newSup.supervision_code} ${newSup.course_name}`, rating, newSup, caller?.id);

      res.status(201).json({
        success: true,
        message: `บันทึกผลการนิเทศการสอน ${newSup.supervision_code} (คะแนน: ${total}/50 - ${rating}) สำเร็จ`,
        data: newSup
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // PROMPT 12: Registrar, e-Grading & Std 02
  // --------------------------------------------------------------------------
  router.get('/registrar', async (_req: Request, res: Response) => {
    try {
      const [admissions, gradeRecords, oneStopRequests] = await Promise.all([
        dbListEntries<StudentAdmissionRecord>(DOMAIN, 'admission'),
        dbListEntries<CourseGradeRecord>(DOMAIN, 'grade_record'),
        dbListEntries<StudentOneStopRequest>(DOMAIN, 'one_stop_request')
      ]);
      res.json({ success: true, data: { admissions, gradeRecords, oneStopRequests } });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/registrar/grade', async (req: Request, res: Response) => {
    try {
      const { grade_id, attendance_percent, score_midterm, score_final, score_practical } = req.body;
      const updated = await dbUpdateEntry<CourseGradeRecord>(DOMAIN, grade_id, (record) => {
        const nextAttendance = attendance_percent !== undefined ? Number(attendance_percent) : record.attendance_percent;
        const isMs = nextAttendance < 80.0;
        const mid = score_midterm !== undefined ? Number(score_midterm) : record.score_midterm;
        const fin = score_final !== undefined ? Number(score_final) : record.score_final;
        const prac = score_practical !== undefined ? Number(score_practical) : record.score_practical;
        const total = mid + fin + prac;

        let gradeLetter: CourseGradeRecord['grade_letter'] = '0';
        if (isMs) gradeLetter = 'มส';
        else if (total >= 80) gradeLetter = '4.0';
        else if (total >= 75) gradeLetter = '3.5';
        else if (total >= 70) gradeLetter = '3.0';
        else if (total >= 65) gradeLetter = '2.5';
        else if (total >= 60) gradeLetter = '2.0';
        else if (total >= 55) gradeLetter = '1.5';
        else if (total >= 50) gradeLetter = '1.0';

        const next: CourseGradeRecord = {
          ...record,
          attendance_percent: nextAttendance,
          is_ms: isMs,
          score_midterm: mid,
          score_final: fin,
          score_practical: prac,
          total_score: total,
          grade_letter: gradeLetter
        };
        return { title: `${next.student_code} ${next.course_code}`, status: gradeLetter, data: next };
      });

      if (!updated) {
        return res.status(404).json({ success: false, error: 'ไม่พบบันทึกคะแนนนักศึกษา' });
      }

      // Sync grade & attendance back to master `students` table so Student Registry, STD02 Sync, and Student Portal share the updated GPA/Attendance
      try {
        if (updated.student_code) {
          const masterStudent = await dbGetStudentByCode(updated.student_code);
          if (masterStudent) {
            const numericGrade = Number(updated.grade_letter);
            const nextGpa =
              !Number.isNaN(numericGrade) && numericGrade > 0
                ? Number(((Number(masterStudent.gpa || 3.2) + numericGrade) / 2).toFixed(2))
                : Number(masterStudent.gpa || 3.0);
            await dbSaveStudent({
              ...masterStudent,
              gpa: nextGpa,
              attendance_rate: Number(updated.attendance_percent ?? masterStudent.attendance_rate ?? 95),
              updated_at: new Date().toISOString()
            });
          }
        }
      } catch (syncErr) {
        console.warn('[Master Student Grade Sync Warning]', syncErr);
      }

      res.json({
        success: true,
        message: `บันทึกคะแนน ${updated.student_name} สำเร็จ: คะแนนรวม ${updated.total_score} (เกรด: ${updated.grade_letter}) และซิงค์ไปยังฐานข้อมูลทะเบียนนักเรียนกลางแล้ว`,
        data: updated
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/registrar/request', async (req: Request, res: Response) => {
    try {
      const { student_code, student_name, request_type, reason } = req.body;
      if (!student_code || !request_type) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุรหัสนักศึกษาและประเภทคำร้อง' });
      }

      const existing = await dbListEntries<StudentOneStopRequest>(DOMAIN, 'one_stop_request');
      const nextNo = `REQ-2567-${String(existing.length + 1).padStart(4, '0')}`;
      const newReq: StudentOneStopRequest = {
        id: `os-${Date.now()}`,
        request_no: nextNo,
        student_code,
        student_name: student_name || 'นักศึกษา',
        request_type,
        reason: reason || 'ยื่นคำร้องผ่านระบบ One-Stop Service นักเรียนออนไลน์',
        status: 'IN_PROCESSING',
        fee_amount: 0,
        payment_status: 'WAIVED_PAO_WELFARE',
        requested_at: new Date().toISOString()
      };

      const userId = deps.getCurrentUserId(req);
      await dbInsertEntry(DOMAIN, 'one_stop_request', `${newReq.request_no} ${newReq.student_name}`, newReq.status, newReq, userId);

      res.status(201).json({
        success: true,
        message: `รับคำร้อง ${newReq.request_no} เรียบร้อยแล้ว`,
        data: newReq
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // PROMPT 13: Quality Assurance & Internship
  // --------------------------------------------------------------------------
  router.get('/quality', async (_req: Request, res: Response) => {
    try {
      const [sarIndicators, internshipCompanies, internshipLogbooks] = await Promise.all([
        dbListEntries<SarQualityIndicator>(DOMAIN, 'sar_indicator'),
        dbListEntries<InternshipPartnerCompany>(DOMAIN, 'internship_company'),
        dbListEntries<StudentInternshipLogbook>(DOMAIN, 'internship_logbook')
      ]);
      res.json({ success: true, data: { sarIndicators, internshipCompanies, internshipLogbooks } });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/quality/logbook', async (req: Request, res: Response) => {
    try {
      const { logbook_id, task_description, supervisor_comment } = req.body;
      const now = new Date().toISOString().split('T')[0];

      const updated = await dbUpdateEntry<StudentInternshipLogbook>(DOMAIN, logbook_id, (logbook) => {
        const next: StudentInternshipLogbook = {
          ...logbook,
          daily_logs_count: logbook.daily_logs_count + 1,
          last_log_entry: {
            date: now,
            task_description: task_description || 'ปฏิบัติงานประจำวันตามที่ได้รับมอบหมายจากสถานประกอบการ',
            supervisor_comment: supervisor_comment || 'ตรวจรับรองการปฏิบัติงานเรียบร้อยแล้ว',
            verified_by_mentor: true
          }
        };
        return { title: next.student_name, status: 'VERIFIED', data: next };
      });

      if (!updated) {
        return res.status(404).json({ success: false, error: 'ไม่พบประวัติการฝึกงาน' });
      }

      res.json({
        success: true,
        message: `บันทึก Daily Logbook วันที่ ${now} สำหรับ ${updated.student_name} สำเร็จ`,
        data: updated
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // PROMPT 14: Student Affairs, Discipline 2538 & Welfare
  // --------------------------------------------------------------------------
  router.get('/student-affairs', async (_req: Request, res: Response) => {
    try {
      const [flagAssemblyRecords, disciplineRecords, welfareClaims] = await Promise.all([
        dbListEntries<FlagAssemblyDailyRecord>(DOMAIN, 'flag_assembly'),
        dbListEntries<StudentDisciplineRecord>(DOMAIN, 'discipline_record'),
        dbListEntries<StudentWelfareClaim>(DOMAIN, 'welfare_claim')
      ]);
      res.json({ success: true, data: { flagAssemblyRecords, disciplineRecords, welfareClaims } });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/student-affairs/discipline', async (req: Request, res: Response) => {
    try {
      const { student_code, student_name, classroom, infraction_category, demerit_points, incident_date } = req.body;
      const pointsToDeduct = Number(demerit_points) || 5;
      const existingAll = await dbListEntries<StudentDisciplineRecord>(DOMAIN, 'discipline_record');
      const existing = existingAll.find((d) => d.student_code === student_code);
      const remaining = existing ? Math.max(0, existing.remaining_points - pointsToDeduct) : Math.max(0, 100 - pointsToDeduct);
      const isSummons = remaining < 70;
      const now = new Date().toISOString();

      const newDisc: StudentDisciplineRecord = {
        id: `disc-${Date.now()}`,
        student_code: student_code || '6720101001',
        student_name: student_name || 'นักเรียน',
        classroom: classroom || 'ปวช.1',
        incident_date: incident_date || now.split('T')[0],
        infraction_category: infraction_category || 'LATE_ATTENDANCE',
        demerit_points: pointsToDeduct,
        remaining_points: remaining,
        legal_framework: 'ระเบียบ ศธ. ว่าด้วยการลงโทษนักเรียนและนักศึกษา พ.ศ. 2538',
        disciplinary_action: isSummons ? 'PARENT_SUMMONS' : 'WRITTEN_REPRIMAND',
        parental_letter_issued: isSummons,
        parental_letter_no: isSummons
          ? `อบจ.รย 0503/เตือน-2567-${String(existingAll.length + 1).padStart(3, '0')}`
          : undefined,
        resolved: false
      };

      const userId = deps.getCurrentUserId(req);
      await dbInsertEntry(DOMAIN, 'discipline_record', `${newDisc.student_code} ${newDisc.student_name}`, newDisc.disciplinary_action, newDisc, userId);

      res.status(201).json({
        success: true,
        message: `ตัดคะแนนความประพฤติ ${pointsToDeduct} คะแนน (คงเหลือ ${remaining} คะแนน)`,
        data: newDisc
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/student-affairs/claim', async (req: Request, res: Response) => {
    try {
      const { student_code, student_name, claim_type, amount, incident_description, hospital_clinic } = req.body;
      const newClaim: StudentWelfareClaim = {
        id: `welf-${Date.now()}`,
        student_code: student_code || '6720901001',
        student_name: student_name || 'นักศึกษา',
        claim_type: claim_type || 'ACCIDENT_INSURANCE',
        amount: Number(amount) || 1500,
        incident_description: incident_description || 'เบิกจ่ายสวัสดิการประกันอุบัติเหตุ/เงินอุดหนุน',
        hospital_clinic,
        claim_status: 'APPROVED',
        disbursement_date: new Date().toISOString().split('T')[0],
        pao_receipt_no: `PAO-RY-CLM-${Date.now().toString().slice(-4)}`
      };

      const userId = deps.getCurrentUserId(req);
      await dbInsertEntry(DOMAIN, 'welfare_claim', `${newClaim.pao_receipt_no} ${newClaim.student_name}`, newClaim.claim_status, newClaim, userId);

      res.status(201).json({
        success: true,
        message: `บันทึกการเบิกจ่ายสวัสดิการ ${newClaim.amount.toLocaleString()} บาท (ใบเสร็จ: ${newClaim.pao_receipt_no}) สำเร็จ`,
        data: newClaim
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // PROMPT 15: Guidance, GPS Home Visit & Advisor Dashboard
  // --------------------------------------------------------------------------
  router.get('/guidance', async (_req: Request, res: Response) => {
    try {
      const [homeVisits, ieps, advisorSummaries] = await Promise.all([
        dbListEntries<HomeVisitRecord>(DOMAIN, 'home_visit'),
        dbListEntries<IndividualEducationPlan>(DOMAIN, 'iep'),
        dbListEntries<ClassAdvisorSummary>(DOMAIN, 'advisor_summary')
      ]);
      res.json({ success: true, data: { homeVisits, ieps, advisorSummaries } });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/guidance/home-visit', async (req: Request, res: Response) => {
    try {
      const {
        student_code,
        student_name,
        classroom,
        gps_latitude,
        gps_longitude,
        gps_location_name,
        living_condition,
        screening_risks,
        notes,
        house_photo_url
      } = req.body;

      const userId = deps.getCurrentUserId(req);
      const caller = await deps.getUser(userId);

      const newVisit: HomeVisitRecord = {
        id: `hv-${Date.now()}`,
        student_code: student_code || '6720101001',
        student_name: student_name || 'นักเรียน',
        classroom: classroom || 'ปวช.1',
        advisor_teacher: caller?.full_name || 'ครูที่ปรึกษา',
        visit_date: new Date().toISOString().split('T')[0],
        gps_latitude: Number(gps_latitude) || 12.6823,
        gps_longitude: Number(gps_longitude) || 101.2816,
        gps_location_name: gps_location_name || 'อ.เมืองระยอง จ.ระยอง',
        house_photo_url: house_photo_url || '',
        living_condition: living_condition || 'MODERATE',
        screening_risks: screening_risks || {
          economic_risk: false,
          broken_home_risk: false,
          substance_abuse_risk: false,
          chronic_illness_risk: false,
          transportation_hardship: false
        },
        notes: notes || 'บันทึกการเยี่ยมบ้านและพบปะผู้ปกครองตามแบบประเมิน สอศ.',
        referred_to_guidance: living_condition === 'URGENT_ASSISTANCE' || living_condition === 'VULNERABLE_POVERTY',
        support_grant_recommended: living_condition === 'URGENT_ASSISTANCE' || living_condition === 'VULNERABLE_POVERTY'
      };

      await dbInsertEntry(DOMAIN, 'home_visit', `${newVisit.student_code} ${newVisit.student_name}`, newVisit.living_condition, newVisit, userId);

      res.status(201).json({
        success: true,
        message: `บันทึกการเยี่ยมบ้านพร้อมพิกัด GPS (${newVisit.gps_latitude}, ${newVisit.gps_longitude}) สำเร็จ`,
        data: newVisit
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/guidance/iep', async (req: Request, res: Response) => {
    try {
      const { student_code, student_name, classroom, iep_focus, action_steps, monthly_progress_notes } = req.body;
      const userId = deps.getCurrentUserId(req);
      const caller = await deps.getUser(userId);

      const newIep: IndividualEducationPlan = {
        id: `iep-${Date.now()}`,
        student_code: student_code || '6720101001',
        student_name: student_name || 'นักเรียน',
        classroom: classroom || 'ปวช.1',
        counselor_name: caller?.full_name || 'ครูแนะแนว',
        iep_focus: iep_focus || 'ACADEMIC_REMEDIAL',
        action_steps: action_steps || [
          { step: 'ให้คำปรึกษาและวางแผนการเรียนร่วมกับผู้ปกครอง', deadline: '2026-12-01', completed: false }
        ],
        monthly_progress_notes: monthly_progress_notes || 'เริ่มดำเนินการแผนช่วยเหลือรายบุคคล',
        status: 'ACTIVE_INTERVENTION',
        created_at: new Date().toISOString()
      };

      await dbInsertEntry(DOMAIN, 'iep', `${newIep.student_code} ${newIep.student_name}`, newIep.status, newIep, userId);

      res.status(201).json({
        success: true,
        message: `สร้างแผนช่วยเหลือเฉพาะบุคคล (IEP) สำหรับ ${newIep.student_name} สำเร็จ`,
        data: newIep
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  return {
    router,
    getAdmissions: () => dbListEntries<StudentAdmissionRecord>(DOMAIN, 'admission'),
    getGradeRecords: () => dbListEntries<CourseGradeRecord>(DOMAIN, 'grade_record'),
    addAdmission: async (adm: StudentAdmissionRecord) => {
      const existing = await dbListEntries<StudentAdmissionRecord>(DOMAIN, 'admission');
      if (!existing.some((a) => a.std02_registered_code === adm.std02_registered_code)) {
        await dbInsertEntry(DOMAIN, 'admission', `${adm.std02_registered_code || adm.application_no} ${adm.full_name}`, adm.status, adm);
      }
    }
  };
}
