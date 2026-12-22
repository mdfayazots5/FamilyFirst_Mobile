import apiClient from '../../../core/network/apiClient';
import { MasterApiReference, resolvePath } from '../../../core/api/MasterApiReference';
import type { ApiResponse, MasterDataItem } from '../../../core/network/apiTypes';
import { requireApiData } from '../../../core/network/apiTypes';
import { getMasters } from '../../../core/repositories/MasterDataRepository';

// ── Vault/Medical/Safety/Finance/Reports interfaces ────────────────────────────────────────────────────────

export interface MonthlyChildSummaryItem {
  childProfileId: string;
  childName: string;
  attendanceRate: number;
  attendanceDelta: number;
  taskRate: number;
  taskDelta: number;
  feedbackCount: number;
  coinsEarned: number;
  coinsSpent: number;
}

export interface ExpiringDocument {
  documentId: string;
  documentName: string;
  category: string;
  expiryDate: string;
  daysUntilExpiry: number;
}

export interface HealthReminder {
  memberId: string;
  memberName: string;
  reminderType: string;
  description: string;
  dueDate?: string;
}

export interface ReportExport {
  downloadUrl: string;
  expiresAtUtc: string;
  format: 'PDF';
}

export type MonthlyReportExportRequest =
  | { reportType: 'MonthlyFamily'; period: string; format: 'PDF' }
  | { reportType: 'ChildMonthly'; period: string; childId: string; format: 'PDF' };

export interface MonthlyFamilyReport {
  familyId: string;
  familyName: string;
  year: number;
  month: number;
  children: MonthlyChildSummaryItem[];
  totalFeedbackCount: number;
  feedbackResolutionRate: number;
  expiringDocuments: ExpiringDocument[];
  healthReminders: HealthReminder[];
  /** MonthlyFinanceSnapshotDto; null unless the reader is the family's finance manager (FF-090). */
  financeSnapshot: { totalIncome: number; totalSpend: number; savingsRate: number; topCategory?: string | null; alertCount: number } | null;
  generatedAt: string;
  narrativeHeadline: string;
}

export interface PillarScoreSnapshot {
  month: string;
  studyScore: number;
  cleanlinessScore: number;
  disciplineScore: number;
  screenControlScore: number;
  responsibilityScore: number;
}

export interface ChildMonthlySummary {
  childProfileId: string;
  childName: string;
  year: number;
  month: number;
  attendanceRate: number;
  attendanceSessions: number;
  attendancePresentCount: number;
  attendanceAbsentCount: number;
  taskRate: number;
  taskAssignedCount: number;
  taskApprovedCount: number;
  feedbackCount: number;
  feedbackByType: Record<string, number>;
  coinsEarned: number;
  coinsSpent: number;
  pillarScores: PillarScoreSnapshot[];
  narrativeSummary: string;
}

// ── Existing core interfaces ───────────────────────────────────────────────

export interface DigestEntry {
  archiveId: string;
  weekStartDate: string;
  weekEndDate: string;
  generatedAt: string;
  familyScore: number;
  childCount: number;
  shareableImageUrl?: string | null;
}

/**
 * GET /families/{familyId}/reports/weekly-digest → WeeklyDigestDto (ReportService). This replaced an invented
 * client shape (narrative, highlights, teacherAppreciations) that never existed in the API: once the request was
 * fixed (MOB-006) the screen crashed on the real response. Always map through mapWeeklyDigestDto.
 */
export type ScoreTrend = 'Up' | 'Down' | 'Flat';

export interface WeeklyDigestChild {
  childProfileId: string;
  childName: string;
  /** 0-100 */
  attendanceRate: number;
  /** 0-100 */
  taskRate: number;
  feedbackCount: number;
}

export interface WeeklyDigestEvent {
  eventId: string;
  eventTitle: string;
  startDateTime: string;
  /** EventType enum name, e.g. "Birthday" (matches the CalendarEventType lookup code). */
  eventType: string;
}

export interface WeeklyDigest {
  familyName: string;
  weekStartDate: string;
  weekEndDate: string;
  familyScore: number;
  familyScoreTrend: ScoreTrend;
  totalFeedbackCount: number;
  children: WeeklyDigestChild[];
  upcomingEvents: WeeklyDigestEvent[];
}

