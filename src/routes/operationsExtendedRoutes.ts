/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Phase 3 Extended Router: Prompts 16, 17, 18 (.docx Generator) — 100% PostgreSQL Backed
 */

import { Router } from 'express';
import type { Request, Response } from 'express';
import {
  Document,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  Packer,
  HeadingLevel
} from 'docx';

import { generateLiveOfficialOrderData } from '../services/phase3ExtendedData.ts';
import type {
  MouAgreement,
  SkillStandardExam,
  IncubatorProject,
  SarabanDocument,
  PersonnelHrisRecord,
  AssetInventoryItem,
  ProcurementRequisition,
  FacilityAndVehicleBooking
} from '../types/phase3ExtendedSchema.ts';
import type { Department, SystemModule, ModuleAssignment, User, DataRecord, SystemAuditLog } from '../types/schema.ts';
import {
  DatabaseUnavailableError,
  dbListEntries,
  dbInsertEntry,
  dbUpdateEntry,
  dbCreateDocument
} from '../db/pgRepository.ts';

interface ExtendedDependencies {
  getDepartments: () => Promise<Department[]>;
  getModules: () => Promise<SystemModule[]>;
  getModuleAssignments: () => Promise<ModuleAssignment[]>;
  getUsers: () => Promise<User[]>;
  getCurrentUserId: (req: Request) => string;
  addDataRecord: (rec: DataRecord) => Promise<unknown>;
  addAuditLog: (log: SystemAuditLog) => Promise<void>;
}

function handleDbError(res: Response, err: any) {
  if (err instanceof DatabaseUnavailableError || err?.statusCode === 503) {
    return res.status(503).json({ success: false, error: err.message });
  }
  console.error('[ExtendedOperations DB Error]', err?.message || err);
  return res.status(500).json({ success: false, error: err?.message || 'Database query error' });
}

