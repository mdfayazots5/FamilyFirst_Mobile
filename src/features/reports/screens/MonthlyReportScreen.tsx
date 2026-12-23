import React, { useReducer, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { TrendingUp, TrendingDown, Minus, Heart, FileText, Download } from 'lucide-react';
import {
  RadarChart, PolarGrid, PolarAngleAxis, Radar,
  ResponsiveContainer, LineChart, Line, XAxis, Tooltip,
} from 'recharts';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import {
  ReportsRepository,
  MonthlyFamilyReport,
  ChildMonthlySummary,
  type MonthlyReportExportRequest,
  type ReportExport,
} from '../repositories/ReportsRepository';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';

const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
type ExportState = { key: string } & (
  | { status: 'idle' | 'loading' | 'error' }
  | { status: 'ready'; result: ReportExport }
);

// Recharts SVG stroke/fill require hex strings — CSS tokens don't apply here
const CHART_COLORS = { primary: 'var(--color-tint-text)', accent: 'var(--color-accent)', success: 'var(--color-success-text)' };

const MonthlyFamilyView: React.FC<{
  report: MonthlyFamilyReport;
  onChildSelect: (id: string) => void;
}> = ({ report, onChildSelect }) => {
  const { narrativeHeadline, children, expiringDocuments, healthReminders, totalFeedbackCount, financeSnapshot } = report;
  const rupees = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;

  return (
    <div className="space-y-4">
      {/* Headline */}
      <FFCard variant="primary" className="text-white p-4">
        <p className="font-body text-xs text-white/60 mb-1">
          Monthly Report — {MONTH_NAMES[report.month - 1]} {report.year}
        </p>
        <p className="font-display font-semibold text-base leading-snug">{narrativeHeadline}</p>
        <p className="font-body text-xs text-white/50 mt-2">
          {totalFeedbackCount} family note{totalFeedbackCount !== 1 ? 's' : ''} this month
        </p>
      </FFCard>

      {/* Per-child cards */}
      <div className="space-y-3">
        <FFSectionHeader title="Children's Highlights" />
        {children.map(child => (
          <button
            key={child.childProfileId}
            onClick={() => onChildSelect(child.childProfileId)}
            className="w-full text-left"
          >
            <FFCard className="p-4">
              <div className="flex items-center justify-between mb-3">
                <p className="font-body text-sm font-semibold text-label">{child.childName}</p>
                <span className="font-body text-xs text-tint-text font-medium">View Details →</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Attendance', value: child.attendanceRate, delta: child.attendanceDelta },
                  { label: 'Tasks', value: child.taskRate, delta: child.taskDelta },
                ].map(({ label, value, delta }) => (
                  <div key={label}>
                    <p className="font-body text-xs text-label-3 mb-1">{label}</p>
                    <div className="flex items-center gap-1.5">
                      <p className="font-numbers text-lg font-bold text-label">{value.toFixed(0)}%</p>
                      <span className={`flex items-center gap-0.5 font-numbers text-xs font-medium ${
                        delta > 0 ? 'text-success-text' : delta < 0 ? 'text-alert-text' : 'text-label-3'
                      }`}>
                        {delta > 0 ? <TrendingUp className="w-3 h-3" /> : delta < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                        {Math.abs(delta).toFixed(0)}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-3 mt-3 font-body text-xs text-label-2">
                <span>💰 {child.coinsEarned} earned</span>
                <span>🎁 {child.coinsSpent} spent</span>
                <span>📝 {child.feedbackCount} note{child.feedbackCount !== 1 ? 's' : ''}</span>
              </div>
            </FFCard>
          </button>
        ))}
      </div>

      {/* Expiring documents */}
      {expiringDocuments.length > 0 && (
        <FFCard className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <FileText className="w-4 h-4 text-tint-text" />
            <FFSectionHeader title="Documents Expiring Soon" />
          </div>
          <div className="space-y-2">
            {expiringDocuments.map(doc => (
              <div key={doc.documentId} className="flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="font-body text-xs font-medium text-label break-words">{doc.documentName}</p>
                  <p className="font-body text-xs text-label-3">{doc.category}</p>
                </div>
                <span className={`font-numbers text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${
                  doc.daysUntilExpiry <= 14 ? 'text-alert-text bg-alert/5' : 'text-tint-text bg-tint-text/10'
                }`}>
                  {doc.daysUntilExpiry}d
                </span>
              </div>
            ))}
          </div>
        </FFCard>
      )}

      {/* Finance snapshot (FF-090): only the finance manager receives it; everyone else sees why it is absent. */}
      <FFCard className="p-4">
        <p className="mb-2 font-body text-[13px] font-semibold uppercase tracking-wide text-label-2">Family finance</p>
        {financeSnapshot ? (
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><p className="ff-stat-value text-label">{rupees(financeSnapshot.totalIncome)}</p><p className="font-body text-xs text-label-2">Income</p></div>
            <div><p className="ff-stat-value text-label">{rupees(financeSnapshot.totalSpend)}</p><p className="font-body text-xs text-label-2">Spend</p></div>
            <div><p className="ff-stat-value text-label">{financeSnapshot.savingsRate}%</p><p className="font-body text-xs text-label-2">Saved</p></div>
            <p className="col-span-3 mt-1 font-body text-xs text-label-2">
              {financeSnapshot.topCategory ? `Top spend: ${financeSnapshot.topCategory}` : 'Category breakdown is private for this family.'}
              {financeSnapshot.alertCount > 0 ? ` · ${financeSnapshot.alertCount} alert${financeSnapshot.alertCount === 1 ? '' : 's'}` : ''}
            </p>
          </div>
        ) : (
          <p className="font-body text-sm text-label-2">Family finances are shown only to the family member chosen as finance manager.</p>
        )}
      </FFCard>

      {/* Health reminders */}
      {healthReminders.length > 0 && (
        <FFCard className="p-4">
          <div className="flex items-center gap-2 mb-3">
            <Heart className="w-4 h-4 text-alert-text" />
            <FFSectionHeader title="Health Reminders" />
          </div>
          <div className="space-y-2">
            {healthReminders.map((r, i) => (
              <div key={i} className="flex items-start gap-3">
                <span className="font-body text-xs font-medium text-label bg-tint-text/5 px-2 py-0.5 rounded-full flex-shrink-0">
                  {r.reminderType}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="font-body text-xs font-medium text-label">{r.memberName} — {r.description}</p>
                  {r.dueDate && (
                    <p className="font-body text-xs text-label-3">
                      Due {new Date(r.dueDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </FFCard>
      )}
    </div>
  );
};

const ChildMonthlyView: React.FC<{ summary: ChildMonthlySummary }> = ({ summary }) => {
  const radarData = [
    { subject: 'Study',          value: summary.pillarScores.at(-1)?.studyScore ?? 0 },
    { subject: 'Discipline',     value: summary.pillarScores.at(-1)?.disciplineScore ?? 0 },
    { subject: 'Cleanliness',    value: summary.pillarScores.at(-1)?.cleanlinessScore ?? 0 },
    { subject: 'Screen',         value: summary.pillarScores.at(-1)?.screenControlScore ?? 0 },
    { subject: 'Responsibility', value: summary.pillarScores.at(-1)?.responsibilityScore ?? 0 },
  ];

  const trendData = summary.pillarScores.map(s => ({
    month:       MONTH_NAMES[new Date(s.month).getMonth()],
    study:       s.studyScore,
    discipline:  s.disciplineScore,
    cleanliness: s.cleanlinessScore,
  }));

  return (
    <div className="space-y-4">
      {/* Narrative */}
      <FFCard variant="primary" className="text-white p-4">
        <p className="font-body text-xs text-white/60 mb-1">
          {summary.childName} — {MONTH_NAMES[summary.month - 1]} {summary.year}
        </p>
        <p className="font-body text-sm font-medium leading-relaxed text-white/80">{summary.narrativeSummary}</p>
      </FFCard>

      {/* Attendance + Tasks */}
      <div className="grid grid-cols-2 gap-3">
        {[
          { label: 'Attendance', rate: summary.attendanceRate, a: summary.attendancePresentCount, b: summary.attendanceSessions, suffix: 'sessions' },
          { label: 'Tasks',      rate: summary.taskRate,       a: summary.taskApprovedCount,     b: summary.taskAssignedCount,  suffix: 'assigned' },
        ].map(({ label, rate, a, b, suffix }) => (
          <FFCard key={label} className="p-4">
            <p className="font-body text-xs text-label-3 mb-1">{label}</p>
            <p className="font-numbers text-xl font-bold text-label">{rate.toFixed(0)}%</p>
            <p className="font-body text-xs text-label-3 mt-1">{a}/{b} {suffix}</p>
            <div className="mt-2 bg-fill rounded-full h-1.5">
              <div className="h-1.5 rounded-full bg-tint" style={{ width: `${rate}%` }} />
            </div>
          </FFCard>
        ))}
      </div>

      {/* Coins */}
      <FFCard className="p-4 flex items-center gap-3">
        <div>
          <p className="font-body text-xs text-label-3">Earned</p>
          <p className="font-numbers text-xl font-bold text-tint-text">+{summary.coinsEarned}</p>
        </div>
        <div className="w-px h-10 bg-fill" />
        <div>
          <p className="font-body text-xs text-label-3">Spent</p>
          <p className="font-numbers text-xl font-bold text-label-3">-{summary.coinsSpent}</p>
        </div>
        <div className="w-px h-10 bg-fill" />
        <div>
          <p className="font-body text-xs text-label-3">Balance</p>
          <p className="font-numbers text-xl font-bold text-success-text">{summary.coinsEarned - summary.coinsSpent}</p>
        </div>
      </FFCard>

      {/* Pillar radar */}
      {summary.pillarScores.length > 0 && (
        <FFCard className="p-4">
          <FFSectionHeader title="Pillar Scores" />
          {/* Recharts SVG requires hex color strings, not CSS tokens */}
          <ResponsiveContainer width="100%" height={200}>
            <RadarChart data={radarData} margin={{ top: 10, right: 20, bottom: 10, left: 20 }}>
              <PolarGrid stroke="var(--color-separator)" />
              <PolarAngleAxis dataKey="subject" tick={{ fontSize: 10, fill: 'var(--color-label-2)' }} />
              <Radar dataKey="value" fill={CHART_COLORS.primary} fillOpacity={0.25} stroke={CHART_COLORS.primary} strokeWidth={2} />
            </RadarChart>
          </ResponsiveContainer>

          {trendData.length > 1 && (
            <>
              <p className="font-body text-xs text-label-3 mb-2 mt-3">3-month trend</p>
              <ResponsiveContainer width="100%" height={80}>
                <LineChart data={trendData}>
                  <XAxis dataKey="month" tick={{ fontSize: 9, fill: 'var(--color-label-3)' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ fontSize: 10 }} />
                  <Line dataKey="study"       stroke={CHART_COLORS.primary} strokeWidth={2} dot={false} />
                  <Line dataKey="discipline"  stroke={CHART_COLORS.accent}  strokeWidth={2} dot={false} />
                  <Line dataKey="cleanliness" stroke={CHART_COLORS.success} strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </>
          )}
        </FFCard>
      )}
    </div>
  );
};

const MonthlyReportScreen: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const childIdParam = searchParams.get('childId');
  const [view, setView] = useState<'family' | 'child'>(childIdParam ? 'child' : 'family');
  const [selectedChildId, setSelectedChildId] = useState<string | null>(childIdParam);
  const [pdf, setPdf] = useReducer((_previous: ExportState, next: ExportState) => next, { key: '', status: 'idle' });

  const familyId = user?.familyId ?? null;

  // API data via the shared reducer hook (no component useState for API data).
  const familyResource = useApiResource<MonthlyFamilyReport>(
    familyId && view === 'family' ? () => ReportsRepository.getMonthlyFamilyReport(familyId) : null,
    [familyId, view],
    'Failed to load monthly report.',
  );
  const childResource = useApiResource<ChildMonthlySummary>(
    familyId && view === 'child' && selectedChildId
      ? () => ReportsRepository.getChildMonthlySummary(familyId, selectedChildId)
      : null,
    [familyId, view, selectedChildId],
    'Failed to load child summary.',
  );

  const familyReport = familyResource.data;
  const childSummary = childResource.data;
  const active = view === 'family' ? familyResource : childResource;
  const isLoading = active.isLoading;
  const error = !familyId ? 'No family is linked to this account.' : active.error;

  const handleChildSelect = (childId: string) => {
    setSelectedChildId(childId);
    setView('child');
  };

  const handleBack = () => {
    if (view === 'child') setView('family');
    else navigate(-1);
  };

  const title = view === 'child' && childSummary
    ? `${childSummary.childName}'s Report`
    : 'Monthly Report';

  const handleRefresh = () => active.reload();
  // FF-126: reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(handleRefresh);
  const report = view === 'family' ? familyReport : childSummary;
  const canExport = user?.role === UserRole.PARENT || user?.role === UserRole.FAMILY_ADMIN;
  const exportKey = `${familyId}:${view}:${view === 'child' ? selectedChildId : ''}:${report?.year}:${report?.month}`;
  const currentPdf = pdf.key === exportKey ? pdf : null;
  const handleExport = async () => {
    if (!familyId || !report || !canExport || pdf.status === 'loading') return;
    if (view === 'child' && !selectedChildId) return;
    const period = `${report.year}-${String(report.month).padStart(2, '0')}`;
    const request: MonthlyReportExportRequest = view === 'child' && selectedChildId
      ? { reportType: 'ChildMonthly', period, childId: selectedChildId, format: 'PDF' }
      : { reportType: 'MonthlyFamily', period, format: 'PDF' };
    setPdf({ key: exportKey, status: 'loading' });
    try {
      const result = await ReportsRepository.exportMonthlyReport(familyId, request);
      setPdf({ key: exportKey, status: 'ready', result });
    } catch {
      setPdf({ key: exportKey, status: 'error' });
    }
  };

  return (
    <div>
      <FFPageHeader
        title={title}
        showBack
        onBack={handleBack}
        rightAction={
          <div className="flex gap-1">
            {canExport && (
              <button
                type="button"
                onClick={handleExport}
                disabled={!report || isLoading || Boolean(error) || pdf.status === 'loading'}
                className="grid min-h-12 min-w-12 place-items-center rounded-xl bg-white/10 disabled:opacity-50"
                aria-label="Export PDF"
              >
                <Download className="w-4 h-4 text-white" />
              </button>
            )}
          </div>
        }
      />

      {/* Child tab bar — inside header extension */}
      {view === 'family' && familyReport && familyReport.children.length > 0 && (
        <div className="mb-4 flex gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => setView('family')}
            className="min-h-10 px-4 rounded-full font-body text-sm font-semibold bg-tint text-white flex-shrink-0"
          >
            Family
          </button>
          {familyReport.children.map(c => (
            <button
              key={c.childProfileId}
              onClick={() => handleChildSelect(c.childProfileId)}
              className="min-h-10 px-4 rounded-full font-body text-sm font-semibold border border-separator bg-surface text-label-2 flex-shrink-0"
            >
              {c.childName}
            </button>
          ))}
        </div>
      )}

      <div>
        {currentPdf?.status === 'loading' && <p role="status" className="mb-4 text-sm text-label">Preparing your PDF…</p>}
        {currentPdf?.status === 'error' && (
          <p role="alert" className="mb-4 text-sm text-alert-text">Unable to prepare the PDF. Select Export PDF to try again.</p>
        )}
        {currentPdf?.status === 'ready' && (
          <FFCard className="mb-4 flex items-center justify-between gap-3 p-4">
            <p role="status" className="text-sm text-label">PDF ready. The link is valid for 15 minutes.</p>
            <a
              href={currentPdf.result.downloadUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-12 items-center rounded-xl bg-tint px-4 text-sm font-semibold text-white"
            >
              Download PDF
            </a>
          </FFCard>
        )}
        {isLoading ? (
          <div className="space-y-3">
            <FFShimmer className="h-24 rounded-ff" />
            <FFShimmer className="h-36 rounded-ff" />
            <FFShimmer className="h-36 rounded-ff" />
          </div>
        ) : error ? (
          <FFErrorState message={error} onRetry={handleRefresh} />
        ) : view === 'family' && familyReport ? (
          <MonthlyFamilyView report={familyReport} onChildSelect={handleChildSelect} />
        ) : view === 'child' && childSummary ? (
          <ChildMonthlyView summary={childSummary} />
        ) : null}
      </div>
    </div>
  );
};

export default MonthlyReportScreen;
