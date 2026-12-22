import React, { useState, type FormEvent } from 'react';
import { isAxiosError } from 'axios';
import type { ApiResponse } from '../../../core/network/apiTypes';
import FFButton from '../../../shared/components/FFButton';
import { useParams } from 'react-router-dom';
import { Syringe, Plus } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { MedicalRepository, VaccinationEntry } from '../repositories/MedicalRepository';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFErrorState from '../../../shared/components/FFErrorState';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { toLocalIsoDate } from '../../../core/utils/format';

const STATUS_ORDER = { Overdue: 0, Due: 1, Given: 2, NotApplicable: 3 };

/** Words for the API's fixed VaccinationStatus values (AddVaccinationRequestValidator). */
const STATUS_LABEL: Record<string, string> = { Given: 'Given', Due: 'Due', Overdue: 'Overdue', NotApplicable: 'Not needed' };

const STATUS_STYLE: Record<string, { border: string; badge: string }> = {
  Given:         { border: 'border-success/20',  badge: 'bg-success/10 text-success' },
  Due:           { border: 'border-accent/20',   badge: 'bg-accent/10 text-accent' },
  Overdue:       { border: 'border-alert/20',    badge: 'bg-alert/10 text-alert' },
  NotApplicable: { border: 'border-black/5',     badge: 'bg-black/5 text-gray-400' },
};

