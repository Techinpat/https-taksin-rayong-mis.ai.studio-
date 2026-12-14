/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Clean Role-Scoped Operational Workspace (Default Landing Page for Staff, Department Admin & Admins)
 */

import React, { useState, useEffect, useCallback } from 'react';
import { Department, SystemModule } from '../types/schema.ts';
import { EnrichedAuthUser } from './AuthLoginView.tsx';
import {
  Briefcase,
  CheckCircle2,
  ClipboardList,
  FileText,
  Plus,
  Trash2,
  ArrowRight,
  GraduationCap,
  FileCheck2,
  BarChart3,
  Settings,
  Clock,
  Network,
  MapPin,
  Printer,
  X,
  Link2,
  Activity,
  Layers,
  Megaphone,
  Server
} from 'lucide-react';
import { HomePinnedPrOitWidget } from './pr/HomePinnedPrOitWidget.tsx';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  GARUDA_EMBLEM_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  SUPABASE_GARUDA_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError,
  handleGarudaLogoError
} from '../constants/brandingAssets.ts';

interface TaskRow {
  id: string;
  task_code: string;
  title: string;
  description: string;
  department_id: string | null;
  department_name_th?: string;
  priority: string;
  status: string;
  created_at: string;
}

interface DocumentRow {
  id: string;
  doc_number: string;
  doc_type: string;
  title: string;
  description: string;
  department_id: string | null;
  department_name_th?: string;
  status: string;
  created_at: string;
}

interface MyWorkspaceViewProps {
  currentUser: EnrichedAuthUser;
  departments: Department[];
  modules: (SystemModule & { current_department?: Department | null })[];
  allowedTabs: string[];
  onNavigateTab: (tabId: string) => void;
  onSelectModule?: (mod: SystemModule) => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
}

