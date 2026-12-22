import React from 'react';
import { Syringe } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { MedicalRepository, VaccinationEntry } from '../repositories/MedicalRepository';
import FFBadge from '../../../shared/components/FFBadge';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { vaccinationDateLine, STATUS_LABEL, STATUS_ORDER, statusVariant } from './vaccinationHelpers';

/**
 * Vaccination tracker list (FF-171): one card of rows (vaccine, "Given / Due date", status badge). A row opens the
 * record's Details page (…/vaccinations/:vaccinationId) where "Mark as given" lives; Add is the floating +
 * (…/vaccinations/new).
 */
const VaccinationTrackerScreen: React.FC = () => {
  const { memberId } = useParams<{ memberId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource<VaccinationEntry[]>(
    familyId && memberId
      ? () => MedicalRepository.listVaccinations(familyId, memberId)
          .then(v => [...v].sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9)))
      : null,
    [familyId, memberId],
    'Vaccinations could not be loaded.',
  );
  const vaccinations = resource.data ?? [];
  const loadError = familyId && memberId ? resource.error : 'Member details are not available.';

  return (
    <div className="pb-20">
      <FFPageHeader title="Vaccination Tracker" subtitle={resource.isLoading ? '' : `${vaccinations.length} vaccines recorded`} />

      <div className="space-y-3">
        {resource.isLoading ? <FFShimmer className="h-40 rounded-ff" /> : null}
        {!resource.isLoading && loadError ? (
          <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId && memberId ? resource.reload : undefined} />
        ) : null}
        {!resource.isLoading && !loadError && vaccinations.length === 0 ? (
          <FFEmptyState title="No vaccinations recorded" message="Add the first record with the + button." />
        ) : null}
        {!resource.isLoading && !loadError && vaccinations.length > 0 ? (
          <FFListCard>
            {vaccinations.map((v) => (
              <FFListRow
                key={v.vaccinationId}
                leading={<Syringe className="h-4 w-4 text-gray-500" />}
                title={v.vaccineName}
                subtitle={vaccinationDateLine(v)}
                badge={<FFBadge variant={statusVariant(v.status)}>{STATUS_LABEL[v.status] ?? v.status}</FFBadge>}
                onClick={() => navigate(`/medical/${memberId}/vaccinations/${v.vaccinationId}`)}
              />
            ))}
          </FFListCard>
        ) : null}
      </div>

      {!resource.isLoading && !loadError ? <FFFab label="Add vaccination record" onClick={() => navigate(`/medical/${memberId}/vaccinations/new`)} /> : null}
    </div>
  );
};

export default VaccinationTrackerScreen;
