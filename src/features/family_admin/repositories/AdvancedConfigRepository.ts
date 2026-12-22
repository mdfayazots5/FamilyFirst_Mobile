import apiClient from '../../../core/network/apiClient';
import { resolvePath } from '../../../core/api/MasterApiReference';
import type { ApiResponse } from '../../../core/network/apiTypes';
import { requireApiData } from '../../../core/network/apiTypes';

/**
 * Level 2 Advanced Admin Configuration (Product Document §13; FF-049 … FF-052).
 * GET/PUT /families/{familyId}/admin/{safe-zone-rules | report-automation | escalation | document-categories}.
 */
const path = (familyId: string, area: string) => resolvePath(`/families/:familyId/admin/${area}`, { familyId });

export interface SafeZoneRules { defaultRadiusMetres: Record<string, number>; defaultLateAlertTime: string | null; defaultTrackedMemberIds: string[] }
export interface ReportAutomation { weeklyDigestDay: string; weeklyDigestTime: string; monthlyCutoffDay: number; digestModules: string[]; autoShareWhatsApp: boolean }
export interface EscalationConfig { enabled: boolean; waitMinutes: number; escalateToMemberIds: string[]; backupContactName: string | null; backupContactPhone: string | null }
export interface DocumentCategoryConfig { code: string; displayName: string; sortOrder: number; isEnabled: boolean; trackExpiry: boolean; expiryLeadDays: number; defaultVisibility: string }

/** Fixed API values (not lookup data): weekdays, ReportAutomation digest modules, DocumentVisibility enum names. */
export const WEEK_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const DIGEST_MODULES = ['Attendance', 'Tasks', 'Feedback', 'Rewards', 'Calendar', 'Health', 'Finance'] as const;
export const DOCUMENT_VISIBILITY = [
  { code: 'FamilyAdminOnly', label: 'Family admin only' },
  { code: 'ParentsOnly', label: 'Parents' },
  { code: 'AllAdults', label: 'All adults' },
  { code: 'AllMembers', label: 'Everyone' },
] as const;

const get = async <T,>(familyId: string, area: string) =>
  requireApiData((await apiClient.get<ApiResponse<T>>(path(familyId, area))).data, `AdvancedConfig.get ${area}`);
const put = async <T,>(familyId: string, area: string, body: unknown) =>
  requireApiData((await apiClient.put<ApiResponse<T>>(path(familyId, area), body)).data, `AdvancedConfig.put ${area}`);

export const AdvancedConfigRepository = {
  getSafeZoneRules: (familyId: string) => get<SafeZoneRules>(familyId, 'safe-zone-rules'),
  saveSafeZoneRules: (familyId: string, rules: SafeZoneRules) => put<SafeZoneRules>(familyId, 'safe-zone-rules', { ...rules, defaultLateAlertTime: rules.defaultLateAlertTime ?? '' }),
  getReportAutomation: (familyId: string) => get<ReportAutomation>(familyId, 'report-automation'),
  saveReportAutomation: (familyId: string, value: ReportAutomation) => put<ReportAutomation>(familyId, 'report-automation', value),
  getEscalation: (familyId: string) => get<EscalationConfig>(familyId, 'escalation'),
  saveEscalation: (familyId: string, value: EscalationConfig) => put<EscalationConfig>(familyId, 'escalation', { ...value, backupContactName: value.backupContactName ?? '', backupContactPhone: value.backupContactPhone ?? '' }),
  getDocumentCategories: (familyId: string) => get<DocumentCategoryConfig[]>(familyId, 'document-categories'),
  saveDocumentCategories: (familyId: string, categories: DocumentCategoryConfig[]) => put<DocumentCategoryConfig[]>(familyId, 'document-categories', { categories }),
};