export const MyWorkspaceView: React.FC<MyWorkspaceViewProps> = ({
  currentUser,
  departments,
  modules,
  allowedTabs,
  onNavigateTab,
  onSelectModule,
  onShowToast
}) => {
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [documents, setDocuments] = useState<DocumentRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState('NORMAL');
  const [savingTask, setSavingTask] = useState(false);

  const [newDocTitle, setNewDocTitle] = useState('');
  const [newDocType, setNewDocType] = useState('MEMO');
  const [savingDoc, setSavingDoc] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<DocumentRow | null>(null);

  const isExecutiveOrAdmin = ['SUPER_ADMIN', 'DEPUTY_ADMIN'].includes(currentUser.role_code);
  const myDepartment = departments.find((d) => d.id === currentUser.department_id) || null;

  const myModules = isExecutiveOrAdmin
    ? modules
    : modules.filter((m) => m.current_department?.id === currentUser.department_id);

  const fetchWorkspaceData = useCallback(async () => {
    setLoading(true);
    try {
      const [tasksRes, docsRes] = await Promise.all([
        fetch('/api/tasks').then((r) => r.json()),
        fetch('/api/documents').then((r) => r.json())
      ]);

      if (tasksRes.success && Array.isArray(tasksRes.data)) {
        const list = tasksRes.data as TaskRow[];
        setTasks(
          isExecutiveOrAdmin || !currentUser.department_id
            ? list
            : list.filter((t) => !t.department_id || t.department_id === currentUser.department_id)
        );
      }
      if (docsRes.success && Array.isArray(docsRes.data)) {
        const list = docsRes.data as DocumentRow[];
        setDocuments(
          isExecutiveOrAdmin || !currentUser.department_id
            ? list
            : list.filter((d) => !d.department_id || d.department_id === currentUser.department_id)
        );
      }
    } catch (err) {
      console.error('Failed to load workspace data:', err);
    } finally {
      setLoading(false);
    }
  }, [currentUser.department_id, isExecutiveOrAdmin]);

  useEffect(() => {
    fetchWorkspaceData();
  }, [fetchWorkspaceData]);

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    setSavingTask(true);
    try {
      const res = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newTaskTitle.trim(),
          description: newTaskDesc.trim(),
          department_id: currentUser.department_id || null,
          priority: newTaskPriority
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'สร้างรายการงานไม่สำเร็จ');
      setNewTaskTitle('');
      setNewTaskDesc('');
      onShowToast('บันทึกงานใหม่ลงฐานข้อมูลสำเร็จ');
      await fetchWorkspaceData();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSavingTask(false);
    }
  };

  const handleToggleTaskStatus = async (task: TaskRow) => {
    const nextStatus = task.status === 'COMPLETED' ? 'OPEN' : 'COMPLETED';
    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus })
      });
      const json = await res.json();
      if (json.success) {
        setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t)));
      }
    } catch {
      onShowToast('อัปเดตสถานะงานไม่สำเร็จ', 'error');
    }
  };

  const handleDeleteTask = async (id: string) => {
    try {
      const res = await fetch(`/api/tasks/${id}`, { method: 'DELETE' });
      const json = await res.json();
      if (json.success) {
        setTasks((prev) => prev.filter((t) => t.id !== id));
        onShowToast('ลบรายการงานเรียบร้อย');
      }
    } catch {
      onShowToast('ลบงานไม่สำเร็จ', 'error');
    }
  };

  const handleCreateDocument = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDocTitle.trim()) return;
    setSavingDoc(true);
    try {
      const res = await fetch('/api/documents', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: newDocTitle.trim(),
          doc_type: newDocType,
          department_id: currentUser.department_id || null
        })
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'บันทึกเอกสารไม่สำเร็จ');
      setNewDocTitle('');
      onShowToast('บันทึกทะเบียนเอกสารลงฐานข้อมูลสำเร็จ');
      await fetchWorkspaceData();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'เกิดข้อผิดพลาด', 'error');
    } finally {
      setSavingDoc(false);
    }
  };

  const quickActions = [
    {
      tabId: 'operations',
      title: myDepartment ? `ปฏิบัติงาน${myDepartment.name_th}` : 'ศูนย์รวมโมดูลงาน 5 กลุ่มงาน',
      desc: myDepartment
        ? `เข้าสู่ระบบบันทึกงานประจำและเลือกใช้โมดูล ${myDepartment.name_th}`
        : 'เชื่อมต่อและเลือกใช้โมดูลงานแอดมินหลัก & 5 กลุ่มงาน (ข้อมูลเชื่อมโยงกันทั้งหมด)',
      icon: Briefcase,
      color: 'border-sky-200 bg-sky-50/70 text-sky-800 hover:border-sky-400'
    },
    {
      tabId: 'std02_sync',
      title: 'เชื่อมต่อระบบ ศธ.02 (STD02 Sync & Validator)',
      desc: 'ดึงข้อมูล (Pull) ส่งข้อมูล (Push) ตรวจสอบข้อมูลอัตโนมัติ และซิงค์ฐานข้อมูลกลางร่วมกัน',
      icon: Link2,
      color: 'border-indigo-200 bg-indigo-50/70 text-[#0F2C59] hover:border-indigo-400'
    },
    {
      tabId: 'trct_edusmart',
      title: 'TRCT EduSmart (ควบคุมการเรียนการสอน 10 สาขา)',
      desc: 'บอร์ดติดตามการสอนสด แผนการสอน 3 ตอน เช็คอิน 2 สเต็ป GPS และยืนยันตัวตน Face Liveness',
      icon: Activity,
      color: 'border-rose-200 bg-rose-50/70 text-[#8B1E1E] hover:border-rose-400'
    },
    {
      tabId: 'student_registry',
      title: 'ทะเบียนนักเรียน & สาขาวิชา (ศธ.02)',
      desc: 'ฐานข้อมูลกลางนักเรียน ปวช./ปวส. 10 สาขาวิชา สอศ. ใช้ร่วมกับทุกโมดูล',
      icon: GraduationCap,
      color: 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:border-emerald-400'
    },
    {
      tabId: 'org_chart',
      title: 'ผังโครงสร้างการบริหารงานวิทยาลัย',
      desc: 'ผังโครงสร้างองค์กร ทำเนียบบุคลากร อัปโหลดรูปโปรไฟล์ และส่งออก PDF (A4/A3)',
      icon: Network,
      color: 'border-teal-200 bg-teal-50/70 text-teal-800 hover:border-teal-400'
    },
    {
      tabId: 'gps_tracking',
      title: 'ระบบติดตามพิกัด GPS & แจ้งเหตุฉุกเฉิน SOS',
      desc: 'ส่งพิกัด GPS ยานพาหนะ/บุคลากร/นักเรียน ปุ่มฉุกเฉิน SOS และแผนที่สด Google Maps',
      icon: MapPin,
      color: 'border-rose-200 bg-rose-50/70 text-rose-800 hover:border-rose-400'
    },
    {
      tabId: 'workflow',
      title: 'สายอนุมัติเอกสาร & E-Signature',
      desc: 'ยื่นคำขอและพิจารณาอนุมัติเอกสารราชการตามสายงาน',
      icon: FileCheck2,
      color: 'border-amber-200 bg-amber-50/70 text-amber-800 hover:border-amber-400'
    },
    {
      tabId: 'executive_dashboard',
      title: 'แดชบอร์ดผู้บริหาร (Executive MIS)',
      desc: 'ภาพรวมงบประมาณ นักเรียน และตัวชี้วัดระดับวิทยาลัย',
      icon: BarChart3,
      color: 'border-indigo-200 bg-indigo-50/70 text-indigo-800 hover:border-indigo-400'
    },
    {
      tabId: 'pr_oit_center',
      title: 'ประชาสัมพันธ์และศูนย์ข้อมูลข่าวสาร (OIT)',
      desc: 'ลงประกาศข่าวสาร ปักหมุดขึ้นหน้าแรก และเปิดเผยข้อมูลสาธารณะ พ.ร.บ. ข้อมูลข่าวสารฯ พ.ศ. 2540',
      icon: Megaphone,
      color: 'border-sky-200 bg-sky-50/70 text-[#0F2C59] hover:border-sky-400'
    },
    {
      tabId: 'system_settings',
      title: 'ตั้งค่าระบบ (Super Admin)',
      desc: 'โครงสร้างฐานข้อมูล ผัง Canvas ความปลอดภัย SOC และ PDPA',
      icon: Settings,
      color: 'border-slate-300 bg-slate-100 text-slate-800 hover:border-slate-500'
    },
    {
      tabId: 'server_capacity_calculator',
      title: 'ประมาณการสเปค Server & ทรัพยากร (Sizing Calculator)',
      desc: 'คำนวณ vCPU, RAM, Storage, Bandwidth และงบประมาณ สำหรับผู้รับจ้างและผู้บริหาร',
      icon: Server,
      color: 'border-amber-300 bg-amber-50/70 text-amber-900 hover:border-amber-500'
    }
  ].filter((a) => allowedTabs.includes(a.tabId));

  return (
    <div className="space-y-6">
      {/* Greeting & Department Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-sky-50 text-sky-800 border border-sky-200">
                {currentUser.role?.name_th || currentUser.role_code}
              </span>
              {myDepartment && (
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                  {myDepartment.name_th}
                </span>
              )}
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
              พื้นที่ปฏิบัติงานของ {currentUser.full_name}
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              {currentUser.position_title || 'บุคลากรวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง'} • ระบบแสดงเฉพาะงานและเมนูที่ได้รับสิทธิ์ตามโครงสร้างองค์กร
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 tabular-nums shrink-0">
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-center">
              <div className="text-xs text-slate-500 font-semibold">โมดูลที่รับผิดชอบ</div>
              <div className="text-xl font-bold text-sky-700 font-mono">{myModules.length}</div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-center">
              <div className="text-xs text-slate-500 font-semibold">งานค้างดำเนินการ</div>
              <div className="text-xl font-bold text-amber-600 font-mono">
                {tasks.filter((t) => t.status !== 'COMPLETED').length}
              </div>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-center">
              <div className="text-xs text-slate-500 font-semibold">เอกสารในกลุ่มงาน</div>
              <div className="text-xl font-bold text-emerald-700 font-mono">{documents.length}</div>
            </div>
          </div>
        </div>

        {/* Permitted Quick Navigation Cards */}
        {quickActions.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 mt-6 pt-5 border-t border-slate-100">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <button
                  key={act.tabId}
                  type="button"
                  onClick={() => onNavigateTab(act.tabId)}
                  className={`p-4 rounded-xl border text-left transition flex items-start justify-between gap-3 cursor-pointer ${act.color}`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 font-bold text-sm">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{act.title}</span>
                    </div>
                    <p className="text-xs opacity-85 leading-relaxed">{act.desc}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 shrink-0 mt-1" />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Pinned Public Relations & OIT Disclosure Hub connected to Home */}
      <HomePinnedPrOitWidget
        variant="workspace_home"
        onOpenFullCenter={
          allowedTabs.includes('pr_oit_center')
            ? () => onNavigateTab('pr_oit_center')
            : undefined
        }
      />

      {/* Selectable Modules in User's Scope (Shared Data Pool) */}
      {myModules.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
                <Layers className="w-5 h-5 text-[#0F2C59]" />
                <span>
                  โมดูลงานที่สามารถเชื่อมต่อและเลือกใช้งาน ({myModules.length} โมดูล • ข้อมูลใช้ร่วมกันทั้งหมด)
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                คลิกที่การ์ดโมดูลด้านล่างเพื่อเปิดใช้งานทันที ทุกโมดูลเชื่อมโยงฐานข้อมูลกลางชุดเดียวกัน
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('operations')}
              className="px-3.5 py-1.5 rounded-xl bg-[#0F2C59] hover:bg-[#193d75] text-white text-xs font-bold flex items-center gap-1.5 self-start sm:self-center cursor-pointer"
            >
              <span>เปิดศูนย์รวมโมดูลปฏิบัติการ</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[360px] overflow-y-auto pr-1">
            {myModules.map((mod) => (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  if (onSelectModule) {
                    onSelectModule(mod);
                  } else {
                    onNavigateTab('operations');
                  }
                }}
                className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-sky-50/50 hover:border-sky-400 text-left transition flex flex-col justify-between gap-2 cursor-pointer group"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono font-bold text-[#0F2C59]">
                      {mod.code}
                    </span>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {mod.current_department?.name_th || 'ฐานข้อมูลกลาง'}
                    </span>
                  </div>
                  <div className="text-xs font-extrabold text-slate-900 group-hover:text-[#0F2C59] leading-snug">
                    {mod.name_th}
                  </div>
                  <p className="text-[11px] text-slate-500 line-clamp-2 mt-1">
                    {mod.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-200/70 text-[11px] font-bold text-sky-700">
                  <span>คลิกเพื่อเลือกใช้โมดูลนี้</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Tasks & Documents Workspace Scoped to User's Department */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Tasks Column */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-sky-600" />
              <span>รายการงานในความรับผิดชอบ ({tasks.length})</span>
            </h3>
          </div>

          <form onSubmit={handleCreateTask} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                required
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                placeholder="เพิ่มหัวข้องานใหม่ในกลุ่มงาน..."
                className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-sky-500"
              />
              <select
                value={newTaskPriority}
                onChange={(e) => setNewTaskPriority(e.target.value)}
                className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
              >
                <option value="NORMAL">ปกติ</option>
                <option value="HIGH">ด่วน</option>
                <option value="URGENT">ด่วนที่สุด</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTaskDesc}
                onChange={(e) => setNewTaskDesc(e.target.value)}
                placeholder="รายละเอียดเพิ่มเติม (ถ้ามี)"
                className="flex-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-sky-500"
              />
              <button
                type="submit"
                disabled={savingTask}
                className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เพิ่มงาน</span>
              </button>
            </div>
          </form>

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-500">กำลังโหลดรายการงาน...</div>
          ) : tasks.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
              ยังไม่มีรายการงานในกลุ่มงานนี้ สามารถเพิ่มงานใหม่ด้านบนได้ทันที
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {tasks.map((t) => {
                const done = t.status === 'COMPLETED';
                return (
                  <div
                    key={t.id}
                    className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 transition ${
                      done ? 'bg-emerald-50/50 border-emerald-200' : 'bg-white border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => handleToggleTaskStatus(t)}
                        className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                          done
                            ? 'bg-emerald-600 border-emerald-600 text-white'
                            : 'bg-white border-slate-300 text-transparent hover:border-sky-500'
                        }`}
                        title={done ? 'เปิดงานอีกครั้ง' : 'ทำเครื่องหมายเสร็จสิ้น'}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      </button>
                      <div className="min-w-0">
                        <div className={`text-xs font-bold ${done ? 'line-through text-slate-500' : 'text-slate-900'}`}>
                          {t.title}
                        </div>
                        {t.description && <p className="text-xs text-slate-600 mt-0.5">{t.description}</p>}
                        <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 font-mono">
                          <span>{t.task_code}</span>
                          {t.department_name_th && <span>• {t.department_name_th}</span>}
                          <span
                            className={`px-1.5 py-0.2 rounded font-sans font-semibold ${
                              t.priority === 'URGENT'
                                ? 'bg-rose-100 text-rose-800'
                                : t.priority === 'HIGH'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {t.priority === 'URGENT' ? 'ด่วนที่สุด' : t.priority === 'HIGH' ? 'ด่วน' : 'ปกติ'}
                          </span>
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteTask(t.id)}
                      className="text-slate-400 hover:text-rose-600 p-1 cursor-pointer"
                      title="ลบงาน"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Documents Column */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-base text-slate-900 flex items-center gap-2">
              <FileText className="w-5 h-5 text-emerald-600" />
              <span>ทะเบียนเอกสารกลุ่มงาน ({documents.length})</span>
            </h3>
          </div>

          <form onSubmit={handleCreateDocument} className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row gap-2">
            <select
              value={newDocType}
              onChange={(e) => setNewDocType(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
            >
              <option value="MEMO">บันทึกข้อความ</option>
              <option value="OFFICIAL_ORDER">คำสั่ง / ประกาศ</option>
              <option value="REPORT">รายงานผลการปฏิบัติงาน</option>
            </select>
            <input
              type="text"
              required
              value={newDocTitle}
              onChange={(e) => setNewDocTitle(e.target.value)}
              placeholder="ระบุชื่อเรื่องเอกสาร..."
              className="flex-1 px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-none focus:border-emerald-500"
            />
            <button
              type="submit"
              disabled={savingDoc}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>บันทึกเอกสาร</span>
            </button>
          </form>

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-500">กำลังโหลดทะเบียนเอกสาร...</div>
          ) : documents.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
              ยังไม่มีทะเบียนเอกสารในกลุ่มงานนี้
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-white flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={GARUDA_EMBLEM_SRC}
                      data-supabase-src={SUPABASE_GARUDA_LOGO_URL}
                      onError={handleGarudaLogoError}
                      alt="ตราครุฑราชการ"
                      className="h-[1.5cm] w-auto object-contain mix-blend-multiply shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{doc.title}</div>
                      <div className="text-[11px] text-slate-500 font-mono mt-0.5 flex items-center gap-2 flex-wrap">
                        <span>{doc.doc_number}</span>
                        <span>
                          •{' '}
                          {doc.doc_type === 'MEMO'
                            ? 'บันทึกข้อความ (ตราครุฑ 1.5 ซม.)'
                            : doc.doc_type === 'OFFICIAL_ORDER'
                              ? 'คำสั่ง/ประกาศ (ตราครุฑ 3 ซม.)'
                              : 'รายงานราชการ'}
                        </span>
                        {doc.department_name_th && <span className="font-sans">• {doc.department_name_th}</span>}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewDoc(doc)}
                      className="px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3 h-3" />
                      <span>พิมพ์หนังสือราชการ</span>
                    </button>
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold shrink-0 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {doc.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Official Document Print Preview Modal (1.5cm Garuda for MEMO, 3cm Garuda for OFFICIAL_ORDER) */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-100 border border-slate-200 rounded-2xl max-w-3xl w-full p-5 sm:p-8 shadow-2xl space-y-4 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-xs font-bold text-sky-800 bg-sky-50 px-2.5 py-0.5 rounded-md border border-sky-200">
                  ระเบียบงานสารบรรณ •{' '}
                  {previewDoc.doc_type === 'MEMO'
                    ? 'บันทึกข้อความ (ตราครุฑสูง 1.5 ซม.)'
                    : 'คำสั่ง / ประกาศราชการ (ตราครุฑสูง 3 ซม.)'}
                </span>
                <h4 className="text-base font-extrabold text-slate-900 mt-1">{previewDoc.title}</h4>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Printer className="w-4 h-4" />
                  <span>สั่งพิมพ์เอกสาร</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDoc(null)}
                  className="p-2 rounded-xl bg-white hover:bg-slate-200 text-slate-600 border border-slate-200 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Official A4 Paper Sheet */}
            <div className="bg-white border border-slate-300 rounded-lg p-8 sm:p-12 shadow-md text-slate-950 space-y-6">
              {previewDoc.doc_type === 'MEMO' ? (
                /* บันทึกข้อความ: ตราครุฑความสูง 1.5 ซม. วางด้านซ้ายบน คู่กับหัวเรื่อง "บันทึกข้อความ" */
                <div className="space-y-4">
                  <div className="flex items-end justify-between border-b border-slate-300 pb-4">
                    <div className="flex items-end gap-4">
                      <img
                        src={GARUDA_EMBLEM_SRC}
                        data-supabase-src={SUPABASE_GARUDA_LOGO_URL}
                        onError={handleGarudaLogoError}
                        alt="ตราครุฑบันทึกข้อความ 1.5 ซม."
                        className="h-[1.5cm] w-auto object-contain mix-blend-multiply"
                      />
                      <h2 className="text-2xl font-extrabold tracking-tight text-slate-950">
                        บันทึกข้อความ
                      </h2>
                    </div>
                    <div className="flex items-center gap-2">
                      <img
                        src={COLLEGE_LOGO_SRC}
                        data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                        onError={handleCollegeLogoError}
                        alt="โลโก้วิทยาลัยฯ"
                        className="w-[44px] h-[44px] rounded-full overflow-hidden object-cover bg-white border border-sky-300 shrink-0"
                      />
                      <img
                        src={PAO_RAYONG_LOGO_SRC}
                        data-supabase-src={SUPABASE_PAO_LOGO_URL}
                        onError={handlePaoLogoError}
                        alt="โลโก้ อบจ.ระยอง"
                        className="w-[42px] h-[42px] rounded-full overflow-hidden object-cover bg-white border border-amber-300 shrink-0"
                      />
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div>
                      <span className="font-bold">ส่วนราชการ:</span>{' '}
                      {previewDoc.department_name_th || myDepartment?.name_th || 'กลุ่มงานบริหารทั่วไป'}{' '}
                      วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (อบจ.ระยอง)
                    </div>
                    <div className="flex flex-wrap justify-between gap-4">
                      <div>
                        <span className="font-bold">ที่:</span> {previewDoc.doc_number}
                      </div>
                      <div>
                        <span className="font-bold">วันที่:</span>{' '}
                        {new Date(previewDoc.created_at).toLocaleDateString('th-TH', {
                          year: 'numeric',
                          month: 'long',
                          day: 'numeric'
                        })}
                      </div>
                    </div>
                    <div>
                      <span className="font-bold">เรื่อง:</span> {previewDoc.title}
                    </div>
                    <div className="pt-2">
                      <span className="font-bold">เรียน:</span> ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                    </div>
                  </div>
                </div>
              ) : (
                /* คำสั่ง / ประกาศ: ตราครุฑความสูง 3 ซม. วางกึ่งกลางกระดาษ */
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-300 pb-4">
                    <img
                      src={COLLEGE_LOGO_SRC}
                      data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                      onError={handleCollegeLogoError}
                      alt="โลโก้วิทยาลัยฯ"
                      className="w-[57px] h-[57px] rounded-full overflow-hidden object-cover bg-white border border-sky-300 shrink-0"
                    />
                    <div className="flex flex-col items-center text-center">
                      <img
                        src={GARUDA_EMBLEM_SRC}
                        data-supabase-src={SUPABASE_GARUDA_LOGO_URL}
                        onError={handleGarudaLogoError}
                        alt="ตราครุฑคำสั่ง/ประกาศ 3 ซม."
                        className="h-[3cm] w-auto object-contain mix-blend-multiply"
                      />
                    </div>
                    <img
                      src={PAO_RAYONG_LOGO_SRC}
                      data-supabase-src={SUPABASE_PAO_LOGO_URL}
                      onError={handlePaoLogoError}
                      alt="โลโก้ อบจ.ระยอง"
                      className="w-[54px] h-[54px] rounded-full overflow-hidden object-cover bg-white border border-amber-300 shrink-0"
                    />
                  </div>
                  <div className="text-center space-y-1">
                    <h2 className="text-lg font-extrabold text-slate-950 whitespace-nowrap">
                      คำสั่งวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
                    </h2>
                    <div className="text-sm font-bold text-slate-800">
                      ที่ {previewDoc.doc_number}
                    </div>
                    <div className="text-base font-bold text-slate-900 pt-1">
                      เรื่อง {previewDoc.title}
                    </div>
                  </div>
                </div>
              )}

              <div className="text-sm leading-relaxed text-slate-800 pt-2 min-h-[120px]">
                {previewDoc.description ||
                  `ตามที่ ${previewDoc.department_name_th || myDepartment?.name_th || 'ทางกลุ่มงาน'} ได้ดำเนินการจัดทำเอกสาร "${previewDoc.title}" เพื่อเสนอพิจารณาตามระเบียบงานสารบรรณของวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง สังกัดองค์การบริหารส่วนจังหวัดระยอง จึงเรียนมาเพื่อโปรดพิจารณา`}
              </div>

              <div className="pt-8 flex flex-col items-end pr-6 text-center text-sm space-y-1">
                <div>(ลงชื่อ).......................................................</div>
                <div className="font-bold">({currentUser.full_name})</div>
                <div className="text-xs text-slate-700">
                  {currentUser.position_title || 'เจ้าหน้าที่ผู้รับผิดชอบ'}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
