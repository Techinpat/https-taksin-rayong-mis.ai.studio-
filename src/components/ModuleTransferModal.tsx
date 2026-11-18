/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Department, SystemModule } from '../types/schema.ts';
import { X, ArrowRightLeft, AlertCircle, CheckCircle, Database } from 'lucide-react';

interface ModuleTransferModalProps {
  isOpen: boolean;
  onClose: () => void;
  departments: Department[];
  modules: (SystemModule & { current_department?: Department | null })[];
  initialModuleId?: string | null;
  onTransferSuccess: (message: string) => void;
}

export const ModuleTransferModal: React.FC<ModuleTransferModalProps> = ({
  isOpen,
  onClose,
  departments,
  modules,
  initialModuleId,
  onTransferSuccess
}) => {
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    initialModuleId || (modules[0]?.id || '')
  );
  const [targetDeptId, setTargetDeptId] = useState<string>('');
  const [reason, setReason] = useState<string>(
    'ปรับปรุงโครงสร้างตามคำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง ประจำปีการศึกษา 2567'
  );
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const currentModule = modules.find((m) => m.id === selectedModuleId);
  const currentDept = currentModule?.current_department;
  const availableTargetDepts = departments.filter((d) => d.id !== currentDept?.id);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedModuleId || !targetDeptId) {
      setError('กรุณาเลือกโมดูลและกลุ่มงานปลายทาง');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      const res = await fetch('/api/module-assignments/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          moduleId: selectedModuleId,
          targetDeptId,
          adminUserId: 'usr-001', // Super Admin
          reason
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to transfer module');
      }

      onTransferSuccess(data.message || 'ย้ายโมดูลสำเร็จ');
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการย้ายโมดูล');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-sky-50/70 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-sky-100 text-sky-700 flex items-center justify-center border border-sky-200">
              <ArrowRightLeft className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-base">จำลองการย้ายโมดูลข้ามกลุ่มงาน</h3>
              <p className="text-xs text-slate-500">Decoupled Architecture Module Reassignment</p>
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

          {/* Module Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              1. เลือกโมดูลงานที่ต้องการย้าย (System Module)
            </label>
            <select
              value={selectedModuleId}
              onChange={(e) => {
                setSelectedModuleId(e.target.value);
                setTargetDeptId('');
              }}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white font-sans"
            >
              {modules.map((m) => (
                <option key={m.id} value={m.id}>
                  [{m.code}] {m.name_th} ({m.current_department?.name_th || 'ไม่ระบุกลุ่มงาน'})
                </option>
              ))}
            </select>
          </div>

          {/* From -> To Department Visualizer */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
            <div className="flex-1">
              <span className="text-[10px] uppercase font-bold text-slate-500 block mb-1">
                กลุ่มงานเดิม (Current)
              </span>
              <div className="text-xs font-bold text-slate-900">
                {currentDept ? currentDept.name_th : 'ยังไม่ได้สังกัดกลุ่มงาน'}
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                {currentDept?.code || '-'}
              </span>
            </div>

            <div className="w-8 h-8 rounded-full bg-sky-100 border border-sky-200 flex items-center justify-center text-sky-700">
              <ArrowRightLeft className="w-4 h-4" />
            </div>

            <div className="flex-1">
              <span className="text-[10px] uppercase font-bold text-sky-700 block mb-1">
                กลุ่มงานปลายทาง (Target)
              </span>
              <select
                value={targetDeptId}
                onChange={(e) => setTargetDeptId(e.target.value)}
                required
                className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-sky-500"
              >
                <option value="">-- เลือกกลุ่มงานใหม่ --</option>
                {availableTargetDepts.map((d) => (
                  <option key={d.id} value={d.id}>
                    [{d.code}] {d.name_th}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Transfer Reason */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              2. เหตุผลหรือคำสั่งมอบหมายราชการ (Administrative Justification)
            </label>
            <textarea
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-sky-500 focus:bg-white"
              placeholder="ระบุเลขที่คำสั่ง หรือเหตุผลความจำเป็นในการปรับโครงสร้าง"
            />
          </div>

          {/* Architectural Guarantee Notice */}
          <div className="bg-sky-50 border border-sky-200 rounded-xl p-3.5 text-xs text-slate-700 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-sky-800">
              <Database className="w-4 h-4 text-emerald-600" />
              <span>การรับประกันตามหลัก Decoupled Architecture</span>
            </div>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              • บันทึกสังกัดเดิมจะถูกเปลี่ยนสถานะเป็น <code className="text-amber-700 font-bold">HISTORICAL</code> พร้อมลงวันที่สิ้นสุด
              <br />
              • สร้างเรคคอร์ดใหม่ใน <code className="text-emerald-700 font-bold">module_assignments</code> สถานะ <code className="text-emerald-700 font-bold">ACTIVE</code>
              <br />
              • ข้อมูลใน <code className="text-sky-700 font-bold">data_records</code> ทั้งหมดจะไม่ถูกแตะต้องแม้แต่บรรทัดเดียว แต่จะเชื่อมโยงกับกลุ่มงานใหม่ทันที
            </p>
          </div>

          {/* Modal Actions */}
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
              disabled={isSubmitting || !targetDeptId}
              className="px-4 py-2 text-xs font-semibold rounded-xl bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white shadow-sm transition disabled:opacity-50 flex items-center gap-2"
            >
              {isSubmitting ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  <span>กำลังย้ายโมดูล...</span>
                </>
              ) : (
                <>
                  <CheckCircle className="w-4 h-4" />
                  <span>ยืนยันการย้ายโมดูล</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
