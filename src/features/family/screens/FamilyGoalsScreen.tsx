import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { FamilyGoalRepository } from '../repositories/FamilyGoalRepository';
import FFBadge from '../../../shared/components/FFBadge';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import RewardsSectionTabs from '../../../shared/components/RewardsSectionTabs';
import FFShimmer from '../../../shared/components/FFShimmer';
import { formatGoalAmount } from '../../../core/utils/format';
import { formatDeadline, progressOf, statusBadge } from './goalHelpers';

/**
 * Family goals list (FF-171): one card of rows (title + "x of y · due date"). A row opens the goal's Details page
 * (/parent/goals/:goalId); Add is the floating + (/parent/goals/new).
 */
const FamilyGoalsScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource(
    familyId ? () => FamilyGoalRepository.getGoals(familyId) : null,
    [familyId],
    'We could not load family goals. Please try again.',
  );
  const goals = resource.data ?? [];
  const loadError = familyId ? resource.error : 'Family membership is required to view goals.';
  const loaded = !resource.isLoading && !loadError;

  return (
    <div className="page-enter pb-20">
      <FFPageHeader title="Family goals" subtitle="Shared progress for the whole home" />

      <main className="space-y-3">
        <RewardsSectionTabs />
        {resource.isLoading ? <FFShimmer className="h-40 rounded-ff" /> : null}

        {!resource.isLoading && loadError ? (
          <FFErrorState title="Goals could not load" message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
        ) : null}

        {loaded && goals.length === 0 ? (
          <FFEmptyState
            title="No goals yet"
            message="Create a shared goal to give the whole family something to work toward together."
            actionLabel="Create goal"
            onAction={() => navigate('/parent/goals/new')}
          />
        ) : null}

        {loaded && goals.length > 0 ? (
          <FFListCard>
            {goals.map((goal) => {
              const badge = statusBadge[goal.status] ?? statusBadge.Active;
              return (
                <FFListRow
                  key={goal.id}
                  title={goal.title}
                  subtitle={`${formatGoalAmount(goal.currentValue, goal.unit)} of ${formatGoalAmount(goal.targetValue, goal.unit)} · ${progressOf(goal)}% · due ${formatDeadline(goal.deadline)}`}
                  badge={<FFBadge variant={badge.variant}>{badge.label}</FFBadge>}
                  onClick={() => navigate(`/parent/goals/${goal.id}`)}
                />
              );
            })}
          </FFListCard>
        ) : null}
      </main>

      {loaded ? <FFFab label="Add goal" onClick={() => navigate('/parent/goals/new')} /> : null}
    </div>
  );
};

export default FamilyGoalsScreen;
