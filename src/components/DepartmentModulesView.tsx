/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { Department, SystemModule, ModuleAssignment } from '../types/schema.ts';
import {
  Layers,
  ArrowRightLeft,
  Search,
  History,
  CheckCircle2,
  Clock,
  ExternalLink,
  Target,
  GraduationCap,
  Users,
  Briefcase,
  Building2,
  FileSpreadsheet,
  Coins,
  ClipboardList,
  ShieldCheck,
  Award,
  BookOpen,
  Eye,
  Library,
  Calculator,
  UserCheck,
  CheckCheck,
  Building,
  Flag,
  AlertTriangle,
  HeartHandshake,
  MapPin,
  LayoutDashboard,
  Handshake,
  BadgeCheck,
  Sparkles,
  Mail,
  UserCog,
  PackageCheck,
  Receipt,
  Car,
  ScrollText,
  Link2
} from 'lucide-react';

interface DepartmentModulesViewProps {
  departments: Department[];
  modules: (SystemModule & { current_department?: Department | null; active_assignment_id?: string })[];
  assignments: ModuleAssignment[];
  onOpenTransferModal: (moduleId?: string) => void;
  onSelectModule?: (mod: SystemModule) => void;
}

// Icon mapper for dynamic icons
const iconMap: Record<string, React.ElementType> = {
  Target,
  GraduationCap,
  Users,
  Briefcase,
  Building2,
  FileSpreadsheet,
  Coins,
  ClipboardList,
  ShieldCheck,
  Award,
  BookOpen,
  Eye,
  Library,
  Calculator,
  UserCheck,
  CheckCheck,
  Building,
  Flag,
  AlertTriangle,
  HeartHandshake,
  MapPin,
  LayoutDashboard,
  Handshake,
  BadgeCheck,
  Sparkles,
  Mail,
  UserCog,
  PackageCheck,
  Receipt,
  Car,
  ScrollText,
  Link2
};

