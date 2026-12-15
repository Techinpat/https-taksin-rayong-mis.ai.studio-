/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Taksin Rayong College of Technology and Vocational Education, Rayong PAO
 * Full-Stack PostgreSQL (Supabase) MIS & ERP Platform
 */

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Department,
  SystemModule,
  ModuleAssignment,
  DataRecord,
  User,
  Role,
  AdminPermission,
  SystemAuditLog,
  DatabaseStats,
  SystemConfig
} from './types/schema.ts';
import { AUTH_TOKEN_STORAGE_KEY } from './main.tsx';

import { Header, FontScaleMode } from './components/Header.tsx';
import { Sidebar } from './components/Sidebar.tsx';
import { DepartmentModulesView } from './components/DepartmentModulesView.tsx';
import { ModuleTransferModal } from './components/ModuleTransferModal.tsx';
import { NewRecordModal } from './components/NewRecordModal.tsx';
import { CreateUserModal } from './components/CreateUserModal.tsx';
import { ApprovalWorkflowView } from './components/ApprovalWorkflowView.tsx';
import { DynamicModuleBuilderModal } from './components/DynamicModuleBuilderModal.tsx';
import { OperationsConsole } from './components/operations/OperationsConsole.tsx';
import { ExecutiveDashboardView } from './components/executive/ExecutiveDashboardView.tsx';
import { ExecutiveWorkloadDashboard } from './components/ExecutiveWorkloadDashboard.tsx';
import { StudentParentPortalView } from './components/portal/StudentParentPortalView.tsx';
import { CookieConsentBanner } from './components/CookieConsentBanner.tsx';
import { AuthLoginView, EnrichedAuthUser } from './components/AuthLoginView.tsx';
import { UserManagementView } from './components/UserManagementView.tsx';
import { MyWorkspaceView } from './components/MyWorkspaceView.tsx';
import { UserProfileView } from './components/UserProfileView.tsx';
import { StudentRegistryView } from './components/StudentRegistryView.tsx';
import { SystemSettingsView } from './components/SystemSettingsView.tsx';
import { DbStatusBadge } from './components/DbStatusBadge.tsx';
import { GpsTrackingEmergencyView } from './components/gps/GpsTrackingEmergencyView.tsx';
import { OfficialOrgChartView } from './components/orgchart/OfficialOrgChartView.tsx';
import { ExecutivePersonnelDirectoryView } from './components/directory/ExecutivePersonnelDirectoryView.tsx';
import { TrctSmartLibraryView } from './components/library/TrctSmartLibraryView.tsx';
import { TrctEduSmartView } from './components/edusmart/TrctEduSmartView.tsx';
import { Std02WebhookSyncView } from './components/std02/Std02WebhookSyncView.tsx';
import { OnlineInventoryControlView } from './components/inventory/OnlineInventoryControlView.tsx';
import { UserAnalyticsView } from './components/analytics/UserAnalyticsView.tsx';
import { DirectChatView } from './components/chat/DirectChatView.tsx';
import { SmartNotificationCenterView } from './components/notifications/SmartNotificationCenterView.tsx';
import { MeetingRoomBookingView } from './components/resources/MeetingRoomBookingView.tsx';
import { VehicleBookingView } from './components/resources/VehicleBookingView.tsx';
import { EquipmentBorrowingView } from './components/resources/EquipmentBorrowingView.tsx';
import { SmartMaintenanceView } from './components/resources/SmartMaintenanceView.tsx';
import { StrategicBudgetPlanView } from './components/planning/StrategicBudgetPlanView.tsx';
import { ProjectManagementPlanView } from './components/planning/ProjectManagementPlanView.tsx';
import { ProjectManagementModule } from './components/ProjectManagementModule.tsx';
import { IntramuralSportsModule } from './components/IntramuralSportsModule.tsx';
import { QaDataCenterView } from './components/planning/QaDataCenterView.tsx';
import { ItMisCenterView } from './components/services/ItMisCenterView.tsx';
import { LineOaChannelsView } from './components/services/LineOaChannelsView.tsx';
import { DocumentFormCenterView } from './components/services/DocumentFormCenterView.tsx';
import { PrOitCenterView } from './components/pr/PrOitCenterView.tsx';
import { HelpCenterView } from './components/help/HelpCenterView.tsx';
import { DutyRosterSystemView } from './components/duty/DutyRosterSystemView.tsx';
import { ScholarshipPortalView } from './components/student-affairs/ScholarshipPortalView.tsx';
import { RotcRegistrationView } from './components/student-affairs/RotcRegistrationView.tsx';
import { ERecruitmentView } from './components/hr/ERecruitmentView.tsx';
import { HrSelfServiceView } from './components/hr/HrSelfServiceView.tsx';
import { MultiEmailHubView } from './components/eoffice/MultiEmailHubView.tsx';
import { TrctHeritageTimelineView } from './components/heritage/TrctHeritageTimelineView.tsx';
import { AnnualStatisticsArchiveView } from './components/heritage/AnnualStatisticsArchiveView.tsx';
import { LineArchiveComplaintsView } from './components/line-archive/LineArchiveComplaintsView.tsx';
import { SmartDressCodeCctvView } from './components/dress-code/SmartDressCodeCctvView.tsx';
import { BackupRecoveryCenterView } from './components/backup/BackupRecoveryCenterView.tsx';
import { SubjectClassroomModule } from './components/SubjectClassroomModule.tsx';
import { AdmissionRecruitmentModule } from './components/AdmissionRecruitmentModule.tsx';
import { SkillStandardTestingModule } from './components/SkillStandardTestingModule.tsx';
import { TpqiQualificationModule } from './components/TpqiQualificationModule.tsx';
import { VocationalStandardExamModule } from './components/VocationalStandardExamModule.tsx';
import { IncubationCenterModule } from './components/IncubationCenterModule.tsx';
import { InnovationManagementModule } from './components/InnovationManagementModule.tsx';
import { InternshipManagementModule } from './components/InternshipManagementModule.tsx';
import { EcertificateDiplomaModule } from './components/EcertificateDiplomaModule.tsx';
import { RegistrarServiceRequestModule } from './components/RegistrarServiceRequestModule.tsx';
import { FvtOrganizationModule } from './components/FvtOrganizationModule.tsx';
import { StudentDisciplineModule } from './components/StudentDisciplineModule.tsx';
import { RotcCadetsModule } from './components/RotcCadetsModule.tsx';
import { ExternalCompetitionsModule } from './components/ExternalCompetitionsModule.tsx';
import { GoodDeedsMeritModule } from './components/GoodDeedsMeritModule.tsx';
import { QualityAssuranceModule } from './components/QualityAssuranceModule.tsx';
import { NineStandardsVocationalModule } from './components/NineStandardsVocationalModule.tsx';
import { NetworkSchoolsBridgeModule } from './components/NetworkSchoolsBridgeModule.tsx';
import { RayongPaoNetworkModule } from './components/RayongPaoNetworkModule.tsx';
import { RayongTeacherCoopModule } from './components/RayongTeacherCoopModule.tsx';
import { VehicleGateAccessModule } from './components/VehicleGateAccessModule.tsx';
import { CctvRequestModule } from './components/CctvRequestModule.tsx';
import { CampusLayoutSimulationModule } from './components/CampusLayoutSimulationModule.tsx';
import { FireSafetySystemModule } from './components/FireSafetySystemModule.tsx';
import { OrganizationBehaviorScoreModule } from './components/OrganizationBehaviorScoreModule.tsx';
import { Evaluation360Module } from './components/Evaluation360Module.tsx';
import { ContractorProcurementModule } from './components/ContractorProcurementModule.tsx';
import { ComplaintGrievanceModule } from './components/ComplaintGrievanceModule.tsx';
import { StudentConductDisciplineView } from './components/student-affairs/StudentConductDisciplineView.tsx';
import { SmartGateReconciliationView } from './components/student-affairs/SmartGateReconciliationView.tsx';
import { ESarabanAuditTrailView } from './components/saraban/ESarabanAuditTrailView.tsx';
import { FeeBillingManagementView } from './components/finance/FeeBillingManagementView.tsx';
import { ResearchAlumniDormitoryView } from './components/research-alumni/ResearchAlumniDormitoryView.tsx';
import { AcademicTimetableSubstituteView } from './components/academic/AcademicTimetableSubstituteView.tsx';
import { AcademicFiscalCalendarModule } from './components/AcademicFiscalCalendarModule.tsx';
import { ServerCapacityCalculatorView } from './components/server/ServerCapacityCalculatorView.tsx';
import { AlumniIndustryHubView } from './components/AlumniIndustryHubView.tsx';
import { SmartInventoryQrView } from './components/SmartInventoryQrView.tsx';
import { SmartEnergyIotView } from './components/SmartEnergyIotView.tsx';
import { SmartStudentDisciplineModule } from './components/SmartStudentDisciplineModule.tsx';
import { CentralVehicleManagementView } from './components/CentralVehicleManagementView.tsx';
import {
  ExternalAppIframeView,
  ExternalModulesManagerView,
  type ExternalAppModuleItem,
  DEFAULT_EXTERNAL_MODULES_LIST,
  loadExternalModulesFromLocal,
  saveExternalModulesToLocal,
} from './components/external/ExternalModulesManagerView.tsx';
import {
  MultiCampusTopSelectorBar,
  ProvincialExecutiveDashboardView,
  CampusManagementView,
  type CampusNetworkNode,
  loadCampusesFromLocal,
  saveCampusesToLocal,
} from './components/provincial/ProvincialAndCampusViews.tsx';
import { DynamicGuideAndAiAssistant } from './components/guide/DynamicGuideAndAiAssistant.tsx';
export type { EnrichedAuthUser };
import {
  RoleTaskDelegationView,
  UserDelegationProfile,
  resolveDelegationForUser
} from './components/delegation/RoleTaskDelegationView.tsx';
import {
  CheckCircle2,
  AlertTriangle,
  Eye,
  ShieldCheck,
  GraduationCap,
  Users,
  Sparkles,
  BookOpen,
  ArrowLeft,
  CircleHelp,
  Award,
  Shield,
  ClipboardCheck,
  CalendarDays
} from 'lucide-react';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError
} from './constants/brandingAssets.ts';
import { canUserUploadAvatarForAnyone } from './utils/avatarUpload.ts';

export type AdminPreviewRoleMode = 'ADMIN' | 'STUDENT' | 'PARENT' | 'EXTERNAL';

