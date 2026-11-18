/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Database, Copy, Check, Download, Table, GitFork, Key, HardDrive } from 'lucide-react';

export const DatabaseSchemaViewer: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'tables' | 'erd' | 'sql'>('tables');
  const [sqlContent, setSqlContent] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);
  const [loadingSql, setLoadingSql] = useState<boolean>(false);

  useEffect(() => {
    if (activeTab === 'sql' && !sqlContent) {
      setLoadingSql(true);
      fetch('/api/schema/sql')
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setSqlContent(data.sql);
          }
        })
        .catch((err) => console.error('Failed to load SQL schema:', err))
        .finally(() => setLoadingSql(false));
    }
  }, [activeTab, sqlContent]);

  const handleCopy = () => {
    if (!sqlContent) return;
    navigator.clipboard.writeText(sqlContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([sqlContent], { type: 'text/sql;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'taksin_rayong_mis_decoupled_schema.sql');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const tablesMeta = [
    {
      name: 'departments',
      description: 'กลุ่มงานหลักทั้ง 5 กลุ่มงาน สังกัด อบจ.ระยอง',
      columns: [
        { name: 'id', type: 'VARCHAR(50)', pk: true, nullable: false, desc: 'รหัสอ้างอิงหลัก เช่น dept-plan' },
        { name: 'code', type: 'VARCHAR(20)', unique: true, nullable: false, desc: 'รหัสกลุ่มงาน เช่น DEPT-01' },
        { name: 'name_th', type: 'VARCHAR(255)', nullable: false, desc: 'ชื่อกลุ่มงานภาษาไทย' },
        { name: 'name_en', type: 'VARCHAR(255)', nullable: false, desc: 'ชื่อกลุ่มงานภาษาอังกฤษ' },
        { name: 'head_title', type: 'VARCHAR(255)', nullable: false, desc: 'ชื่อตำแหน่งหัวหน้ากลุ่มงาน' },
        { name: 'color', type: 'VARCHAR(30)', desc: 'สีประจำกลุ่มงาน (Hex/Token)' },
        { name: 'icon', type: 'VARCHAR(50)', desc: 'ไอคอนประจำกลุ่มงาน' },
        { name: 'sort_order', type: 'INT', nullable: false, desc: 'ลำดับการแสดงผล' },
        { name: 'created_at', type: 'TIMESTAMPTZ', desc: 'วันที่สร้างเรคคอร์ด' }
      ]
    },
    {
      name: 'system_modules',
      description: 'โมดูลงานทั้งหมด 26 โมดูลงาน (โครงการ, งบประมาณ, สารบรรณ, ทะเบียน ศธ.02, ฯลฯ)',
      columns: [
        { name: 'id', type: 'VARCHAR(50)', pk: true, nullable: false, desc: 'รหัสโมดูล เช่น mod-plan-01' },
        { name: 'code', type: 'VARCHAR(50)', unique: true, nullable: false, desc: 'รหัสมาตรฐาน เช่น MOD-PLAN-01' },
        { name: 'name_th', type: 'VARCHAR(255)', nullable: false, desc: 'ชื่องานย่อยภาษาไทย' },
        { name: 'name_en', type: 'VARCHAR(255)', nullable: false, desc: 'ชื่องานย่อยภาษาอังกฤษ' },
        { name: 'category', type: 'VARCHAR(100)', nullable: false, desc: 'หมวดหมู่งาน' },
        { name: 'status', type: 'VARCHAR(20)', nullable: false, desc: 'ACTIVE / MAINTENANCE / DISABLED' },
        { name: 'route_path', type: 'VARCHAR(255)', nullable: false, desc: 'URL Route ของโมดูล' },
        { name: 'lead_user_id', type: 'VARCHAR(50)', fk: 'users.id', desc: 'หัวหน้างานประจำโมดูล' },
        { name: 'config_schema', type: 'JSONB', desc: 'การตั้งค่าเฉพาะของโมดูล' }
      ]
    },
    {
      name: 'module_assignments',
      description: 'ตารางเชื่อมสังกัดพลวัต (Decoupled Bridge) เก็บสถานะ ACTIVE และ HISTORICAL',
      columns: [
        { name: 'id', type: 'VARCHAR(50)', pk: true, nullable: false, desc: 'รหัสการมอบหมาย' },
        { name: 'module_id', type: 'VARCHAR(50)', fk: 'system_modules.id', nullable: false, desc: 'โมดูลงานที่ย้าย' },
        { name: 'department_id', type: 'VARCHAR(50)', fk: 'departments.id', nullable: false, desc: 'กลุ่มงานที่สังกัด' },
        { name: 'status', type: 'VARCHAR(20)', nullable: false, desc: 'ACTIVE (ปัจจุบัน) / HISTORICAL (ประวัติ)' },
        { name: 'assigned_by_user_id', type: 'VARCHAR(50)', fk: 'users.id', nullable: false, desc: 'แอดมินผู้ออกคำสั่งย้าย' },
        { name: 'transfer_reason', type: 'TEXT', desc: 'เหตุผลหรือคำสั่งมอบหมายหน้าที่ราชการ' },
        { name: 'effective_date', type: 'TIMESTAMPTZ', nullable: false, desc: 'วันที่มีผลบังคับใช้' },
        { name: 'expired_date', type: 'TIMESTAMPTZ', desc: 'วันที่สิ้นสุดการสังกัดเดิม' }
      ]
    },
    {
      name: 'data_records',
      description: 'ธุรกรรมทั้งหมดในระบบ ผูกกับ module_id เท่านั้น (ห้ามผูกตายตัวกับ dept_id!)',
      columns: [
        { name: 'id', type: 'VARCHAR(50)', pk: true, nullable: false, desc: 'รหัสธุรกรรม' },
        { name: 'record_code', type: 'VARCHAR(100)', unique: true, nullable: false, desc: 'รหัสเอกสารราชการ/โครงการ' },
        { name: 'module_id', type: 'VARCHAR(50)', fk: 'system_modules.id', nullable: false, desc: 'โมดูลเจ้าของธุรกรรม (STRICT FK)' },
        { name: 'record_type', type: 'VARCHAR(50)', nullable: false, desc: 'PROJECT, BUDGET, STUDENT, SARABAN, ASSET ฯลฯ' },
        { name: 'title', type: 'VARCHAR(500)', nullable: false, desc: 'ชื่อเรื่อง/หัวข้อ' },
        { name: 'amount', type: 'NUMERIC(14,2)', desc: 'มูลค่างบประมาณ / ฎีกาเบิกจ่าย' },
        { name: 'payload', type: 'JSONB', nullable: false, desc: 'ข้อมูลฟิลด์เฉพาะตามประเภทธุรกรรม (GIN Indexed)' },
        { name: 'status', type: 'VARCHAR(30)', nullable: false, desc: 'DRAFT, PENDING_APPROVAL, APPROVED, COMPLETED' },
        { name: 'created_by_user_id', type: 'VARCHAR(50)', fk: 'users.id', nullable: false, desc: 'ผู้สร้างรายการ' }
      ]
    },
    {
      name: 'users',
      description: 'ผู้ใช้งานและบุคลากรวิทยาลัยฯ สังกัด อบจ.ระยอง',
      columns: [
        { name: 'id', type: 'VARCHAR(50)', pk: true, nullable: false, desc: 'รหัสผู้ใช้' },
        { name: 'username', type: 'VARCHAR(100)', unique: true, nullable: false, desc: 'ชื่อบัญชีเข้าใช้งาน' },
        { name: 'full_name', type: 'VARCHAR(255)', nullable: false, desc: 'ชื่อ-นามสกุล' },
        { name: 'position_title', type: 'VARCHAR(255)', desc: 'ตำแหน่งทางราชการ' },
        { name: 'email', type: 'VARCHAR(255)', unique: true, nullable: false, desc: 'อีเมล' },
        { name: 'role_id', type: 'VARCHAR(50)', fk: 'roles.id', nullable: false, desc: 'ระดับสิทธิ์หลัก' },
        { name: 'is_active', type: 'BOOLEAN', desc: 'สถานะเปิดใช้งาน' }
      ]
    },
    {
      name: 'roles',
      description: 'บทบาทผู้ดูแลระบบ 4 ระดับ (Super, Deputy, Dept Admin, Module Lead)',
      columns: [
        { name: 'id', type: 'VARCHAR(50)', pk: true, nullable: false, desc: 'รหัสบทบาท' },
        { name: 'code', type: 'VARCHAR(50)', unique: true, nullable: false, desc: 'SUPER_ADMIN, DEPUTY_ADMIN ฯลฯ' },
        { name: 'name_th', type: 'VARCHAR(255)', nullable: false, desc: 'ชื่อบทบาทภาษาไทย' },
        { name: 'tier_level', type: 'INT', nullable: false, desc: 'ระดับความสำคัญ 1 ถึง 5' },
        { name: 'description', type: 'TEXT', desc: 'ขอบเขตอำนาจหน้าที่' }
      ]
    },
    {
      name: 'admin_permissions',
      description: 'กำหนดสิทธิ์ละเอียดระดับโมดูล (Granular Module RBAC)',
      columns: [
        { name: 'id', type: 'VARCHAR(50)', pk: true, nullable: false, desc: 'รหัสสิทธิ์' },
        { name: 'user_id', type: 'VARCHAR(50)', fk: 'users.id', desc: 'สิทธิ์เฉพาะบุคคล' },
        { name: 'role_id', type: 'VARCHAR(50)', fk: 'roles.id', desc: 'สิทธิ์ระดับกลุ่มบทบาท' },
        { name: 'module_id', type: 'VARCHAR(50)', nullable: false, desc: 'โมดูลงาน หรือ * สำหรับทุกโมดูล' },
        { name: 'can_create', type: 'BOOLEAN', desc: 'สิทธิ์สร้าง' },
        { name: 'can_read', type: 'BOOLEAN', desc: 'สิทธิ์อ่าน' },
        { name: 'can_update', type: 'BOOLEAN', desc: 'สิทธิ์แก้ไข' },
        { name: 'can_delete', type: 'BOOLEAN', desc: 'สิทธิ์ลบ' },
        { name: 'can_approve', type: 'BOOLEAN', desc: 'สิทธิ์อนุมัติ' },
        { name: 'can_configure', type: 'BOOLEAN', desc: 'สิทธิ์ตั้งค่าโมดูล' }
      ]
    },
    {
      name: 'system_audit_logs',
      description: 'บันทึกประวัติความปลอดภัยและการทำงานแบบ Immutable (ห้ามแก้ไข/ลบ)',
      columns: [
        { name: 'id', type: 'VARCHAR(50)', pk: true, nullable: false, desc: 'รหัส Log' },
        { name: 'user_id', type: 'VARCHAR(50)', fk: 'users.id', nullable: false, desc: 'ผู้ดำเนินการ' },
        { name: 'action', type: 'VARCHAR(100)', nullable: false, desc: 'ประเภทการกระทำ' },
        { name: 'target_type', type: 'VARCHAR(50)', nullable: false, desc: 'MODULE_TRANSFER, DATA_RECORD ฯลฯ' },
        { name: 'target_id', type: 'VARCHAR(100)', nullable: false, desc: 'รหัสเป้าหมาย' },
        { name: 'details', type: 'JSONB', desc: 'รายละเอียดก่อน-หลังการเปลี่ยนแปลง' },
        { name: 'ip_address', type: 'VARCHAR(50)', nullable: false, desc: 'IP ผู้เรียกใช้งาน' },
        { name: 'severity', type: 'VARCHAR(20)', desc: 'INFO / WARNING / CRITICAL' },
        { name: 'is_immutable', type: 'BOOLEAN', desc: 'เครื่องหมายป้องกันการลบ' },
        { name: 'created_at', type: 'TIMESTAMPTZ', desc: 'เวลาบันทึก' }
      ]
    }
  ];

  return (
    <div className="space-y-6">
      {/* Subnav */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Database className="w-5 h-5 text-sky-600" />
            <span>สถาปัตยกรรมฐานข้อมูลเชิงสัมพันธ์ (Relational & Decoupled Schema)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            PostgreSQL 14+ / Supabase • Complete DDL, Constraints & Views
          </p>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => setActiveTab('tables')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'tables'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            โครงสร้างตาราง (Data Dictionary)
          </button>
          <button
            onClick={() => setActiveTab('erd')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'erd'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            แผนภาพความสัมพันธ์ (ER Diagram)
          </button>
          <button
            onClick={() => setActiveTab('sql')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
              activeTab === 'sql'
                ? 'bg-sky-600 text-white shadow-sm'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
            }`}
          >
            PostgreSQL DDL (.sql)
          </button>
        </div>
      </div>

      {/* TAB 1: TABLES DATA DICTIONARY */}
      {activeTab === 'tables' && (
        <div className="space-y-6">
          {tablesMeta.map((table) => (
            <div
              key={table.name}
              className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm"
            >
              <div className="px-5 py-3.5 bg-sky-50/70 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Table className="w-4 h-4 text-sky-600" />
                  <span className="font-mono font-bold text-sm text-sky-800">
                    {table.name}
                  </span>
                  <span className="text-xs text-slate-600 font-sans">
                    — {table.description}
                  </span>
                </div>
                <span className="text-[11px] font-mono text-slate-500 font-semibold">
                  {table.columns.length} columns
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-600 bg-slate-50">
                      <th className="py-2.5 px-4 font-bold font-mono">Column Name</th>
                      <th className="py-2.5 px-4 font-bold font-mono">Data Type</th>
                      <th className="py-2.5 px-4 font-bold">Key / Constraints</th>
                      <th className="py-2.5 px-4 font-bold">คำอธิบาย</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono text-[11px]">
                    {table.columns.map((col) => (
                      <tr key={col.name} className="hover:bg-sky-50/30 transition">
                        <td className="py-2 px-4 text-slate-900 font-bold">
                          {col.name}
                        </td>
                        <td className="py-2 px-4 text-sky-700 font-semibold">
                          {col.type}
                        </td>
                        <td className="py-2 px-4">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {col.pk && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-50 text-amber-800 border border-amber-200 flex items-center gap-0.5 font-semibold">
                                <Key className="w-2.5 h-2.5" /> PK
                              </span>
                            )}
                            {col.fk && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-purple-50 text-purple-700 border border-purple-200 flex items-center gap-0.5 font-semibold">
                                <GitFork className="w-2.5 h-2.5" /> FK → {col.fk}
                              </span>
                            )}
                            {col.unique && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                                UNIQUE
                              </span>
                            )}
                            {col.nullable === false && (
                              <span className="px-1.5 py-0.5 rounded text-[10px] bg-slate-100 text-slate-600 border border-slate-200">
                                NOT NULL
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-2 px-4 font-sans text-slate-700">
                          {col.desc}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: ER DIAGRAM VISUALIZER */}
      {activeTab === 'erd' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6 shadow-sm">
          <div className="border-b border-slate-200 pb-4">
            <h4 className="font-bold text-slate-900 text-sm">
              แผนผังเชื่อมโยง Decoupled Dynamic Entity Relationship (ERD)
            </h4>
            <p className="text-xs text-slate-600 mt-1">
              สังเกตว่า <code className="text-emerald-700 font-semibold bg-emerald-50 px-1 rounded">data_records</code> ไม่มีเส้นเชื่อมไปยัง <code className="text-rose-700 font-semibold bg-rose-50 px-1 rounded">departments</code> เลย โดยทุกธุรกรรมเชื่อมผ่าน <code className="text-sky-700 font-semibold bg-sky-50 px-1 rounded">system_modules</code>
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Box 1: Departments */}
            <div className="bg-sky-50/50 p-4 rounded-xl border border-sky-200 shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-sky-200">
                <span className="font-mono font-bold text-sky-800 text-xs">departments</span>
                <span className="text-[10px] bg-sky-100 text-sky-800 px-1.5 py-0.5 rounded font-semibold">5 กลุ่มงาน</span>
              </div>
              <ul className="mt-2 space-y-1 font-mono text-[11px] text-slate-700">
                <li className="text-amber-700 font-bold">PK: id (VARCHAR)</li>
                <li>code (UNIQUE)</li>
                <li>name_th (VARCHAR)</li>
                <li>head_title (VARCHAR)</li>
                <li>color (VARCHAR)</li>
              </ul>
            </div>

            {/* Box 2: Bridge */}
            <div className="bg-purple-50/50 p-4 rounded-xl border border-purple-200 shadow-xs relative">
              <div className="flex items-center justify-between pb-2 border-b border-purple-200">
                <span className="font-mono font-bold text-purple-800 text-xs">module_assignments</span>
                <span className="text-[10px] bg-purple-100 text-purple-800 px-1.5 py-0.5 rounded font-semibold">Decoupled Bridge</span>
              </div>
              <ul className="mt-2 space-y-1 font-mono text-[11px] text-slate-700">
                <li className="text-amber-700 font-bold">PK: id (VARCHAR)</li>
                <li className="text-purple-700 font-semibold">FK: module_id → system_modules.id</li>
                <li className="text-purple-700 font-semibold">FK: department_id → departments.id</li>
                <li className="text-emerald-700 font-semibold">status: 'ACTIVE' | 'HISTORICAL'</li>
                <li>effective_date (TIMESTAMPTZ)</li>
                <li>expired_date (TIMESTAMPTZ NULL)</li>
                <li>transfer_reason (TEXT)</li>
              </ul>
              <div className="text-[10px] text-purple-800 mt-2 bg-purple-100/80 p-2 rounded border border-purple-200 font-sans font-semibold">
                ✓ Unique Index: 1 ACTIVE per module
              </div>
            </div>

            {/* Box 3: Modules */}
            <div className="bg-indigo-50/50 p-4 rounded-xl border border-indigo-200 shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-indigo-200">
                <span className="font-mono font-bold text-indigo-800 text-xs">system_modules</span>
                <span className="text-[10px] bg-indigo-100 text-indigo-800 px-1.5 py-0.5 rounded font-semibold">26 โมดูลงาน</span>
              </div>
              <ul className="mt-2 space-y-1 font-mono text-[11px] text-slate-700">
                <li className="text-amber-700 font-bold">PK: id (VARCHAR)</li>
                <li>code (VARCHAR)</li>
                <li>name_th (VARCHAR)</li>
                <li>category (VARCHAR)</li>
                <li>status (ACTIVE/DISABLED)</li>
                <li>lead_user_id (FK users)</li>
              </ul>
            </div>

            {/* Box 4: Data Records */}
            <div className="md:col-span-2 bg-emerald-50/50 p-4 rounded-xl border border-emerald-200 shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-emerald-200">
                <span className="font-mono font-bold text-emerald-800 text-xs">data_records (ธุรกรรมทั้งหมด)</span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded font-semibold">Decoupled Core</span>
              </div>
              <div className="grid grid-cols-2 gap-4 mt-2">
                <ul className="space-y-1 font-mono text-[11px] text-slate-700">
                  <li className="text-amber-700 font-bold">PK: id (VARCHAR)</li>
                  <li>record_code (UNIQUE)</li>
                  <li className="text-sky-800 font-bold bg-sky-100 px-1.5 py-0.5 rounded border border-sky-200">
                    FK: module_id → system_modules.id (STRICT)
                  </li>
                  <li className="text-rose-700 line-through font-semibold">dept_id (NO COLUMN! DECOUPLED)</li>
                </ul>
                <ul className="space-y-1 font-mono text-[11px] text-slate-700">
                  <li>record_type (PROJECT, BUDGET, etc.)</li>
                  <li>title (VARCHAR)</li>
                  <li>amount (NUMERIC)</li>
                  <li className="text-emerald-700 font-semibold">payload (JSONB GIN-Indexed)</li>
                  <li>status (APPROVED, etc.)</li>
                </ul>
              </div>
            </div>

            {/* Box 5: Immutable Logs */}
            <div className="bg-amber-50/50 p-4 rounded-xl border border-amber-200 shadow-xs">
              <div className="flex items-center justify-between pb-2 border-b border-amber-200">
                <span className="font-mono font-bold text-amber-800 text-xs">system_audit_logs</span>
                <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded font-semibold">Immutable Audit</span>
              </div>
              <ul className="mt-2 space-y-1 font-mono text-[11px] text-slate-700">
                <li className="text-amber-700 font-bold">PK: id (VARCHAR)</li>
                <li>user_id (FK users)</li>
                <li>action (MODULE_TRANSFER)</li>
                <li>details (JSONB)</li>
                <li>ip_address & user_agent</li>
                <li className="text-amber-800 font-bold">is_immutable: TRUE</li>
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: POSTGRESQL DDL (.sql) */}
      {activeTab === 'sql' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-sky-600" />
              <span className="text-xs font-bold text-slate-900 font-mono">
                taksin_rayong_mis_schema.sql (PostgreSQL 14+ / Supabase Ready)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 transition"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-sky-600" />}
                <span>{copied ? 'คัดลอกแล้ว!' : 'คัดลอก SQL'}</span>
              </button>
              <button
                onClick={handleDownload}
                className="flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg bg-sky-600 hover:bg-sky-700 text-white transition shadow-xs"
              >
                <Download className="w-3.5 h-3.5 text-white" />
                <span>ดาวน์โหลด .sql</span>
              </button>
            </div>
          </div>

          <div className="p-4 bg-slate-50 font-mono text-xs text-slate-800 max-h-[600px] overflow-y-auto">
            {loadingSql ? (
              <div className="py-12 text-center text-slate-500">กำลังโหลด SQL DDL...</div>
            ) : (
              <pre className="whitespace-pre-wrap leading-relaxed">{sqlContent}</pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
