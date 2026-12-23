import React, { useState } from 'react';
import { KeyRound, Link2, LockKeyhole, Phone, Save } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import FFButton from '../../../shared/components/FFButton';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFLinkList from '../../../shared/components/FFLinkList';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormCard, FFFormMessage, FFFormSection } from '../../../shared/components/FFFormParts';
import {
  EMERGENCY_ACCESS_MODE_OPTIONS,
  EMERGENCY_LINK_EXPIRY_OPTIONS,
  FamilyAdminL2Repository,
  type EmergencyAccessRules,
} from '../repositories/FamilyAdminL2Repository';

const modeIcons = { LoginRequired: LockKeyhole, PinOnly: KeyRound, NoLogin: Link2 };
const formatExpiry = (hours: number) => hours % 24 === 0
  ? `${hours / 24} ${hours === 24 ? 'day' : 'days'}`
  : `${hours} ${hours === 1 ? 'hour' : 'hours'}`;

// Layout (FF-170 / FF-171): who can open the link + link expiry in one card, Save inline below; the emergency
// contacts are a separate list (/family-admin/emergency-contacts) with their own add, details and edit pages.
const EmergencyAccessRulesScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource<EmergencyAccessRules>(
    familyId ? () => FamilyAdminL2Repository.getEmergencyConfig(familyId) : null,
    [familyId],
    'Emergency access rules could not be loaded.',
  );
  const rules = resource.data;
  const loadError = familyId ? resource.error : 'Family details are not available.';
  const [draft, setDraft] = useState<Partial<EmergencyAccessRules>>({});
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const isSaving = saveStatus === 'saving';

  const mode = draft.accessMode ?? rules?.accessMode;
  const expiry = draft.emergencyLinkExpiryHours ?? rules?.emergencyLinkExpiryHours;
  const isDirty = !!rules && (mode !== rules.accessMode || expiry !== rules.emergencyLinkExpiryHours);
  const canSave = isDirty && !isSaving;

  const edit = <K extends keyof EmergencyAccessRules,>(key: K, value: EmergencyAccessRules[K]) => {
    setDraft(previous => ({ ...previous, [key]: value }));
    setSaveStatus('idle');
  };

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!familyId || !rules || !canSave) return;
    setSaveStatus('saving');
    try {
      const updated = await FamilyAdminL2Repository.updateEmergencyConfig(familyId, {
        ...(mode !== rules.accessMode ? { accessMode: mode } : {}),
        ...(expiry !== rules.emergencyLinkExpiryHours ? { emergencyLinkExpiryHours: expiry } : {}),
      });
      resource.setData(updated);
      setDraft({});
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  };

  return (
    <div className="space-y-3">
      <FFPageHeader title="Emergency Access" />

      {resource.isLoading ? (
        <FFShimmer className="h-48 rounded-ff" aria-label="Loading emergency access rules" />
      ) : loadError ? (
        <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
      ) : rules ? (
        <>
          <form className="space-y-3" onSubmit={handleSave}>
            <fieldset disabled={isSaving} className="min-w-0">
              <legend className="sr-only">Emergency access settings</legend>
              <FFFormCard>
                <FFFormSection title="Who can open the link">
                  <div role="radiogroup" aria-label="Who can open the link" className="space-y-1.5">
                    {EMERGENCY_ACCESS_MODE_OPTIONS.map(option => {
                      const Icon = modeIcons[option.id];
                      const selected = mode === option.id;
                      return (
                        <label key={option.id} className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 transition-colors focus-within:ring-2 focus-within:ring-tint-text/25 ${selected ? 'border-tint-text/50 bg-tint-text/5' : 'border-separator'}`}>
                          <Icon size={16} className="shrink-0 text-label" aria-hidden="true" />
                          <span className="min-w-0 flex-1">
                            <span className="block font-body text-[13px] font-semibold leading-tight text-label">{option.label}</span>
                            <span className="block font-body text-xs leading-tight text-label-2">{option.desc}</span>
                          </span>
                          <input type="radio" name="emergency-access-mode" checked={selected} onChange={() => edit('accessMode', option.id)} className="size-4 shrink-0 accent-primary" />
                        </label>
                      );
                    })}
                  </div>
                  {mode === 'NoLogin' ? (
                    <p className="mt-1.5 font-body text-xs font-semibold text-alert-text">Anyone with the link can view emergency documents.</p>
                  ) : null}
                </FFFormSection>

                <FFFormSection title="Link expiry">
                  <div role="radiogroup" aria-label="Link expiry" className="grid grid-cols-5 gap-1.5">
                    {EMERGENCY_LINK_EXPIRY_OPTIONS.map(hours => (
                      <label key={hours} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-0.5 text-center font-body text-[13px] font-semibold leading-tight transition-colors focus-within:ring-2 focus-within:ring-tint-text/25 ${expiry === hours ? 'border-tint-text bg-tint text-white' : 'border-separator text-label'}`}>
                        <input type="radio" name="emergency-link-expiry" checked={expiry === hours} onChange={() => edit('emergencyLinkExpiryHours', hours)} className="sr-only" />
                        {formatExpiry(hours)}
                      </label>
                    ))}
                  </div>
                  {expiry !== undefined && !EMERGENCY_LINK_EXPIRY_OPTIONS.includes(expiry) ? (
                    <p className="mt-1 font-body text-xs text-label-2">Current expiry is {formatExpiry(expiry)}.</p>
                  ) : null}
                </FFFormSection>
              </FFFormCard>
            </fieldset>

            {saveStatus === 'error' ? (
              <FFFormMessage ok={false}>Emergency access rules could not be saved. Your edits are still here. Try saving again.</FFFormMessage>
            ) : saveStatus === 'saved' ? (
              <FFFormMessage ok>Emergency access rules saved.</FFFormMessage>
            ) : null}
            <FFButton type="submit" className="w-full" aria-label="Save Emergency Rules" icon={<Save size={16} aria-hidden="true" />} disabled={!canSave} isLoading={isSaving}>
              Save Emergency Rules
            </FFButton>
          </form>

          <FFLinkList items={[
            {
              label: 'Emergency contacts',
              description: `${rules.emergencyContacts.length} of 3 added · receive SOS alerts`,
              icon: <Phone />,
              onClick: () => navigate('/family-admin/emergency-contacts'),
            },
          ]} />
        </>
      ) : null}
    </div>
  );
};

export default EmergencyAccessRulesScreen;