export function createOperationsExtendedRouter(deps: ExtendedDependencies) {
  const router = Router();
  const DOMAIN = 'extended_ops';

  // --------------------------------------------------------------------------
  // BUNDLE ENDPOINT: All Phase 3 Extended Data from PostgreSQL
  // --------------------------------------------------------------------------
  router.get('/all', async (_req: Request, res: Response) => {
    try {
      const [
        mous,
        skillExams,
        incubators,
        sarabanDocs,
        hrisPersonnel,
        assetItems,
        procurements,
        facilityBookings
      ] = await Promise.all([
        dbListEntries<MouAgreement>(DOMAIN, 'mou'),
        dbListEntries<SkillStandardExam>(DOMAIN, 'skill_exam'),
        dbListEntries<IncubatorProject>(DOMAIN, 'incubator'),
        dbListEntries<SarabanDocument>(DOMAIN, 'saraban_doc'),
        dbListEntries<PersonnelHrisRecord>(DOMAIN, 'hris_person'),
        dbListEntries<AssetInventoryItem>(DOMAIN, 'asset_item'),
        dbListEntries<ProcurementRequisition>(DOMAIN, 'procurement'),
        dbListEntries<FacilityAndVehicleBooking>(DOMAIN, 'facility_booking')
      ]);

      res.json({
        success: true,
        data: {
          mous,
          skillExams,
          incubators,
          sarabanDocs,
          hrisPersonnel,
          assetItems,
          procurements,
          facilityBookings
        }
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // PROMPT 16: MOU, Skills Testing & Incubation
  // --------------------------------------------------------------------------
  router.post('/mous', async (req: Request, res: Response) => {
    try {
      const { partner_name, partner_type, signing_date, expiration_date, key_objectives, responsible_lead } = req.body;
      if (!partner_name) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุชื่อหน่วยงาน/สถานประกอบการ' });
      }

      const userId = deps.getCurrentUserId(req);
      const existing = await dbListEntries<MouAgreement>(DOMAIN, 'mou');
      const nextNo = `MOU-RY-2567-${String(existing.length + 1).padStart(3, '0')}`;
      const newMou: MouAgreement = {
        id: `mou-${Date.now()}`,
        mou_number: nextNo,
        partner_name,
        partner_type: partner_type || 'INDUSTRIAL_ENTERPRISE',
        signing_date: signing_date || new Date().toISOString().split('T')[0],
        expiration_date: expiration_date || '2027-12-31',
        days_remaining: 365,
        status: 'ACTIVE',
        key_objectives: key_objectives || 'พัฒนาหลักสูตรและการรับนักศึกษาฝึกงานทวิภาคี',
        responsible_lead: responsible_lead || 'หัวหน้ากลุ่มงานกลยุทธ์และความร่วมมือ',
        activities: []
      };

      await dbInsertEntry(DOMAIN, 'mou', `${newMou.mou_number} ${newMou.partner_name}`, newMou.status, newMou, userId);

      await dbCreateDocument({
        doc_number: newMou.mou_number,
        doc_type: 'MOU_CONTRACT',
        title: `ข้อตกลงความร่วมมือ (MOU): ${newMou.partner_name}`,
        description: newMou.key_objectives,
        module_id: 'mod-strat-01',
        status: 'ACTIVE',
        created_by_user_id: userId
      });

      await deps.addDataRecord({
        id: `rec-mou-${Date.now()}`,
        record_code: newMou.mou_number,
        module_id: 'mod-strat-01',
        title: `ทำข้อตกลงความร่วมมือ MOU: ${newMou.partner_name}`,
        record_type: 'MOU_CONTRACT',
        status: 'APPROVED',
        payload: { partner: newMou.partner_name, expiration: newMou.expiration_date },
        created_by_user_id: userId,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      });

      res.status(201).json({
        success: true,
        message: `บันทึกข้อตกลงความร่วมมือ (MOU) เลขที่ ${newMou.mou_number} ลงฐานข้อมูลสำเร็จ`,
        data: newMou
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/incubators', async (req: Request, res: Response) => {
    try {
      const { project_name, branch_category, advisor_teacher, maker_space_booked, maker_space_facility, seed_funding_amount } = req.body;
      if (!project_name) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุชื่อโครงงานนวัตกรรม' });
      }

      const userId = deps.getCurrentUserId(req);
      const existing = await dbListEntries<IncubatorProject>(DOMAIN, 'incubator');
      const nextCode = `INCU-67-${String(existing.length + 1).padStart(3, '0')}`;
      const seedAmt = Number(seed_funding_amount) || 50000;

      const newIncu: IncubatorProject = {
        id: `incu-${Date.now()}`,
        project_code: nextCode,
        project_name,
        branch_category: branch_category || 'นวัตกรรมหุ่นยนต์และปัญญาประดิษฐ์',
        team_members: ['นักศึกษาแกนนำ 1', 'นักศึกษาแกนนำ 2'],
        advisor_teacher: advisor_teacher || 'อาจารย์ที่ปรึกษาโครงงาน',
        stage: 'PROTOTYPE_MAKER',
        maker_space_booked: Boolean(maker_space_booked),
        maker_space_facility: maker_space_facility || 'Maker Space Lab 1 (CNC & 3D Printer)',
        seed_funding_amount: seedAmt,
        current_balance: seedAmt,
        revenue_expenses: [
          {
            id: `tx-${Date.now()}`,
            date: new Date().toISOString().split('T')[0],
            type: 'INCOME_SALES',
            amount: seedAmt,
            description: 'เงินทุนหมุนเวียนตั้งต้นจากศูนย์บ่มเพาะ อบจ.ระยอง'
          }
        ]
      };

      await dbInsertEntry(DOMAIN, 'incubator', `${newIncu.project_code} ${newIncu.project_name}`, newIncu.stage, newIncu, userId);

      res.status(201).json({
        success: true,
        message: `ขึ้นทะเบียนโครงงานนวัตกรรม ${newIncu.project_code} ลงฐานข้อมูลสำเร็จ`,
        data: newIncu
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // PROMPT 17: e-Saraban, HRIS, Assets & Facilities
  // --------------------------------------------------------------------------
  router.post('/saraban/create', async (req: Request, res: Response) => {
    try {
      const { doc_number, subject, book_type, direction, from_source, to_destination, sender_or_receiver, urgency, secret_level, module_id } = req.body;
      if (!subject) {
        return res.status(400).json({ success: false, error: 'กรุณาระบุเรื่องหนังสือราชการ' });
      }
      const userId = deps.getCurrentUserId(req);
      const resolvedBookType: SarabanDocument['book_type'] =
        book_type || (direction === 'OUTBOUND' ? 'OUTGOING' : 'INCOMING');
      const doc: SarabanDocument = {
        id: `doc-sar-${Date.now()}`,
        doc_number: doc_number || `ศธ 0503/${String(Date.now()).slice(-4)}`,
        book_type: resolvedBookType,
        subject,
        from_source: from_source || sender_or_receiver || 'องค์การบริหารส่วนจังหวัดระยอง',
        to_destination: to_destination || 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
        urgency: urgency || 'NORMAL',
        secret_level: secret_level || 'NORMAL',
        status: 'PROPOSED_TO_DIRECTOR',
        registered_at: new Date().toISOString(),
        endorsement_notes: []
      };
      await dbInsertEntry(DOMAIN, 'saraban_doc', `${doc.doc_number} ${doc.subject}`, doc.status, doc, userId);
      await dbCreateDocument({
        doc_number: doc.doc_number,
        doc_type: 'SARABAN_DOCUMENT',
        title: doc.subject,
        module_id: module_id || 'mod-res-01',
        status: 'ACTIVE',
        created_by_user_id: userId
      });
      res.status(201).json({ success: true, message: 'ลงทะเบียนหนังสือสารบรรณลงฐานข้อมูลสำเร็จ', data: doc });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/saraban/endorse', async (req: Request, res: Response) => {
    try {
      const { doc_id, comment, signature_svg } = req.body;
      const currentUserId = deps.getCurrentUserId(req);
      const users = await deps.getUsers();
      const caller = users.find((u) => u.id === currentUserId);
      const now = new Date().toISOString();

      const updated = await dbUpdateEntry<SarabanDocument>(DOMAIN, doc_id, (doc) => {
        const nextDoc: SarabanDocument = {
          ...doc,
          status: 'ENDORSED',
          endorsement_notes: [
            ...(doc.endorsement_notes || []),
            {
              user_id: currentUserId,
              user_name: caller?.full_name || 'ผู้บริหารวิทยาลัยฯ',
              role_title: caller?.position_title || 'ผู้บริหาร',
              comment: comment || 'ทราบ ดำเนินการตามระเบียบ',
              signed_at: now,
              signature_svg:
                signature_svg ||
                `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="120" height="30"><text x="5" y="20" fill="%2310b981" font-family="cursive" font-size="14">${caller?.full_name || 'Signed'}</text></svg>`
            }
          ]
        };
        return { title: `${nextDoc.doc_number} ${nextDoc.subject}`, status: nextDoc.status, data: nextDoc };
      });

      if (!updated) {
        return res.status(404).json({ success: false, error: 'ไม่พบหนังสือราชการที่ระบุในฐานข้อมูล' });
      }

      res.json({
        success: true,
        message: `เกษียนหนังสือราชการ "${updated.doc_number}" พร้อมลงนามดิจิทัลสำเร็จ`,
        data: updated
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/hris/leave', async (req: Request, res: Response) => {
    try {
      const { employee_id, leave_type, start_date, end_date, days_count, reason } = req.body;
      const allHris = await dbListEntries<PersonnelHrisRecord>(DOMAIN, 'hris_person');
      const currentUserId = deps.getCurrentUserId(req);
      const users = await deps.getUsers();
      const caller = users.find((u) => u.id === currentUserId);
      let emp = allHris.find((p) => p.employee_id === employee_id || p.id === employee_id);

      const days = Number(days_count) || 1;
      const newLeave = {
        id: `lv-${Date.now()}`,
        leave_type: (leave_type || 'BUSINESS') as 'SICK' | 'BUSINESS' | 'VACATION',
        start_date: start_date || new Date().toISOString().split('T')[0],
        end_date: end_date || new Date().toISOString().split('T')[0],
        days_count: days,
        reason: reason || 'ติดภารกิจส่วนตัว',
        status: 'APPROVED' as const,
        approved_by: caller?.full_name || 'ผู้บริหารระบบ'
      };

      if (!emp) {
        emp = {
          id: `hr-${Date.now()}`,
          employee_id: employee_id || caller?.username || 'EMP-NEW',
          full_name: caller?.full_name || 'บุคลากรวิทยาลัยฯ',
          position: caller?.position_title || 'เจ้าหน้าที่',
          department_id: caller?.department_id || 'dept-res',
          employment_type: 'PAO_GOV_EMPLOYEE',
          leave_balance: { sick_leave_days: 30, business_leave_days: 10, vacation_leave_days: 10 },
          leave_requests: [newLeave]
        };
        if (leave_type === 'SICK') emp.leave_balance.sick_leave_days = Math.max(0, 30 - days);
        else if (leave_type === 'BUSINESS') emp.leave_balance.business_leave_days = Math.max(0, 10 - days);
        else if (leave_type === 'VACATION') emp.leave_balance.vacation_leave_days = Math.max(0, 10 - days);
        await dbInsertEntry(DOMAIN, 'hris_person', emp.full_name, 'ACTIVE', emp, currentUserId);
      } else {
        emp = (await dbUpdateEntry<PersonnelHrisRecord>(DOMAIN, emp.id, (cur) => {
          const bal = { ...cur.leave_balance };
          if (leave_type === 'SICK') bal.sick_leave_days = Math.max(0, bal.sick_leave_days - days);
          else if (leave_type === 'BUSINESS') bal.business_leave_days = Math.max(0, bal.business_leave_days - days);
          else if (leave_type === 'VACATION') bal.vacation_leave_days = Math.max(0, bal.vacation_leave_days - days);
          const next = { ...cur, leave_balance: bal, leave_requests: [newLeave, ...(cur.leave_requests || [])] };
          return { title: next.full_name, status: 'ACTIVE', data: next };
        }))!;
      }

      res.status(201).json({
        success: true,
        message: `บันทึกใบลาออนไลน์สำหรับ ${emp.full_name} (${days} วัน) ลงฐานข้อมูลเรียบร้อยแล้ว`,
        data: emp
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post('/facilities/book', async (req: Request, res: Response) => {
    try {
      const { category, resource_name, start_time, end_time, objective } = req.body;
      const currentUserId = deps.getCurrentUserId(req);
      const users = await deps.getUsers();
      const caller = users.find((u) => u.id === currentUserId);
      const existing = await dbListEntries<FacilityAndVehicleBooking>(DOMAIN, 'facility_booking');

      const newBooking: FacilityAndVehicleBooking = {
        id: `fb-${Date.now()}`,
        booking_code: `BK-2567-${String(existing.length + 1).padStart(3, '0')}`,
        category: category || 'MEETING_ROOM',
        resource_name: resource_name || 'ห้องประชุมสุพรรณิการ์ 1',
        requester_name: caller?.full_name || 'บุคลากรวิทยาลัยฯ',
        start_time: start_time || '2026-11-20 09:00',
        end_time: end_time || '2026-11-20 12:00',
        objective: objective || 'ใช้เพื่อภารกิจการจัดการศึกษาและประชุมราชการ',
        status: 'APPROVED'
      };

      await dbInsertEntry(DOMAIN, 'facility_booking', `${newBooking.booking_code} ${newBooking.resource_name}`, newBooking.status, newBooking, currentUserId);

      res.status(201).json({
        success: true,
        message: `จอง ${newBooking.resource_name} (รหัส: ${newBooking.booking_code}) ลงฐานข้อมูลเรียบร้อยแล้ว`,
        data: newBooking
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  // --------------------------------------------------------------------------
  // PROMPT 18: Live Official Order & Announcement Generator (.docx Export)
  // --------------------------------------------------------------------------
  router.get(['/orders/live-sync', '/live-sync'], async (req: Request, res: Response) => {
    try {
      const docType = (req.query.type as any) || 'DUTY_ASSIGNMENT_ORDER';
      const scopeDeptId = (req.query.department_id as string) || null;

      const [departments, modules, assignments, users] = await Promise.all([
        deps.getDepartments(),
        deps.getModules(),
        deps.getModuleAssignments(),
        deps.getUsers()
      ]);

      const orderDoc = generateLiveOfficialOrderData(
        departments,
        modules,
        assignments,
        users,
        docType,
        scopeDeptId
      );

      res.json({
        success: true,
        message: 'ซิงค์ข้อมูลโครงสร้างกลุ่มงานและโมดูลจาก PostgreSQL ล่าสุดสำเร็จ 100%',
        data: orderDoc
      });
    } catch (err) {
      handleDbError(res, err);
    }
  });

  router.post(['/orders/export-docx', '/export-docx'], async (req: Request, res: Response) => {
    try {
      const {
        title,
        legal_reference,
        preamble_text,
        signer_name,
        signer_position,
        effective_date_th,
        appendix_data
      } = req.body;

      const appendix: any[] = Array.isArray(appendix_data) ? appendix_data : [];

      const tableRows: TableRow[] = [
        new TableRow({
          tableHeader: true,
          children: [
            new TableCell({ width: { size: 10, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: 'ลำดับ', alignment: AlignmentType.CENTER })] }),
            new TableCell({ width: { size: 25, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: 'กลุ่มงาน / หัวหน้ากลุ่มงาน', alignment: AlignmentType.CENTER })] }),
            new TableCell({ width: { size: 30, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: 'งานย่อยที่สังกัด (ซิงค์จาก Canvas)', alignment: AlignmentType.CENTER })] }),
            new TableCell({ width: { size: 20, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: 'ผู้รับผิดชอบงาน', alignment: AlignmentType.CENTER })] }),
            new TableCell({ width: { size: 15, type: WidthType.PERCENTAGE }, children: [new Paragraph({ text: 'หมายเหตุ', alignment: AlignmentType.CENTER })] })
          ]
        })
      ];

      appendix.forEach((dept, dIdx) => {
        const modules = dept.modules || [];
        if (modules.length === 0) {
          tableRows.push(
            new TableRow({
              children: [
                new TableCell({ children: [new Paragraph({ text: String(dIdx + 1), alignment: AlignmentType.CENTER })] }),
                new TableCell({ children: [new Paragraph({ text: `${dept.dept_name}\n(${dept.head_name})` })] }),
                new TableCell({ children: [new Paragraph({ text: '(ไม่มีโมดูลงานสังกัด)' })] }),
                new TableCell({ children: [new Paragraph({ text: '-' })] }),
                new TableCell({ children: [new Paragraph({ text: 'Active' })] })
              ]
            })
          );
        } else {
          modules.forEach((mod: any, mIdx: number) => {
            tableRows.push(
              new TableRow({
                children: [
                  new TableCell({ children: [new Paragraph({ text: mIdx === 0 ? String(dIdx + 1) : '', alignment: AlignmentType.CENTER })] }),
                  new TableCell({ children: [new Paragraph({ text: mIdx === 0 ? `${dept.dept_name}\n(${dept.head_name})` : '' })] }),
                  new TableCell({
                    children: [
                      new Paragraph({
                        children: [
                          new TextRun({ text: mod.module_name, bold: true }),
                          new TextRun({ text: ` (${mod.module_code})`, italics: true })
                        ]
                      })
                    ]
                  }),
                  new TableCell({ children: [new Paragraph({ text: mod.lead_name || 'ผู้รับผิดชอบงาน' })] }),
                  new TableCell({ children: [new Paragraph({ text: 'มอบหมายปฏิบัติงาน' })] })
                ]
              })
            );
          });
        }
      });

      const doc = new Document({
        styles: {
          default: {
            document: {
              run: { font: 'TH SarabunPSK', size: 32 }
            }
          }
        },
        sections: [
          {
            properties: {
              page: { margin: { top: 1440, right: 1440, bottom: 1440, left: 1700 } }
            },
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [new TextRun({ text: '⚜ ตราครุฑ ⚜\n', bold: true, size: 40 })]
              }),
              new Paragraph({
                text: title || 'คำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
                alignment: AlignmentType.CENTER,
                heading: HeadingLevel.HEADING_1,
                spacing: { after: 300 }
              }),
              new Paragraph({
                text: `       ${legal_reference || 'อาศัยอำนาจตามระเบียบกระทรวงมหาดไทยว่าด้วยการจัดการศึกษาขององค์กรปกครองส่วนท้องถิ่น'}`,
                alignment: AlignmentType.JUSTIFIED,
                spacing: { after: 200 }
              }),
              new Paragraph({
                text: `       ${preamble_text || 'จึงมอบหมายหน้าที่และภาระงานรับผิดชอบแก่บุคลากรในสังกัดทั้ง ๕ กลุ่มงาน ตามรายละเอียดบัญชีแนบท้ายคำสั่งนี้'}`,
                alignment: AlignmentType.JUSTIFIED,
                spacing: { after: 300 }
              }),
              new Paragraph({
                text: `       ${effective_date_th || 'สั่ง ณ วันที่ ๑๕ พฤศจิกายน พ.ศ. ๒๕๖๗'}`,
                alignment: AlignmentType.LEFT,
                spacing: { after: 400 }
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({ text: `(ลงชื่อ)........................................................\n` }),
                  new TextRun({ text: `(${signer_name || 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง'})\n`, bold: true }),
                  new TextRun({ text: `${signer_position || 'ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง'}\n` })
                ],
                spacing: { after: 600 }
              }),
              new Paragraph({
                text: 'บัญชีแนบท้ายคำสั่ง (จัดโครงสร้างและบุคลากรจาก Bubble Canvas ล่าสุด)',
                alignment: AlignmentType.CENTER,
                heading: HeadingLevel.HEADING_2,
                spacing: { before: 400, after: 200 }
              }),
              new Table({ rows: tableRows, width: { size: 100, type: WidthType.PERCENTAGE } })
            ]
          }
        ]
      });

      const docxBuffer = await Packer.toBuffer(doc);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', 'attachment; filename="Official-Order-Taksin-Rayong.docx"');
      res.send(docxBuffer);
    } catch (err: any) {
      console.error('Failed to generate docx:', err);
      res.status(500).json({ success: false, error: `ไม่สามารถสร้างไฟล์ .docx ได้: ${err.message}` });
    }
  });

  return { router };
}
