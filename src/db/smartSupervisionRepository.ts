import crypto from 'crypto';
import { pgPool } from './postgresPool.ts';
import { DatabaseUnavailableError, type EnrichedUser } from './pgRepository.ts';
import type {
  SupervisionBooking,
  SupervisionCriterion,
  SupervisionEvaluation,
  SupervisionEvaluatorType,
  SupervisionFollowUp
} from '../types/smartSupervision.ts';
import { calculateSupervisionScore } from '../services/supervisionScoring.ts';

function requirePool() {
  if (!pgPool) throw new DatabaseUnavailableError();
  return pgPool;
}

const SMART_SUPERVISION_TABLES = [
  'supervision_criteria',
  'supervision_bookings',
  'supervision_evaluations',
  'supervision_evaluation_scores',
  'supervision_follow_ups',
  'supervision_reports',
  'supervision_notifications'
];

export async function inspectSupervisionSchema(): Promise<{
  status: 'ready' | 'missing' | 'error';
  missingItems: string[];
}> {
  if (!pgPool) return { status: 'error', missingItems: [] };
  try {
    const tables = await pgPool.query(
      `SELECT table_name FROM information_schema.tables
       WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name = ANY($1::text[])`,
      [SMART_SUPERVISION_TABLES]
    );
    const presentTables = new Set(tables.rows.map((row) => row.table_name as string));
    const missingItems = SMART_SUPERVISION_TABLES.filter((name) => !presentTables.has(name));

    const extension = await pgPool.query(
      `SELECT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'btree_gist') AS installed`
    );
    if (!extension.rows[0]?.installed) missingItems.push('extension:btree_gist');

    const requiredConstraints = ['supervision_teacher_time_no_overlap', 'supervision_evaluator_time_no_overlap'];
    const presentConstraints = new Set<string>();
    if (presentTables.has('supervision_bookings')) {
      const constraints = await pgPool.query(
        `SELECT conname FROM pg_constraint
         WHERE conrelid = 'public.supervision_bookings'::regclass
           AND conname = ANY($1::text[])`,
        [requiredConstraints]
      );
      for (const row of constraints.rows) presentConstraints.add(row.conname as string);
    }
    for (const name of requiredConstraints) {
      if (!presentConstraints.has(name)) missingItems.push(`constraint:${name}`);
    }
    return { status: missingItems.length ? 'missing' : 'ready', missingItems };
  } catch {
    return { status: 'error', missingItems: [] };
  }
}

export async function listSupervisionUsers(): Promise<Array<Pick<EnrichedUser, 'id' | 'full_name' | 'role_code' | 'department_id'>>> {
  const result = await requirePool().query(`
    SELECT u.id, u.full_name, r.code AS role_code, u.department_id
    FROM users u
    JOIN roles r ON r.id = u.role_id
    WHERE u.is_active = TRUE AND COALESCE(u.status, 'active') = 'active'
    ORDER BY u.full_name
  `);
  return result.rows;
}

export async function listSupervisionCriteria(includeInactive = false): Promise<SupervisionCriterion[]> {
  const result = await requirePool().query(
    `SELECT id, domain_key, name, description, score_min, score_max, sort_order, is_active
     FROM supervision_criteria
     ${includeInactive ? '' : 'WHERE is_active = TRUE'}
     ORDER BY sort_order, id`
  );
  return result.rows;
}

