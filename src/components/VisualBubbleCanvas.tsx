/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * MIS & ERP System - Interactive Bubble Drag-and-Drop Canvas (Prompt 6)
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Layers,
  ArrowRight,
  RefreshCw,
  Search,
  Filter,
  Building2,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  Move,
  Info,
  Maximize2,
  Sparkles,
  Power,
  FileCheck2,
  ShieldCheck,
  ZoomIn,
  ZoomOut,
  Plus
} from 'lucide-react';
import { Department, SystemModule, User, ModuleAssignment } from '../types/schema';
import { ModuleMaintenanceModal } from './ModuleMaintenanceModal';

interface VisualBubbleCanvasProps {
  departments: Department[];
  modules: (SystemModule & { current_department?: Department | null; current_department_id?: string | null })[];
  currentUser: User;
  onRefreshData: () => void;
  onOpenNewModuleModal: () => void;
  onOpenApprovalModal?: (moduleId: string) => void;
}

export const VisualBubbleCanvas: React.FC<VisualBubbleCanvasProps> = ({
  departments,
  modules,
  currentUser,
  onRefreshData,
  onOpenNewModuleModal,
  onOpenApprovalModal
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('ALL');
  const [selectedModule, setSelectedModule] = useState<(SystemModule & { current_department?: Department | null }) | null>(null);
  const [maintenanceTargetModule, setMaintenanceTargetModule] = useState<(SystemModule & { current_department?: Department | null }) | null>(null);

  // Drag and Drop States
  const [draggedModuleId, setDraggedModuleId] = useState<string | null>(null);
  const [dragOverDeptId, setDragOverDeptId] = useState<string | null>(null);
  const [transferring, setTransferring] = useState(false);
  const [zoomLevel, setZoomLevel] = useState(1);

  // Notification Toast
  const [toast, setToast] = useState<{ type: 'success' | 'error' | 'info'; message: string } | null>(null);

  const showToast = (message: string, type: 'success' | 'error' | 'info' = 'success') => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 4500);
  };

  const isSuperOrDeputy = currentUser.role_code === 'SUPER_ADMIN' || currentUser.role_code === 'DEPUTY_ADMIN';

  // Group modules by current active department
  const modulesByDept = useMemo(() => {
    const map = new Map<string, typeof modules>();
    departments.forEach((d) => map.set(d.id, []));

    modules.forEach((m) => {
      const deptId = m.current_department?.id || m.current_department_id || 'dept-plan';
      if (!map.has(deptId)) {
        map.set(deptId, []);
      }
      map.get(deptId)!.push(m);
    });

    return map;
  }, [departments, modules]);

  // Handle Drag Start
  const handleDragStart = (e: React.DragEvent, moduleId: string) => {
    if (!isSuperOrDeputy) return;
    setDraggedModuleId(moduleId);
    e.dataTransfer.setData('text/plain', moduleId);
    e.dataTransfer.effectAllowed = 'move';
  };

  // Handle Drag Over
  const handleDragOver = (e: React.DragEvent, deptId: string) => {
    e.preventDefault();
    if (!isSuperOrDeputy) return;
    e.dataTransfer.dropEffect = 'move';
    if (dragOverDeptId !== deptId) {
      setDragOverDeptId(deptId);
    }
  };

  // Handle Drag Leave
  const handleDragLeave = () => {
    setDragOverDeptId(null);
  };

  // Handle Drop onto a Department Frame
  const handleDrop = async (e: React.DragEvent, targetDeptId: string) => {
    e.preventDefault();
    setDragOverDeptId(null);

    const moduleId = e.dataTransfer.getData('text/plain') || draggedModuleId;
    if (!moduleId) return;

    const targetModule = modules.find((m) => m.id === moduleId);
    if (!targetModule) return;

    const currentDeptId = targetModule.current_department?.id || targetModule.current_department_id;
    if (currentDeptId === targetDeptId) {
      showToast(`โมดูล "${targetModule.name_th}" สังกัดอยู่ในกลุ่มงานนี้อยู่แล้ว`, 'info');
      setDraggedModuleId(null);
      return;
    }

    const targetDept = departments.find((d) => d.id === targetDeptId);

    setTransferring(true);
    try {
      const res = await fetch('/api/canvas/transfer-bubble', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-user-id': currentUser.id
        },
        body: JSON.stringify({
          module_id: moduleId,
          target_department_id: targetDeptId,
          reason: `ลากย้ายผ่าน Interactive Visual Bubble Canvas โดย ${currentUser.full_name}`
        })
      });

      const data = await res.json();
      if (data.success) {
        showToast(
          `ย้ายโมดูล "${targetModule.name_th}" ไปยัง ${targetDept?.name_th} สำเร็จ สายการอนุมัติเอกสารถูกปรับให้อัตโนมัติ!`,
          'success'
        );
        onRefreshData();
      } else {
        showToast(data.error || 'การย้ายโมดูลล้มเหลว', 'error');
      }
    } catch {
      showToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    } finally {
      setTransferring(false);
      setDraggedModuleId(null);
    }
  };

  // Filtered departments for view
  const visibleDepartments = useMemo(() => {
    if (selectedDeptFilter === 'ALL') return departments;
    return departments.filter((d) => d.id === selectedDeptFilter);
  }, [departments, selectedDeptFilter]);

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between text-sm shadow-md transition-all ${
            toast.type === 'success'
              ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
              : toast.type === 'error'
              ? 'bg-rose-50 border-rose-300 text-rose-900'
              : 'bg-sky-50 border-sky-300 text-sky-900'
          }`}
        >
          <div className="flex items-center gap-3">
            {toast.type === 'success' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : toast.type === 'error' ? (
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            ) : (
              <Info className="w-5 h-5 text-sky-600 shrink-0" />
            )}
            <span className="font-semibold">{toast.message}</span>
          </div>
          <button onClick={() => setToast(null)} className="text-slate-500 hover:text-slate-900 ml-4 text-xs font-semibold">
            ปิด
          </button>
        </div>
      )}

      {/* Header & Canvas Controls Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="p-1.5 bg-sky-50 border border-sky-200 rounded-lg text-sky-600">
              <Move className="w-4 h-4" />
            </div>
            <h2 className="text-lg font-bold text-slate-900 tracking-tight">
              ผังโครงสร้างองค์กรเชิงภาพ (Visual Bubble Drag-and-Drop Canvas)
            </h2>
            <span className="px-2.5 py-0.5 text-xs bg-emerald-50 text-emerald-700 font-bold rounded-md border border-emerald-200">
              Decoupled Architecture
            </span>
          </div>
          <p className="text-xs text-slate-600">
            ลาก Bubble โมดูลงานข้ามกลุ่มงานได้ทันที ระบบจะอัปเดต <code className="text-sky-700 bg-sky-50 px-1 rounded font-semibold">module_assignments</code> และปรับสายการอนุมัติ (Approval Chain) ไปยังหัวหน้ากลุ่มงานใหม่โดยอัตโนมัติ
          </p>
        </div>

        {/* Action Buttons & Filters */}
        <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-end">
          {/* Zoom Controls */}
          <div className="flex items-center bg-slate-50 border border-slate-200 rounded-xl p-1 text-xs">
            <button
              onClick={() => setZoomLevel((z) => Math.max(0.75, z - 0.1))}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition-colors"
              title="ย่อขนาด Canvas"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <span className="px-2 font-mono font-semibold text-xs text-slate-700">
              {Math.round(zoomLevel * 100)}%
            </span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(1.25, z + 0.1))}
              className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-white rounded-lg transition-colors"
              title="ขยายขนาด Canvas"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
          </div>

          {/* Department Filter */}
          <div className="flex items-center gap-2">
            <select
              value={selectedDeptFilter}
              onChange={(e) => setSelectedDeptFilter(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-700 focus:outline-none focus:border-sky-500"
            >
              <option value="ALL">แสดงครบทั้ง 5 กลุ่มงาน</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name_th}
                </option>
              ))}
            </select>
          </div>

          {/* Add Module Wizard Button (Prompt 7) */}
          <button
            onClick={onOpenNewModuleModal}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>สร้างโมดูลใหม่ (+ Builder)</span>
          </button>
        </div>
      </div>

      {/* Main Interactive Canvas Area */}
      <div
        className="relative bg-slate-50 border border-slate-200 rounded-2xl p-6 min-h-[680px] overflow-x-auto shadow-inner transition-all"
        style={{
          backgroundImage: 'radial-gradient(circle at 1px 1px, #cbd5e1 1px, transparent 0)',
          backgroundSize: '24px 24px'
        }}
      >
        {/* Status Indicator */}
        <div className="absolute top-4 left-4 z-20 flex items-center gap-2 bg-white/95 border border-slate-200 backdrop-blur-md px-3.5 py-1.5 rounded-full text-xs text-slate-700 shadow-xs">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span className="font-medium">Interactive Canvas Ready: </span>
          <span className="text-emerald-700 font-bold">{modules.length} Bubbles Active</span>
          {transferring && <span className="text-amber-600 font-semibold ml-2">กำลังอัปเดตสถาปัตยกรรม...</span>}
        </div>

        {/* 5 Department Frames Grid */}
        <div
          className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6 pt-10 transition-transform origin-top-left"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          {visibleDepartments.map((dept) => {
            const deptModules = modulesByDept.get(dept.id) || [];
            const isDragOver = dragOverDeptId === dept.id;

            return (
              <div
                key={dept.id}
                onDragOver={(e) => handleDragOver(e, dept.id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, dept.id)}
                className={`relative flex flex-col rounded-2xl p-5 border-2 transition-all duration-200 ${
                  isDragOver
                    ? 'border-emerald-500 bg-emerald-50/70 shadow-lg scale-[1.01]'
                    : 'border-slate-200 bg-white hover:border-sky-300 shadow-sm'
                }`}
                style={{ minHeight: '320px' }}
              >
                {/* Department Header */}
                <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 mb-4">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="w-9 h-9 rounded-xl flex items-center justify-center font-bold text-white text-xs shadow-sm shrink-0"
                      style={{ backgroundColor: dept.color }}
                    >
                      {dept.code.replace('DEPT-', '')}
                    </div>
                    <div>
                      <h3 className="font-bold text-slate-900 text-sm tracking-tight leading-tight">
                        {dept.name_th}
                      </h3>
                      <p className="text-xs text-slate-500 mt-0.5 leading-tight">
                        {dept.head_title}
                      </p>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 bg-slate-100 border border-slate-200 text-slate-700 font-semibold rounded-full font-mono text-xs shrink-0">
                    {deptModules.length} โมดูล
                  </span>
                </div>

                {/* Drop Zone Modules Container */}
                <div className="flex-1 flex flex-wrap content-start gap-2.5 min-h-[160px] p-3 rounded-xl bg-slate-50/80 border border-dashed border-slate-300">
                  {deptModules.length === 0 ? (
                    <div className="w-full h-full flex flex-col items-center justify-center py-8 text-slate-500 text-xs">
                      <Layers className="w-6 h-6 mb-1 text-slate-400" />
                      <span>ยังไม่มีโมดูลงานในกลุ่มนี้</span>
                      <span className="text-[11px] text-slate-400 mt-0.5">ลาก Bubble มาวางที่นี่เพื่อสังกัดใหม่</span>
                    </div>
                  ) : (
                    deptModules.map((moduleItem) => {
                      const isDraggingThis = draggedModuleId === moduleItem.id;
                      const isMaintenance = moduleItem.status === 'MAINTENANCE';

                      return (
                        <div
                          key={moduleItem.id}
                          draggable={isSuperOrDeputy}
                          onDragStart={(e) => handleDragStart(e, moduleItem.id)}
                          onClick={() => setSelectedModule(moduleItem)}
                          className={`group relative cursor-grab active:cursor-grabbing px-3.5 py-2 rounded-full flex items-center gap-2 border transition-all duration-200 select-none ${
                            isDraggingThis ? 'opacity-40 scale-95' : 'hover:scale-105 hover:shadow-md'
                          } ${
                            isMaintenance
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : 'bg-white border-slate-200 hover:border-sky-400 text-slate-800 shadow-xs'
                          }`}
                        >
                          {/* Dot / Icon */}
                          <div
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: moduleItem.color }}
                          />

                          {/* Module Label */}
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-semibold leading-none whitespace-nowrap text-slate-900">
                              {moduleItem.name_th}
                            </span>
                            <span className="text-[10px] font-mono text-slate-500 group-hover:text-sky-700">
                              {moduleItem.code}
                            </span>
                          </div>

                          {/* Maintenance Badge */}
                          {isMaintenance && (
                            <span className="px-1.5 py-0.2 text-[10px] bg-amber-500 text-white font-bold rounded-full">
                              MNT
                            </span>
                          )}

                          {/* Drag handle tooltip on hover */}
                          {isSuperOrDeputy && (
                            <div className="hidden group-hover:flex items-center text-sky-600 ml-0.5">
                              <Move className="w-3 h-3" />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Drop Zone Footer Guide */}
                <div className="pt-3 mt-auto flex items-center justify-between text-xs text-slate-500">
                  <span>สังกัด ID: <code className="text-slate-700 font-semibold">{dept.id}</code></span>
                  <span>วางเพื่อย้ายสายบังคับบัญชา</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Module Inspector Drawer / Modal */}
      {selectedModule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs animate-fade-in">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-sky-50/70">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-bold shadow-sm"
                  style={{ backgroundColor: selectedModule.color }}
                >
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{selectedModule.name_th}</h3>
                  <p className="text-xs text-slate-600 font-mono">
                    {selectedModule.code} • {selectedModule.name_en || 'Decoupled Module'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedModule(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-4 text-xs">
              {/* Description */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-700 leading-relaxed">
                {selectedModule.description || 'ไม่มีคำอธิบายเพิ่มเติมสำหรับโมดูลงานนี้'}
              </div>

              {/* Status and Active Department */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <span className="text-slate-500 text-xs block">สถานะการทำงาน:</span>
                  <span
                    className={`inline-block mt-1 px-2.5 py-0.5 text-xs font-bold rounded-md border ${
                      selectedModule.status === 'ACTIVE'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border-amber-200'
                    }`}
                  >
                    {selectedModule.status}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <span className="text-slate-500 text-xs block">สังกัดปัจจุบัน (Current Department):</span>
                  <span className="font-bold text-slate-900 mt-1 block">
                    {selectedModule.current_department?.name_th || 'กลุ่มงานแผนงานและงบประมาณ'}
                  </span>
                </div>
              </div>

              {/* Maintenance Notice if active */}
              {selectedModule.status === 'MAINTENANCE' && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 flex items-start gap-2.5">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <span className="font-bold">ข้อความปิดปรับปรุง: </span>
                    <span>{selectedModule.maintenance_message || 'ปิดปรับปรุงระบบชั่วคราว'}</span>
                  </div>
                </div>
              )}

              {/* Dynamic Approval Chain Preview */}
              <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 font-bold">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>สายการอนุมัติเอกสารปัจจุบัน (Dynamic Approval Chain):</span>
                </div>
                <div className="space-y-1.5 text-slate-700 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-white border border-slate-300 text-center font-mono text-[10px] text-slate-700">1</span>
                    <span>ผู้ยื่นคำขอ (Staff / Teacher)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-white border border-slate-300 text-center font-mono text-[10px] text-slate-700">2</span>
                    <span>หัวหน้างาน ({selectedModule.name_th})</span>
                  </div>
                  <div className="flex items-center gap-2 text-indigo-700 font-bold">
                    <span className="w-4 h-4 rounded-full bg-indigo-600 text-center font-mono text-[10px] text-white">3</span>
                    <span>หัวหน้ากลุ่มงาน ({selectedModule.current_department?.name_th || 'กลุ่มงานปัจจุบัน'})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-4 h-4 rounded-full bg-white border border-slate-300 text-center font-mono text-[10px] text-slate-700">4</span>
                    <span>ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="p-5 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMaintenanceTargetModule(selectedModule);
                  setSelectedModule(null);
                }}
                className="px-4 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 text-xs font-semibold rounded-xl border border-amber-200 flex items-center gap-1.5 transition-colors"
              >
                <Power className="w-4 h-4" />
                <span>เปิด-ปิดระบบชั่วคราว (Toggle)</span>
              </button>

              <div className="flex items-center gap-2">
                {onOpenApprovalModal && (
                  <button
                    type="button"
                    onClick={() => {
                      const modId = selectedModule.id;
                      setSelectedModule(null);
                      onOpenApprovalModal(modId);
                    }}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-xl shadow-sm transition-all flex items-center gap-1.5"
                  >
                    <FileCheck2 className="w-4 h-4" />
                    <span>ยื่นคำขออนุมัติในโมดูลนี้</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSelectedModule(null)}
                  className="px-4 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 text-xs font-semibold rounded-xl"
                >
                  ปิด
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Module Maintenance Switch Modal */}
      {maintenanceTargetModule && (
        <ModuleMaintenanceModal
          isOpen={Boolean(maintenanceTargetModule)}
          onClose={() => setMaintenanceTargetModule(null)}
          module={maintenanceTargetModule}
          currentUser={currentUser}
          onStatusUpdated={() => {
            onRefreshData();
            showToast('อัปเดตสถานะการเปิด-ปิดโมดูลเรียบร้อยแล้ว', 'success');
          }}
        />
      )}
    </div>
  );
};