export function getAllowedTabsForUser(
  user: EnrichedAuthUser | null,
  delegationsMap: Record<string, UserDelegationProfile> = {},
  externalModules: ExternalAppModuleItem[] = DEFAULT_EXTERNAL_MODULES_LIST
): string[] {
  if (!user) return [];
  const role = user.role_code;
  const userDelegation = resolveDelegationForUser(user, delegationsMap);
  const delegatedTabs = Array.isArray(userDelegation?.assigned_sidebar_tabs)
    ? userDelegation.assigned_sidebar_tabs.filter(
        (tabId) =>
          role === 'SUPER_ADMIN' ||
          (tabId !== 'user_analytics' &&
            tabId !== 'backup_recovery' &&
            tabId !== 'campus_management' &&
            (tabId !== 'executive_workload' || role === 'DEPUTY_ADMIN') &&
            (tabId !== 'external_modules_manager' || role === 'DEPUTY_ADMIN'))
      )
    : [];

  const dynamicExternalIdsForRole = externalModules
    .filter((ext) => {
      if (role === 'SUPER_ADMIN') return true;
      if (!Array.isArray(ext.allowed_roles) || ext.allowed_roles.length === 0) {
        return true;
      }
      if (ext.allowed_roles.includes(role)) return true;
      if (
        (role === 'MODULE_LEAD' || role === 'STAFF' || role === 'TEACHER') &&
        (ext.allowed_roles.includes('STAFF') || ext.allowed_roles.includes('TEACHER'))
      ) {
        return true;
      }
      return false;
    })
    .map((ext) => ext.id);

  if (user.login_mode === 'EXTERNAL_GUEST') {
    return ['smart_library', 'help_center', 'profile'];
  }

  // ซ่อนเมนูของแอดมินและบุคลากรทั้งหมดเมื่อเข้าใช้งานในบทบาท นักเรียน/นักศึกษา หรือ ผู้ปกครอง
  if (role === 'STUDENT' || role === 'PARENT') {
    return Array.from(
      new Set([
        'student_portal',
        ...(role === 'STUDENT'
          ? ['scholarship_portal', 'rotc_registration', 'teacher_evaluation_16']
          : []),
        'subject_classroom',
        'academic_timetable_sub',
        'smart_library',
        'help_center',
        'profile',
        ...dynamicExternalIdsForRole,
        ...delegatedTabs
      ])
    );
  }
  // บทบาทผู้ใช้งานระดับต้นสังกัด (Provincial Oversight Roles: กองการศึกษาฯ / สำนักยุทธศาสตร์ฯ) -> สิทธิ์ Read-Only
  if (role === 'PAO_EDUCATION' || role === 'PAO_STRATEGY') {
    return Array.from(
      new Set([
        'provincial_executive_dashboard',
        'executive_dashboard',
        'strategic_budget_plan',
        'project_management_plan',
        'project_lifecycle_budget',
        'qa_data_center',
        'annual_statistics_archive',
        'trct_heritage_timeline',
        'document_form_center',
        'help_center',
        'profile',
        ...delegatedTabs
      ])
    );
  }
  if (role === 'SUPER_ADMIN') {
    return Array.from(
      new Set([
        'my_workspace',
        'smart_notifications',
        'direct_chat',
        'trct_edusmart',
        'executive_dashboard',
        'executive_workload',
        'provincial_executive_dashboard',
        'operations',
        'org_chart',
        'personnel_directory',
        'inventory_online_report',
        'central_vehicle_management',
        'meeting_room_booking',
        'vehicle_booking',
        'equipment_borrowing',
        'smart_maintenance',
        'e_saraban_audit',
        'fee_billing_management',
        'e_recruitment',
        'hr_self_service',
        'strategic_budget_plan',
        'project_management_plan',
        'project_lifecycle_budget',
        'qa_data_center',
        'smart_library',
        'admission_recruitment',
        'skill_standard_testing',
        'tpqi_qualification',
        'vocational_standard_exam',
        'incubation_center',
        'innovation_management',
        'internship_management',
        'ecertificate_diploma',
        'registrar_service_request',
        'fvt_organization',
        'student_discipline',
        'rotc_cadets',
        'external_competitions',
        'good_deeds_merit',
        'quality_assurance_iqa',
        'nine_standards_vocational',
        'network_schools_bridge',
        'rayong_pao_network',
        'rayong_teacher_coop',
        'vehicle_gate_access',
        'cctv_request_pdpa',
        'campus_layout_simulation',
        'fire_safety_system',
        'organization_behavior_score',
        'evaluation_360',
        'contractor_procurement',
        'complaint_grievance_ita',
        'subject_classroom',
        'academic_timetable_sub',
        'teacher_evaluation_16',
        'gps_tracking',
        'student_registry',
        'std02_sync',
        'workflow',
        'departments',
        'it_mis_center',
        'line_oa_channels',
        'document_form_center',
        'pr_oit_center',
        'help_center',
        'duty_roster_system',
        'smart_dress_code_cctv',
        'scholarship_portal',
        'rotc_registration',
        'student_conduct_discipline',
        'smart_gate_reconciliation',
        'research_alumni_dormitory',
        'intramural_sports',
        'multi_email_hub',
        'line_archive_complaints',
        'trct_heritage_timeline',
        'annual_statistics_archive',
        'campus_management',
        'external_modules_manager',
        'user_analytics',
        'backup_recovery',
        'role_task_delegation',
        'users',
        'student_portal',
        'academic_fiscal_calendar',
        'server_capacity_calculator',
        'alumni_industry_hub',
        'smart_inventory_qr',
        'smart_energy_iot',
        'profile',
        'system_settings',
        ...dynamicExternalIdsForRole
      ])
    );
  }
  if (role === 'DEPUTY_ADMIN') {
    return Array.from(
      new Set([
        'my_workspace',
        'smart_notifications',
        'direct_chat',
        'trct_edusmart',
        'executive_dashboard',
        'executive_workload',
        'provincial_executive_dashboard',
        'operations',
        'org_chart',
        'personnel_directory',
        'inventory_online_report',
        'central_vehicle_management',
        'meeting_room_booking',
        'vehicle_booking',
        'equipment_borrowing',
        'smart_maintenance',
        'e_saraban_audit',
        'fee_billing_management',
        'e_recruitment',
        'hr_self_service',
        'strategic_budget_plan',
        'project_management_plan',
        'project_lifecycle_budget',
        'qa_data_center',
        'smart_library',
        'admission_recruitment',
        'skill_standard_testing',
        'tpqi_qualification',
        'vocational_standard_exam',
        'incubation_center',
        'innovation_management',
        'internship_management',
        'ecertificate_diploma',
        'registrar_service_request',
        'fvt_organization',
        'student_discipline',
        'rotc_cadets',
        'external_competitions',
        'good_deeds_merit',
        'quality_assurance_iqa',
        'nine_standards_vocational',
        'network_schools_bridge',
        'rayong_pao_network',
        'rayong_teacher_coop',
        'vehicle_gate_access',
        'cctv_request_pdpa',
        'campus_layout_simulation',
        'fire_safety_system',
        'organization_behavior_score',
        'evaluation_360',
        'contractor_procurement',
        'complaint_grievance_ita',
        'subject_classroom',
        'academic_timetable_sub',
        'teacher_evaluation_16',
        'duty_roster_system',
        'smart_dress_code_cctv',
        'scholarship_portal',
        'rotc_registration',
        'student_conduct_discipline',
        'smart_gate_reconciliation',
        'research_alumni_dormitory',
        'intramural_sports',
        'multi_email_hub',
        'line_archive_complaints',
        'trct_heritage_timeline',
        'annual_statistics_archive',
        'external_modules_manager',
        'gps_tracking',
        'student_registry',
        'std02_sync',
        'workflow',
        'departments',
        'it_mis_center',
        'line_oa_channels',
        'document_form_center',
        'pr_oit_center',
        'help_center',
        'role_task_delegation',
        'academic_fiscal_calendar',
        'server_capacity_calculator',
        'alumni_industry_hub',
        'smart_inventory_qr',
        'smart_energy_iot',
        'users',
        'profile',
        ...dynamicExternalIdsForRole,
        ...delegatedTabs
      ])
    );
  }

  const isHrStaff =
    user.department_id === 'dept-resource' ||
    /บุคลากร|บุคคล|ทรัพยากร|hr/i.test(user.position_title || '') ||
    /hr/i.test(user.username || '');
  const isResourceDeptMember =
    user.department_id === 'dept-resource' ||
    Boolean(userDelegation?.assigned_department_ids?.includes('dept-resource')) ||
    Boolean(userDelegation?.assigned_module_codes?.includes('MOD-RESC-09')) ||
    /บริหารทรัพยากร|พัสดุ|บุคลากร|บุคคล|สารบรรณ|การเงิน|อาคาร/i.test(user.position_title || '') ||
    /hr|resc|procure/i.test(user.username || '');
  const isGroupAdmin =
    role === 'DEPARTMENT_ADMIN' || Boolean(userDelegation?.is_group_admin);
  const canAccessDelegationMenu = isHrStaff || isGroupAdmin;

  if (role === 'DEPARTMENT_ADMIN') {
    return Array.from(
      new Set([
        'my_workspace',
        'smart_notifications',
        'direct_chat',
        'operations',
        'org_chart',
        'personnel_directory',
        ...(isResourceDeptMember ? ['inventory_online_report'] : []),
        'central_vehicle_management',
        'meeting_room_booking',
        'vehicle_booking',
        'equipment_borrowing',
        'smart_maintenance',
        'e_saraban_audit',
        'fee_billing_management',
        'e_recruitment',
        'hr_self_service',
        'strategic_budget_plan',
        'project_management_plan',
        'project_lifecycle_budget',
        'qa_data_center',
        'smart_library',
        'admission_recruitment',
        'skill_standard_testing',
        'tpqi_qualification',
        'vocational_standard_exam',
        'incubation_center',
        'innovation_management',
        'internship_management',
        'ecertificate_diploma',
        'registrar_service_request',
        'fvt_organization',
        'student_discipline',
        'rotc_cadets',
        'external_competitions',
        'good_deeds_merit',
        'quality_assurance_iqa',
        'nine_standards_vocational',
        'network_schools_bridge',
        'rayong_pao_network',
        'rayong_teacher_coop',
        'vehicle_gate_access',
        'cctv_request_pdpa',
        'campus_layout_simulation',
        'fire_safety_system',
        'organization_behavior_score',
        'evaluation_360',
        'contractor_procurement',
        'complaint_grievance_ita',
        'subject_classroom',
        'academic_timetable_sub',
        'teacher_evaluation_16',
        'it_mis_center',
        'line_oa_channels',
        'document_form_center',
        'pr_oit_center',
        'help_center',
        'duty_roster_system',
        'smart_dress_code_cctv',
        'scholarship_portal',
        'rotc_registration',
        'student_conduct_discipline',
        'smart_gate_reconciliation',
        'research_alumni_dormitory',
        'intramural_sports',
        'trct_heritage_timeline',
        'annual_statistics_archive',
        'workflow',
        'academic_fiscal_calendar',
        ...(isHrStaff ? ['departments'] : []),
        'role_task_delegation',
        'users',
        'server_capacity_calculator',
        'profile',
        ...dynamicExternalIdsForRole,
        ...delegatedTabs
      ])
    );
  }

  // STAFF, MODULE_LEAD, TEACHER -> ซ่อน 4 เมนูควบคุมพิเศษเป็นค่าเริ่มต้น จนกว่าจะได้รับมอบหมายใน delegatedTabs
  // ส่วน "ระบบควบคุมและรายงานพัสดุออนไลน์" แสดงเป็นค่าเริ่มต้นสำหรับบุคลากรในกลุ่มงานบริหารทรัพยากร และผู้ที่ได้รับมอบหมายสิทธิ์เพิ่มเติม
  return Array.from(
    new Set([
      'my_workspace',
      'smart_notifications',
      'direct_chat',
      'operations',
      'org_chart',
      'personnel_directory',
      ...(isResourceDeptMember ? ['inventory_online_report'] : []),
      'central_vehicle_management',
      'meeting_room_booking',
      'vehicle_booking',
      'equipment_borrowing',
      'smart_maintenance',
      'e_saraban_audit',
      'fee_billing_management',
      'e_recruitment',
      'hr_self_service',
      'strategic_budget_plan',
      'project_management_plan',
      'project_lifecycle_budget',
      'qa_data_center',
      'smart_library',
      'admission_recruitment',
      'skill_standard_testing',
      'tpqi_qualification',
      'vocational_standard_exam',
      'incubation_center',
      'innovation_management',
      'internship_management',
      'ecertificate_diploma',
      'registrar_service_request',
      'fvt_organization',
      'student_discipline',
      'rotc_cadets',
      'external_competitions',
      'good_deeds_merit',
      'quality_assurance_iqa',
      'nine_standards_vocational',
      'network_schools_bridge',
      'rayong_pao_network',
      'rayong_teacher_coop',
      'vehicle_gate_access',
      'cctv_request_pdpa',
      'campus_layout_simulation',
      'fire_safety_system',
      'organization_behavior_score',
      'evaluation_360',
      'contractor_procurement',
      'complaint_grievance_ita',
      'subject_classroom',
      'academic_timetable_sub',
      'teacher_evaluation_16',
      'duty_roster_system',
      'smart_dress_code_cctv',
      'scholarship_portal',
      'rotc_registration',
      'student_conduct_discipline',
      'smart_gate_reconciliation',
      'research_alumni_dormitory',
      'intramural_sports',
      'trct_heritage_timeline',
      'annual_statistics_archive',
      'it_mis_center',
      'line_oa_channels',
      'document_form_center',
      'pr_oit_center',
      'help_center',
      'academic_fiscal_calendar',
      'server_capacity_calculator',
      ...(canAccessDelegationMenu ? ['role_task_delegation'] : []),
      ...(isHrStaff ? ['users', 'departments'] : []),
      'profile',
      ...dynamicExternalIdsForRole,
      ...delegatedTabs
    ])
  );
}

