/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Super Admin Exclusive System Settings Container:
 * Houses all technical, architectural, SOC, PDPA, Backup, QA, Audit, and Maintenance tools.
 */

import React, { useState } from 'react';
import {
  Department,
  SystemModule,
  DataRecord,
  User,
  Role,
  AdminPermission,
  SystemAuditLog,
  SystemConfig
} from '../types/schema.ts';
import { ArchitectureHero } from './ArchitectureHero.tsx';
import { VisualBubbleCanvas } from './VisualBubbleCanvas.tsx';
import { DecoupledDataRecordsView } from './DecoupledDataRecordsView.tsx';
import { DatabaseSchemaViewer } from './DatabaseSchemaViewer.tsx';
import { RbacPermissionsView } from './RbacPermissionsView.tsx';
import { CybersecurityDashboard } from './CybersecurityDashboard.tsx';
import { PdpaComplianceDashboard } from './PdpaComplianceDashboard.tsx';
import { BackupRecoveryDashboard } from './BackupRecoveryDashboard.tsx';
import { QaAndDeploymentView } from './qa/QaAndDeploymentView.tsx';
import { AuditLogsView } from './AuditLogsView.tsx';
import {
  Settings,
  Move,
  Database,
  Server,
  ShieldCheck,
  ShieldAlert,
  Fingerprint,
  Archive,
  Cpu,
  RefreshCw,
  Power
} from 'lucide-react';

interface SystemSettingsViewProps {
  currentUser: User;
  departments: Department[];
  modules: (SystemModule & { current_department?: Department | null; active_assignment_id?: string })[];
  records: DataRecord[];
  users: User[];
  roles: Role[];
  permissions: AdminPermission[];
  auditLogs: SystemAuditLog[];
  systemConfig: SystemConfig | null;
  onRefreshData: () => void;
  onShowToast: (msg: string, type?: 'success' | 'error') => void;
  onOpenNewModuleModal: () => void;
  onOpenNewRecordModal: () => void;
  onOpenTransferModal: (moduleId?: string) => void;
  onOpenCreateUserModal: () => void;
  onUserDeleted: (userId: string) => void;
  onToggleModuleStatus: (moduleId: string) => void;
  onToggleGlobalMaintenance: (enabled: boolean) => void;
  onNavigateToWorkflow: (moduleId?: string) => void;
}