const VaccinationTrackerScreen: React.FC = () => {
  const { memberId } = useParams<{ memberId: string }>();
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
  const isLoading = resource.isLoading;
  const loadError = familyId && memberId ? resource.error : 'Member details are not available.';
  const [markingId, setMarkingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);

  const markAsGiven = async (vaccinationId: string) => {
    if (!familyId || !memberId) return;
    setMarkingId(vaccinationId);
    setActionError(null);
    try {
      const today = toLocalIsoDate();
      const updated = await MedicalRepository.updateVaccinationStatus(
        familyId, memberId, vaccinationId, { status: 'Given', givenDate: today },
      );
      resource.setData(vaccinations.map(v => v.vaccinationId === vaccinationId ? updated : v));
    } catch {
      setActionError('The vaccination could not be updated. Please try again.');
    } finally {
      setMarkingId(null);
    }
  };

  return (
    <div>
      <FFPageHeader
        title="Vaccination Tracker"
        subtitle={isLoading ? '' : `${vaccinations.length} vaccines recorded`}
        showBack
      />

      <div className="space-y-3">
        {actionError && <p role="alert" className="font-body text-sm text-alert">{actionError}</p>}
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => <FFShimmer key={i} className="h-16 rounded-ff" />)}
          </div>
        ) : loadError ? (
          <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId && memberId ? resource.reload : undefined} />
        ) : (
          <>
            {vaccinations.map(v => {
              const style = STATUS_STYLE[v.status] ?? STATUS_STYLE.NotApplicable;
              return (
                <div
                  key={v.vaccinationId}
                  className={`bg-white border ${style.border} rounded-ff p-4 shadow-card`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 flex-1">
                      <Syringe className="w-4 h-4 flex-shrink-0 text-gray-400" />
                      <div>
                        <p className="font-body text-sm font-semibold text-primary">{v.vaccineName}</p>
                        <p className="font-body text-xs text-gray-500 mt-0.5">
                          {v.status === 'Given' && v.givenDate
                            ? `Given: ${new Date(v.givenDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                            : v.dueDate
                            ? `Due: ${new Date(v.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
                            : STATUS_LABEL[v.status] ?? v.status}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`font-body text-xs font-medium px-2 py-0.5 rounded-full ${style.badge}`}>
                        {STATUS_LABEL[v.status] ?? v.status}
                      </span>
                      {(v.status === 'Due' || v.status === 'Overdue') && (
                        <button
                          onClick={() => markAsGiven(v.vaccinationId)}
                          disabled={markingId === v.vaccinationId}
                          className="font-body text-xs font-semibold px-3 py-1.5 bg-primary text-white rounded-xl disabled:opacity-50"
                        >
                          {markingId === v.vaccinationId ? '…' : 'Mark Given'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {/* FF-145: this control did nothing; it now opens a small form (POST …/vaccinations). */}
            {isAdding && familyId && memberId ? (
              <AddVaccinationForm
                familyId={familyId}
                memberId={memberId}
                onCancel={() => setIsAdding(false)}
                onSaved={(entry) => {
                  setIsAdding(false);
                  resource.setData([...vaccinations, entry].sort((a, b) => (STATUS_ORDER[a.status] ?? 9) - (STATUS_ORDER[b.status] ?? 9)));
                }}
              />
            ) : (
              <button
                type="button"
                className="flex min-h-12 w-full items-center gap-2 rounded-ff border-2 border-dashed border-black/10 px-3 font-body text-primary/70 transition-colors hover:border-primary hover:text-primary"
                onClick={() => setIsAdding(true)}
              >
                <Plus className="w-4 h-4" />
                <span className="text-sm font-medium">Add Vaccination Record</span>
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
};

const fieldClass = 'mt-1 w-full rounded-xl border border-primary/20 bg-white px-3 font-body text-sm text-primary';

function AddVaccinationForm({ familyId, memberId, onSaved, onCancel }: {
  familyId: string;
  memberId: string;
  onSaved: (entry: VaccinationEntry) => void;
  onCancel: () => void;
}) {
  const [status, setStatus] = useState<'Given' | 'Due'>('Given');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const vaccineName = String(fields.get('name') ?? '').trim();
    const date = String(fields.get('date') ?? '');
    if (!vaccineName) { setError('Enter the vaccine name.'); return; }
    if (status === 'Given' && !date) { setError('Enter the date it was given.'); return; }
    setIsSaving(true);
    setError('');
    try {
      const saved = await MedicalRepository.addVaccination(familyId, memberId, {
        vaccineName,
        status,
        givenDate: status === 'Given' ? date : undefined,
        dueDate: status === 'Due' && date ? date : undefined,
      });
      onSaved(saved);
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.map(item => item.message).join(' ') || response?.message || 'The vaccination could not be saved. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form aria-label="Add vaccination" onSubmit={save} noValidate className="space-y-3 rounded-ff border border-black/5 bg-white p-4 shadow-card">
      <fieldset disabled={isSaving} className="space-y-3">
        <label className="block font-body text-[13px] font-semibold text-primary">
          Vaccine name
          <input name="name" maxLength={200} autoFocus className={fieldClass} placeholder="e.g. MMR second dose" />
        </label>
        <div role="radiogroup" aria-label="Status" className="grid grid-cols-2 gap-2">
          {(['Given', 'Due'] as const).map(option => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={status === option}
              onClick={() => setStatus(option)}
              className={`min-h-11 rounded-xl border font-body text-sm font-semibold ${status === option ? 'border-primary bg-primary text-white' : 'border-black/10 bg-white text-primary'}`}
            >
              {option === 'Given' ? 'Already given' : 'Due later'}
            </button>
          ))}
        </div>
        <label className="block font-body text-[13px] font-semibold text-primary">
          {status === 'Given' ? 'Date given' : 'Due date (optional)'}
          <input name="date" type="date" max={status === 'Given' ? toLocalIsoDate() : undefined} className={fieldClass} />
        </label>
      </fieldset>
      {error ? <p role="alert" className="font-body text-sm text-alert">{error}</p> : null}
      <div className="grid grid-cols-2 gap-2">
        <FFButton type="button" variant="outline" disabled={isSaving} onClick={onCancel}>Cancel</FFButton>
        <FFButton type="submit" isLoading={isSaving}>Save</FFButton>
      </div>
    </form>
  );
}

export default VaccinationTrackerScreen;