type Loose = Record<string, unknown>;
const pick = (dto: Loose, camel: string): unknown => dto[camel] ?? dto[camel.charAt(0).toUpperCase() + camel.slice(1)];
const text = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));
const num = (value: unknown): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};
const list = (value: unknown): Loose[] => (Array.isArray(value) ? (value as Loose[]) : []);

export function mapWeeklyDigestDto(raw: unknown): WeeklyDigest {
  const dto = (raw ?? {}) as Loose;
  const trend = text(pick(dto, 'familyScoreTrend'));
  return {
    familyName: text(pick(dto, 'familyName')),
    weekStartDate: text(pick(dto, 'weekStartDate')),
    weekEndDate: text(pick(dto, 'weekEndDate')),
    familyScore: num(pick(dto, 'familyScore')),
    familyScoreTrend: trend === 'Up' || trend === 'Down' ? trend : 'Flat',
    totalFeedbackCount: num(pick(dto, 'totalFeedbackCount')),
    children: list(pick(dto, 'children')).map((child) => ({
      childProfileId: text(pick(child, 'childProfileId')),
      childName: text(pick(child, 'childName')),
      attendanceRate: Math.round(num(pick(child, 'attendanceRate'))),
      taskRate: Math.round(num(pick(child, 'taskRate'))),
      feedbackCount: num(pick(child, 'feedbackCount')),
    })),
    upcomingEvents: list(pick(dto, 'upcomingEvents')).map((event) => ({
      eventId: text(pick(event, 'eventId')),
      eventTitle: text(pick(event, 'eventTitle')),
      startDateTime: text(pick(event, 'startDateTime')),
      eventType: text(pick(event, 'eventType')),
    })),
  };
}

/** @deprecated Old client-only shape; the API returns AttendanceSummary (see below). Kept for source compatibility. */
export interface AttendanceDay {
  date: string;
  completionRate: number; // 0 to 1
}

/** Heatmap day status — values produced by ReportService.ResolveHeatmapStatus. */
export type AttendanceHeatmapStatus = 'Present' | 'Late' | 'LeftEarly' | 'Absent' | 'NoSession';

export interface AttendanceHeatmapEntry {
  date: string;              // yyyy-mm-dd
  status: AttendanceHeatmapStatus;
  sessionCount: number;
}

/**
 * Mirrors API AttendanceSummaryDto (DTOs/Reports/AttendanceSummaryDto.cs) —
 * GET /families/{familyId}/children/{childId}/reports/attendance-summary?fromDate&toDate (yyyy-mm-dd).
 */
export interface AttendanceSummary {
  childProfileId: string;
  fromDate: string;
  toDate: string;
  totalSessions: number;
  presentCount: number;
  absentCount: number;
  lateCount: number;
  leftEarlyCount: number;
  attendanceRate: number;    // 0–100 (Present / total records × 100, 2 dp)
  heatmap: AttendanceHeatmapEntry[];
}

/** The five real pillars (ChildProfile pillar columns). Each score is 0–20. */
export interface PillarScores {
  study: number;
  cleanliness: number;
  discipline: number;
  screenControl: number;
  responsibility: number;
}

/** UI shape of one score-history snapshot. Mapped from API ScoreHistoryDto (DTOs/Family/ScoreHistoryDto.cs). */
export interface ScoreHistoryPoint {
  date: string;
  pillars: PillarScores;
}

/** Raw API ScoreHistoryDto (camelCased). */
interface ScoreHistoryDtoRaw {
  childProfileId: string;
  scoreDate: string;
  studyScore: number;
  cleanlinessScore: number;
  disciplineScore: number;
  screenControlScore: number;
  responsibilityScore: number;
}


export interface ReportLookupOption {
  id: string;
  label: string;
  code: string;
}

const mapLookupItems = (items: MasterDataItem[]): ReportLookupOption[] =>
  items.map((item) => ({
    id: item.id,
    label: item.name,
    code: item.code,
  }));