export const SystemSettingsView: React.FC<SystemSettingsViewProps> = ({
  currentUser,
  departments,
  modules,
  records,
  users,
  roles,
  permissions,
  auditLogs,
  systemConfig,
  onRefreshData,
  onShowToast,
  onOpenNewModuleModal,
  onOpenNewRecordModal,
  onOpenTransferModal,
  onOpenCreateUserModal,
  onUserDeleted,
  onToggleModuleStatus,
  onToggleGlobalMaintenance,
  onNavigateToWorkflow
}) => {
  const [subTab, setSubTab] = useState<string>('canvas');

  const technicalTabs = [
    { id: 'canvas', label: 'ผัง Bubble Canvas', icon: Move },
    { id: 'data_records', label: 'ธุรกรรม Decoupled', icon: Database },
    { id: 'schema', label: 'โครงสร้างฐานข้อมูลเชิงพลวัต & DDL', icon: Server },
    { id: 'rbac', label: 'สิทธิ์แอดมิน RBAC', icon: ShieldCheck },
    { id: 'security', label: 'ความปลอดภัยไซเบอร์ SOC', icon: ShieldAlert },
    { id: 'pdpa', label: 'คุ้มครองข้อมูล PDPA', icon: Fingerprint },
    { id: 'backup', label: 'สำรอง & กู้คืน DR', icon: Archive },
    { id: 'qa_deployment', label: 'ทดสอบระบบ & ศธ.02 API', icon: Cpu },
    { id: 'audit', label: 'Audit Logs', icon: RefreshCw }
  ];

  return (
    <div className="space-y-6">
      {/* Admin System Settings Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <span className="inline-block px-2.5 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 text-xs font-bold mb-1">
              Super Admin Only • System Infrastructure & Architecture
            </span>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 flex items-center gap-2">
              <Settings className="w-6 h-6 text-slate-700" />
              <span>ตั้งค่าระบบและโครงสร้างเชิงเทคนิค (System Settings)</span>
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              ส่วนจัดการระดับผู้ดูแลระบบสูงสุด: ผัง Bubble Canvas, โครงสร้างฐานข้อมูล DDL, สิทธิ์ RBAC, SOC, PDPA และสำรองข้อมูล
            </p>
          </div>

          <button
            type="button"
            onClick={() => onToggleGlobalMaintenance(!systemConfig?.maintenance_mode)}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border transition cursor-pointer shrink-0 ${
              systemConfig?.maintenance_mode
                ? 'bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200'
                : 'bg-slate-50 text-slate-800 border-slate-300 hover:bg-slate-100'
            }`}
          >
            <Power className={`w-4 h-4 ${systemConfig?.maintenance_mode ? 'text-amber-600' : 'text-slate-600'}`} />
            <span>
              {systemConfig?.maintenance_mode
                ? 'โหมดปรับปรุงระบบ: เปิดอยู่ (คลิกเพื่อเปิดบริการ)'
                : 'โหมดปรับปรุงระบบ: ปิดอยู่ (ระบบใช้งานปกติ)'}
            </span>
          </button>
        </div>

        {/* Sub-Navigation */}
        <div className="flex items-center gap-1.5 overflow-x-auto pt-5 mt-5 border-t border-slate-200">
          {technicalTabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Render Selected Technical Tool */}
      {subTab === 'canvas' && (
        <VisualBubbleCanvas
          departments={departments}
          modules={modules}
          currentUser={currentUser}
          onRefreshData={onRefreshData}
          onOpenNewModuleModal={onOpenNewModuleModal}
          onOpenApprovalModal={(modId) => onNavigateToWorkflow(modId)}
        />
      )}

      {subTab === 'data_records' && (
        <DecoupledDataRecordsView
          records={records}
          modules={modules}
          departments={departments}
          onOpenNewRecordModal={onOpenNewRecordModal}
          onOpenTransferModal={onOpenTransferModal}
        />
      )}

      {subTab === 'schema' && (
        <div className="space-y-6">
          <ArchitectureHero onSimulateClick={() => onOpenTransferModal()} />
          <DatabaseSchemaViewer />
        </div>
      )}

      {subTab === 'rbac' && (
        <RbacPermissionsView
          users={users}
          roles={roles}
          permissions={permissions}
          modules={modules}
          departments={departments}
          currentUser={currentUser}
          onOpenCreateUserModal={onOpenCreateUserModal}
          onUserDeleted={onUserDeleted}
          onToggleModuleStatus={onToggleModuleStatus}
          onPermissionsUpdated={() => {
            onRefreshData();
            onShowToast('บันทึกการปรับปรุงสิทธิ์ Granular RBAC ลงฐานข้อมูลเรียบร้อยแล้ว');
          }}
        />
      )}

      {subTab === 'security' && (
        <CybersecurityDashboard currentUser={currentUser} onRefreshData={onRefreshData} />
      )}

      {subTab === 'pdpa' && (
        <PdpaComplianceDashboard
          currentUser={currentUser}
          onRefreshStats={onRefreshData}
          onShowAuditLogs={() => setSubTab('audit')}
        />
      )}

      {subTab === 'backup' && (
        <BackupRecoveryDashboard
          currentUser={currentUser}
          onRefreshStats={onRefreshData}
          onShowAuditLogs={() => setSubTab('audit')}
        />
      )}

      {subTab === 'qa_deployment' && (
        <QaAndDeploymentView
          currentUser={currentUser}
          onRefreshParent={onRefreshData}
          onNavigateToCanvas={() => setSubTab('canvas')}
        />
      )}

      {subTab === 'audit' && <AuditLogsView logs={auditLogs} />}
    </div>
  );
};
