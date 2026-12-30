import { Router, type Request, type Response } from 'express';
import type { EnrichedUser } from '../db/pgRepository.ts';
import {
  createSupervisionBooking,
  createSupervisionFollowUp,
  getSupervisionDashboard,
  getSupervisionReportFile,
  listSupervisionBookings,
  listSupervisionCriteria,
  listSupervisionEvaluations,
  listSupervisionFollowUps,
  listSupervisionNotifications,
  listSupervisionReports,
  listSupervisionUsers,
  markSupervisionNotificationRead,
  saveSupervisionCriteria,
  saveSupervisionEvaluation,
  saveSupervisionReport,
  updateSupervisionBookingStatus,
  updateSupervisionFollowUp
} from '../db/smartSupervisionRepository.ts';
import type { SupervisionEvaluatorType, SupervisionReadiness } from '../types/smartSupervision.ts';
import { deleteSupervisionPdf, getSupervisionPdfStream, isSupervisionDriveConfigured, uploadSupervisionPdf } from '../services/supervisionDriveService.ts';
import { getFailedProbeReadiness, getSupervisionReadiness } from '../services/supervisionReadinessService.ts';

interface SupervisionRequest extends Request {
  authUser?: EnrichedUser | null;
}

export interface SmartSupervisionRouterDeps {
  getAuthUser: (req: Request) => EnrichedUser | null;
  getReadiness?: () => Promise<SupervisionReadiness>;
}

const ADMIN_ROLES = new Set(['SUPER_ADMIN', 'DEPUTY_ADMIN', 'DEPARTMENT_ADMIN']);
const SUPERVISOR_ROLES = new Set([...ADMIN_ROLES, 'MODULE_LEAD', 'TEACHER']);
const STAFF_ROLES = new Set([...SUPERVISOR_ROLES, 'STAFF']);
const EVALUATOR_TYPES = new Set<SupervisionEvaluatorType>(['SUPERVISOR', 'PEER', 'CLIENT_STUDENT', 'SELF']);

function isAdmin(user: EnrichedUser): boolean {
  return ADMIN_ROLES.has(user.role_code);
}

function rejectDemo(user: EnrichedUser, res: Response): boolean {
  if (user.login_mode === 'SANDBOX_DEMO') {
    res.status(403).json({ success: false, error: 'โหมดทดลองใช้งานไม่มีสิทธิ์อ่านหรือแก้ไขข้อมูลนิเทศจริง' });
    return true;
  }
  return false;
}

function getUser(req: Request, deps: SmartSupervisionRouterDeps, res: Response): EnrichedUser | null {
  const user = deps.getAuthUser(req);
  if (!user) {
    res.status(401).json({ success: false, error: 'กรุณาเข้าสู่ระบบก่อนใช้งานระบบนิเทศ' });
    return null;
  }
  if (rejectDemo(user, res)) return null;
  return user;
}

function isValidTerm(year: unknown, semester: unknown): boolean {
  return Number.isInteger(Number(year)) && Number(year) >= 2000 && Number(year) <= 2800 &&
    (Number(semester) === 1 || Number(semester) === 2);
}

function errorResponse(res: Response, error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;
  const errorStatus = Number((error as { statusCode?: number } | null)?.statusCode);
  const status =
    errorStatus === 503 || message.includes('not configured') ? 503 :
    message.includes('เวลานัดซ้อน') || message.includes('ซ้อนกับ') ? 409 :
    message.includes('กรุณา') || message.includes('ไม่ถูกต้อง') || message.includes('ต้อง') || message.includes('ไม่สามารถเปลี่ยนจำนวน') ? 400 :
    500;
  if (status === 500) console.error('[Smart Supervision]', error);
  return res.status(status).json({ success: false, error: status === 500 ? fallback : message });
}

