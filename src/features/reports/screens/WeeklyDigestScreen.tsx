import React, { useState } from 'react';
import { TrendingUp, TrendingDown, Minus, Calendar, MessageSquare, Send } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { classifyApiError } from '../../../core/network/apiError';
import { ReportsRepository, ReportLookupOption, WeeklyDigest } from '../repositories/ReportsRepository';
import FFCard from '../../../shared/components/FFCard';
import FFButton from '../../../shared/components/FFButton';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import { logger } from '../../../core/services/logger';
import { APP_LOCALE, startOfWeekMonday } from '../../../core/utils/format';

const trendLook = {
  Up: { label: 'Up on last week', className: 'bg-success/20 text-success', Icon: TrendingUp },
  Down: { label: 'Down on last week', className: 'bg-alert/20 text-alert', Icon: TrendingDown },
  Flat: { label: 'Steady', className: 'bg-white/10 text-white', Icon: Minus },
} as const;

const formatEventDate = (value: string) => {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? ''
    : parsed.toLocaleDateString(APP_LOCALE, { weekday: 'short', day: 'numeric', month: 'short' });
};

const WeeklyDigestScreen: React.FC = () => {
  const { user } = useAuth();
  const familyId = user?.familyId ?? null;
  // UI / form state.
  // One draft per child: a single shared draft appeared in every child's note box.
  const [remarks, setRemarks] = useState<Record<string, string>>({});
  const [savingRemarkFor, setSavingRemarkFor] = useState<string | null>(null);
  const [remarkStatus, setRemarkStatus] = useState<{ childId: string; ok: boolean; message: string } | null>(null);
  const [selectedEventType, setSelectedEventType] = useState<string>('All');
  // The API accepts only a Monday (MOB-006). An archive link may name a week: normalise it to its Monday.
  const [searchParams] = useSearchParams();
  const [weekStartDate] = useState(() => {
    const requested = searchParams.get('weekStartDate');
    const parsed = requested ? new Date(`${requested.slice(0, 10)}T00:00:00`) : null;
    return startOfWeekMonday(parsed && !Number.isNaN(parsed.getTime()) ? parsed : new Date());
  });

  // API data via the shared reducer hook — loading → success → error-with-retry.
  // (Previously a failed digest load left the shimmer spinning forever.)
  const digest = useApiResource<WeeklyDigest>(
    familyId ? () => ReportsRepository.getWeeklyDigest(familyId, weekStartDate) : null,
    [familyId, weekStartDate],
    'Unable to load this week\'s digest.',
  );
  const lookups = useApiResource<ReportLookupOption[]>(
    () => ReportsRepository.getCalendarEventTypes(),
    [],
    'Unable to load event filters right now.',
  );
  const weeklyDigest = digest.data;
  const eventTypes = lookups.data ?? [];

  const handleSaveRemark = async (childId: string) => {
    const note = (remarks[childId] ?? '').trim();
    if (!note) return;
    setSavingRemarkFor(childId);
    setRemarkStatus(null);
    try {
      await ReportsRepository.updateParentRemark(childId, note);
      setRemarks((current) => ({ ...current, [childId]: '' }));
      setRemarkStatus({ childId, ok: true, message: 'Note saved.' });
    } catch (error) {
      logger.error('Failed to save remark', error);
      setRemarkStatus({ childId, ok: false, message: classifyApiError(error, 'The note could not be saved. Please try again.').message });
    } finally {
      setSavingRemarkFor(null);
    }
  };

  if (!familyId || digest.error) {
    return (
      <div className="min-h-screen bg-bg-cream">
        <FFPageHeader title="Weekly Digest" showBack />
        <FFErrorState
          message={familyId ? digest.error ?? undefined : 'No family is linked to this account.'}
          type={familyId ? digest.errorKind : 'forbidden'}
          onRetry={familyId ? digest.reload : undefined}
        />
      </div>
    );
  }

  if (digest.isLoading || !weeklyDigest) {
    return (
      <div className="min-h-screen bg-bg-cream">
        <FFPageHeader title="Weekly Digest" showBack />
        <div className="px-4 pt-4 space-y-3">
          <FFShimmer className="h-32 rounded-ff" />
          <FFShimmer className="h-48 rounded-ff" />
          <FFShimmer className="h-48 rounded-ff" />
        </div>
      </div>
    );
  }

  const trend = trendLook[weeklyDigest.familyScoreTrend];
  const filteredUpcomingEvents =
    selectedEventType === 'All'
      ? weeklyDigest.upcomingEvents
      : weeklyDigest.upcomingEvents.filter((event) => {
          const selected = eventTypes.find((opt) => opt.id === selectedEventType);
          return selected ? event.eventType.toLowerCase() === selected.code.toLowerCase() : true;
        });
  const selectedEventLabel = eventTypes.find((opt) => opt.id === selectedEventType)?.label;

  return (
    <div className="min-h-screen bg-bg-cream pb-24">
      <FFPageHeader
        title="Weekly Digest"
        subtitle={weeklyDigest.weekStartDate ? `Week of ${formatEventDate(`${weeklyDigest.weekStartDate}T00:00:00`)}` : undefined}
        showBack
      />

      <div className="space-y-4 pt-2">
        {/* Family score hero: score and trend from ReportService (no invented point difference). */}
        <FFCard variant="primary" className="p-5 text-white">
          <p className="mb-1 font-body text-sm text-white/70">Family score this week</p>
          <div className="flex items-end justify-between gap-3">
            <p className="font-numbers text-5xl font-bold leading-none text-white">{weeklyDigest.familyScore}</p>
            <div className={`flex items-center gap-2 rounded-ff px-3 py-1.5 ${trend.className}`}>
              <trend.Icon className="h-4 w-4" />
              <span className="font-body text-sm font-semibold">{trend.label}</span>
            </div>
          </div>
          <p className="mt-3 font-body text-sm text-white/80">
            {weeklyDigest.totalFeedbackCount === 1
              ? '1 teacher note this week.'
              : `${weeklyDigest.totalFeedbackCount} teacher notes this week.`}
          </p>
        </FFCard>

        {/* Children */}
        <FFSectionHeader title="Children this week" />
        {weeklyDigest.children.length === 0 ? (
          <FFEmptyState title="No children yet" message="Add a child to your family to see their weekly progress here." />
        ) : (
          <div className="space-y-4">
            {weeklyDigest.children.map((child) => (
              <FFCard key={child.childProfileId} className="space-y-4 p-4">
                <p className="font-display text-base font-semibold text-primary">{child.childName}</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-ff-sm bg-success/5 p-3">
                    <p className="font-numbers text-xl font-bold text-primary">{child.attendanceRate}%</p>
                    <p className="font-body text-xs text-slate-600">Attendance</p>
                  </div>
                  <div className="rounded-ff-sm bg-accent/10 p-3">
                    <p className="font-numbers text-xl font-bold text-primary">{child.taskRate}%</p>
                    <p className="font-body text-xs text-slate-600">Tasks done</p>
                  </div>
                  <div className="rounded-ff-sm bg-primary/5 p-3">
                    <p className="font-numbers text-xl font-bold text-primary">{child.feedbackCount}</p>
                    <p className="font-body text-xs text-slate-600">Teacher notes</p>
                  </div>
                </div>

                {/* Parent remark */}
                <div className="space-y-2 border-t border-black/5 pt-3">
                  <label htmlFor={`remark-${child.childProfileId}`} className="flex items-center gap-2 font-body text-sm text-slate-600">
                    <MessageSquare className="h-4 w-4" />
                    Leave a note for {child.childName}
                  </label>
                  <div className="flex gap-2">
                    <input
                      id={`remark-${child.childProfileId}`}
                      type="text"
                      maxLength={500}
                      placeholder="Write a note..."
                      className="min-h-12 flex-1 rounded-xl border border-black/10 bg-white px-3 py-2 font-body text-base text-primary focus:outline-none focus:ring-2 focus:ring-accent/40"
                      value={remarks[child.childProfileId] ?? ''}
                      onChange={(e) => setRemarks((current) => ({ ...current, [child.childProfileId]: e.target.value }))}
                    />
                    <FFButton
                      onClick={() => void handleSaveRemark(child.childProfileId)}
                      disabled={!(remarks[child.childProfileId] ?? '').trim()}
                      isLoading={savingRemarkFor === child.childProfileId}
                      icon={<Send className="h-4 w-4" />}
                      aria-label={`Send note for ${child.childName}`}
                    >
                      Send
                    </FFButton>
                  </div>
                  {remarkStatus?.childId === child.childProfileId ? (
                    <p role={remarkStatus.ok ? 'status' : 'alert'} className={`text-sm font-semibold ${remarkStatus.ok ? 'text-success' : 'text-alert'}`}>
                      {remarkStatus.message}
                    </p>
                  ) : null}
                </div>
              </FFCard>
            ))}
          </div>
        )}

        {/* Upcoming events */}
        <div className="space-y-3">
          <FFSectionHeader title="Coming up" />
          {eventTypes.length > 0 && weeklyDigest.upcomingEvents.length > 0 && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by event type">
              {[{ id: 'All', label: 'All events' }, ...eventTypes].map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setSelectedEventType(option.id)}
                  aria-pressed={selectedEventType === option.id}
                  className={`min-h-10 rounded-full px-4 py-2 font-body text-sm font-semibold transition-colors ${
                    selectedEventType === option.id ? 'bg-primary text-white' : 'border border-black/10 bg-white text-slate-600'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          )}
          {filteredUpcomingEvents.length === 0 ? (
            <FFEmptyState
              icon={<Calendar className="h-8 w-8 text-slate-400" />}
              title="No upcoming events"
              message={selectedEventType === 'All' ? 'Nothing is scheduled for next week.' : `No ${selectedEventLabel ?? ''} events next week.`}
            />
          ) : (
            <FFCard className="divide-y divide-black/5">
              {filteredUpcomingEvents.map((event) => (
                <div key={event.eventId} className="flex items-center justify-between gap-3 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-2 w-2 flex-shrink-0 rounded-full bg-accent" />
                    <span className="truncate font-body text-sm text-primary">{event.eventTitle}</span>
                  </div>
                  <span className="flex-shrink-0 font-body text-sm text-slate-600">{formatEventDate(event.startDateTime)}</span>
                </div>
              ))}
            </FFCard>
          )}
        </div>
      </div>
    </div>
  );
};

export default WeeklyDigestScreen;
