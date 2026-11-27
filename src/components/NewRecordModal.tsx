/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { SystemModule, Department, RecordType } from '../types/schema.ts';
import { useAcademicFiscalCalendar } from '../utils/academicFiscalCalendar.ts';
import { X, Plus, Sparkles, AlertCircle } from 'lucide-react';

interface NewRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  modules: (SystemModule & { current_department?: Department | null })[];
  onRecordCreated: () => void;
}

export const NewRecordModal: React.FC<NewRecordModalProps> = ({
  isOpen,
  onClose,
  modules,
  onRecordCreated
}) => {
  // All React Hooks strictly at top of component (above early return)
  const { fiscalYears, currentFiscalYear } = useAcademicFiscalCalendar();
  const [selectedModuleId, setSelectedModuleId] = useState<string>(modules[0]?.id || '');
  const [recordType, setRecordType] = useState<RecordType>('PROJECT');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState<string>('0');
  const [fiscalYear, setFiscalYear] = useState<number>(() => currentFiscalYear);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFiscalYear(currentFiscalYear);
  }, [currentFiscalYear]);

  if (!isOpen) return null;

  const currentModule = modules.find((m) => m.id === selectedModuleId);
  const resolvedDept = currentModule?.current_department;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModuleId || !title) {
      setError('กรุณาระบุโมดูลและชื่อรายการ');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/data-records', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          module_id: selectedModuleId, // STRICT: Tied to module_id only!
          record_type: recordType,
          title,
          description,
          amount: parseFloat(amount) || 0,
          payload: {
            fiscal_year: fiscalYear,
            created_via: 'Decoupled Architect Console',
            module_code: currentModule?.code,
            college: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง'
          },
          created_by_user_id: 'usr-001'
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to create record');
      }

      onRecordCreated();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการบันทึกข้อมูล');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-emerald-50/70 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center border border-emerald-200">
              <Plus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">สร้างรายการธุรกรรมใหม่ (Decoupled Record)</h3>
              <p className="text-xs text-slate-600">ผูกกับ module_id โดยตรง ไม่ขึ้นกับ dept_id</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Module Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              1. สังกัดโมดูลงาน (Target Module ID)
            </label>
            <select
              value={selectedModuleId}
              onChange={(e) => setSelectedModuleId(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-sans"
            >
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  [{m.code}] {m.name_th}
                </option>
              ))}
            </select>
            {resolvedDept && (
              <div className="mt-1 text-[11px] text-amber-700 font-semibold flex items-center gap-1 font-sans">
                <Sparkles className="w-3 h-3 text-amber-600" />
                <span>กลุ่มงานปัจจุบันที่สังเคราะห์ได้: {resolvedDept.name_th}</span>
              </div>
            )}
          </div>

          {/* Record Type */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              2. ประเภทธุรกรรม (Record Type)
            </label>
            <select
              value={recordType}
              onChange={(e) => setRecordType(e.target.value as RecordType)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
            >
              <option value="PROJECT">PROJECT (งานโครงการ)</option>
              <option value="BUDGET_ENCUMBRANCE">BUDGET_ENCUMBRANCE (การกันเงินงบประมาณ)</option>
              <option value="STUDENT_RECORD">STUDENT_RECORD (ทะเบียนประวัตินักเรียน)</option>
              <option value="SARABAN_DOCUMENT">SARABAN_DOCUMENT (หนังสือราชการ e-Saraban)</option>
              <option value="ASSET_ITEM">ASSET_ITEM (ครุภัณฑ์สินทรัพย์ QR Code)</option>
              <option value="OFFICIAL_ORDER">OFFICIAL_ORDER (คำสั่งมอบหมายราชการ .docx)</option>
            </select>
          </div>

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              3. ชื่อรายการ / หัวข้อธุรกรรม (Title)
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="เช่น โครงการพัฒนาทักษะวิชาชีพชั้นสูง หรือ ทะเบียนนักเรียน..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                งบประมาณ / มูลค่า (บาท)
              </label>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                ปีงบประมาณ / การศึกษา
              </label>
              <select
                value={fiscalYear}
                onChange={(e) => setFiscalYear(parseInt(e.target.value, 10))}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-mono"
              >
                {fiscalYears.map((fy) => (
                  <option key={fy} value={fy}>
                    พ.ศ. {fy} {fy === currentFiscalYear ? '(ปัจจุบัน)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              รายละเอียดเพิ่มเติม
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="ระบุคำอธิบายเพิ่มเติม..."
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
            />
          </div>

          {/* Decoupled Architecture Reminder */}
          <div className="bg-emerald-50 p-3 rounded-xl border border-emerald-200 text-[11px] text-slate-700">
            <span className="text-emerald-800 font-bold block mb-0.5">
              Decoupled Architecture Verification
            </span>
            เรคคอร์ดนี้จะถูกบันทึกลงในตาราง <code className="text-sky-700 font-bold">data_records</code> โดยมี Foreign Key อ้างอิงเฉพาะ <code className="text-sky-700 font-bold">module_id</code> เท่านั้น หากภายหลังโมดูลนี้ถูกย้ายกลุ่มงาน ข้อมูลนี้จะยังคงอยู่ครบ 100%
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition disabled:opacity-50"
            >
              {isSubmitting ? 'กำลังบันทึก...' : 'บันทึกรายการธุรกรรม'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