export function getDefaultTabForUser(user: EnrichedAuthUser | null): string {
  if (!user) return 'my_workspace';
  if (user.login_mode === 'EXTERNAL_GUEST') {
    return 'smart_library';
  }
  if (user.role_code === 'STUDENT' || user.role_code === 'PARENT') {
    return 'student_portal';
  }
  if (user.role_code === 'PAO_EDUCATION' || user.role_code === 'PAO_STRATEGY') {
    return 'provincial_executive_dashboard';
  }
  return 'my_workspace';
}

// =============================================================================
// Shared Institutional Footer (used inside scrollable role dashboard panes)
// =============================================================================
const InstitutionalFooter: React.FC = () => (
  <footer className="mt-10 border-t border-slate-200 bg-white/80 rounded-2xl py-5 px-4 text-center text-xs text-slate-600 print:hidden">
    <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 flex-wrap justify-center sm:justify-start">
        <img
          src={COLLEGE_LOGO_SRC}
          data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
          onError={handleCollegeLogoError}
          alt="วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
          className="w-[36px] h-[36px] rounded-full overflow-hidden object-cover bg-white border border-sky-200 shrink-0"
        />
        <img
          src={PAO_RAYONG_LOGO_SRC}
          data-supabase-src={SUPABASE_PAO_LOGO_URL}
          onError={handlePaoLogoError}
          alt="อบจ.ระยอง"
          className="w-[34px] h-[34px] rounded-full overflow-hidden object-cover bg-white border border-amber-200 shrink-0"
        />
        <span className="text-sm">
          <span className="font-bold text-slate-900 sm:whitespace-nowrap">
            วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
          </span>{' '}
          <span>• สังกัดองค์การบริหารส่วนจังหวัดระยอง</span>
        </span>
      </div>
      <div className="flex items-center gap-3 text-xs text-slate-500 flex-wrap justify-center">
        <span>PostgreSQL Real Persistence</span>
        <span>•</span>
        <span>Multi-Tier RBAC Engine</span>
        <span>•</span>
        <span>PDPA Compliance</span>
        <span>•</span>
        <span className="text-sky-700 font-semibold font-mono">Std.02 API Ready</span>
      </div>
    </div>
  </footer>
);