export function createSmartSupervisionRouter(deps: SmartSupervisionRouterDeps) {
  const router = Router();

  router.use((req: Request, res: Response, next) => {
    if (!getUser(req, deps, res)) return;
    next();
  });

  router.get('/dashboard', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    if (!STAFF_ROLES.has(user.role_code) && user.role_code !== 'STUDENT') {
      return res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์เข้าถึงแดชบอร์ดระบบนิเทศ' });
    }
    try {
      const teacherId = String(req.query.teacher_id || '') || undefined;
      if (teacherId && !isAdmin(user)) return res.status(403).json({ success: false, error: 'ดูรายงานได้เฉพาะข้อมูลของตนเอง' });
      const dashboard = await getSupervisionDashboard({
        userId: user.id,
        isAdmin: isAdmin(user),
        academicYear: Number(req.query.academic_year) || undefined,
        semester: Number(req.query.semester) || undefined,
        teacherId
      });
      return res.json({ success: true, data: dashboard });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถโหลดแดชบอร์ดระบบนิเทศได้');
    }
  });

  router.get('/criteria', async (req: SupervisionRequest, res: Response) => {
    try {
      return res.json({ success: true, data: await listSupervisionCriteria(isAdmin(req.authUser!)) });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถโหลดเกณฑ์การนิเทศได้');
    }
  });

  router.put('/criteria', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    if (!isAdmin(user)) return res.status(403).json({ success: false, error: 'เฉพาะผู้ดูแลระบบกำหนดเกณฑ์การนิเทศได้' });
    try {
      const data = await saveSupervisionCriteria(req.body?.criteria || [], user.id);
      return res.json({ success: true, data });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถบันทึกเกณฑ์การนิเทศได้');
    }
  });

  router.get('/setup/readiness', async (req: SupervisionRequest, res: Response) => {
    if (!isAdmin(req.authUser!)) {
      return res.status(403).json({ success: false, error: 'เฉพาะผู้ดูแลระบบตรวจความพร้อมการตั้งค่าได้' });
    }
    try {
      const readiness = await (deps.getReadiness || getSupervisionReadiness)();
      return res.json({ success: true, data: readiness });
    } catch {
      return res.json({ success: true, data: getFailedProbeReadiness() });
    }
  });

  router.get('/people', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    if (!STAFF_ROLES.has(user.role_code) && user.role_code !== 'STUDENT') return res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์เข้าถึงรายชื่อสำหรับระบบนิเทศ' });
    try {
      const users = await listSupervisionUsers();
      const people = users.filter((person) => STAFF_ROLES.has(person.role_code));
      return res.json({ success: true, data: people.map(({ id, full_name, role_code, department_id }) => ({ id, full_name, role_code, department_id })) });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถโหลดรายชื่อบุคลากรได้');
    }
  });

  router.get('/bookings', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    try {
      const data = await listSupervisionBookings({
        userId: user.id,
        isAdmin: isAdmin(user),
        from: typeof req.query.from === 'string' ? req.query.from : undefined,
        to: typeof req.query.to === 'string' ? req.query.to : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined
      });
      return res.json({ success: true, data });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถโหลดตารางนัดนิเทศได้');
    }
  });

  router.post('/bookings', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    if (!STAFF_ROLES.has(user.role_code)) return res.status(403).json({ success: false, error: 'เฉพาะบุคลากรสร้างนัดนิเทศได้' });
    const body = req.body || {};
    if (!isValidTerm(body.academic_year, body.semester)) return res.status(400).json({ success: false, error: 'ปีการศึกษาหรือภาคเรียนไม่ถูกต้อง' });
    const teacherId = String(body.teacher_id || user.id);
    if (teacherId !== user.id && !isAdmin(user)) {
      return res.status(403).json({ success: false, error: 'จองแทนบุคลากรอื่นได้เฉพาะผู้ดูแลระบบ' });
    }
    if (!body.evaluator_id || !body.starts_at || !body.ends_at || !['ONSITE', 'ONLINE'].includes(body.mode)) {
      return res.status(400).json({ success: false, error: 'กรุณาระบุผู้รับการนิเทศ ผู้นิเทศ เวลา และรูปแบบให้ครบถ้วน' });
    }
    const startsAt = Date.parse(String(body.starts_at));
    const endsAt = Date.parse(String(body.ends_at));
    if (!Number.isFinite(startsAt) || !Number.isFinite(endsAt) || endsAt <= startsAt) {
      return res.status(400).json({ success: false, error: 'ช่วงเวลานัดหมายไม่ถูกต้อง' });
    }
    let location = '';
    let meetingUrl = '';
    if (body.mode === 'ONLINE') {
      try {
        const parsedUrl = new URL(String(body.meeting_url || ''));
        if (parsedUrl.protocol !== 'https:' || parsedUrl.href.length > 2048) throw new Error();
        meetingUrl = parsedUrl.href;
      } catch {
        return res.status(400).json({ success: false, error: 'ลิงก์ประชุมออนไลน์ต้องเป็น URL แบบ HTTPS ที่ถูกต้อง' });
      }
    } else {
      location = String(body.location || '').trim();
      if (location.length > 255) return res.status(400).json({ success: false, error: 'สถานที่ต้องไม่เกิน 255 ตัวอักษร' });
    }
    try {
      const users = await listSupervisionUsers();
      const target = users.find((person) => person.id === teacherId);
      const evaluator = users.find((person) => person.id === body.evaluator_id);
      if (!target || !STAFF_ROLES.has(target.role_code) || !evaluator || !SUPERVISOR_ROLES.has(evaluator.role_code)) {
        return res.status(400).json({ success: false, error: 'ผู้รับการนิเทศหรือผู้นิเทศไม่มีบทบาทที่รองรับ' });
      }
      const data = await createSupervisionBooking({
        teacherId,
        evaluatorId: String(body.evaluator_id),
        bookedBy: user.id,
        startsAt: String(body.starts_at),
        endsAt: String(body.ends_at),
        mode: body.mode,
        location,
        meetingUrl,
        purpose: String(body.purpose || ''),
        academicYear: Number(body.academic_year),
        semester: Number(body.semester)
      });
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถสร้างนัดนิเทศได้');
    }
  });

  router.patch('/bookings/:id/status', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    const status = String(req.body?.status || '');
    if (!['APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED'].includes(status)) {
      return res.status(400).json({ success: false, error: 'สถานะการนัดหมายไม่ถูกต้อง' });
    }
    try {
      const booking = (await listSupervisionBookings({ userId: user.id, isAdmin: isAdmin(user) }))
        .find((item) => item.id === req.params.id);
      if (!booking) return res.status(404).json({ success: false, error: 'ไม่พบรายการนัดหมาย' });
      const allowedTransitions: Record<string, string[]> = {
        PENDING: ['APPROVED', 'REJECTED', 'CANCELLED'],
        APPROVED: ['CANCELLED', 'COMPLETED']
      };
      if (!allowedTransitions[booking.status]?.includes(status)) {
        return res.status(409).json({ success: false, error: 'ไม่สามารถเปลี่ยนสถานะนัดหมายจากสถานะปัจจุบันได้' });
      }
      if (['APPROVED', 'REJECTED'].includes(status) &&
          !isAdmin(user) && user.id !== booking.evaluator_id) {
        return res.status(403).json({ success: false, error: 'เฉพาะผู้นิเทศหรือผู้ดูแลระบบพิจารณาคำขอได้' });
      }
      if (status === 'CANCELLED' && !isAdmin(user) && user.id !== booking.teacher_id && user.id !== booking.booked_by) {
        return res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์ยกเลิกรายการนี้' });
      }
      if (status === 'COMPLETED' && !isAdmin(user) && user.id !== booking.evaluator_id) {
        return res.status(403).json({ success: false, error: 'เฉพาะผู้นิเทศหรือผู้ดูแลระบบปิดรายการได้' });
      }
      const data = await updateSupervisionBookingStatus(req.params.id, user.id, status as 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED', String(req.body?.note || ''));
      return data ? res.json({ success: true, data }) : res.status(404).json({ success: false, error: 'ไม่พบรายการนัดหมาย' });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถปรับสถานะนัดนิเทศได้');
    }
  });

  router.get('/evaluations', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    if (!STAFF_ROLES.has(user.role_code) && user.role_code !== 'STUDENT') {
      return res.status(403).json({ success: false, error: 'ไม่มีสิทธิ์เข้าถึงผลประเมินนิเทศ' });
    }
    try {
      const teacherId = typeof req.query.teacher_id === 'string' ? req.query.teacher_id : undefined;
      if (teacherId && !isAdmin(user) && teacherId !== user.id) return res.status(403).json({ success: false, error: 'ดูผลประเมินได้เฉพาะข้อมูลของตนเอง' });
      const data = await listSupervisionEvaluations({
        userId: user.id,
        isAdmin: isAdmin(user),
        teacherId,
        academicYear: Number(req.query.academic_year) || undefined,
        semester: Number(req.query.semester) || undefined
      });
      return res.json({ success: true, data });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถโหลดผลประเมินนิเทศได้');
    }
  });

  router.post('/evaluations', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    const body = req.body || {};
    const type = body.evaluator_type as SupervisionEvaluatorType;
    const teacherId = String(body.teacher_id || '');
    if (!EVALUATOR_TYPES.has(type) || !teacherId || !Array.isArray(body.scores)) {
      return res.status(400).json({ success: false, error: 'ข้อมูลแบบประเมินไม่ครบถ้วน' });
    }
    if (type === 'SELF' && teacherId !== user.id) return res.status(403).json({ success: false, error: 'แบบประเมินตนเองบันทึกได้เฉพาะบัญชีของตนเอง' });
    if (type === 'CLIENT_STUDENT' && user.role_code !== 'STUDENT') return res.status(403).json({ success: false, error: 'แบบประเมินผู้รับบริการสำหรับนักเรียน/นักศึกษาเท่านั้น' });
    if (type === 'SUPERVISOR' && !SUPERVISOR_ROLES.has(user.role_code)) return res.status(403).json({ success: false, error: 'เฉพาะผู้นิเทศที่ได้รับสิทธิ์ประเมินประเภทนี้ได้' });
    if (type === 'PEER' && !STAFF_ROLES.has(user.role_code)) return res.status(403).json({ success: false, error: 'เฉพาะบุคลากรประเมินเพื่อนได้' });
    if (type !== 'SELF' && teacherId === user.id) return res.status(400).json({ success: false, error: 'เลือกผู้รับการประเมินที่ไม่ใช่ผู้ประเมิน' });
    if (!isValidTerm(body.academic_year, body.semester)) return res.status(400).json({ success: false, error: 'ปีการศึกษาหรือภาคเรียนไม่ถูกต้อง' });
    try {
      const targetUsers = await listSupervisionUsers();
      const teacher = targetUsers.find((person) => person.id === teacherId);
      if (!teacher || !STAFF_ROLES.has(teacher.role_code)) {
        return res.status(400).json({ success: false, error: 'ผู้รับการประเมินต้องเป็นบุคลากรที่ใช้งานอยู่' });
      }
      if (body.booking_id) {
        const associatedBooking = (await listSupervisionBookings({ userId: user.id, isAdmin: isAdmin(user) }))
          .find((booking) => booking.id === String(body.booking_id));
        if (
          !associatedBooking ||
          associatedBooking.teacher_id !== teacherId ||
          associatedBooking.evaluator_id !== user.id ||
          associatedBooking.status !== 'APPROVED'
        ) {
          return res.status(403).json({ success: false, error: 'นัดหมายไม่มีสิทธิ์หรือยังไม่ได้รับอนุมัติสำหรับการประเมินนี้' });
        }
      }
      const data = await saveSupervisionEvaluation({
        bookingId: body.booking_id ? String(body.booking_id) : null,
        teacherId,
        evaluatorId: user.id,
        evaluatorType: type,
        academicYear: Number(body.academic_year),
        semester: Number(body.semester),
        status: body.status === 'DRAFT' ? 'DRAFT' : 'SUBMITTED',
        strengths: String(body.strengths || ''),
        improvementPlan: String(body.improvement_plan || ''),
        scores: body.scores.map((score: any) => ({
          criterionId: String(score.criterion_id || ''),
          hasEvidence: Boolean(score.has_evidence),
          score: Number(score.score),
          note: String(score.note || '')
        }))
      });
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถบันทึกผลประเมินได้');
    }
  });

  router.get('/follow-ups', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    try {
      return res.json({ success: true, data: await listSupervisionFollowUps(user.id, isAdmin(user)) });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถโหลดแผนติดตามผลได้');
    }
  });

  router.post('/follow-ups', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    if (!SUPERVISOR_ROLES.has(user.role_code)) return res.status(403).json({ success: false, error: 'เฉพาะผู้นิเทศและผู้ดูแลระบบสร้างแผนติดตามผลได้' });
    const body = req.body || {};
    if (!body.evaluation_id || !body.teacher_id || !body.assigned_to || !String(body.description || '').trim()) {
      return res.status(400).json({ success: false, error: 'กรุณาระบุผลประเมิน ผู้รับผิดชอบ และรายละเอียดแผนติดตาม' });
    }
    try {
      const evaluations = await listSupervisionEvaluations({ userId: user.id, isAdmin: true });
      const evaluation = evaluations.find((item) => item.id === body.evaluation_id);
      if (!evaluation || evaluation.teacher_id !== body.teacher_id) return res.status(400).json({ success: false, error: 'ไม่พบผลประเมินที่ระบุ' });
      if (!isAdmin(user) && evaluation.evaluator_id !== user.id) {
        return res.status(403).json({ success: false, error: 'สร้างแผนติดตามได้เฉพาะผลประเมินที่ตนเองเป็นผู้ประเมิน' });
      }
      const assigned = (await listSupervisionUsers()).find((person) => person.id === String(body.assigned_to));
      if (!assigned || !STAFF_ROLES.has(assigned.role_code)) {
        return res.status(400).json({ success: false, error: 'ผู้รับผิดชอบแผนติดตามต้องเป็นบุคลากรที่ใช้งานอยู่' });
      }
      const data = await createSupervisionFollowUp({
        evaluationId: String(body.evaluation_id),
        teacherId: String(body.teacher_id),
        assignedTo: String(body.assigned_to),
        description: String(body.description).trim(),
        dueDate: body.due_date ? String(body.due_date) : null,
        createdBy: user.id
      });
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถบันทึกแผนติดตามผลได้');
    }
  });

  router.patch('/follow-ups/:id', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    const status = String(req.body?.status || '');
    if (!['OPEN', 'IN_PROGRESS', 'DONE'].includes(status)) return res.status(400).json({ success: false, error: 'สถานะแผนติดตามไม่ถูกต้อง' });
    try {
      const data = await updateSupervisionFollowUp(
        req.params.id, user.id, isAdmin(user), status as 'OPEN' | 'IN_PROGRESS' | 'DONE',
        String(req.body?.completion_note || '')
      );
      return data ? res.json({ success: true, data }) : res.status(404).json({ success: false, error: 'ไม่พบแผนติดตามหรือไม่มีสิทธิ์แก้ไข' });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถอัปเดตแผนติดตามผลได้');
    }
  });

  router.get('/notifications', async (req: SupervisionRequest, res: Response) => {
    try {
      return res.json({ success: true, data: await listSupervisionNotifications(req.authUser!.id) });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถโหลดการแจ้งเตือนได้');
    }
  });

  router.post('/notifications/:id/read', async (req: SupervisionRequest, res: Response) => {
    try {
      await markSupervisionNotificationRead(req.params.id, req.authUser!.id);
      return res.json({ success: true });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถอัปเดตการแจ้งเตือนได้');
    }
  });

  router.get('/drive/status', (_req: Request, res: Response) => {
    return res.json({
      success: true,
      data: { configured: isSupervisionDriveConfigured() }
    });
  });

  router.get('/reports', async (req: SupervisionRequest, res: Response) => {
    try {
      return res.json({ success: true, data: await listSupervisionReports({ userId: req.authUser!.id, isAdmin: isAdmin(req.authUser!) }) });
    } catch (error) {
      return errorResponse(res, error, 'ไม่สามารถโหลดรายงานที่จัดเก็บได้');
    }
  });

  router.post('/reports/upload', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    if (!STAFF_ROLES.has(user.role_code)) return res.status(403).json({ success: false, error: 'เฉพาะบุคลากรจัดเก็บรายงานนิเทศได้' });
    if (!isSupervisionDriveConfigured()) {
      return res.status(503).json({
        success: false,
        error: 'Google Drive ยังไม่พร้อมใช้งาน กรุณาให้ผู้ดูแลตั้งค่า GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY และ GOOGLE_DRIVE_SUPERVISION_FOLDER_ID'
      });
    }
    const body = req.body || {};
    const reportType = body.report_type === 'INSTITUTION' ? 'INSTITUTION' : 'INDIVIDUAL';
    const teacherId = reportType === 'INSTITUTION' ? null : String(body.teacher_id || '');
    const year = Number(body.academic_year);
    const semester = Number(body.semester);
    if (reportType === 'INSTITUTION' && !isAdmin(user)) return res.status(403).json({ success: false, error: 'เฉพาะผู้ดูแลระบบจัดเก็บรายงานระดับสถานศึกษาได้' });
    if (reportType === 'INDIVIDUAL' && !teacherId) return res.status(400).json({ success: false, error: 'กรุณาระบุเจ้าของรายงานรายบุคคล' });
    if (reportType === 'INDIVIDUAL' && teacherId !== user.id && !isAdmin(user)) return res.status(403).json({ success: false, error: 'จัดเก็บรายงานได้เฉพาะข้อมูลของตนเอง' });
    if (!isValidTerm(year, semester)) return res.status(400).json({ success: false, error: 'ปีการศึกษาหรือภาคเรียนไม่ถูกต้อง' });
    if (body.mime_type !== 'application/pdf' || typeof body.pdf_base64 !== 'string') {
      return res.status(400).json({ success: false, error: 'กรุณาเลือกไฟล์ PDF ที่สร้างจากหน้าพิมพ์รายงาน' });
    }
    try {
      if (teacherId) {
        const reportOwner = (await listSupervisionUsers()).find((person) => person.id === teacherId);
        if (!reportOwner || !STAFF_ROLES.has(reportOwner.role_code)) {
          return res.status(400).json({ success: false, error: 'เจ้าของรายงานต้องเป็นบุคลากรที่ใช้งานอยู่' });
        }
      }
      const pdfBytes = Buffer.from(body.pdf_base64, 'base64');
      if (
        pdfBytes.length < 16 ||
        pdfBytes.length > 10 * 1024 * 1024 ||
        pdfBytes.subarray(0, 5).toString('ascii') !== '%PDF-' ||
        !pdfBytes.includes(Buffer.from('%%EOF'))
      ) {
        return res.status(400).json({ success: false, error: 'ไฟล์ PDF ไม่ถูกต้องหรือมีขนาดเกิน 10 MiB' });
      }
      const upload = await uploadSupervisionPdf(String(body.file_name || 'smart-supervision-report.pdf'), pdfBytes);
      let report;
      try {
        report = await saveSupervisionReport({
          teacherId,
          academicYear: year,
          semester,
          reportType,
          driveFileId: upload.fileId,
          createdBy: user.id
        });
      } catch (error) {
        await deleteSupervisionPdf(upload.fileId).catch((cleanupError) => {
          console.error('[Smart Supervision Drive cleanup]', cleanupError);
        });
        throw error;
      }
      return res.status(201).json({
        success: true,
        message: 'จัดเก็บ PDF ใน Google Drive แล้ว โดยเปิดดูได้ผ่าน endpoint ที่ตรวจสิทธิ์',
        data: { id: report.id, teacher_id: report.teacher_id, academic_year: report.academic_year, semester: report.semester, report_type: report.report_type, created_at: report.created_at }
      });
    } catch (error) {
      console.error('[Smart Supervision Drive upload]', error);
      return res.status(502).json({
        success: false,
        error: 'อัปโหลดไป Google Drive ไม่สำเร็จ ตรวจสอบสิทธิ์ Shared Drive และการตั้งค่า service account'
      });
    }
  });

  router.get('/reports/:id/download', async (req: SupervisionRequest, res: Response) => {
    const user = req.authUser!;
    try {
      const report = await getSupervisionReportFile(req.params.id, user.id, isAdmin(user));
      if (!report) return res.status(404).json({ success: false, error: 'ไม่พบรายงานหรือไม่มีสิทธิ์เข้าถึง' });
      const stream = await getSupervisionPdfStream(report.drive_file_id);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename="smart-supervision-${report.id}.pdf"`);
      res.setHeader('Cache-Control', 'private, no-store');
      stream.on('error', (error: unknown) => {
        console.error('[Smart Supervision Drive download]', error);
        if (!res.headersSent) res.status(502).json({ success: false, error: 'ดาวน์โหลดรายงานจาก Google Drive ไม่สำเร็จ' });
        else res.destroy();
      });
      stream.pipe(res);
    } catch (error) {
      return errorResponse(res, error, 'ดาวน์โหลดรายงานจาก Google Drive ไม่สำเร็จ');
    }
  });

  return router;
}
