/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Prompt 10: Budget, Encumbrance, Material Survey & LPA
 */

import React, { useState } from 'react';
import {
  Plus,
  ShieldCheck,
  AlertTriangle,
  Boxes,
  CheckCircle2,
  Lock,
  ArrowRight
} from 'lucide-react';
import {
  BudgetEncumbrance,
  MaterialRequisitionSurvey,
  InternalControlPKDocument
} from '../../types/phase3Schema';
import { User } from '../../types/schema';

interface Prompt10BudgetLpaViewProps {
  budgets: BudgetEncumbrance[];
  surveys: MaterialRequisitionSurvey[];
  pkDocs: InternalControlPKDocument[];
  currentUser: User;
  onRefresh: () => void;
  onShowToast: (msg: string) => void;
}

export const Prompt10BudgetLpaView: React.FC<Prompt10BudgetLpaViewProps> = ({
  budgets,
  surveys,
  pkDocs,
  onRefresh,
  onShowToast
}) => {
  const [selectedBudgetForEncumber, setSelectedBudgetForEncumber] = useState<BudgetEncumbrance | null>(null);
  const [encumberAmount, setEncumberAmount] = useState('250000');
  const [encumberReason, setEncumberReason] = useState('กันเงินสำหรับสัญญาจัดซื้อครุภัณฑ์การศึกษาประจำไตรมาส');

  const [isSurveyModalOpen, setIsSurveyModalOpen] = useState(false);
  const [branchName, setBranchName] = useState('ช่างยนต์และยานยนต์ไฟฟ้า (EV)');
  const [itemName, setItemName] = useState('');
  const [itemType, setItemType] = useState<'WORKSHOP_MATERIAL' | 'TRAINING_EQUIPMENT'>('TRAINING_EQUIPMENT');
  const [quantity, setQuantity] = useState('2');
  const [unitPrice, setUnitPrice] = useState('85000');
  const [priority, setPriority] = useState<'HIGH' | 'MEDIUM' | 'LOW'>('HIGH');
  const [justification, setJustification] = useState('รองรับการฝึกปฏิบัติของนักศึกษาตามหลักสูตร EEC');

  const [submitting, setSubmitting] = useState(false);

  const handleEncumber = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedBudgetForEncumber) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/budget/encumber', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          budget_id: selectedBudgetForEncumber.id,
          amount: Number(encumberAmount),
          reason: encumberReason
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setSelectedBudgetForEncumber(null);
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถกันเงินงบประมาณได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateSurvey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemName.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch('/api/operations/material-surveys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          department_branch: branchName,
          item_name: itemName,
          item_type: itemType,
          quantity: Number(quantity),
          estimated_unit_price: Number(unitPrice),
          priority,
          justification
        })
      });
      const data = await res.json();
      if (data.success) {
        onShowToast(data.message);
        setIsSurveyModalOpen(false);
        setItemName('');
        onRefresh();
      } else {
        onShowToast(data.error || 'ไม่สามารถบันทึกแบบสำรวจได้');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Budget Encumbrance Section */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                Prompt 10
              </span>
              <h3 className="text-base font-bold text-slate-900">ระบบควบคุมงบประมาณ & กันเงินอัตโนมัติ (Encumbrance)</h3>
            </div>
            <p className="text-xs text-slate-600 mt-1">
              ระบบกันเงินงบประมาณอัตโนมัติเมื่อมีการอนุมัติโครงการหรือจัดซื้อพัสดุ ป้องกันปัญหางบประมาณติดลบ
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {budgets.map((b) => {
            const usedPercent = Math.min(100, Math.round(((b.encumbered_amount + b.disbursed_amount) / b.total_allocated) * 100));
            const isWarning = b.status === 'WARNING_LOW';

            return (
              <div
                key={b.id}
                className="bg-slate-50 border border-slate-200 hover:border-emerald-300 rounded-xl p-4 flex flex-col justify-between transition"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {b.budget_code}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        isWarning
                          ? 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      }`}
                    >
                      {isWarning ? 'งบใกล้หมด (< 10%)' : 'งบปกติ'}
                    </span>
                  </div>

                  <h5 className="text-sm font-bold text-slate-900 mt-2 line-clamp-1">{b.budget_name}</h5>
                  <div className="text-[11px] text-slate-600 mt-0.5">ปีงบ {b.fiscal_year} • ไตรมาส {b.quarter}</div>

                  {/* Progress Bar */}
                  <div className="mt-3">
                    <div className="flex justify-between text-[11px] mb-1 font-mono">
                      <span className="text-slate-600">ผูกพันงบ: {usedPercent}%</span>
                      <span className="text-slate-900 font-bold">฿{b.total_allocated.toLocaleString()}</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden flex">
                      <div
                        className="bg-sky-500 h-full"
                        style={{ width: `${(b.disbursed_amount / b.total_allocated) * 100}%` }}
                        title="เบิกจ่ายจริง"
                      />
                      <div
                        className="bg-amber-500 h-full"
                        style={{ width: `${(b.encumbered_amount / b.total_allocated) * 100}%` }}
                        title="กันเงินไว้ (Encumbered)"
                      />
                    </div>
                  </div>

                  {/* Breakdown */}
                  <div className="mt-3 pt-3 border-t border-slate-200 grid grid-cols-2 gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-500 block text-[10px]">กันเงินไว้แล้ว:</span>
                      <span className="font-mono text-amber-700 font-semibold">
                        ฿{b.encumbered_amount.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">คงเหลือเบิกได้:</span>
                      <span className="font-mono text-emerald-700 font-bold">
                        ฿{b.remaining_usable.toLocaleString()}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedBudgetForEncumber(b)}
                  className="mt-4 w-full py-1.5 rounded-lg bg-white hover:bg-amber-50 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer border border-slate-300"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                  <span>บันทึกกันเงิน (Encumber)</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Material Requisition Survey Section */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Boxes className="w-5 h-5 text-sky-600" />
              <span>ระบบสำรวจความต้องการวัสดุฝึก / ครุภัณฑ์ (ส่งต่อโมดูลพัสดุ)</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              แบบสำรวจจาก 7 สาขาวิชา ส่งข้อมูลเชื่อมโยงไปยังโมดูลจัดซื้อจัดจ้างแบบไร้รอยต่อ
            </p>
          </div>
          <button
            onClick={() => setIsSurveyModalOpen(true)}
            className="px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-semibold text-xs flex items-center gap-1.5 transition cursor-pointer shadow-xs"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่มรายการสำรวจใหม่</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[11px] uppercase font-bold">
              <tr>
                <th className="py-2.5 px-3">รหัสสำรวจ</th>
                <th className="py-2.5 px-3">สาขาวิชา</th>
                <th className="py-2.5 px-3">รายการวัสดุ/ครุภัณฑ์</th>
                <th className="py-2.5 px-3">จำนวน</th>
                <th className="py-2.5 px-3">ประมาณการรวม</th>
                <th className="py-2.5 px-3">ความจำเป็น</th>
                <th className="py-2.5 px-3">สถานะเชื่อมโยงพัสดุ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {surveys.map((s) => (
                <tr key={s.id} className="hover:bg-sky-50/40 transition">
                  <td className="py-3 px-3 font-mono font-bold text-sky-700">{s.survey_code}</td>
                  <td className="py-3 px-3 text-slate-700 font-medium">{s.department_branch}</td>
                  <td className="py-3 px-3">
                    <div className="text-slate-900 font-semibold">{s.item_name}</div>
                    <div className="text-[11px] text-slate-500 line-clamp-1">{s.justification}</div>
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-700">
                    {s.quantity} {s.unit}
                  </td>
                  <td className="py-3 px-3 font-mono font-bold text-slate-900">
                    ฿{s.total_estimated_price.toLocaleString()}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        s.priority === 'HIGH'
                          ? 'bg-rose-50 text-rose-700 border-rose-200'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {s.priority === 'HIGH' ? 'เร่งด่วนสูง' : 'ปกติ'}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1 w-max">
                      <ArrowRight className="w-3 h-3 text-blue-600" />
                      <span>{s.procurement_status === 'PR_ISSUED' ? 'ออก PR แล้ว' : 'ส่งต่อพัสดุแล้ว'}</span>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Internal Control PK.1 / PK.4 / PK.5 & LPA Assessment */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-4">
          <div>
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-purple-600" />
              <span>ระบบควบคุมภายใน (แบบ ปค.1, ปค.4, ปค.5) & ประเมิน LPA อบจ.ระยอง</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              สร้างรายงานการควบคุมภายในอัตโนมัติ และจัดเก็บหลักฐานตัวชี้วัดประสิทธิภาพ อปท. (LPA) ส่งกองการศึกษาฯ
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {pkDocs.map((doc) => (
            <div key={doc.id} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold font-mono px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                  {doc.document_number}
                </span>
                <span className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  คะแนน LPA: {doc.lpa_score}/100
                </span>
              </div>
              <h5 className="text-sm font-bold text-slate-900">{doc.title}</h5>

              {doc.risk_assessment && doc.risk_assessment.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-200">
                  <span className="text-[11px] text-slate-500 uppercase font-semibold">ปัจจัยเสี่ยงและการควบคุม:</span>
                  {doc.risk_assessment.map((r, i) => (
                    <div key={i} className="text-xs bg-white p-2.5 rounded-lg border border-slate-200">
                      <div className="text-slate-900 font-semibold flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 flex-shrink-0" />
                        <span>{r.risk_factor}</span>
                      </div>
                      <div className="text-[11px] text-slate-600 mt-1 pl-5">
                        <span className="text-slate-500 font-semibold">มาตรการ:</span> {r.mitigation_measure}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-2 flex items-center justify-between text-[11px] text-slate-600">
                <span className="flex items-center gap-1 text-emerald-700 font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>ส่งกองการศึกษา อบจ.ระยอง แล้ว</span>
                </span>
                <span className="text-slate-600">ปีงบประมาณ {doc.fiscal_year}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Modal: Encumber Budget */}
      {selectedBudgetForEncumber && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Lock className="w-5 h-5 text-amber-600" />
              <span>บันทึกกันเงินงบประมาณ (Encumbrance)</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              รายการ: <span className="text-slate-900 font-bold">{selectedBudgetForEncumber.budget_name}</span>
            </p>
            <div className="text-xs text-emerald-700 font-mono font-bold mt-1">
              ยอดคงเหลือที่เบิกได้: ฿{selectedBudgetForEncumber.remaining_usable.toLocaleString()}
            </div>

            <form onSubmit={handleEncumber} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">จำนวนเงินที่ต้องการกัน (บาท)</label>
                <input
                  type="number"
                  required
                  value={encumberAmount}
                  onChange={(e) => setEncumberAmount(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">เหตุผลในการกันเงิน</label>
                <textarea
                  rows={2}
                  required
                  value={encumberReason}
                  onChange={(e) => setEncumberReason(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setSelectedBudgetForEncumber(null)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังบันทึก...' : 'ยืนยันการกันเงิน'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: New Material Survey */}
      {isSurveyModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-6 shadow-2xl animate-in zoom-in-95">
            <h4 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Boxes className="w-5 h-5 text-sky-600" />
              <span>แบบสำรวจความต้องการวัสดุฝึก / ครุภัณฑ์ใหม่</span>
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              ข้อมูลจะถูกส่งต่อไปยังโมดูลงานพัสดุและจัดซื้อจัดจ้างทันที
            </p>

            <form onSubmit={handleCreateSurvey} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">สาขาวิชา</label>
                <select
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                >
                  <option value="ช่างยนต์และยานยนต์ไฟฟ้า (EV)">ช่างยนต์และยานยนต์ไฟฟ้า (EV)</option>
                  <option value="แมคคาทรอนิกส์และหุ่นยนต์">แมคคาทรอนิกส์และหุ่นยนต์</option>
                  <option value="ช่างไฟฟ้ากำลังและการควบคุมอัตโนมัติ">ช่างไฟฟ้ากำลังและการควบคุมอัตโนมัติ</option>
                  <option value="เทคโนโลยีสารสนเทศและ AI">เทคโนโลยีสารสนเทศและ AI</option>
                  <option value="การจัดการโลจิสติกส์ EEC">การจัดการโลจิสติกส์ EEC</option>
                  <option value="การบัญชีดิจิทัล">การบัญชีดิจิทัล</option>
                  <option value="ช่างอิเล็กทรอนิกส์">ช่างอิเล็กทรอนิกส์</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อรายการวัสดุ/ครุภัณฑ์</label>
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="เช่น ชุดเซนเซอร์ตรวจจับความร้อนอินฟราเรดสำหรับแขนกล"
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 placeholder-slate-400 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ประเภท</label>
                  <select
                    value={itemType}
                    onChange={(e) => setItemType(e.target.value as 'WORKSHOP_MATERIAL' | 'TRAINING_EQUIPMENT')}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                  >
                    <option value="TRAINING_EQUIPMENT">ครุภัณฑ์การศึกษา</option>
                    <option value="WORKSHOP_MATERIAL">วัสดุฝึกปฏิบัติการ</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ระดับความเร่งด่วน</label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as 'HIGH' | 'MEDIUM' | 'LOW')}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                  >
                    <option value="HIGH">เร่งด่วนสูง (High)</option>
                    <option value="MEDIUM">ปกติ (Medium)</option>
                    <option value="LOW">ต่ำ (Low)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">จำนวน</label>
                  <input
                    type="number"
                    required
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ราคาประมาณการต่อหน่วย (บาท)</label>
                  <input
                    type="number"
                    required
                    value={unitPrice}
                    onChange={(e) => setUnitPrice(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">เหตุผลความจำเป็น</label>
                <textarea
                  rows={2}
                  value={justification}
                  onChange={(e) => setJustification(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsSurveyModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold cursor-pointer shadow-xs"
                >
                  {submitting ? 'กำลังส่งข้อมูล...' : 'ส่งแบบสำรวจไปงานพัสดุ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