export async function saveSupervisionCriteria(
  criteria: Array<Omit<SupervisionCriterion, 'id'> & { id?: string }>,
  actorId: string
): Promise<SupervisionCriterion[]> {
  if (criteria.length !== 7) throw new Error('กรุณากำหนดเกณฑ์การนิเทศให้ครบ 7 ด้าน');
  const keys = new Set(criteria.map((c) => c.domain_key.trim()));
  const orders = new Set(criteria.map((c) => c.sort_order));
  if (
    keys.size !== 7 ||
    orders.size !== 7 ||
    criteria.some(
      (c) =>
        !c.domain_key.trim() ||
        !c.name.trim() ||
        c.name.trim().length > 160 ||
        c.score_min < 0 ||
        c.score_min > 3 ||
        c.score_max < 1 ||
        c.score_max > 3 ||
        c.score_min > c.score_max ||
        c.sort_order < 1 ||
        c.sort_order > 7
    )
  ) {
    throw new Error('ข้อมูลเกณฑ์ทั้ง 7 ด้านไม่ถูกต้อง (คะแนนอยู่ในช่วง 0–3 และลำดับ 1–7)');
  }

  const pool = requirePool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const active = await client.query(
      `SELECT COUNT(DISTINCT criterion_id)::int AS count
       FROM supervision_evaluation_scores s
       JOIN supervision_evaluations e ON e.id = s.evaluation_id
       WHERE e.status <> 'DRAFT'`
    );
    if (active.rows[0]?.count > 0) {
      const current = await client.query('SELECT COUNT(*)::int AS count FROM supervision_criteria WHERE is_active = TRUE');
      if (current.rows[0]?.count !== 7) {
        throw new Error('มีผลประเมินที่ส่งแล้ว จึงไม่สามารถเปลี่ยนจำนวนเกณฑ์ที่ใช้งานได้');
      }
    }

    await client.query('UPDATE supervision_criteria SET is_active = FALSE, updated_by = $1, updated_at = CURRENT_TIMESTAMP', [actorId]);
    for (const criterion of criteria) {
      await client.query(
        `INSERT INTO supervision_criteria
           (id, domain_key, name, description, score_min, score_max, sort_order, is_active, created_by, updated_by)
         VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,$8,$8)
         ON CONFLICT (domain_key) DO UPDATE SET
           name = EXCLUDED.name,
           description = EXCLUDED.description,
           score_min = EXCLUDED.score_min,
           score_max = EXCLUDED.score_max,
           sort_order = EXCLUDED.sort_order,
           is_active = TRUE,
           updated_by = EXCLUDED.updated_by,
           updated_at = CURRENT_TIMESTAMP`,
        [
          criterion.id || `sup-crit-${crypto.randomUUID()}`,
          criterion.domain_key.trim(),
          criterion.name.trim(),
          criterion.description.trim(),
          criterion.score_min,
          criterion.score_max,
          criterion.sort_order,
          actorId
        ]
      );
    }
    await client.query('COMMIT');
    return listSupervisionCriteria();
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

const BOOKING_SELECT = `
  SELECT b.*, teacher.full_name AS teacher_name, evaluator.full_name AS evaluator_name
  FROM supervision_bookings b
  JOIN users teacher ON teacher.id = b.teacher_id
  JOIN users evaluator ON evaluator.id = b.evaluator_id
`;

export async function listSupervisionBookings(params: {
  userId: string;
  isAdmin: boolean;
  from?: string;
  to?: string;
  status?: string;
}): Promise<SupervisionBooking[]> {
  const conditions: string[] = [];
  const values: unknown[] = [];
  if (!params.isAdmin) {
    values.push(params.userId);
    conditions.push(`(b.teacher_id = $${values.length} OR b.evaluator_id = $${values.length} OR b.booked_by = $${values.length})`);
  }
  if (params.from) {
    values.push(params.from);
    conditions.push(`b.starts_at >= $${values.length}::timestamptz`);
  }
  if (params.to) {
    values.push(params.to);
    conditions.push(`b.starts_at < $${values.length}::timestamptz`);
  }
  if (params.status && params.status !== 'ALL') {
    values.push(params.status);
    conditions.push(`b.status = $${values.length}`);
  }
  const result = await requirePool().query(
    `${BOOKING_SELECT} ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
     ORDER BY b.starts_at DESC LIMIT 500`,
    values
  );
  return result.rows;
}

export async function createSupervisionBooking(input: {
  teacherId: string;
  evaluatorId: string;
  bookedBy: string;
  startsAt: string;
  endsAt: string;
  mode: 'ONSITE' | 'ONLINE';
  location: string;
  meetingUrl: string;
  purpose: string;
  academicYear: number;
  semester: number;
}): Promise<SupervisionBooking> {
  if (new Date(input.endsAt) <= new Date(input.startsAt)) throw new Error('เวลาสิ้นสุดต้องอยู่หลังเวลาเริ่มต้น');
  const pool = requirePool();
  const client = await pool.connect();
  const id = `sup-book-${crypto.randomUUID()}`;
  try {
    await client.query('BEGIN');
    const result = await client.query(
      `INSERT INTO supervision_bookings
         (id, teacher_id, evaluator_id, booked_by, starts_at, ends_at, mode, location, meeting_url, purpose, academic_year, semester)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       RETURNING *`,
      [
        id, input.teacherId, input.evaluatorId, input.bookedBy, input.startsAt, input.endsAt,
        input.mode, input.location, input.meetingUrl, input.purpose, input.academicYear, input.semester
      ]
    );
    const teacher = await client.query('SELECT full_name FROM users WHERE id = $1', [input.teacherId]);
    await client.query(
      `INSERT INTO supervision_notifications (id, recipient_id, booking_id, event_type, message)
       VALUES ($1,$2,$3,'BOOKING_REQUESTED',$4)`,
      [
        `sup-note-${crypto.randomUUID()}`,
        input.evaluatorId,
        id,
        `มีคำขอนัดนิเทศ${teacher.rows[0]?.full_name ? `: ${teacher.rows[0].full_name}` : ''}`
      ]
    );
    if (input.bookedBy !== input.teacherId) {
      await client.query(
        `INSERT INTO supervision_notifications (id, recipient_id, booking_id, event_type, message)
         VALUES ($1,$2,$3,'BOOKING_REQUESTED',$4)`,
        [`sup-note-${crypto.randomUUID()}`, input.teacherId, id, 'ผู้ดูแลระบบสร้างคำขอนัดนิเทศแทนคุณ']
      );
    }
    await client.query('COMMIT');
    const full = await pool.query(`${BOOKING_SELECT} WHERE b.id = $1`, [id]);
    return full.rows[0];
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => undefined);
    if (error?.code === '23P01') throw new Error('เวลานัดซ้อนกับรายการของครูหรือผู้นิเทศ กรุณาเลือกเวลาใหม่');
    if (error?.code === '23505') throw new Error('มีรายการนัดซ้ำในช่วงเวลานี้');
    throw error;
  } finally {
    client.release();
  }
}

