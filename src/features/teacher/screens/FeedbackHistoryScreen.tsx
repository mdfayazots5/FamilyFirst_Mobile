import React, { useMemo, useState } from 'react';
import { MessageSquare, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { FeedbackRepository } from '../repositories/FeedbackRepository';
import FFBadge from '../../../shared/components/FFBadge';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { APP_LOCALE } from '../../../core/utils/format';
import { typeLabel } from './feedbackLabels';

/**
 * Feedback history (FF-171): one card of rows (child, "type · date", Acknowledged / Awaiting). A row opens the
 * feedback's Details page (/teacher/feedback/:feedbackId), where Edit and Delete live (24-hour window).
 * Add is the floating + (/teacher/feedback/new).
 */
const FeedbackHistoryScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState('');
  const familyId = user?.familyId;
  const teacherId = user?.id;
  const resource = useApiResource(
    familyId && teacherId ? () => FeedbackRepository.getFeedbackHistory(familyId, teacherId) : null,
    [familyId, teacherId],
    'Feedback history could not be loaded. Try again.',
  );
  const items = useMemo(() => resource.data ?? [], [resource.data]);
  const loadError = familyId && teacherId ? resource.error : 'Teacher feedback history is unavailable right now.';

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return items;
    return items.filter((item) => [item.childName, item.message, item.type].some((value) => value.toLowerCase().includes(query)));
  }, [items, searchQuery]);

  return (
    <div className="page-enter pb-20">
      <FFPageHeader title="Feedback history" subtitle="Recent notes shared with families" />

      <main className="space-y-3">
        <label className="flex items-center gap-2 rounded-xl border border-tint-text/20 bg-surface px-3">
          <Search className="h-4 w-4 text-label-2" aria-hidden="true" />
          <input
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search by child, type, or message"
            aria-label="Search feedback"
            className="ff-field-free h-11 w-full bg-transparent text-sm text-label outline-none"
          />
        </label>

        {resource.isLoading ? <FFShimmer className="h-40 rounded-ff" /> : null}
        {!resource.isLoading && loadError ? <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} /> : null}

        {!resource.isLoading && !loadError && filtered.length === 0 ? (
          <FFEmptyState
            title={searchQuery ? 'No matching feedback' : 'No feedback yet'}
            message={searchQuery ? 'Try a different search term to review previous notes.' : 'Send your first note to a family and it will appear here.'}
            onAction={searchQuery ? () => setSearchQuery('') : () => navigate('/teacher/feedback/new')}
            actionLabel={searchQuery ? 'Clear search' : 'Send feedback'}
            icon={<MessageSquare className="h-8 w-8" />}
          />
        ) : null}

        {filtered.length > 0 ? (
          <FFListCard>
            {filtered.map((item) => (
              <FFListRow
                key={item.id}
                title={item.childName}
                subtitle={`${typeLabel(item.type)} · ${new Date(item.date).toLocaleDateString(APP_LOCALE, { day: 'numeric', month: 'short' })}`}
                badge={<FFBadge variant={item.acknowledgedAt ? 'success' : 'gray'}>{item.acknowledgedAt ? 'Acknowledged' : 'Awaiting'}</FFBadge>}
                onClick={() => navigate(`/teacher/feedback/${item.id}`)}
              />
            ))}
          </FFListCard>
        ) : null}
      </main>

      <FFFab label="Send feedback" onClick={() => navigate('/teacher/feedback/new')} />
    </div>
  );
};

export default FeedbackHistoryScreen;
