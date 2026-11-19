/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * เทมเพลตเอกสารราชการขนาด A4 (บันทึกข้อความ / คำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง)
 * สำหรับสั่งพิมพ์หรือบันทึกเป็น PDF และส่งออกไฟล์ Word (.doc) ได้ทันที
 */

import React from 'react';
import {
  GARUDA_EMBLEM_SRC,
  SUPABASE_GARUDA_LOGO_URL,
  handleGarudaLogoError
} from '../../constants/brandingAssets.ts';
import { Printer, FileDown } from 'lucide-react';

export interface DutyOrderSnapshotRow {
  duty_date: string;
  duty_type: string;
  duty_type_label: string;
  checkpoint_name: string;
  time_slot: string;
  staff_name: string;
  staff_position: string;
}

export interface DutyOrderDocumentData {
  id: string;
  doc_template: 'OFFICIAL_ORDER' | 'OFFICIAL_MEMO';
  order_number: string;
  order_title: string;
  start_date: string;
  end_date: string;
  total_assignments: number;
  director_name: string;
  director_title: string;
  issuing_unit: string;
  assignments_snapshot: DutyOrderSnapshotRow[];
  created_by: string;
  created_at: string;
}

interface DutyOrderPrintSheetProps {
  order: DutyOrderDocumentData;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

function formatThaiFullDate(dateStr: string): string {
  try {
    const d = dateStr.length === 10 ? new Date(`${dateStr}T00:00:00`) : new Date(dateStr);
    return d.toLocaleDateString('th-TH', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  } catch {
    return dateStr;
  }
}

function formatThaiShortDateWithDay(dateStr: string): string {
  try {
    const d = new Date(`${dateStr}T00:00:00`);
    return d.toLocaleDateString('th-TH', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: '2-digit'
    });
  } catch {
    return dateStr;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const DutyOrderPrintSheet: React.FC<DutyOrderPrintSheetProps> = ({
  order,
  onShowToast
}) => {
  const handlePrintPdf = () => {
    window.print();
  };

  const handleDownloadWordDoc = () => {
    const isMemo = order.doc_template === 'OFFICIAL_MEMO';
    const rowsHtml = order.assignments_snapshot
      .map(
        (row, idx) => `
      <tr>
        <td style="text-align:center;">${idx + 1}</td>
        <td>${escapeHtml(formatThaiShortDateWithDay(row.duty_date))}</td>
        <td>${escapeHtml(row.duty_type_label)}</td>
        <td>${escapeHtml(row.checkpoint_name)} (${escapeHtml(row.time_slot)})</td>
        <td>${escapeHtml(row.staff_name)}<br/><span style="font-size:12px;color:#475569;">${escapeHtml(row.staff_position)}</span></td>
      </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html lang="th">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(order.order_title)}</title>
<style>
  @page { size: A4; margin: 20mm 18mm 20mm 24mm; }
  body { font-family: "TH SarabunPSK", "Sarabun", sans-serif; color: #0f172a; font-size: 16pt; line-height: 1.45; }
  .center { text-align: center; }
  .bold { font-weight: bold; }
  table.roster { width: 100%; border-collapse: collapse; margin-top: 14px; font-size: 14pt; }
  table.roster th, table.roster td { border: 1px solid #334155; padding: 6px 8px; vertical-align: top; }
  table.roster th { background: #f1f5f9; font-weight: bold; }
  .sign-block { margin-top: 36px; margin-left: 48%; text-align: center; }
</style>
</head>
<body>
  ${
    isMemo
      ? `
    <div class="center bold" style="font-size:22pt;">บันทึกข้อความ</div>
    <p><b>ส่วนราชการ</b> ${escapeHtml(order.issuing_unit)}</p>
    <p><b>ที่</b> ${escapeHtml(order.order_number)} &nbsp;&nbsp;&nbsp;&nbsp; <b>วันที่</b> ${escapeHtml(formatThaiFullDate(order.created_at))}</p>
    <p><b>เรื่อง</b> ${escapeHtml(order.order_title)}</p>
    <hr />
    <p><b>เรียน</b> ${escapeHtml(order.director_title)}</p>
    <p style="text-indent:2.5cm;">ด้วย ${escapeHtml(order.issuing_unit)} ได้จัดทำตารางปฏิบัติหน้าที่เวรประจำวัน เวรพูดหน้าเสาธง เวรตรวจความเรียบร้อยตอนเช้า และเวรรักษาการณ์วันหยุด ระหว่างวันที่ ${escapeHtml(formatThaiFullDate(order.start_date))} ถึงวันที่ ${escapeHtml(formatThaiFullDate(order.end_date))} รวมทั้งสิ้น ${order.total_assignments} รอบเวร เพื่อให้การดูแลนักเรียน นักศึกษา และรักษาความปลอดภัยอาคารสถานที่ของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยองเป็นไปด้วยความเรียบร้อย ดังบัญชีรายชื่อแนบท้ายนี้</p>
  `
      : `
    <div class="center bold" style="font-size:18pt;">คำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</div>
    <div class="center bold">${escapeHtml(order.order_number)}</div>
    <div class="center bold">เรื่อง ${escapeHtml(order.order_title)}</div>
    <div class="center" style="margin: 8px 0;">--------------------------------------------</div>
    <p style="text-indent:2.5cm;">เพื่อให้การดูแลความเรียบร้อย ความปลอดภัยของนักเรียน นักศึกษา อาคารสถานที่ และทรัพย์สินของทางราชการเป็นไปด้วยความเรียบร้อยและมีประสิทธิภาพ อาศัยอำนาจตามระเบียบกระทรวงศึกษาธิการและองค์การบริหารส่วนจังหวัดระยอง วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง จึงแต่งตั้งข้าราชการครูและบุคลากรทางการศึกษาปฏิบัติหน้าที่เวรระหว่างวันที่ ${escapeHtml(formatThaiFullDate(order.start_date))} ถึงวันที่ ${escapeHtml(formatThaiFullDate(order.end_date))} ดังต่อไปนี้</p>
  `
  }

  <table class="roster">
    <thead>
      <tr>
        <th style="width:44px;">ลำดับ</th>
        <th style="width:120px;">วัน / เดือน / ปี</th>
        <th style="width:160px;">ประเภทเวร</th>
        <th>จุดปฏิบัติหน้าที่ / ช่วงเวลา</th>
        <th style="width:190px;">ผู้รับผิดชอบเวร</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
  </table>

  <p style="text-indent:2.5cm; margin-top: 14px;">ทั้งนี้ ให้ผู้ที่ได้รับการแต่งตั้งปฏิบัติหน้าที่ด้วยความเคร่งครัด พร้อมบันทึกการเช็คอิน พิกัด GPS ภาพถ่าย และรายงานเหตุการณ์ประจำวันผ่านระบบ Duty &amp; Roster System ของวิทยาลัยฯ หากมีเหตุจำเป็นไม่สามารถปฏิบัติหน้าที่ได้ ให้ทำบันทึกขอเปลี่ยนเวรต่อผู้บังคับบัญชาล่วงหน้าอย่างน้อย 1 วันทำการ</p>

  <div class="sign-block">
    <p>สั่ง ณ วันที่ ${escapeHtml(formatThaiFullDate(order.created_at))}</p>
    <br /><br />
    <p>(${escapeHtml(order.director_name)})</p>
    <p>${escapeHtml(order.director_title)}</p>
  </div>
</body>
</html>`;

    const blob = new Blob(['\ufeff', html], { type: 'application/msword;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `คำสั่งเวร_วอท_ตากสินระยอง_${order.start_date}.doc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    onShowToast('ดาวน์โหลดเอกสารราชการ A4 (.doc) เรียบร้อยแล้ว');
  };

  const isMemo = order.doc_template === 'OFFICIAL_MEMO';

  return (
    <div className="space-y-4">
      {/* Toolbar (hidden in print) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 print:hidden">
        <div>
          <div className="text-xs font-bold text-slate-900">
            ตัวอย่างเอกสารราชการขนาด A4 พร้อมสั่งพิมพ์ / บันทึกเป็น PDF
          </div>
          <div className="text-xs text-slate-500 tabular-nums">
            {isMemo ? 'รูปแบบบันทึกข้อความ' : 'รูปแบบคำสั่งวิทยาลัยฯ'} · {order.order_number} · รวม{' '}
            {order.total_assignments} รอบเวร
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleDownloadWordDoc}
            className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <FileDown className="w-4 h-4 text-emerald-700" />
            <span>ดาวน์โหลดไฟล์ Word (.doc)</span>
          </button>
          <button
            type="button"
            onClick={handlePrintPdf}
            className="px-4 py-2 rounded-lg bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>สั่งพิมพ์ / บันทึกเป็น PDF (A4)</span>
          </button>
        </div>
      </div>

      {/* A4 Official Sheet */}
      <div className="bg-white border border-slate-300 rounded-xl shadow-sm mx-auto max-w-[210mm] p-8 sm:p-12 text-slate-900 print:border-0 print:shadow-none print:p-0 print:max-w-none">
        {isMemo ? (
          /* รูปแบบบันทึกข้อความ (ตราครุฑ 1.5 ซม. ซ้ายบน) */
          <div className="space-y-4 text-sm leading-relaxed">
            <div className="flex items-end justify-between border-b border-slate-300 pb-3">
              <img
                src={GARUDA_EMBLEM_SRC}
                data-supabase-src={SUPABASE_GARUDA_LOGO_URL}
                onError={handleGarudaLogoError}
                alt="ตราครุฑ"
                className="w-12 h-12 object-contain mix-blend-multiply"
              />
              <div className="flex-1 text-center pr-12">
                <h2 className="text-2xl font-bold text-slate-900">บันทึกข้อความ</h2>
              </div>
            </div>

            <div className="space-y-1.5 text-sm">
              <div>
                <span className="font-bold">ส่วนราชการ</span>{' '}
                <span>{order.issuing_unit}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <span className="font-bold">ที่</span>{' '}
                  <span className="tabular-nums">{order.order_number}</span>
                </div>
                <div>
                  <span className="font-bold">วันที่</span>{' '}
                  <span className="tabular-nums">{formatThaiFullDate(order.created_at)}</span>
                </div>
              </div>
              <div className="pb-2 border-b border-slate-300">
                <span className="font-bold">เรื่อง</span> <span>{order.order_title}</span>
              </div>
            </div>

            <div className="pt-1">
              <span className="font-bold">เรียน</span> {order.director_title}
            </div>

            <p className="indent-10 text-justify">
              ด้วย {order.issuing_unit} ได้จัดทำตารางปฏิบัติหน้าที่เวรประจำวัน เวรพูดหน้าเสาธง
              เวรตรวจความเรียบร้อยตอนเช้าตามจุดต่างๆ และเวรรักษาการณ์วันหยุด ระหว่างวันที่{' '}
              <span className="font-semibold tabular-nums">{formatThaiFullDate(order.start_date)}</span>{' '}
              ถึงวันที่{' '}
              <span className="font-semibold tabular-nums">{formatThaiFullDate(order.end_date)}</span>{' '}
              รวมทั้งสิ้น <span className="font-semibold tabular-nums">{order.total_assignments}</span>{' '}
              รอบเวร เพื่อให้การดูแลความเรียบร้อยและความปลอดภัยของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยองเป็นไปด้วยความเรียบร้อย
              ดังตารางรายชื่อผู้ปฏิบัติหน้าที่ด้านล่างนี้
            </p>
          </div>
        ) : (
          /* รูปแบบคำสั่งวิทยาลัยฯ (ตราครุฑ 3 ซม. กึ่งกลาง) */
          <div className="space-y-4 text-sm leading-relaxed">
            <div className="text-center space-y-1.5">
              <img
                src={GARUDA_EMBLEM_SRC}
                data-supabase-src={SUPABASE_GARUDA_LOGO_URL}
                onError={handleGarudaLogoError}
                alt="ตราครุฑ"
                className="w-20 h-20 object-contain mx-auto mix-blend-multiply"
              />
              <h2 className="text-lg font-bold text-slate-900">
                คำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
              </h2>
              <div className="font-bold text-sm tabular-nums">{order.order_number}</div>
              <div className="font-bold text-sm">เรื่อง {order.order_title}</div>
              <div className="text-slate-400 tracking-widest text-xs pt-1">
                --------------------------------------------
              </div>
            </div>

            <p className="indent-10 text-justify">
              เพื่อให้การดูแลความเรียบร้อย ความปลอดภัยของนักเรียน นักศึกษา อาคารสถานที่
              และทรัพย์สินของทางราชการเป็นไปด้วยความเรียบร้อยและมีประสิทธิภาพ
              วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง
              จึงแต่งตั้งข้าราชการครูและบุคลากรทางการศึกษาปฏิบัติหน้าที่เวรประจำวันและเวรรักษาการณ์
              ระหว่างวันที่{' '}
              <span className="font-semibold tabular-nums">{formatThaiFullDate(order.start_date)}</span>{' '}
              ถึงวันที่{' '}
              <span className="font-semibold tabular-nums">{formatThaiFullDate(order.end_date)}</span>{' '}
              ดังตารางแนบท้ายคำสั่งนี้
            </p>
          </div>
        )}

        {/* Roster Assignment Table */}
        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse border border-slate-400 text-xs">
            <thead>
              <tr className="bg-slate-100 text-slate-900">
                <th className="border border-slate-400 py-2 px-2 w-12 text-center">ลำดับ</th>
                <th className="border border-slate-400 py-2 px-2.5 w-32 text-left">วัน / เดือน / ปี</th>
                <th className="border border-slate-400 py-2 px-2.5 text-left">ประเภทเวร</th>
                <th className="border border-slate-400 py-2 px-2.5 text-left">จุดตรวจและช่วงเวลา</th>
                <th className="border border-slate-400 py-2 px-2.5 text-left">ผู้รับผิดชอบเวร</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {order.assignments_snapshot.map((row, idx) => (
                <tr key={`${row.duty_date}-${row.duty_type}-${idx}`}>
                  <td className="border border-slate-400 py-1.5 px-2 text-center">{idx + 1}</td>
                  <td className="border border-slate-400 py-1.5 px-2.5 whitespace-nowrap">
                    {formatThaiShortDateWithDay(row.duty_date)}
                  </td>
                  <td className="border border-slate-400 py-1.5 px-2.5 font-semibold">
                    {row.duty_type_label}
                  </td>
                  <td className="border border-slate-400 py-1.5 px-2.5">
                    <div>{row.checkpoint_name}</div>
                    <div className="text-[11px] text-slate-600">{row.time_slot}</div>
                  </td>
                  <td className="border border-slate-400 py-1.5 px-2.5">
                    <div className="font-semibold">{row.staff_name}</div>
                    <div className="text-[11px] text-slate-600">{row.staff_position}</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="indent-10 text-sm leading-relaxed text-justify mt-5">
          ทั้งนี้ ให้ผู้ที่ได้รับการแต่งตั้งปฏิบัติหน้าที่ด้วยความเคร่งครัด พร้อมบันทึกการเช็คอิน
          พิกัด GPS ภาพถ่ายบรรยากาศ และรายงานเหตุการณ์ประจำวันผ่านระบบบริหารจัดการเวรของวิทยาลัยฯ
          หากมีเหตุจำเป็นไม่สามารถปฏิบัติหน้าที่ได้ ให้ทำบันทึกขอเปลี่ยนเวรต่อผู้บังคับบัญชาล่วงหน้าอย่างน้อย 1 วันทำการ
        </p>

        {/* Signatory Block */}
        <div className="mt-10 flex justify-end">
          <div className="w-72 text-center space-y-2 text-sm">
            <div className="tabular-nums">สั่ง ณ วันที่ {formatThaiFullDate(order.created_at)}</div>
            <div className="h-12" />
            <div className="font-semibold">({order.director_name})</div>
            <div>{order.director_title}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