export const ReportsRepository = {
  getDigestArchive: async (familyId: string): Promise<DigestEntry[]> => {
    const response = await apiClient.get<ApiResponse<{ items: DigestEntry[]; totalCount: number }>>(
      resolvePath(MasterApiReference.Reports.Archive, { familyId }),
      { params: { page: 1, pageSize: 12 } },
    );
    return response.data.data?.items ?? [];
  },

  getWeeklyDigest: async (familyId: string, weekStartDate: string): Promise<WeeklyDigest> => {
    const response = await apiClient.get<ApiResponse<unknown>>(
      resolvePath(MasterApiReference.Reports.WeeklyDigest, { familyId }),
      { params: { weekStartDate } },
    );
    return mapWeeklyDigestDto(requireApiData(response.data, 'ReportsRepository.getWeeklyDigest'));
  },

  /** Family's children for report child pickers — GetMasters 'ChildProfile' (family-scoped from the JWT). */
  getChildren: async (): Promise<ReportLookupOption[]> => {
    return mapLookupItems(await getMasters('ChildProfile'));
  },

  /** fromDate / toDate: yyyy-mm-dd (API binds DateOnly). */
  getAttendanceSummary: async (
    familyId: string,
    childId: string,
    fromDate: string,
    toDate: string,
  ): Promise<AttendanceSummary> => {
    const response = await apiClient.get<ApiResponse<AttendanceSummary>>(
      resolvePath(MasterApiReference.Reports.AttendanceSummary, { familyId, childId }),
      { params: { fromDate, toDate } },
    );
    const data = requireApiData(response.data, 'ReportsRepository.getAttendanceSummary');
    return { ...data, heatmap: data.heatmap ?? [] };
  },

  getScoreHistory: async (familyId: string, childId: string, _periodDays = 30): Promise<ScoreHistoryPoint[]> => {
    // API returns one snapshot per recorded update (no periodDays filter server-side).
    const response = await apiClient.get<ApiResponse<ScoreHistoryDtoRaw[]>>(
      resolvePath(MasterApiReference.Children.ScoreHistory, { familyId, childId }),
    );
    return (response.data.data ?? []).map((s) => ({
      date: s.scoreDate,
      pillars: {
        study: s.studyScore,
        cleanliness: s.cleanlinessScore,
        discipline: s.disciplineScore,
        screenControl: s.screenControlScore,
        responsibility: s.responsibilityScore,
      },
    }));
  },

  updateParentRemark: async (childId: string, remark: string): Promise<void> => {
    await apiClient.put<ApiResponse<null>>(
      resolvePath(MasterApiReference.Children.Update, { childId }),
      { weeklyRemark: remark },
    );
  },

  // ── Vault/Medical/Safety/Finance/Reports extensions ──────────────────────────────────────────────────────

  exportMonthlyReport: async (familyId: string, request: MonthlyReportExportRequest): Promise<ReportExport> => {
    const response = await apiClient.post<ApiResponse<ReportExport>>(
      resolvePath(MasterApiReference.Reports.Export, { familyId }), request,
    );
    return requireApiData(response.data, 'ReportsRepository.exportMonthlyReport');
  },

  getMonthlyFamilyReport: async (
    familyId: string, year?: number, month?: number,
  ): Promise<MonthlyFamilyReport> => {
    const response = await apiClient.get<ApiResponse<MonthlyFamilyReport>>(resolvePath(MasterApiReference.Reports.MonthlyFamily, { familyId }), {
      params: { year, month },
    });
    return requireApiData(response.data, 'ReportsRepository.getMonthlyFamilyReport');
  },

  getChildMonthlySummary: async (
    familyId: string, childId: string, year?: number, month?: number,
  ): Promise<ChildMonthlySummary> => {
    const response = await apiClient.get<ApiResponse<ChildMonthlySummary>>(
      resolvePath(MasterApiReference.Reports.ChildMonthly, { familyId, childId }),
      { params: { year, month } },
    );
    return requireApiData(response.data, 'ReportsRepository.getChildMonthlySummary');
  },

  getDocumentExpiryReport: async (familyId: string): Promise<ExpiringDocument[]> => {
    const response = await apiClient.get<ApiResponse<ExpiringDocument[]>>(
      resolvePath(MasterApiReference.Reports.DocumentExpiry, { familyId }),
    );
    return response.data.data ?? [];
  },

  getHealthReminderSummary: async (familyId: string): Promise<HealthReminder[]> => {
    const response = await apiClient.get<ApiResponse<HealthReminder[]>>(
      resolvePath(MasterApiReference.Reports.HealthReminders, { familyId }),
    );
    return response.data.data ?? [];
  },

  getCalendarEventTypes: async (): Promise<ReportLookupOption[]> => {

    return mapLookupItems(await getMasters('CalendarEventType'));
  },

  getTaskTypes: async (): Promise<ReportLookupOption[]> => {

    return mapLookupItems(await getMasters('TaskType'));
  },
};