// =============================================================================
// Role Sub-Component 1: StudentDashboard (มุมมองนักเรียน/นักศึกษา)
// =============================================================================
interface RolePortalDashboardProps {
  effectiveUser: EnrichedAuthUser;
  effectiveTab: string;
  setActiveTab: (tab: string) => void;
  onProfileUpdated: (updated: EnrichedAuthUser) => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

const StudentDashboard: React.FC<RolePortalDashboardProps> = ({
  effectiveUser,
  effectiveTab,
  setActiveTab,
  onProfileUpdated,
  showToast
}) => (
  <main className="flex-1 min-w-0 max-w-full h-full overflow-y-auto overflow-x-hidden print:h-auto print:overflow-visible">
    <div className="max-w-[1600px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 min-h-full flex flex-col">
      <div className="mb-5 bg-white border border-slate-200 rounded-2xl px-3 sm:px-4 py-3 shadow-2xs flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3 print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-3 py-1 rounded-xl text-xs font-extrabold flex items-center gap-1.5 bg-emerald-100 text-emerald-900 border border-emerald-300 truncate">
            <GraduationCap className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">มุมมองนักเรียน/นักศึกษา (Student Dashboard)</span>
          </span>
          <span className="text-xs text-slate-500 hidden sm:inline">
            ซ่อนเมนูของแอดมินและบุคลากรทั้งหมดตามสิทธิ์ของบทบาท
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
          <button
            type="button"
            onClick={() => setActiveTab('student_portal')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'student_portal'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>หน้าหลักแดชบอร์ด (Student Dashboard)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('subject_classroom')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'subject_classroom'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>ชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('academic_timetable_sub')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'academic_timetable_sub'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-sky-50 hover:bg-sky-100 text-[#0F2C59] border border-sky-200'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>ตารางเรียน & เช็คอินเข้าเรียน (PIN 4 หลัก)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('teacher_evaluation_16')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'teacher_evaluation_16'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200'
            }`}
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            <span>ประเมินการสอนครูผู้สอนและครูที่ปรึกษา</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('scholarship_portal')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'scholarship_portal'
                ? 'bg-amber-600 text-white'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
            }`}
          >
            <Award className="w-3.5 h-3.5" />
            <span>ยื่นขอทุนการศึกษา (Scholarship)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('rotc_registration')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'rotc_registration'
                ? 'bg-emerald-800 text-white'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>สมัคร รด. (นักศึกษาวิชาทหาร)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('smart_library')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'smart_library'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>ห้องสมุดอัจฉริยะ (OPAC / Kiosk / สมัครสมาชิก)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('help_center')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'help_center'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-sky-50 hover:bg-sky-100 text-[#0F2C59] border border-sky-200'
            }`}
          >
            <CircleHelp className="w-3.5 h-3.5" />
            <span>คู่มือการใช้งานระบบ (Help Center)</span>
          </button>
        </div>
      </div>

      <div className="flex-1">
        {effectiveTab === 'subject_classroom' ? (
          <SubjectClassroomModule
            currentUser={effectiveUser}
            forcedRoleMode="STUDENT"
            onShowToast={showToast}
          />
        ) : effectiveTab === 'academic_timetable_sub' ? (
          <AcademicTimetableSubstituteView
            currentUser={effectiveUser}
            forcedRoleMode="STUDENT"
            onShowToast={showToast}
          />
        ) : effectiveTab === 'teacher_evaluation_16' ? (
          <SubjectClassroomModule
            currentUser={effectiveUser}
            forcedRoleMode="STUDENT"
            initialTab="evaluation"
            onShowToast={showToast}
          />
        ) : effectiveTab === 'scholarship_portal' ? (
          <ScholarshipPortalView currentUser={effectiveUser} onShowToast={showToast} />
        ) : effectiveTab === 'rotc_registration' ? (
          <RotcRegistrationView currentUser={effectiveUser} onShowToast={showToast} />
        ) : effectiveTab === 'smart_library' ? (
          <TrctSmartLibraryView currentUser={effectiveUser} onShowToast={showToast} />
        ) : effectiveTab === 'help_center' ? (
          <HelpCenterView currentUser={effectiveUser} onShowToast={showToast} />
        ) : effectiveTab === 'profile' ? (
          <UserProfileView currentUser={effectiveUser} onProfileUpdated={onProfileUpdated} />
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5 print:hidden">
              <button
                type="button"
                onClick={() => setActiveTab('subject_classroom')}
                className="text-left bg-white hover:bg-emerald-50/50 border border-slate-200 hover:border-emerald-300 rounded-2xl p-4 transition flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900">
                      ระบบจัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 truncate">
                      คะแนนเก็บ 5 ส่วน เกรด เวลาเรียนรายคาบ ส่งใบงานออนไลน์ และตรวจผล Rubric
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold shrink-0">
                  เข้าใช้งาน
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('teacher_evaluation_16')}
                className="text-left bg-white hover:bg-emerald-50/50 border border-slate-200 hover:border-emerald-300 rounded-2xl p-4 transition flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900">
                      ประเมินการสอนครูผู้สอนและครูที่ปรึกษา
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 truncate">
                      แบบประเมินมาตรฐาน 16 ตัวชี้วัด (1–5) · ประเมินครบทุกวิชาเพื่อปลดล็อกผลการเรียน/GPA
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold shrink-0">
                  ประเมินครู
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('scholarship_portal')}
                className="text-left bg-white hover:bg-amber-50/50 border border-slate-200 hover:border-amber-300 rounded-2xl p-4 transition flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900">
                      ระบบยื่นขอทุนการศึกษา (Scholarship Portal)
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 truncate">
                      ดูทุนขาดแคลน ทุนเรียนดี กยศ. ทุนสถานประกอบการ สมัครออนไลน์และติดตามผลอนุมัติ
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-bold shrink-0">
                  เข้าใช้งาน
                </span>
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('rotc_registration')}
                className="text-left bg-white hover:bg-emerald-50/50 border border-slate-200 hover:border-emerald-300 rounded-2xl p-4 transition flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900">
                      ระบบรับสมัครนักศึกษาวิชาทหาร (รด.)
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 truncate">
                      สมัครชั้นปี 1–3 รายงานตัวเลื่อนชั้นปี อัปโหลดเอกสาร และตรวจผลทดสอบสมรรถภาพ
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-800 text-white text-xs font-bold shrink-0">
                  เข้าใช้งาน
                </span>
              </button>
            </div>

            {/* Embedded Live Student Dual Check-In (4-Digit PIN), Forgotten Check-In Warning & Timetable Search */}
            <AcademicTimetableSubstituteView
              currentUser={effectiveUser}
              forcedRoleMode="STUDENT"
              embeddedInStudentDashboard={true}
              onShowToast={showToast}
            />

            <StudentParentPortalView
              key="portal-student"
              currentUser={effectiveUser}
              forcedPortalRole="STUDENT"
              onNavigateToLibraryOpac={() => setActiveTab('smart_library')}
              onNavigateToTeacherEvaluation={() => setActiveTab('teacher_evaluation_16')}
              onShowToast={showToast}
            />
          </div>
        )}
      </div>

      <InstitutionalFooter />
    </div>
  </main>
);

// =============================================================================
// Role Sub-Component 2: ParentDashboard (มุมมองผู้ปกครอง)
// =============================================================================
const ParentDashboard: React.FC<RolePortalDashboardProps> = ({
  effectiveUser,
  effectiveTab,
  setActiveTab,
  onProfileUpdated,
  showToast
}) => (
  <main className="flex-1 min-w-0 max-w-full h-full overflow-y-auto overflow-x-hidden print:h-auto print:overflow-visible">
    <div className="max-w-[1600px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 min-h-full flex flex-col">
      <div className="mb-5 bg-white border border-slate-200 rounded-2xl px-3 sm:px-4 py-3 shadow-2xs flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3 print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-3 py-1 rounded-xl text-xs font-extrabold flex items-center gap-1.5 bg-amber-100 text-amber-900 border border-amber-300 truncate">
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">มุมมองผู้ปกครอง (Parent Dashboard)</span>
          </span>
          <span className="text-xs text-slate-500 hidden sm:inline">
            ซ่อนเมนูของแอดมินและบุคลากรทั้งหมดตามสิทธิ์ของบทบาท
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
          <button
            type="button"
            onClick={() => setActiveTab('student_portal')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'student_portal'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
            }`}
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>หน้าหลักแดชบอร์ด (Parent Dashboard)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('subject_classroom')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'subject_classroom'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200'
            }`}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>ชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('academic_timetable_sub')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'academic_timetable_sub'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200'
            }`}
          >
            <CalendarDays className="w-3.5 h-3.5" />
            <span>ตารางเรียนบุตรหลาน & สถานะเช็คอินรายคาบ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('smart_library')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'smart_library'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>ห้องสมุดอัจฉริยะ (OPAC / Kiosk / สมัครสมาชิก)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('help_center')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'help_center'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-sky-50 hover:bg-sky-100 text-[#0F2C59] border border-sky-200'
            }`}
          >
            <CircleHelp className="w-3.5 h-3.5" />
            <span>คู่มือการใช้งานระบบ (Help Center)</span>
          </button>
        </div>
      </div>

      <div className="flex-1">
        {effectiveTab === 'subject_classroom' ? (
          <SubjectClassroomModule
            currentUser={effectiveUser}
            forcedRoleMode="PARENT"
            onShowToast={showToast}
          />
        ) : effectiveTab === 'academic_timetable_sub' ? (
          <AcademicTimetableSubstituteView
            currentUser={effectiveUser}
            forcedRoleMode="PARENT"
            onShowToast={showToast}
          />
        ) : effectiveTab === 'smart_library' ? (
          <TrctSmartLibraryView currentUser={effectiveUser} onShowToast={showToast} />
        ) : effectiveTab === 'help_center' ? (
          <HelpCenterView currentUser={effectiveUser} onShowToast={showToast} />
        ) : effectiveTab === 'profile' ? (
          <UserProfileView currentUser={effectiveUser} onProfileUpdated={onProfileUpdated} />
        ) : (
          <div className="space-y-5">
            <div className="print:hidden">
              <button
                type="button"
                onClick={() => setActiveTab('subject_classroom')}
                className="w-full text-left bg-white hover:bg-emerald-50/50 border border-slate-200 hover:border-emerald-300 rounded-2xl p-4 transition flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-slate-900">
                      ระบบจัดการชั้นเรียนรายวิชาออนไลน์ (Subject Classroom)
                    </div>
                    <div className="text-xs text-slate-600 mt-0.5 truncate">
                      ติดตามการเข้าเรียนรายคาบ สถานะการส่งใบงาน คะแนนตามเกณฑ์ Rubric และข้อเสนอแนะจากครูผู้สอน
                    </div>
                  </div>
                </div>
                <span className="px-3 py-1.5 rounded-xl bg-emerald-700 text-white text-xs font-bold shrink-0">
                  ติดตามผลการเรียน
                </span>
              </button>
            </div>

            <StudentParentPortalView
              key="portal-parent"
              currentUser={effectiveUser}
              forcedPortalRole="PARENT"
              onNavigateToLibraryOpac={() => setActiveTab('smart_library')}
              onShowToast={showToast}
            />
          </div>
        )}
      </div>

      <InstitutionalFooter />
    </div>
  </main>
);

// =============================================================================
// Role Sub-Component 3: GuestDemo (มุมมองบุคคลภายนอก / External Patron)
// =============================================================================
const GuestDemo: React.FC<RolePortalDashboardProps> = ({
  effectiveUser,
  effectiveTab,
  setActiveTab,
  onProfileUpdated,
  showToast
}) => (
  <main className="flex-1 min-w-0 max-w-full h-full overflow-y-auto overflow-x-hidden print:h-auto print:overflow-visible">
    <div className="max-w-[1600px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 min-h-full flex flex-col">
      <div className="mb-5 bg-white border border-slate-200 rounded-2xl px-3 sm:px-4 py-3 shadow-2xs flex flex-col sm:flex-row sm:flex-wrap sm:items-center justify-between gap-2.5 sm:gap-3 print:hidden">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="px-3 py-1 rounded-xl text-xs font-extrabold flex items-center gap-1.5 bg-rose-100 text-rose-900 border border-rose-300 truncate">
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">มุมมองบุคคลภายนอก (External Patron Portal)</span>
          </span>
          <span className="text-xs text-slate-500 hidden sm:inline">
            ซ่อนเมนูของแอดมินและบุคลากรทั้งหมดตามสิทธิ์ของบทบาท
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
          <button
            type="button"
            onClick={() => setActiveTab('smart_library')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'smart_library'
                ? 'bg-emerald-700 text-white'
                : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>ห้องสมุดอัจฉริยะ (OPAC / Kiosk / สมัครสมาชิก)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('help_center')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
              effectiveTab === 'help_center'
                ? 'bg-[#0F2C59] text-white'
                : 'bg-sky-50 hover:bg-sky-100 text-[#0F2C59] border border-sky-200'
            }`}
          >
            <CircleHelp className="w-3.5 h-3.5" />
            <span>คู่มือการใช้งานระบบ (Help Center)</span>
          </button>
        </div>
      </div>

      <div className="flex-1">
        {effectiveTab === 'help_center' ? (
          <HelpCenterView currentUser={effectiveUser} onShowToast={showToast} />
        ) : effectiveTab === 'profile' ? (
          <UserProfileView currentUser={effectiveUser} onProfileUpdated={onProfileUpdated} />
        ) : (
          <TrctSmartLibraryView
            key="library-guest"
            currentUser={effectiveUser}
            onShowToast={showToast}
          />
        )}
      </div>

      <InstitutionalFooter />
    </div>
  </main>
);

// =============================================================================
// Role Sub-Component 4: AdminDashboard (มุมมองแอดมิน / ผู้บริหาร / บุคลากร / ครู)
// =============================================================================
interface AdminDashboardProps {
  currentUser: EnrichedAuthUser;
  effectiveUser: EnrichedAuthUser;
  effectiveTab: string;
  setActiveTab: (tab: string) => void;
  allowedTabs: string[];
  isSidebarCollapsed: boolean;
  onToggleSidebarCollapse: () => void;
  isMobileSidebarOpen: boolean;
  onCloseMobileSidebar: () => void;
  departments: Department[];
  modules: (SystemModule & { current_department?: Department | null; active_assignment_id?: string })[];
  assignments: ModuleAssignment[];
  records: DataRecord[];
  users: User[];
  roles: Role[];
  permissions: AdminPermission[];
  auditLogs: SystemAuditLog[];
  systemConfig: SystemConfig | null;
  delegationsMap: Record<string, UserDelegationProfile>;
  onDelegationsUpdated: (map: Record<string, UserDelegationProfile>) => void;
  operationsSubTab: string;
  setOperationsSubTab: (subTab: string) => void;
  workflowPreselectedModuleId: string | null;
  setWorkflowPreselectedModuleId: (id: string | null) => void;
  onRefreshData: () => void;
  onSelectModule: (mod: SystemModule) => void;
  onOpenTransferModal: (moduleId?: string) => void;
  onOpenCreateUserModal: () => void;
  onOpenNewModuleModal: () => void;
  onOpenNewRecordModal: () => void;
  onUserDeleted: (userId: string) => void;
  onToggleModuleStatus: (moduleId: string) => void;
  onToggleGlobalMaintenance: (enabled: boolean) => void;
  onProfileUpdated: (updated: EnrichedAuthUser) => void;
  externalModules: ExternalAppModuleItem[];
  onExternalModulesUpdated: (modules: ExternalAppModuleItem[]) => void;
  campuses: CampusNetworkNode[];
  onCampusesUpdated: (campuses: CampusNetworkNode[]) => void;
  selectedCampusId: string;
  onSelectCampus: (campusId: string) => void;
  showToast: (message: string, type?: 'success' | 'error') => void;
}

