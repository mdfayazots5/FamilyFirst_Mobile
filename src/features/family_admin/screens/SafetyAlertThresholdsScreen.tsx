import React, { useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import FFButton from '../../../shared/components/FFButton';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormCard, FFFormMessage, FFFormSection, inlineFieldClass } from '../../../shared/components/FFFormParts';
import { FamilyAdminL2Repository, type AlertThresholds } from '../repositories/FamilyAdminL2Repository';

interface FieldConfig {
  key: keyof AlertThresholds;
  label: string;
  description: string;
  unit: '₹' | 'days' | 'min';
  min: number;
  max: number;
  step: number;
}

const groups: { title: string; fields: FieldConfig[] }[] = [
  {
    title: 'Finance',
    fields: [
      { key: 'financeLargeTransactionThreshold', label: 'Large transaction alert', description: 'Flag transactions above this amount for the family admin.', unit: '₹', min: 1000, max: 50000, step: 500 },
    ],
  },
  {
    title: 'Document expiry reminders',
    fields: [
      { key: 'documentExpiryLeadDaysDefault', label: 'General documents', description: 'Default reminder lead time.', unit: 'days', min: 7, max: 90, step: 1 },
      { key: 'documentExpiryLeadDaysIdentity', label: 'Identity documents', description: 'For passports, licences, and other ID documents.', unit: 'days', min: 14, max: 120, step: 1 },
      { key: 'documentExpiryLeadDaysMedical', label: 'Medical documents', description: 'For medical records with an expiry date.', unit: 'days', min: 7, max: 90, step: 1 },
      { key: 'documentExpiryLeadDaysInsurance', label: 'Insurance policies', description: 'For insurance renewals and policy expiry dates.', unit: 'days', min: 14, max: 120, step: 1 },
    ],
  },
  {
    title: 'Safety',
    fields: [
      { key: 'lateArrivalToleranceMinutes', label: 'Late arrival tolerance', description: 'Time after scheduled arrival before an alert is sent.', unit: 'min', min: 0, max: 30, step: 5 },
      { key: 'locationStaleThresholdMinutes', label: 'Location update timeout', description: 'Time without a location update before the map pin is marked stale.', unit: 'min', min: 15, max: 120, step: 15 },
    ],
  },
];

const fields = groups.flatMap(group => group.fields);
function formatValue(field: FieldConfig, value: number): string {
  if (field.unit === '₹') return `₹${value.toLocaleString('en-IN')}`;
  return `${value} ${field.unit === 'days' && value === 1 ? 'day' : field.unit}`;
}

function validateValue(field: FieldConfig, text: string): string | null {
  const value = Number(text);
  if (!text.trim() || !Number.isFinite(value) || value < field.min || value > field.max) {
    return `Enter a value from ${formatValue(field, field.min)} to ${formatValue(field, field.max)}.`;
  }
  return (value - field.min) % field.step === 0
    ? null
    : `Use increments of ${formatValue(field, field.step)} from ${formatValue(field, field.min)}.`;
}

