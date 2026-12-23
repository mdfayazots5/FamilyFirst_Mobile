import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { MedicalProvider, useMedical } from '../providers/MedicalProvider';
import FFBadge from '../../../shared/components/FFBadge';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { APP_LOCALE } from '../../../core/utils/format';

/**
 * Health records list (FF-171): one card of rows (name, "Allergies · medications · next vaccine", Incomplete badge).
 * A row opens the member's profile (/medical/:memberId); Add is the floating + (/medical/new).
 */
const HealthHomeContent: React.FC = () => {
  const navigate = useNavigate();
  const { summaries, isLoading, error, loadSummaries } = useMedical();

  useEffect(() => { loadSummaries(); }, [loadSummaries]);

  return (
    <div className="pb-20">
      <FFPageHeader title="Health Records" subtitle="Family health profiles · Emergency cards" />

      <div className="page-enter space-y-3">
        {isLoading ? (
          <FFShimmer className="h-40 rounded-ff" />
        ) : error ? (
          <FFErrorState message={error} onRetry={loadSummaries} />
        ) : summaries.length === 0 ? (
          <FFEmptyState
            title="No health profiles yet"
            message="Add your family members' health information to get started."
            actionLabel="Add Profile"
            onAction={() => navigate('/medical/new')}
          />
        ) : (
          <FFListCard>
            {summaries.map((summary) => {
              const nextVaccine = summary.nextVaccinationDue
                ? `Vaccine ${new Date(summary.nextVaccinationDue).toLocaleDateString(APP_LOCALE, { day: 'numeric', month: 'short' })}`
                : '';
              const medications = summary.activeMedicationCount > 0
                ? `${summary.activeMedicationCount} medication${summary.activeMedicationCount > 1 ? 's' : ''}`
                : '';
              return (
                <FFListRow
                  key={summary.memberId}
                  leading={
                    <span className="flex size-10 items-center justify-center rounded-xl bg-alert/10 font-numbers text-sm font-bold text-alert-text">
                      {summary.bloodGroup || '?'}
                    </span>
                  }
                  title={summary.memberName}
                  subtitle={[summary.hasAllergies ? 'Allergies' : '', medications, nextVaccine].filter(Boolean).join(' · ') || 'No alerts'}
                  badge={!summary.isProfileComplete ? <FFBadge variant="gray">Incomplete</FFBadge> : undefined}
                  onClick={() => navigate(`/medical/${summary.memberId}`)}
                />
              );
            })}
          </FFListCard>
        )}
      </div>

      <FFFab label="Add health profile" onClick={() => navigate('/medical/new')} />
    </div>
  );
};

const HealthHomeScreen: React.FC = () => (
  <MedicalProvider>
    <HealthHomeContent />
  </MedicalProvider>
);

export default HealthHomeScreen;