const AdminDashboard: React.FC<AdminDashboardProps> = ({
  currentUser,
  effectiveUser,
  effectiveTab,
  setActiveTab,
  allowedTabs,
  isSidebarCollapsed,
  onToggleSidebarCollapse,
  isMobileSidebarOpen,
  onCloseMobileSidebar,
  departments,
  modules,
  assignments,
  records,
  users,
  roles,
  permissions,
  auditLogs,
  systemConfig,
  delegationsMap,
  onDelegationsUpdated,
  operationsSubTab,
  setOperationsSubTab,
  workflowPreselectedModuleId,
  setWorkflowPreselectedModuleId,
  onRefreshData,
  onSelectModule,
  onOpenTransferModal,
  onOpenCreateUserModal,
  onOpenNewModuleModal,
  onOpenNewRecordModal,
  onUserDeleted,
  onToggleModuleStatus,
  onToggleGlobalMaintenance,
  onProfileUpdated,
  externalModules,
  onExternalModulesUpdated,
  campuses,
  onCampusesUpdated,
  selectedCampusId,
  onSelectCampus,
  showToast
}) => {
  const centralVehicleExternalMeta =
    externalModules.find((m) => m.id === 'central_vehicle_management') ||
    DEFAULT_EXTERNAL_MODULES_LIST[0];

  const activeExternalModule =
    effectiveTab === 'central_vehicle_management'
      ? undefined
      : externalModules.find((m) => m.id === effectiveTab);

  return (
  <>
    <Sidebar
      activeTab={effectiveTab}
      setActiveTab={setActiveTab}
      allowedTabs={allowedTabs}
      isCollapsed={isSidebarCollapsed}
      onToggleCollapse={onToggleSidebarCollapse}
      isMobileOpen={isMobileSidebarOpen}
      onCloseMobile={onCloseMobileSidebar}
      dynamicExternalModules={externalModules}
    />

    <main
      className={`flex-1 min-w-0 max-w-full h-full ${
        effectiveTab === 'inventory_online_report' ||
        effectiveTab === 'direct_chat' ||
        Boolean(activeExternalModule)
          ? 'overflow-hidden flex flex-col'
          : 'overflow-y-auto overflow-x-hidden print:h-auto print:overflow-visible'
      }`}
    >
      {effectiveTab === 'inventory_online_report' ? (
        <OnlineInventoryControlView onShowToast={showToast} />
      ) : effectiveTab === 'direct_chat' ? (
        <DirectChatView currentUser={effectiveUser} onShowToast={showToast} />
      ) : activeExternalModule ? (
        <ExternalAppIframeView
          moduleItem={activeExternalModule}
          currentUser={effectiveUser}
          onManageExternalModules={
            allowedTabs.includes('external_modules_manager')
              ? () => setActiveTab('external_modules_manager')
              : undefined
          }
          onShowToast={showToast}
        />
      ) : (
        <div className="max-w-[1600px] w-full mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-6 pb-24 min-h-full flex flex-col min-w-0">
          {/* แถบเลือกสถานศึกษา / สหวิทยาเขต (Multi-Campus Selector Bar) ด้านบนหน้า Dashboard ผู้บริหารและแอดมิน */}
          {(effectiveUser.role_code === 'SUPER_ADMIN' ||
            effectiveUser.role_code === 'DEPUTY_ADMIN' ||
            effectiveUser.role_code === 'DEPARTMENT_ADMIN' ||
            effectiveUser.role_code === 'PAO_EDUCATION' ||
            effectiveUser.role_code === 'PAO_STRATEGY' ||
            effectiveTab === 'provincial_executive_dashboard' ||
            effectiveTab === 'executive_dashboard' ||
            effectiveTab === 'campus_management') && (
            <MultiCampusTopSelectorBar
              currentUser={effectiveUser}
              campuses={campuses}
              selectedCampusId={selectedCampusId}
              onSelectCampus={onSelectCampus}
              activeTab={effectiveTab}
              onNavigateTab={setActiveTab}
            />
          )}

          <div className="flex-1 min-w-0">
            {effectiveTab === 'my_workspace' && (
              <MyWorkspaceView
                currentUser={effectiveUser}
                departments={departments}
                modules={modules}
                allowedTabs={allowedTabs}
                onNavigateTab={setActiveTab}
                onSelectModule={onSelectModule}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'smart_notifications' && (
              <SmartNotificationCenterView
                currentUser={effectiveUser}
                onNavigateToTab={(tabId) => {
                  if (allowedTabs.includes(tabId)) {
                    setActiveTab(tabId);
                  } else {
                    showToast('สิทธิ์ผู้ใช้งานปัจจุบันไม่สามารถเปิดเมนูปลายทางดังกล่าวได้', 'error');
                  }
                }}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'trct_edusmart' && (
              <TrctEduSmartView
                currentUser={effectiveUser}
                onNavigateTab={setActiveTab}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'executive_dashboard' && (
              <ExecutiveDashboardView
                currentUser={effectiveUser}
                onNavigateToWorkflow={() => setActiveTab('workflow')}
              />
            )}

            {effectiveTab === 'executive_workload' &&
              (effectiveUser.role_code === 'SUPER_ADMIN' ||
                effectiveUser.role_code === 'DEPUTY_ADMIN') && (
                <ExecutiveWorkloadDashboard
                  currentUser={effectiveUser}
                  onShowToast={showToast}
                />
              )}

            {effectiveTab === 'provincial_executive_dashboard' && (
              <ProvincialExecutiveDashboardView
                currentUser={effectiveUser}
                campuses={campuses}
                selectedCampusId={selectedCampusId}
                onSelectCampus={onSelectCampus}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'campus_management' &&
              effectiveUser.role_code === 'SUPER_ADMIN' && (
                <CampusManagementView
                  currentUser={effectiveUser}
                  campuses={campuses}
                  onCampusesUpdated={onCampusesUpdated}
                  selectedCampusId={selectedCampusId}
                  onSelectCampus={onSelectCampus}
                  onShowToast={showToast}
                />
              )}

            {effectiveTab === 'operations' && (
              <OperationsConsole
                currentUser={effectiveUser}
                departments={departments}
                modules={modules}
                initialSubTab={operationsSubTab}
                onRefreshParent={onRefreshData}
                onShowToast={showToast}
                onNavigateTab={setActiveTab}
                onNavigateToCanvas={
                  allowedTabs.includes('system_settings')
                    ? () => setActiveTab('system_settings')
                    : undefined
                }
              />
            )}

            {effectiveTab === 'org_chart' && (
              <OfficialOrgChartView
                currentUser={effectiveUser}
                departments={departments}
                users={users}
                onDepartmentsChanged={onRefreshData}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'personnel_directory' && (
              <ExecutivePersonnelDirectoryView
                currentUser={effectiveUser}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'meeting_room_booking' && (
              <MeetingRoomBookingView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'central_vehicle_management' && (
              <CentralVehicleManagementView
                currentUser={effectiveUser}
                departments={departments}
                externalModule={centralVehicleExternalMeta}
                onManageExternalModules={
                  allowedTabs.includes('external_modules_manager')
                    ? () => setActiveTab('external_modules_manager')
                    : undefined
                }
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'vehicle_booking' && (
              <VehicleBookingView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'equipment_borrowing' && (
              <EquipmentBorrowingView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'smart_maintenance' && (
              <SmartMaintenanceView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'strategic_budget_plan' && (
              <StrategicBudgetPlanView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'project_management_plan' && (
              <ProjectManagementPlanView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'project_lifecycle_budget' && (
              <ProjectManagementModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'qa_data_center' && (
              <QaDataCenterView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'it_mis_center' && (
              <ItMisCenterView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'line_oa_channels' && (
              <LineOaChannelsView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'document_form_center' && (
              <DocumentFormCenterView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'pr_oit_center' && (
              <PrOitCenterView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'help_center' && (
              <HelpCenterView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'duty_roster_system' && (
              <DutyRosterSystemView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'scholarship_portal' && (
              <ScholarshipPortalView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'rotc_registration' && (
              <RotcRegistrationView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'student_conduct_discipline' && (
              <StudentConductDisciplineView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'smart_gate_reconciliation' && (
              <SmartGateReconciliationView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'e_saraban_audit' && (
              <ESarabanAuditTrailView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'fee_billing_management' && (
              <FeeBillingManagementView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'research_alumni_dormitory' && (
              <ResearchAlumniDormitoryView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'intramural_sports' && (
              <IntramuralSportsModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'e_recruitment' && (
              <ERecruitmentView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'hr_self_service' && (
              <HrSelfServiceView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'multi_email_hub' && (
              <MultiEmailHubView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'trct_heritage_timeline' && (
              <TrctHeritageTimelineView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'annual_statistics_archive' && (
              <AnnualStatisticsArchiveView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'line_archive_complaints' && (
              <LineArchiveComplaintsView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'smart_dress_code_cctv' && (
              <SmartDressCodeCctvView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'smart_library' && (
              <TrctSmartLibraryView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'admission_recruitment' && (
              <AdmissionRecruitmentModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'skill_standard_testing' && (
              <SkillStandardTestingModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'tpqi_qualification' && (
              <TpqiQualificationModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'vocational_standard_exam' && (
              <VocationalStandardExamModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'incubation_center' && (
              <IncubationCenterModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'innovation_management' && (
              <InnovationManagementModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'internship_management' && (
              <InternshipManagementModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'ecertificate_diploma' && (
              <EcertificateDiplomaModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'registrar_service_request' && (
              <RegistrarServiceRequestModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'fvt_organization' && (
              <FvtOrganizationModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'student_discipline' && (
              <StudentDisciplineModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'rotc_cadets' && (
              <RotcCadetsModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'external_competitions' && (
              <ExternalCompetitionsModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'good_deeds_merit' && (
              <GoodDeedsMeritModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'quality_assurance_iqa' && (
              <QualityAssuranceModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'nine_standards_vocational' && (
              <NineStandardsVocationalModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'network_schools_bridge' && (
              <NetworkSchoolsBridgeModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'rayong_pao_network' && (
              <RayongPaoNetworkModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'rayong_teacher_coop' && (
              <RayongTeacherCoopModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'vehicle_gate_access' && (
              <VehicleGateAccessModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'cctv_request_pdpa' && (
              <CctvRequestModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'campus_layout_simulation' && (
              <CampusLayoutSimulationModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'fire_safety_system' && (
              <FireSafetySystemModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'organization_behavior_score' && (
              <OrganizationBehaviorScoreModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'evaluation_360' && (
              <Evaluation360Module currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'contractor_procurement' && (
              <ContractorProcurementModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'complaint_grievance_ita' && (
              <ComplaintGrievanceModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'subject_classroom' && (
              <SubjectClassroomModule currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'academic_timetable_sub' && (
              <AcademicTimetableSubstituteView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'teacher_evaluation_16' && (
              <SubjectClassroomModule
                currentUser={effectiveUser}
                initialTab="evaluation"
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'gps_tracking' && (
              <GpsTrackingEmergencyView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'student_registry' && (
              <StudentRegistryView onShowToast={showToast} />
            )}

            {effectiveTab === 'std02_sync' && (
              <Std02WebhookSyncView
                currentUser={effectiveUser}
                onShowToast={showToast}
                onSharedDataChanged={onRefreshData}
                onSwitchAcademicModule={(targetSubTab) => {
                  if (
                    targetSubTab === 'student_registry_mod' &&
                    allowedTabs.includes('student_registry')
                  ) {
                    setActiveTab('student_registry');
                  } else if (
                    targetSubTab === 'edusmart_mod' &&
                    allowedTabs.includes('trct_edusmart')
                  ) {
                    setActiveTab('trct_edusmart');
                  } else {
                    setOperationsSubTab(targetSubTab);
                    setActiveTab('operations');
                  }
                }}
              />
            )}

            {effectiveTab === 'workflow' && (
              <ApprovalWorkflowView
                currentUser={effectiveUser}
                modules={modules}
                departments={departments}
                preselectedModuleId={workflowPreselectedModuleId}
                onRefreshData={onRefreshData}
              />
            )}

            {effectiveTab === 'departments' && (
              <DepartmentModulesView
                departments={departments}
                modules={modules}
                assignments={assignments}
                currentUser={effectiveUser}
                onRefreshData={onRefreshData}
                onShowToast={showToast}
                onOpenTransferModal={onOpenTransferModal}
                onSelectModule={onSelectModule}
              />
            )}

            {effectiveTab === 'academic_fiscal_calendar' && (
              <AcademicFiscalCalendarModule
                currentUser={effectiveUser}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'server_capacity_calculator' && (
              <ServerCapacityCalculatorView
                currentUser={effectiveUser}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'alumni_industry_hub' && (
              <AlumniIndustryHubView
                currentUser={effectiveUser}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'smart_inventory_qr' && (
              <SmartInventoryQrView
                currentUser={effectiveUser}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'smart_energy_iot' && (
              <SmartEnergyIotView
                currentUser={effectiveUser}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'role_task_delegation' && (
              <RoleTaskDelegationView
                currentUser={effectiveUser}
                users={users}
                departments={departments}
                modules={modules}
                delegationsMap={delegationsMap}
                onDelegationsUpdated={onDelegationsUpdated}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'users' && (
              <UserManagementView
                users={users}
                roles={roles}
                departments={departments}
                currentUser={effectiveUser}
                onOpenCreateUserModal={onOpenCreateUserModal}
                onRefreshData={onRefreshData}
                onShowToast={(msg) => showToast(msg)}
              />
            )}

            {effectiveTab === 'student_portal' && (
              <StudentParentPortalView
                key="portal-admin-view"
                currentUser={effectiveUser}
                forcedPortalRole={null}
                onNavigateToLibraryOpac={() => setActiveTab('smart_library')}
                onShowToast={showToast}
              />
            )}

            {effectiveTab === 'profile' && (
              <UserProfileView currentUser={effectiveUser} onProfileUpdated={onProfileUpdated} />
            )}

            {effectiveTab === 'external_modules_manager' &&
              (effectiveUser.role_code === 'SUPER_ADMIN' ||
                effectiveUser.role_code === 'DEPUTY_ADMIN') && (
                <ExternalModulesManagerView
                  currentUser={effectiveUser}
                  externalModules={externalModules}
                  onExternalModulesUpdated={onExternalModulesUpdated}
                  onOpenExternalModule={(modId) => setActiveTab(modId)}
                  onShowToast={showToast}
                />
              )}

            {effectiveTab === 'user_analytics' && effectiveUser.role_code === 'SUPER_ADMIN' && (
              <UserAnalyticsView currentUser={effectiveUser} onShowToast={showToast} />
            )}

            {effectiveTab === 'backup_recovery' && effectiveUser.role_code === 'SUPER_ADMIN' && (
              <BackupRecoveryCenterView
                currentUser={effectiveUser}
                onShowToast={showToast}
                onRefreshData={onRefreshData}
              />
            )}

            {effectiveTab === 'system_settings' && currentUser.role_code === 'SUPER_ADMIN' && (
              <SystemSettingsView
                currentUser={currentUser}
                departments={departments}
                modules={modules}
                records={records}
                users={users}
                roles={roles}
                permissions={permissions}
                auditLogs={auditLogs}
                systemConfig={systemConfig}
                onRefreshData={onRefreshData}
                onShowToast={showToast}
                onOpenNewModuleModal={onOpenNewModuleModal}
                onOpenNewRecordModal={onOpenNewRecordModal}
                onOpenTransferModal={onOpenTransferModal}
                onOpenCreateUserModal={onOpenCreateUserModal}
                onUserDeleted={onUserDeleted}
                onToggleModuleStatus={onToggleModuleStatus}
                onToggleGlobalMaintenance={onToggleGlobalMaintenance}
                onNavigateToWorkflow={(modId) => {
                  setWorkflowPreselectedModuleId(modId || null);
                  setActiveTab('workflow');
                }}
              />
            )}
          </div>

          <InstitutionalFooter />
        </div>
      )}
    </main>
  </>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('my_workspace');
  const [adminPreviewMode, setAdminPreviewMode] = useState<AdminPreviewRoleMode>('ADMIN');
  const [departments, setDepartments] = useState<Department[]>([]);
  const [modules, setModules] = useState<(SystemModule & { current_department?: Department | null; active_assignment_id?: string })[]>([]);
  const [assignments, setAssignments] = useState<ModuleAssignment[]>([]);
  const [records, setRecords] = useState<DataRecord[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [permissions, setPermissions] = useState<AdminPermission[]>([]);
  const [auditLogs, setAuditLogs] = useState<SystemAuditLog[]>([]);
  const [stats, setStats] = useState<DatabaseStats | null>(null);
  const [systemConfig, setSystemConfig] = useState<SystemConfig | null>(null);
  const [delegationsMap, setDelegationsMap] = useState<Record<string, UserDelegationProfile>>({});
  const [externalModules, setExternalModules] = useState<ExternalAppModuleItem[]>(() =>
    loadExternalModulesFromLocal()
  );
  const [campuses, setCampuses] = useState<CampusNetworkNode[]>(() =>
    loadCampusesFromLocal()
  );
  const [selectedCampusId, setSelectedCampusId] = useState<string>('campus-main-trct');

  const [currentUser, setCurrentUser] = useState<EnrichedAuthUser | null>(null);

  const currentUserRef = useRef<EnrichedAuthUser | null>(null);
  currentUserRef.current = currentUser;

  const [loading, setLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Left Sidebar & Font Scale State
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [fontScale, setFontScale] = useState<FontScaleMode>(() => {
    const saved = window.localStorage.getItem('trct_font_scale');
    return saved === 'large' || saved === 'xlarge' ? saved : 'normal';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (fontScale === 'xlarge') {
      root.style.fontSize = '18.5px';
    } else if (fontScale === 'large') {
      root.style.fontSize = '17.2px';
    } else {
      root.style.fontSize = '16px';
    }
    window.localStorage.setItem('trct_font_scale', fontScale);
  }, [fontScale]);

  const handleCycleFontScale = useCallback(() => {
    setFontScale((prev) => {
      if (prev === 'normal') return 'large';
      if (prev === 'large') return 'xlarge';
      return 'normal';
    });
  }, []);

  // Modals
  const [isTransferModalOpen, setIsTransferModalOpen] = useState<boolean>(false);
  const [preselectedModuleId, setPreselectedModuleId] = useState<string | null>(null);
  const [isNewRecordModalOpen, setIsNewRecordModalOpen] = useState<boolean>(false);
  const [isCreateUserModalOpen, setIsCreateUserModalOpen] = useState<boolean>(false);
  const [isNewModuleModalOpen, setIsNewModuleModalOpen] = useState<boolean>(false);
  const [workflowPreselectedModuleId, setWorkflowPreselectedModuleId] = useState<string | null>(null);
  const [operationsSubTab, setOperationsSubTab] = useState<string>('std02_sync_mod');

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 4500);
  }, []);

  const safeJsonFetch = async (url: string) => {
    try {
      const res = await fetch(url);
      return await res.json();
    } catch {
      return { success: false };
    }
  };

  // Load PostgreSQL datasets scoped strictly to caller permissions (stable callback identity)
  const fetchProtectedData = useCallback(async (userOverride?: EnrichedAuthUser | null) => {
    const activeUser = userOverride !== undefined ? userOverride : currentUserRef.current;
    if (!activeUser) return;

    try {
      const isStudentOrParent = activeUser.role_code === 'STUDENT' || activeUser.role_code === 'PARENT';
      const isSuperAdmin = activeUser.role_code === 'SUPER_ADMIN';
      const isManagerOrHr = canUserUploadAvatarForAnyone(activeUser);

      if (isStudentOrParent) {
        const [deptsRes, configRes] = await Promise.all([
          safeJsonFetch('/api/departments'),
          safeJsonFetch('/api/system/config')
        ]);
        if (deptsRes.success) setDepartments(deptsRes.data);
        if (configRes.success) setSystemConfig(configRes.data);
        return;
      }

      const [meRes, deptsRes, modsRes, asgnsRes, recsRes, configRes, delegRes, extModsRes, campusRes] = await Promise.all([
        safeJsonFetch('/api/auth/current-user'),
        safeJsonFetch('/api/departments'),
        safeJsonFetch('/api/modules'),
        safeJsonFetch('/api/module-assignments'),
        safeJsonFetch('/api/data-records'),
        safeJsonFetch('/api/system/config'),
        safeJsonFetch('/api/role-delegations/state'),
        safeJsonFetch('/api/external-modules'),
        safeJsonFetch('/api/multi-campus/state')
      ]);

      if (extModsRes && Array.isArray(extModsRes.modules) && extModsRes.modules.length > 0) {
        setExternalModules(extModsRes.modules);
        saveExternalModulesToLocal(extModsRes.modules);
      }
      if (campusRes && Array.isArray(campusRes.campuses) && campusRes.campuses.length > 0) {
        setCampuses(campusRes.campuses);
        saveCampusesToLocal(campusRes.campuses);
      }

      if (meRes?.authenticated && meRes?.data) {
        setCurrentUser((prev) => (prev ? { ...prev, ...meRes.data } : meRes.data));
      }
      if (deptsRes.success) setDepartments(deptsRes.data);
      if (modsRes.success) setModules(modsRes.data);
      if (asgnsRes.success) setAssignments(asgnsRes.data);
      if (recsRes.success) setRecords(recsRes.data);
      if (configRes.success) setSystemConfig(configRes.data);
      if (delegRes?.success && delegRes?.data) {
        setDelegationsMap(delegRes.data);
        if (Array.isArray(delegRes.users) && delegRes.users.length > 0) {
          setUsers(delegRes.users);
        }
      }

      if (isManagerOrHr) {
        const [usersRes, rolesRes] = await Promise.all([
          safeJsonFetch('/api/users'),
          safeJsonFetch('/api/roles')
        ]);
        if (usersRes.success) {
          setUsers(usersRes.data);
          const updatedSelf = (usersRes.data as EnrichedAuthUser[]).find((u) => u.id === activeUser.id);
          if (updatedSelf && updatedSelf.avatar_url !== currentUserRef.current?.avatar_url) {
            setCurrentUser((prev) => (prev ? { ...prev, avatar_url: updatedSelf.avatar_url } : prev));
          }
        }
        if (rolesRes.success) setRoles(rolesRes.data);
      }

      if (isSuperAdmin) {
        const [permsRes, logsRes, statsRes] = await Promise.all([
          safeJsonFetch('/api/admin-permissions'),
          safeJsonFetch('/api/audit-logs'),
          safeJsonFetch('/api/db-stats')
        ]);
        if (permsRes.success) setPermissions(permsRes.data);
        if (logsRes.success) setAuditLogs(logsRes.data);
        if (statsRes.success) setStats(statsRes.data);
      }
    } catch (err) {
      console.error('Error fetching PostgreSQL data:', err);
    }
  }, []);

  // Initial auth bootstrap: runs strictly ONCE on mount with 3-second maximum loading cap
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const safetyTimeoutId = window.setTimeout(() => {
      if (active) {
        controller.abort();
        setLoading(false);
      }
    }, 3000);

    (async () => {
      try {
        const res = await fetch('/api/auth/current-user', {
          signal: controller.signal,
          cache: 'no-store'
        });
        const userRes = await res.json();
        if (!active) return;

        if (userRes?.authenticated && userRes?.data) {
          const authedUser = userRes.data as EnrichedAuthUser;
          setCurrentUser(authedUser);
          setActiveTab(getDefaultTabForUser(authedUser));
          setLoading(false);
          // Fetch protected data in background without blocking or resetting loading spinner
          fetchProtectedData(authedUser);
        } else {
          window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
          setCurrentUser(null);
          setLoading(false);
        }
      } catch (err) {
        if (!active) return;
        console.warn('Auth bootstrap skipped or timed out, displaying login view:', err);
        setCurrentUser(null);
        setLoading(false);
      } finally {
        window.clearTimeout(safetyTimeoutId);
      }
    })();

    return () => {
      active = false;
      window.clearTimeout(safetyTimeoutId);
      controller.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const handleDepartmentsUpdated = () => {
      if (currentUserRef.current) {
        void fetchProtectedData(currentUserRef.current);
      }
    };
    window.addEventListener('trct:departments-updated', handleDepartmentsUpdated);
    return () => {
      window.removeEventListener('trct:departments-updated', handleDepartmentsUpdated);
    };
  }, [fetchProtectedData]);

  const handleAuthenticated = async (user: EnrichedAuthUser) => {
    setAdminPreviewMode('ADMIN');
    setCurrentUser(user);
    setActiveTab(getDefaultTabForUser(user));
    setLoading(false);
    await fetchProtectedData(user);
    showToast(`ยินดีต้อนรับ ${user.full_name} เข้าสู่ระบบ`);
  };

  const handleSyncDb = async () => {
    setIsSyncing(true);
    try {
      await fetchProtectedData(currentUser);
      showToast('ซิงค์ข้อมูลล่าสุดจากฐานข้อมูล PostgreSQL (Supabase) สำเร็จแล้ว');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed with local token cleanup even if request fails
    }
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY);
    setAdminPreviewMode('ADMIN');
    setCurrentUser(null);
    setUsers([]);
    setRecords([]);
    setAuditLogs([]);
    setPermissions([]);
  };

  // Toggle Global Maintenance Mode (Super Admin only)
  const handleToggleGlobalMaintenance = async (enabled: boolean) => {
    try {
      const res = await fetch('/api/system/maintenance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          enabled
        })
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'ไม่สามารถเปิด/ปิดโหมดบำรุงรักษาได้', 'error');
        return;
      }
      setSystemConfig(data.data);
      await fetchProtectedData(currentUser);
      showToast(data.message);
    } catch (err) {
      console.error('Failed to toggle maintenance:', err);
      showToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    }
  };

  // Toggle Module Status
  const handleToggleModuleStatus = async (moduleId: string) => {
    try {
      const res = await fetch(`/api/modules/${moduleId}/toggle-maintenance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({})
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.error || 'ไม่สามารถเปลี่ยนสถานะโมดูลได้', 'error');
        return;
      }
      await fetchProtectedData(currentUser);
      showToast(data.message);
    } catch (err) {
      console.error('Failed to toggle module status:', err);
      showToast('เกิดข้อผิดพลาดในการเปลี่ยนสถานะโมดูล', 'error');
    }
  };

  const handleOpenTransferModal = (moduleId?: string) => {
    setPreselectedModuleId(moduleId || null);
    setIsTransferModalOpen(true);
  };

  const handleTransferSuccess = (message: string) => {
    fetchProtectedData(currentUser);
    showToast(message);
  };

  const handleRecordCreated = () => {
    fetchProtectedData(currentUser);
    showToast('บันทึกข้อมูลธุรกรรมลง PostgreSQL สำเร็จแล้ว');
  };

  const handleUserCreated = (newUser: User) => {
    fetchProtectedData(currentUser);
    showToast(`สร้างบัญชี ${newUser.full_name} (${newUser.role_code}) สำเร็จแล้ว`);
  };

  const handleUserDeleted = (_userId: string) => {
    fetchProtectedData(currentUser);
    showToast('ลบบัญชีผู้ใช้งานสำเร็จแล้ว');
  };

  const handleSelectModule = useCallback(
    (mod: SystemModule) => {
      const code = String(mod.code || '').toUpperCase();
      if (code === 'MOD-ACAD-08' || mod.id === 'mod-acad-08') {
        setOperationsSubTab('std02_sync_mod');
        setActiveTab('operations');
      } else if (code === 'MOD-ACAD-09' || mod.id === 'mod-acad-09') {
        setOperationsSubTab('edusmart_mod');
        setActiveTab('operations');
      } else if (code === 'MOD-ACAD-03' || mod.id === 'mod-acad-03') {
        setOperationsSubTab('student_registry_mod');
        setActiveTab('operations');
      } else if (code === 'MOD-ACAD-02' || mod.id === 'mod-acad-02') {
        setOperationsSubTab('prompt12');
        setActiveTab('operations');
      } else if (
        code === 'MOD-ACAD-01' ||
        code === 'MOD-ACAD-06' ||
        code === 'MOD-ACAD-07'
      ) {
        setOperationsSubTab('prompt11');
        setActiveTab('operations');
      } else if (code === 'MOD-ACAD-04' || code === 'MOD-ACAD-05') {
        setOperationsSubTab('prompt13');
        setActiveTab('operations');
      } else if (code === 'MOD-RESC-07' || mod.id === 'mod-resc-07') {
        setActiveTab('gps_tracking');
      } else if (code === 'MOD-RESC-09' || mod.id === 'mod-resc-09') {
        setActiveTab('inventory_online_report');
      } else if (code.startsWith('MOD-PLAN-01')) {
        setOperationsSubTab('prompt9');
        setActiveTab('operations');
      } else if (code.startsWith('MOD-PLAN-')) {
        setOperationsSubTab('prompt10');
        setActiveTab('operations');
      } else if (code === 'MOD-STD-01' || code === 'MOD-STD-02' || code === 'MOD-STD-03') {
        setOperationsSubTab('prompt14');
        setActiveTab('operations');
      } else if (code.startsWith('MOD-STD-')) {
        setOperationsSubTab('prompt15');
        setActiveTab('operations');
      } else if (code.startsWith('MOD-STRAT-')) {
        setOperationsSubTab('prompt16');
        setActiveTab('operations');
      } else if (code.startsWith('MOD-RESC-')) {
        setOperationsSubTab('prompt17');
        setActiveTab('operations');
      } else {
        setActiveTab('operations');
      }
      showToast(`เชื่อมต่อและเปิดใช้งานโมดูล "${mod.name_th}" (${mod.code}) สำเร็จ`);
    },
    [showToast]
  );

  // =========================================================================
  // Derived Role & Preview State via useMemo (strictly ABOVE any early return)
  // =========================================================================
  const isRealAdminUser = useMemo(
    () =>
      Boolean(
        currentUser &&
          (currentUser.role_code === 'SUPER_ADMIN' ||
            currentUser.role_code === 'DEPUTY_ADMIN' ||
            currentUser.role_code === 'DEPARTMENT_ADMIN')
      ),
    [currentUser]
  );

  const effectiveUser = useMemo<EnrichedAuthUser | null>(() => {
    if (!currentUser) return null;
    if (isRealAdminUser && adminPreviewMode === 'STUDENT') {
      return {
        ...currentUser,
        full_name: 'นายสมชาย รักเรียน (มุมมองทดสอบนักศึกษา)',
        position_title: 'นักศึกษา ปวช. 1/1 • สาขาวิชาช่างยนต์',
        role_code: 'STUDENT',
        student_code: '6720101001',
        login_mode: 'STUDENT'
      };
    }
    if (isRealAdminUser && adminPreviewMode === 'PARENT') {
      return {
        ...currentUser,
        full_name: 'นายสมศักดิ์ รักเรียน (มุมมองทดสอบผู้ปกครอง)',
        position_title: 'ผู้ปกครองนักศึกษาในปกครอง',
        role_code: 'PARENT',
        student_code: '6720101001',
        login_mode: 'PARENT'
      };
    }
    if (isRealAdminUser && adminPreviewMode === 'EXTERNAL') {
      return {
        ...currentUser,
        full_name: 'นายวิชัย รัตนวิจิตร (มุมมองทดสอบบุคคลภายนอก)',
        position_title: 'สมาชิกห้องสมุดบุคคลภายนอก / ประชาชนทั่วไป',
        role_code: 'STUDENT',
        student_code: 'EXT-69-0001',
        login_mode: 'EXTERNAL_GUEST'
      };
    }
    return currentUser;
  }, [currentUser, isRealAdminUser, adminPreviewMode]);

  const allowedTabs = useMemo(
    () => getAllowedTabsForUser(effectiveUser, delegationsMap, externalModules),
    [effectiveUser, delegationsMap, externalModules]
  );

  const effectiveTab = useMemo(
    () =>
      allowedTabs.includes(activeTab) ? activeTab : getDefaultTabForUser(effectiveUser),
    [allowedTabs, activeTab, effectiveUser]
  );

  const activeRoleDashboard = useMemo<'ADMIN' | 'STUDENT' | 'PARENT' | 'GUEST'>(() => {
    if (!effectiveUser) return 'ADMIN';
    if (effectiveUser.login_mode === 'EXTERNAL_GUEST') return 'GUEST';
    if (effectiveUser.role_code === 'PARENT') return 'PARENT';
    if (effectiveUser.role_code === 'STUDENT') return 'STUDENT';
    return 'ADMIN';
  }, [effectiveUser]);

  const handleSwitchAdminPreview = useCallback(
    (mode: AdminPreviewRoleMode) => {
      setAdminPreviewMode(mode);
      if (mode === 'ADMIN') {
        setActiveTab('my_workspace');
        showToast('สลับกลับสู่มุมมองผู้ดูแลระบบ (แอดมิน) เรียบร้อยแล้ว');
      } else if (mode === 'STUDENT') {
        setActiveTab('student_portal');
        showToast('สลับมุมมองทดสอบ: นักเรียน/นักศึกษา (Student Dashboard)');
      } else if (mode === 'PARENT') {
        setActiveTab('student_portal');
        showToast('สลับมุมมองทดสอบ: ผู้ปกครอง (Parent Dashboard)');
      } else if (mode === 'EXTERNAL') {
        setActiveTab('smart_library');
        showToast('สลับมุมมองทดสอบ: บุคคลภายนอก (TRCT Smart Library & OPAC)');
      }
    },
    [showToast]
  );

  const handleProfileUpdated = useCallback(
    (updated: EnrichedAuthUser) => {
      setCurrentUser(updated);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? { ...u, ...updated } : u)));
      showToast('บันทึกข้อมูลโปรไฟล์ส่วนตัวเรียบร้อยแล้ว');
    },
    [showToast]
  );

  // =========================================================================
  // Conditional Returns (Strictly AFTER all React Hooks above!)
  // =========================================================================
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-emerald-50 flex flex-col items-center justify-center text-slate-700 p-6 text-center">
        <div className="flex items-center gap-4 mb-5">
          <img
            src={COLLEGE_LOGO_SRC}
            data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
            onError={handleCollegeLogoError}
            alt="ตราสัญลักษณ์ วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง"
            className="w-[82px] h-[82px] rounded-full overflow-hidden object-cover bg-white border-2 border-sky-200 shadow-md shrink-0"
          />
          <img
            src={PAO_RAYONG_LOGO_SRC}
            data-supabase-src={SUPABASE_PAO_LOGO_URL}
            onError={handlePaoLogoError}
            alt="ตราสัญลักษณ์ อบจ.ระยอง"
            className="w-[78px] h-[78px] rounded-full overflow-hidden object-cover bg-white border-2 border-amber-200 shadow-md shrink-0"
          />
        </div>
        <div className="w-10 h-10 border-4 border-sky-200 border-t-sky-600 rounded-full animate-spin mb-4" />
        <h2 className="font-bold text-lg sm:text-xl text-slate-900">กำลังเชื่อมต่อฐานข้อมูล PostgreSQL (Supabase)...</h2>
        <p className="text-[clamp(0.95rem,2.6vw,1.25rem)] font-bold text-slate-800 mt-1.5 sm:whitespace-nowrap">
          วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
        </p>
        <p className="text-xs text-slate-500 font-semibold mt-0.5">สังกัดองค์การบริหารส่วนจังหวัดระยอง</p>
        <DbStatusBadge />
      </div>
    );
  }

  // Unauthenticated View -> Dual-Mode Login Portal
  if (!currentUser || !effectiveUser) {
    return (
      <>
        <AuthLoginView onAuthenticated={handleAuthenticated} />
        <DbStatusBadge />
      </>
    );
  }

  return (
    <div className="h-dvh w-full max-w-full overflow-hidden overflow-x-hidden print:h-auto print:overflow-visible bg-[#f4f8fc] text-slate-900 flex flex-col font-sans selection:bg-sky-200 selection:text-sky-900">
      {/* Toast Alert */}
      {toast && (
        <div
          className={`fixed bottom-14 sm:bottom-6 right-3 sm:right-6 left-3 sm:left-auto sm:max-w-md z-50 bg-white px-4 py-3 rounded-2xl shadow-xl flex items-center gap-3 border ${
            toast.type === 'error'
              ? 'border-rose-300 text-rose-900 shadow-rose-900/10'
              : 'border-emerald-300 text-emerald-900 shadow-emerald-900/10'
          }`}
        >
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
              toast.type === 'error' ? 'bg-rose-100' : 'bg-emerald-100'
            }`}
          >
            {toast.type === 'error' ? (
              <AlertTriangle className="w-4 h-4 text-rose-600" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            )}
          </div>
          <div className="text-sm font-semibold min-w-0 break-words">{toast.message}</div>
        </div>
      )}

      {/* Top Bar Preview Switcher (แสดงเฉพาะตอนแอดมินล็อกอิน — ความสูงพอเหมาะและขึ้นบรรทัดใหม่ได้ไม่ตัดสระภาษาไทย) */}
      {isRealAdminUser && (
        <div className="bg-slate-900 text-white px-3 sm:px-5 min-h-12 py-2.5 border-b border-slate-800 print:hidden shrink-0 z-40 w-full max-w-full">
          <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-2 leading-relaxed">
            <div className="flex flex-wrap items-center gap-2 text-xs font-extrabold">
              <span className="hidden sm:inline-flex px-2.5 py-1 rounded bg-amber-400 text-slate-950 font-mono text-[11px] font-extrabold items-center gap-1 shrink-0 leading-normal">
                <Eye className="w-3 h-3" />
                <span>ADMIN PREVIEW</span>
              </span>
              <span className="text-amber-300 text-xs flex items-center gap-1 shrink-0 leading-normal">
                <Eye className="w-3.5 h-3.5 sm:hidden" />
                <span>สลับมุมมองทดสอบ:</span>
              </span>
              <span className="hidden xl:inline text-slate-300 font-normal text-xs leading-normal">
                คลิกเพื่อดูหน้าจอใช้งานจริงของแต่ละบทบาทใน 1 คลิก
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleSwitchAdminPreview('ADMIN')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold leading-normal flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  adminPreviewMode === 'ADMIN'
                    ? 'bg-amber-400 text-slate-950 shadow-xs'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>แอดมิน</span>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchAdminPreview('STUDENT')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold leading-normal flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  adminPreviewMode === 'STUDENT'
                    ? 'bg-emerald-500 text-slate-950 shadow-xs'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5 shrink-0" />
                <span>นักเรียน/นักศึกษา</span>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchAdminPreview('PARENT')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold leading-normal flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  adminPreviewMode === 'PARENT'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span>ผู้ปกครอง</span>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchAdminPreview('EXTERNAL')}
                className={`px-3 py-1.5 rounded-lg text-xs font-extrabold leading-normal flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
                  adminPreviewMode === 'EXTERNAL'
                    ? 'bg-rose-500 text-white shadow-xs'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>บุคคลภายนอก</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Clean Top Header */}
      <Header
        stats={stats}
        onSyncDb={handleSyncDb}
        activeTab={effectiveTab}
        setActiveTab={setActiveTab}
        allowedTabs={allowedTabs}
        isSyncing={isSyncing}
        currentUser={effectiveUser}
        onLogout={handleLogout}
        systemConfig={systemConfig}
        onToggleGlobalMaintenance={handleToggleGlobalMaintenance}
        onNavigateToWorkflow={() => {
          if (allowedTabs.includes('workflow')) setActiveTab('workflow');
        }}
        isSidebarCollapsed={isSidebarCollapsed}
        onToggleSidebarCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        fontScale={fontScale}
        onCycleFontScale={handleCycleFontScale}
        onShowToast={showToast}
      />

      {/* Body Layout: Independent Role Sub-Component Selection */}
      <div className="flex-1 flex min-h-0 w-full overflow-hidden print:block print:overflow-visible">
        {activeRoleDashboard === 'STUDENT' ? (
          <StudentDashboard
            key="role-student-dashboard"
            effectiveUser={effectiveUser}
            effectiveTab={effectiveTab}
            setActiveTab={setActiveTab}
            onProfileUpdated={handleProfileUpdated}
            showToast={showToast}
          />
        ) : activeRoleDashboard === 'PARENT' ? (
          <ParentDashboard
            key="role-parent-dashboard"
            effectiveUser={effectiveUser}
            effectiveTab={effectiveTab}
            setActiveTab={setActiveTab}
            onProfileUpdated={handleProfileUpdated}
            showToast={showToast}
          />
        ) : activeRoleDashboard === 'GUEST' ? (
          <GuestDemo
            key="role-guest-demo"
            effectiveUser={effectiveUser}
            effectiveTab={effectiveTab}
            setActiveTab={setActiveTab}
            onProfileUpdated={handleProfileUpdated}
            showToast={showToast}
          />
        ) : (
          <AdminDashboard
            key="role-admin-dashboard"
            currentUser={currentUser}
            effectiveUser={effectiveUser}
            effectiveTab={effectiveTab}
            setActiveTab={setActiveTab}
            allowedTabs={allowedTabs}
            isSidebarCollapsed={isSidebarCollapsed}
            onToggleSidebarCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
            isMobileSidebarOpen={isMobileSidebarOpen}
            onCloseMobileSidebar={() => setIsMobileSidebarOpen(false)}
            departments={departments}
            modules={modules}
            assignments={assignments}
            records={records}
            users={users}
            roles={roles}
            permissions={permissions}
            auditLogs={auditLogs}
            systemConfig={systemConfig}
            delegationsMap={delegationsMap}
            onDelegationsUpdated={setDelegationsMap}
            operationsSubTab={operationsSubTab}
            setOperationsSubTab={setOperationsSubTab}
            workflowPreselectedModuleId={workflowPreselectedModuleId}
            setWorkflowPreselectedModuleId={setWorkflowPreselectedModuleId}
            onRefreshData={() => fetchProtectedData(currentUser)}
            onSelectModule={handleSelectModule}
            onOpenTransferModal={handleOpenTransferModal}
            onOpenCreateUserModal={() => setIsCreateUserModalOpen(true)}
            onOpenNewModuleModal={() => setIsNewModuleModalOpen(true)}
            onOpenNewRecordModal={() => setIsNewRecordModalOpen(true)}
            onUserDeleted={handleUserDeleted}
            onToggleModuleStatus={handleToggleModuleStatus}
            onToggleGlobalMaintenance={handleToggleGlobalMaintenance}
            onProfileUpdated={handleProfileUpdated}
            externalModules={externalModules}
            onExternalModulesUpdated={setExternalModules}
            campuses={campuses}
            onCampusesUpdated={setCampuses}
            selectedCampusId={selectedCampusId}
            onSelectCampus={setSelectedCampusId}
            showToast={showToast}
          />
        )}
      </div>

      {/* Modals */}
      <ModuleTransferModal
        isOpen={isTransferModalOpen}
        onClose={() => {
          setIsTransferModalOpen(false);
          setPreselectedModuleId(null);
        }}
        departments={departments}
        modules={modules}
        initialModuleId={preselectedModuleId}
        onTransferSuccess={handleTransferSuccess}
      />

      <NewRecordModal
        isOpen={isNewRecordModalOpen}
        onClose={() => setIsNewRecordModalOpen(false)}
        modules={modules}
        onRecordCreated={handleRecordCreated}
      />

      <CreateUserModal
        isOpen={isCreateUserModalOpen}
        onClose={() => setIsCreateUserModalOpen(false)}
        roles={roles}
        departments={departments}
        currentUser={currentUser}
        onUserCreated={handleUserCreated}
      />

      <DynamicModuleBuilderModal
        isOpen={isNewModuleModalOpen}
        onClose={() => setIsNewModuleModalOpen(false)}
        departments={departments}
        users={users}
        currentUser={currentUser}
        onModuleCreated={() => {
          fetchProtectedData(currentUser);
          showToast('สร้างโมดูลงานใหม่และเพิ่มลงในผัง Bubble Canvas สำเร็จแล้ว');
        }}
      />

      {/* Persistent Bottom-Left Live PostgreSQL Status Badge */}
      <DbStatusBadge />

      {/* PDPA Cookie Consent Floating Banner */}
      <CookieConsentBanner onConsentSaved={() => fetchProtectedData(currentUser)} />

      {/* Dynamic Interactive User Guide & In-App AI Assistant (Standalone Overlay) */}
      <DynamicGuideAndAiAssistant
        activeModuleId={effectiveTab}
        userRole={effectiveUser.role_code}
        userName={effectiveUser.full_name}
        dynamicExternalModules={externalModules}
        onShowToast={showToast}
      />
    </div>
  );
}