export async function updateSupervisionBookingStatus(
  bookingId: string,
  actorId: string,
  status: 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'COMPLETED',
  note: string
): Promise<SupervisionBooking | null> {
  const pool = requirePool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const current = await client.query('SELECT * FROM supervision_bookings WHERE id = $1 FOR UPDATE', [bookingId]);
    const booking = current.rows[0];
    if (!booking) {
      await client.query('ROLLBACK');
      return null;
    }
    if (status === 'APPROVED' || status === 'REJECTED') {
      if (booking.status !== 'PENDING') throw new Error('รายการนี้ได้รับการพิจารณาแล้ว');
    } else if (status === 'CANCELLED' && !['PENDING', 'APPROVED'].includes(booking.status)) {
      throw new Error('ไม่สามารถยกเลิกรายการในสถานะปัจจุบันได้');
    }
    const updated = await client.query(
      `UPDATE supervision_bookings
       SET status = $2, approved_by = CASE WHEN $2 IN ('APPROVED','REJECTED') THEN $3 ELSE approved_by END,
           approved_at = CASE WHEN $2 IN ('APPROVED','REJECTED') THEN CURRENT_TIMESTAMP ELSE approved_at END,
           approval_note = $4, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [bookingId, status, actorId, note]
    );
    if (status === 'APPROVED' || status === 'REJECTED') {
      const recipients = [...new Set([booking.teacher_id, booking.booked_by])];
      for (const recipientId of recipients) {
        await client.query(
          `INSERT INTO supervision_notifications (id, recipient_id, booking_id, event_type, message)
           VALUES ($1,$2,$3,$4,$5)`,
          [
            `sup-note-${crypto.randomUUID()}`,
            recipientId,
            bookingId,
            status === 'APPROVED' ? 'BOOKING_APPROVED' : 'BOOKING_REJECTED',
            status === 'APPROVED' ? 'คำขอนัดนิเทศได้รับอนุมัติแล้ว' : `คำขอนัดนิเทศไม่อนุมัติ${note ? `: ${note}` : ''}`
          ]
        );
      }
    }
    await client.query('COMMIT');
    const full = await pool.query(`${BOOKING_SELECT} WHERE b.id = $1`, [bookingId]);
    return full.rows[0] || updated.rows[0];
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => undefined);
    if (error?.code === '23P01') throw new Error('ไม่สามารถอนุมัติได้ เนื่องจากเวลาซ้อนกับรายการอื่น');
    throw error;
  } finally {
    client.release();
  }
}

const EVALUATION_SELECT = `
  SELECT e.*, teacher.full_name AS teacher_name, evaluator.full_name AS evaluator_name,
    COALESCE(jsonb_agg(jsonb_build_object(
      'criterion_id', c.id, 'criterion_name', c.name, 'has_evidence', s.has_evidence,
      'score', s.score, 'note', s.note
    ) ORDER BY c.sort_order) FILTER (WHERE c.id IS NOT NULL), '[]'::jsonb) AS scores
  FROM supervision_evaluations e
  JOIN users teacher ON teacher.id = e.teacher_id
  JOIN users evaluator ON evaluator.id = e.evaluator_id
  LEFT JOIN supervision_evaluation_scores s ON s.evaluation_id = e.id
  LEFT JOIN supervision_criteria c ON c.id = s.criterion_id
`;

export async function listSupervisionEvaluations(params: {
  userId: string;
  isAdmin: boolean;
  teacherId?: string;
  academicYear?: number;
  semester?: number;
}): Promise<SupervisionEvaluation[]> {
  const conditions: string[] = [];
  const values: unknown[] = [];
  if (!params.isAdmin) {
    values.push(params.userId);
    conditions.push(`(e.teacher_id = $${values.length} OR e.evaluator_id = $${values.length})`);
  }
  if (params.teacherId) {
    values.push(params.teacherId);
    conditions.push(`e.teacher_id = $${values.length}`);
  }
  if (params.academicYear) {
    values.push(params.academicYear);
    conditions.push(`e.academic_year = $${values.length}`);
  }
  if (params.semester) {
    values.push(params.semester);
    conditions.push(`e.semester = $${values.length}`);
  }
  const result = await requirePool().query(
    `${EVALUATION_SELECT} ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
     GROUP BY e.id, teacher.full_name, evaluator.full_name ORDER BY e.created_at DESC LIMIT 1000`,
    values
  );
  return result.rows;
}

export async function saveSupervisionEvaluation(input: {
  id?: string;
  bookingId?: string | null;
  teacherId: string;
  evaluatorId: string;
  evaluatorType: SupervisionEvaluatorType;
  academicYear: number;
  semester: number;
  status: 'DRAFT' | 'SUBMITTED';
  strengths: string;
  improvementPlan: string;
  scores: Array<{ criterionId: string; hasEvidence: boolean; score: number; note: string }>;
}): Promise<SupervisionEvaluation> {
  const pool = requirePool();
  const client = await pool.connect();
  const evaluationId = input.id || `sup-eval-${crypto.randomUUID()}`;
  try {
    await client.query('BEGIN');
    const criteria = await client.query(
      'SELECT id, score_min, score_max FROM supervision_criteria WHERE is_active = TRUE ORDER BY sort_order'
    );
    if (criteria.rows.length !== 7) throw new Error('ผู้ดูแลระบบต้องตั้งค่าเกณฑ์การนิเทศให้ครบ 7 ด้านก่อน');
    const supplied = new Map(input.scores.map((score) => [score.criterionId, score]));
    if (supplied.size !== 7 || criteria.rows.some((criterion) => !supplied.has(criterion.id))) {
      throw new Error('กรุณาประเมินเกณฑ์ให้ครบทั้ง 7 ด้าน');
    }
    const { totalScore, maxScore, percentage } = calculateSupervisionScore(
      criteria.rows,
      input.scores
    );
    await client.query(
      `INSERT INTO supervision_evaluations
         (id, booking_id, teacher_id, evaluator_id, evaluator_type, academic_year, semester,
          status, total_score, max_score, percentage, strengths, improvement_plan)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       ON CONFLICT (id) DO UPDATE SET status = EXCLUDED.status,
          total_score = EXCLUDED.total_score, max_score = EXCLUDED.max_score,
          percentage = EXCLUDED.percentage, strengths = EXCLUDED.strengths,
          improvement_plan = EXCLUDED.improvement_plan, updated_at = CURRENT_TIMESTAMP`,
      [
        evaluationId, input.bookingId || null, input.teacherId, input.evaluatorId, input.evaluatorType,
        input.academicYear, input.semester, input.status, totalScore, maxScore, percentage,
        input.strengths, input.improvementPlan
      ]
    );
    await client.query('DELETE FROM supervision_evaluation_scores WHERE evaluation_id = $1', [evaluationId]);
    for (const criterion of criteria.rows) {
      const score = supplied.get(criterion.id)!;
      await client.query(
        `INSERT INTO supervision_evaluation_scores (evaluation_id, criterion_id, has_evidence, score, note)
         VALUES ($1,$2,$3,$4,$5)`,
        [evaluationId, criterion.id, score.hasEvidence, score.hasEvidence ? score.score : 0, score.note]
      );
    }
    if (input.bookingId && input.status === 'SUBMITTED') {
      await client.query(
        `UPDATE supervision_bookings SET status = 'COMPLETED', updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND (teacher_id = $2 OR evaluator_id = $2)`,
        [input.bookingId, input.evaluatorId]
      );
    }
    await client.query('COMMIT');
    const full = await pool.query(
      `${EVALUATION_SELECT} WHERE e.id = $1 GROUP BY e.id, teacher.full_name, evaluator.full_name`,
      [evaluationId]
    );
    return full.rows[0];
  } catch (error) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function listSupervisionFollowUps(userId: string, isAdmin: boolean): Promise<SupervisionFollowUp[]> {
  const result = await requirePool().query(
    `SELECT f.*, u.full_name AS assigned_name FROM supervision_follow_ups f
     JOIN users u ON u.id = f.assigned_to
     ${isAdmin ? '' : 'WHERE f.teacher_id = $1 OR f.assigned_to = $1'}
     ORDER BY f.due_date NULLS LAST, f.created_at DESC LIMIT 500`,
    isAdmin ? [] : [userId]
  );
  return result.rows;
}

export async function createSupervisionFollowUp(input: {
  evaluationId: string;
  teacherId: string;
  assignedTo: string;
  description: string;
  dueDate: string | null;
  createdBy: string;
}): Promise<SupervisionFollowUp> {
  const id = `sup-follow-${crypto.randomUUID()}`;
  const result = await requirePool().query(
    `INSERT INTO supervision_follow_ups
       (id, evaluation_id, teacher_id, assigned_to, description, due_date, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING *`,
    [id, input.evaluationId, input.teacherId, input.assignedTo, input.description, input.dueDate, input.createdBy]
  );
  return result.rows[0];
}

export async function updateSupervisionFollowUp(
  id: string,
  userId: string,
  isAdmin: boolean,
  status: 'OPEN' | 'IN_PROGRESS' | 'DONE',
  completionNote: string
): Promise<SupervisionFollowUp | null> {
  const result = await requirePool().query(
    `UPDATE supervision_follow_ups
     SET status = $3, completion_note = $4, updated_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND ($5::boolean OR assigned_to = $2)
     RETURNING *`,
    [id, userId, status, completionNote, isAdmin]
  );
  return result.rows[0] || null;
}

export async function listSupervisionNotifications(userId: string) {
  const result = await requirePool().query(
    `SELECT id, booking_id, event_type, message, read_at, created_at
     FROM supervision_notifications WHERE recipient_id = $1
     ORDER BY created_at DESC LIMIT 100`,
    [userId]
  );
  return result.rows;
}

export async function markSupervisionNotificationRead(id: string, userId: string) {
  await requirePool().query(
    'UPDATE supervision_notifications SET read_at = CURRENT_TIMESTAMP WHERE id = $1 AND recipient_id = $2',
    [id, userId]
  );
}

export async function saveSupervisionReport(input: {
  teacherId: string | null;
  academicYear: number;
  semester: number;
  reportType: 'INDIVIDUAL' | 'INSTITUTION';
  driveFileId: string;
  createdBy: string;
}): Promise<{
  id: string;
  teacher_id: string | null;
  academic_year: number;
  semester: number;
  report_type: 'INDIVIDUAL' | 'INSTITUTION';
  drive_file_id: string;
  created_at: Date;
}> {
  const result = await requirePool().query(
    `INSERT INTO supervision_reports
       (id, teacher_id, academic_year, semester, report_type, drive_file_id, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING id, teacher_id, academic_year, semester, report_type, drive_file_id, created_at`,
    [
      `sup-report-${crypto.randomUUID()}`, input.teacherId, input.academicYear, input.semester,
      input.reportType, input.driveFileId, input.createdBy
    ]
  );
  return result.rows[0];
}

export async function getSupervisionDashboard(params: {
  userId: string;
  isAdmin: boolean;
  academicYear?: number;
  semester?: number;
  teacherId?: string;
}) {
  const [bookings, evaluations] = await Promise.all([
    listSupervisionBookings({ userId: params.userId, isAdmin: params.isAdmin }),
    listSupervisionEvaluations({
      userId: params.userId,
      isAdmin: params.isAdmin,
      teacherId: params.teacherId,
      academicYear: params.academicYear
    })
  ]);
  const termEvaluations = params.semester
    ? evaluations.filter((evaluation) => evaluation.semester === params.semester)
    : evaluations;
  const filteredBookings = bookings.filter((booking) => {
    if (params.teacherId && booking.teacher_id !== params.teacherId) return false;
    if (params.academicYear && booking.academic_year !== params.academicYear) return false;
    if (params.semester && booking.semester !== params.semester) return false;
    return true;
  });
  const completed = termEvaluations.filter((evaluation) => evaluation.status !== 'DRAFT');
  const statuses = ['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED'].map((status) => ({
    status,
    count: filteredBookings.filter((booking) => booking.status === status).length
  }));
  const semesterCounts = [1, 2].map((semester) => {
    const semesterEvaluations = completed.filter((evaluation) => evaluation.semester === semester);
    return {
      semester,
      count: semesterEvaluations.length,
      average_percentage: semesterEvaluations.length
        ? Math.round(
            (semesterEvaluations.reduce((sum, evaluation) => sum + Number(evaluation.percentage), 0) /
              semesterEvaluations.length) *
              100
          ) / 100
        : 0
    };
  });
  const today = new Date();
  const calendar = Array.from({ length: new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate() }, (_, i) => {
    const day = new Date(today.getFullYear(), today.getMonth(), i + 1);
    const date = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
    return {
      date,
      count: filteredBookings.filter((booking) => booking.starts_at.slice(0, 10) === date).length
    };
  });
  return {
    total_bookings: filteredBookings.length,
    pending_bookings: filteredBookings.filter((booking) => booking.status === 'PENDING').length,
    completed_evaluations: completed.length,
    average_percentage: completed.length
      ? Math.round(
          (completed.reduce((sum, evaluation) => sum + Number(evaluation.percentage), 0) / completed.length) *
            100
        ) / 100
      : 0,
    upcoming: filteredBookings
      .filter((booking) => ['PENDING', 'APPROVED'].includes(booking.status) && new Date(booking.starts_at) >= today)
      .sort((a, b) => a.starts_at.localeCompare(b.starts_at))
      .slice(0, 8),
    latest_evaluations: termEvaluations.slice(0, 8),
    status_counts: statuses,
    semester_counts: semesterCounts,
    calendar
  };
}

export async function listSupervisionReports(params: { userId: string; isAdmin: boolean }) {
  const result = await requirePool().query(
    `SELECT r.id, r.teacher_id, u.full_name AS teacher_name, r.academic_year, r.semester,
       r.report_type, r.created_by, creator.full_name AS created_by_name, r.created_at
     FROM supervision_reports r
     LEFT JOIN users u ON u.id = r.teacher_id
     JOIN users creator ON creator.id = r.created_by
     ${params.isAdmin ? '' : 'WHERE r.teacher_id = $1 OR r.created_by = $1'}
     ORDER BY r.created_at DESC LIMIT 200`,
    params.isAdmin ? [] : [params.userId]
  );
  return result.rows;
}

export async function getSupervisionReportFile(
  reportId: string,
  userId: string,
  isAdmin: boolean
): Promise<{ id: string; drive_file_id: string; teacher_id: string | null; report_type: string } | null> {
  const result = await requirePool().query(
    `SELECT id, drive_file_id, teacher_id, report_type FROM supervision_reports
     WHERE id = $1 AND ($3::boolean OR teacher_id = $2 OR created_by = $2)`,
    [reportId, userId, isAdmin]
  );
  return result.rows[0] || null;
}
