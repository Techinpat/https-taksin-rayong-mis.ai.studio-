/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Module Maintenance Switch & Control Modal (Prompt 7)
 */

import React, { useState } from 'react';
import {
  Power,
  CheckCircle2,
  X,
  Building2,
  Clock
} from 'lucide-react';
import { SystemModule, User, Department } from '../types/schema';

interface ModuleMaintenanceModalProps {
  isOpen: boolean;
  onClose: () => void;
  module: (SystemModule & { current_department?: Department | null }) | null;
  currentUser: User;
  onStatusUpdated: () => void;
}

export const ModuleMaintenanceModal: React.FC<ModuleMaintenanceModalProps> = ({
  isOpen,
  onClose,
  module,
  currentUser,
  onStatusUpdated
}) => {
  const [maintenanceMessage, setMaintenanceMessage] = useState(
    module?.maintenance_message || 'วิทยาลัยฯ ปิดปรับปรุงโมดูลงานนี้ชั่วคราวเพื่อประมวลผลข้อมูลและปรับปรุงระบบ'
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen || !module) return null;

  const isSuperAdmin = currentUser.role_code === 'SUPER_ADMIN';
  const isDeptAdmin = currentUser.role_code === 'DEPARTMENT_ADMIN';
  const isOwnDepartment = module.current_department?.id === currentUser.department_id;
  const canControl = isSuperAdmin || (isDeptAdmin && isOwnDepartment);

  const handleToggle = async (newStatus: 'ACTIVE' | 'MAINTENANCE' | 'DISABLED') => {
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/modules/${module.id}/toggle-maintenance`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          status: newStatus,
          maintenance_message: maintenanceMessage
        })
      });

      const data = await res.json();
      if (data.success) {
        onStatusUpdated();
        onClose();
      } else {
        setError(data.error || 'ไม่สามารถปรับสถานะโมดูลได้');
      }
    } catch {
      setError('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-sky-50/70">
          <div className="flex items-center gap-3">
            <div
              className={`p-2 rounded-xl border ${
                module.status === 'ACTIVE'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-600'
                  : 'bg-amber-50 border-amber-200 text-amber-600'
              }`}
            >
              <Power className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                สวิตช์ควบคุมเปิด-ปิดโมดูลชั่วคราว
              </h3>
              <p className="text-xs text-slate-500 font-mono">
                {module.code} • {module.name_th}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/70 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-semibold">
              {error}
            </div>
          )}

          {/* Department Scope Warning if not authorized */}
          {!canControl && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 leading-relaxed">
              <strong>ข้อจำกัดด้านสิทธิ์ (RBAC Scope):</strong> ท่านเป็นแอดมินกลุ่มงาน{' '}
              <code className="font-bold">{currentUser.department_id}</code> ไม่สามารถแก้ไขสถานะโมดูลของกลุ่มงาน{' '}
              <code className="font-bold">{module.current_department?.name_th}</code> ได้ (เฉพาะ Super Admin หรือแอดมินประจำกลุ่มงานนั้น)
            </div>
          )}

          {/* Module Detail Card */}
          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900">{module.name_th}</span>
              <span
                className={`px-2 py-0.5 text-[10px] font-bold rounded-md border ${
                  module.status === 'ACTIVE'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-800 border-amber-200'
                }`}
              >
                {module.status}
              </span>
            </div>
            <div className="text-slate-600 text-[11px] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5 text-slate-500" />
              <span>สังกัดปัจจุบัน: {module.current_department?.name_th || 'ไม่ระบุ'}</span>
            </div>
          </div>

          {/* Maintenance Message */}
          <div className="space-y-1.5">
            <label className="font-semibold text-slate-700">
              ข้อความแจ้งเตือนผู้ใช้งานเมื่อโมดูลปิดปรับปรุงชั่วคราว:
            </label>
            <textarea
              rows={3}
              disabled={!canControl}
              value={maintenanceMessage}
              onChange={(e) => setMaintenanceMessage(e.target.value)}
              placeholder="ระบุข้อความแจ้งเตือน เช่น ปิดระบบชั่วคราวเพื่อประมวลผลตัดเกรด..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:outline-none focus:border-indigo-500 focus:bg-white resize-none leading-relaxed disabled:opacity-50"
            />
          </div>

          {/* Control Options */}
          {canControl && (
            <div className="space-y-2 pt-2">
              <span className="font-semibold text-slate-700 block">เลือกสถานะที่ต้องการเปลี่ยน:</span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  disabled={loading || module.status === 'ACTIVE'}
                  onClick={() => handleToggle('ACTIVE')}
                  className="p-3 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl text-emerald-800 flex flex-col items-center gap-1 transition-all disabled:opacity-40"
                >
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span className="font-bold text-xs">เปิดใช้งานปกติ (Active)</span>
                  <span className="text-[10px] text-slate-600">ผู้ใช้เข้าถึงโมดูลได้</span>
                </button>

                <button
                  type="button"
                  disabled={loading || module.status === 'MAINTENANCE'}
                  onClick={() => handleToggle('MAINTENANCE')}
                  className="p-3 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-xl text-amber-800 flex flex-col items-center gap-1 transition-all disabled:opacity-40"
                >
                  <Clock className="w-5 h-5 text-amber-600" />
                  <span className="font-bold text-xs">ปิดปรับปรุงชั่วคราว</span>
                  <span className="text-[10px] text-slate-600">แสดงข้อความแจ้งเตือน</span>
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t border-slate-200 bg-slate-50 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-xs rounded-lg transition-colors"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
};