const SafetyAlertThresholdsScreen: React.FC = () => {
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource<AlertThresholds>(
    familyId ? () => FamilyAdminL2Repository.getAlertThresholds(familyId) : null,
    [familyId],
    'Alert thresholds could not be loaded.',
  );
  const thresholds = resource.data;
  const loadError = familyId ? resource.error : 'Family details are not available.';
  const [draft, setDraft] = useState<Partial<Record<keyof AlertThresholds, string>>>({});
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const isSaving = saveStatus === 'saving';

  const pending = fields.flatMap(field => {
    const text = draft[field.key];
    return text === undefined ? [] : [{ key: field.key, value: Number(text), error: validateValue(field, text) }];
  });
  const hasErrors = pending.some(change => change.error !== null);
  const canSave = pending.length > 0 && !hasErrors && !isSaving;

  const updateField = (key: keyof AlertThresholds, text: string) => {
    setSaveStatus('idle');
    setDraft(previous => ({
      ...previous,
      [key]: text.trim() && Number(text) === thresholds?.[key] ? undefined : text,
    }));
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!familyId || !canSave) return;

    setSaveStatus('saving');
    try {
      const changes = Object.fromEntries(pending.map(({ key, value }) => [key, value]));
      const updated = await FamilyAdminL2Repository.updateAlertThresholds(familyId, changes);
      resource.setData(updated);
      setDraft({});
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  };

  const statusMessage = isSaving
    ? 'Saving thresholds…'
    : saveStatus === 'saved'
      ? 'Alert thresholds saved.'
      : pending.length
        ? `${pending.length} unsaved ${pending.length === 1 ? 'change' : 'changes'}`
        : 'No unsaved changes';

  // Layout (FF-170): one compact card, label + hint on the left, number + unit on the right, Save inline below.
  return (
    <div className="space-y-3">
      <FFPageHeader title="Alert Thresholds" showBack />

      {resource.isLoading ? (
        <FFShimmer className="h-48 rounded-ff" aria-label="Loading thresholds" />
      ) : loadError ? (
        <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
      ) : thresholds ? (
        <form className="space-y-3" noValidate onSubmit={handleSave}>
          <fieldset disabled={isSaving} className="min-w-0">
            <legend className="sr-only">Alert threshold settings</legend>
            <FFFormCard>
              {groups.map(({ title, fields: groupFields }) => (
                <FFFormSection key={title} title={title}>
                  {groupFields.map(field => {
                    const savedValue = thresholds[field.key];
                    const text = draft[field.key];
                    const error = text !== undefined ? validateValue(field, text) : null;
                    const descriptionId = `${field.key}-description`;
                    const errorId = `${field.key}-error`;
                    return (
                      <div key={field.key} className={text !== undefined ? 'rounded-xl bg-accent/[0.07]' : ''}>
                        <div className="flex min-h-11 items-center justify-between gap-3 py-1">
                          <div className="min-w-0">
                            <label htmlFor={field.key} className="block font-body text-[13px] font-semibold leading-tight text-primary">{field.label}</label>
                            <p id={descriptionId} className="font-body text-xs leading-tight text-slate-600">{field.description}</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            <input
                              id={field.key}
                              type="number"
                              inputMode="numeric"
                              min={field.min}
                              max={field.max}
                              step={field.step}
                              value={text ?? savedValue}
                              aria-describedby={error ? `${descriptionId} ${errorId}` : descriptionId}
                              aria-invalid={error ? true : undefined}
                              onChange={event => updateField(field.key, event.target.value)}
                              className={`${inlineFieldClass} w-20 font-semibold tabular-nums ${error ? 'border-alert!' : ''}`}
                            />
                            <span aria-hidden="true" className="w-7 font-body text-xs text-slate-600">{field.unit}</span>
                          </div>
                        </div>
                        {error ? <p id={errorId} className="pb-1 font-body text-xs font-semibold text-alert">{error}</p> : null}
                      </div>
                    );
                  })}
                </FFFormSection>
              ))}
            </FFFormCard>
          </fieldset>

          {saveStatus === 'error' ? (
            <FFFormMessage ok={false}>Thresholds could not be saved. Your edits are still here. Try again.</FFFormMessage>
          ) : hasErrors ? (
            <FFFormMessage ok={false}>Correct the highlighted values before saving.</FFFormMessage>
          ) : saveStatus === 'saved' ? (
            <FFFormMessage ok>Alert thresholds saved.</FFFormMessage>
          ) : pending.length ? (
            <p role="status" className="font-body text-sm text-slate-700">{statusMessage}</p>
          ) : null}
          <FFButton type="submit" className="w-full" icon={<Save size={16} aria-hidden="true" />} disabled={!canSave} isLoading={isSaving}>
            Save Thresholds
          </FFButton>
        </form>
      ) : null}
    </div>
  );
};

export default SafetyAlertThresholdsScreen;
