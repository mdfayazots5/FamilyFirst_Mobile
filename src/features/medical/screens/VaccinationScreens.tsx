import React, { useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import { CheckCircle2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import type { ApiResponse } from '../../../core/network/apiTypes';
import { toLocalIsoDate } from '../../../core/utils/format';
import { MedicalRepository } from '../repositories/MedicalRepository';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormCard, FFFormMessage, FFPill, FFPillGrid, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import { STATUS_LABEL, statusVariant } from './vaccinationHelpers';

/** Vaccination Details and Add pages (FF-171): …/vaccinations/:vaccinationId and …/vaccinations/new. */

const fmtDate = (value?: string) => (value ? new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export const VaccinationDetailScreen: React.FC = () => {
  const { memberId, vaccinationId } = useParams<{ memberId: string; vaccinationId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource(
    familyId && memberId ? () => MedicalRepository.listVaccinations(familyId, memberId) : null,
    [familyId, memberId],
    'Vaccinations could not be loaded.',
  );
  const entry = (resource.data ?? []).find((item) => item.vaccinationId === vaccinationId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const markGiven = async () => {
    if (!familyId || !memberId || !entry) return;
    setBusy(true);
    setError('');
    try {
      await MedicalRepository.updateVaccinationStatus(familyId, memberId, entry.vaccinationId, { status: 'Given', givenDate: toLocalIsoDate() });
      navigate(`/medical/${memberId}/vaccinations`, { replace: true });
    } catch {
      setError('The vaccination could not be updated. Please try again.');
      setBusy(false);
    }
  };

  return (
    <div className="page-enter">
      <FFPageHeader title="Vaccination details" />
      <main className="space-y-3">
        {resource.isLoading ? <FFShimmer className="h-40 rounded-ff" /> : null}
        {!resource.isLoading && resource.error ? <FFErrorState message={resource.error} type={resource.errorKind} onRetry={resource.reload} /> : null}
        {!resource.isLoading && !resource.error && !entry ? (
          <FFEmptyState title="Record not found" message="This vaccination record is no longer available."
            actionLabel="Back to vaccinations" onAction={() => navigate(`/medical/${memberId}/vaccinations`)} />
        ) : null}
        {entry ? (
          <>
            <FFDetailRows rows={[
              { label: 'Vaccine', value: entry.vaccineName },
              { label: 'Status', value: <FFBadge variant={statusVariant(entry.status)}>{STATUS_LABEL[entry.status] ?? entry.status}</FFBadge> },
              { label: 'Given on', value: fmtDate(entry.givenDate) },
              { label: 'Due on', value: fmtDate(entry.dueDate) },
            ]} />
            {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
            {entry.status === 'Due' || entry.status === 'Overdue' ? (
              <FFButton className="w-full" icon={<CheckCircle2 className="h-4 w-4" />} isLoading={busy} onClick={() => void markGiven()}>
                Mark as given today
              </FFButton>
            ) : null}
          </>
        ) : null}
      </main>
    </div>
  );
};

export const VaccinationAddScreen: React.FC = () => {
  const { memberId } = useParams<{ memberId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const [status, setStatus] = useState<'Given' | 'Due'>('Given');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const back = `/medical/${memberId}/vaccinations`;

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!familyId || !memberId) return;
    const fields = new FormData(event.currentTarget);
    const vaccineName = String(fields.get('name') ?? '').trim();
    const date = String(fields.get('date') ?? '');
    if (!vaccineName) { setError('Enter the vaccine name.'); return; }
    if (status === 'Given' && !date) { setError('Enter the date it was given.'); return; }
    setIsSaving(true);
    setError('');
    try {
      await MedicalRepository.addVaccination(familyId, memberId, {
        vaccineName,
        status,
        givenDate: status === 'Given' ? date : undefined,
        dueDate: status === 'Due' && date ? date : undefined,
      });
      navigate(back, { replace: true });
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.map(item => item.message).join(' ') || response?.message || 'The vaccination could not be saved. Please try again.');
      setIsSaving(false);
    }
  };

  return (
    <div className="page-enter">
      <FFPageHeader title="Add vaccination" />
      <main>
        <form aria-label="Add vaccination" onSubmit={save} noValidate className="space-y-3">
          <fieldset disabled={isSaving}>
            <FFFormCard>
              <label className={labelClass}>
                Vaccine name
                <input name="name" maxLength={200} autoFocus className={stackedFieldClass} placeholder="e.g. MMR second dose" />
              </label>
              <FFPillGrid columns={2}>
                <FFPill selected={status === 'Given'} onClick={() => setStatus('Given')}>Already given</FFPill>
                <FFPill selected={status === 'Due'} onClick={() => setStatus('Due')}>Due later</FFPill>
              </FFPillGrid>
              <label className={labelClass}>
                {status === 'Given' ? 'Date given' : 'Due date (optional)'}
                <input name="date" type="date" max={status === 'Given' ? toLocalIsoDate() : undefined} className={stackedFieldClass} />
              </label>
            </FFFormCard>
          </fieldset>
          {error ? <p role="alert" className="font-body text-sm text-alert-text">{error}</p> : null}
          <div className="grid grid-cols-2 gap-2">
            <FFButton type="button" variant="outline" disabled={isSaving} onClick={() => navigate(back, { replace: true })}>Cancel</FFButton>
            <FFButton type="submit" isLoading={isSaving}>Save</FFButton>
          </div>
        </form>
      </main>
    </div>
  );
};