export const DepartmentModulesView: React.FC<DepartmentModulesViewProps> = ({
  departments,
  modules,
  assignments,
  onOpenTransferModal,
  onSelectModule
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('ALL');
  const [showHistoryView, setShowHistoryView] = useState(false);

  // Group modules by current department ID
  const filteredModules = modules.filter((m) => {
    const matchesSearch =
      m.name_th.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
      m.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesDept =
      selectedDeptFilter === 'ALL' || m.current_department?.id === selectedDeptFilter;
    return matchesSearch && matchesDept;
  });

  return (
    <div className="space-y-6">
      {/* Controls & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2 flex-1 max-w-md bg-slate-50 px-3.5 py-2 rounded-xl border border-slate-200">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            type="text"
            placeholder="ค้นหาชื่อโมดูล, รหัสงาน, หรือคำอธิบาย..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={selectedDeptFilter}
            onChange={(e) => setSelectedDeptFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 rounded-xl px-3 py-2 focus:outline-none focus:border-sky-500"
          >
            <option value="ALL">ทุกกลุ่มงาน (5 กลุ่มงาน)</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.code}: {d.name_th}
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowHistoryView(!showHistoryView)}
            className={`flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-xl border transition ${
              showHistoryView
                ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-purple-50 hover:text-purple-800 hover:border-purple-200'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>ประวัติการย้ายสังกัด ({assignments.filter((a) => a.status === 'HISTORICAL').length})</span>
          </button>
        </div>
      </div>

      {/* HISTORICAL ASSIGNMENTS LOG (Collapsible) */}
      {showHistoryView && (
        <div className="bg-white border border-purple-200 rounded-2xl p-5 space-y-3 shadow-sm animate-in fade-in">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-purple-600" />
              <h3 className="font-bold text-sm text-purple-900">
                ประวัติการสังกัดและคำสั่งมอบหมาย (Module Assignments History)
              </h3>
            </div>
            <span className="text-xs text-slate-500">
              รวมทั้งหมด {assignments.length} เรคคอร์ด (ACTIVE + HISTORICAL)
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
                  <th className="py-2.5 px-3 font-bold">รหัสโมดูล</th>
                  <th className="py-2.5 px-3 font-bold">ชื่อโมดูลงาน</th>
                  <th className="py-2.5 px-3 font-bold">กลุ่มงานที่สังกัด</th>
                  <th className="py-2.5 px-3 font-bold">สถานะ</th>
                  <th className="py-2.5 px-3 font-bold">วันที่มีผล / หมดอายุ</th>
                  <th className="py-2.5 px-3 font-bold">เหตุผล / คำสั่งมอบหมาย</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono text-xs">
                {assignments.map((asgn) => {
                  const mod = modules.find((m) => m.id === asgn.module_id);
                  const dept = departments.find((d) => d.id === asgn.department_id);
                  const isActive = asgn.status === 'ACTIVE';

                  return (
                    <tr key={asgn.id} className="hover:bg-slate-50 transition">
                      <td className="py-2 px-3 text-sky-700 font-bold">{mod?.code || asgn.module_id}</td>
                      <td className="py-2 px-3 font-sans text-slate-900 font-medium">{mod?.name_th}</td>
                      <td className="py-2 px-3 font-sans text-amber-800 font-semibold">{dept?.name_th}</td>
                      <td className="py-2 px-3">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-sans font-bold ${
                            isActive
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {isActive ? <CheckCircle2 className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                          {asgn.status}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-slate-600">
                        <div>เริ่ม: {new Date(asgn.effective_date).toLocaleDateString('th-TH')}</div>
                        {asgn.expired_date && (
                          <div className="text-rose-600">สิ้นสุด: {new Date(asgn.expired_date).toLocaleDateString('th-TH')}</div>
                        )}
                      </td>
                      <td className="py-2 px-3 font-sans text-slate-700 max-w-xs truncate">
                        {asgn.transfer_reason || asgn.notes || '-'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5 DEPARTMENTS GRID */}
      <div className="space-y-6">
        {departments
          .filter((dept) => selectedDeptFilter === 'ALL' || dept.id === selectedDeptFilter)
          .map((dept) => {
            const deptModules = filteredModules.filter(
              (m) => m.current_department?.id === dept.id
            );
            const DeptIcon = iconMap[dept.icon] || Layers;

            return (
              <div
                key={dept.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm transition hover:border-sky-300"
              >
                {/* Department Header */}
                <div
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70"
                  style={{ borderLeftWidth: '5px', borderLeftColor: dept.color }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-sm"
                      style={{ backgroundColor: dept.color }}
                    >
                      <DeptIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-white text-slate-700 border border-slate-200">
                          {dept.code}
                        </span>
                        <h3 className="text-base font-bold text-slate-900 tracking-tight">
                          {dept.name_th}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {dept.name_en} • <span className="text-slate-700 font-medium">{dept.head_title}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-3 py-1 rounded-full bg-white text-slate-700 border border-slate-200 shadow-xs">
                      {deptModules.length} โมดูลที่สังกัด
                    </span>
                  </div>
                </div>

                {/* Modules Grid */}
                <div className="p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 bg-white">
                  {deptModules.length === 0 ? (
                    <div className="col-span-full py-8 text-center text-xs text-slate-500">
                      ไม่มีโมดูลงานในกลุ่มงานนี้ตามเงื่อนไขค้นหา
                    </div>
                  ) : (
                    deptModules.map((mod) => {
                      const ModIcon = iconMap[mod.icon] || FileSpreadsheet;

                      return (
                        <div
                          key={mod.id}
                          className="bg-slate-50/50 border border-slate-200 rounded-xl p-4 flex flex-col justify-between hover:border-sky-400 hover:bg-sky-50/30 transition duration-150 group shadow-xs"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-sky-600 group-hover:text-amber-600 transition shadow-2xs">
                                  <ModIcon className="w-4 h-4" />
                                </div>
                                <div>
                                  <span className="text-xs font-mono font-bold text-sky-700">
                                    {mod.code}
                                  </span>
                                  <div className="text-[11px] text-slate-500">{mod.category}</div>
                                </div>
                              </div>
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                ACTIVE
                              </span>
                            </div>

                            <h4 className="text-[13px] font-normal text-slate-800 leading-snug">
                              {mod.name_th}
                            </h4>
                            <p className="text-xs text-slate-600 mt-1.5 line-clamp-2 leading-relaxed">
                              {mod.description}
                            </p>
                          </div>

                          {/* Card Footer: Launch Module & Decoupled Reassignment Action */}
                          <div className="mt-4 pt-3 border-t border-slate-200/80 flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-[11px] text-emerald-700 font-semibold font-mono bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              Shared DB • {mod.route_path}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {onSelectModule && (
                                <button
                                  type="button"
                                  onClick={() => onSelectModule(mod)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-extrabold rounded-lg bg-[#0F2C59] hover:bg-[#8B1E1E] text-white transition cursor-pointer shadow-2xs"
                                  title="เชื่อมต่อและเปิดใช้งานโมดูลนี้ (ใช้ฐานข้อมูลกลางร่วมกันทั้งหมด)"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>เลือกใช้โมดูล</span>
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => onOpenTransferModal(mod.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg bg-sky-50 hover:bg-sky-600 text-sky-700 hover:text-white border border-sky-200 transition cursor-pointer"
                                title="ย้ายโมดูลนี้ข้ามกลุ่มงานโดยไม่ทำให้ข้อมูลพัง"
                              >
                                <ArrowRightLeft className="w-3 h-3" />
                                <span>ย้ายกลุ่มงาน</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
      </div>
    </div>
  );
};
