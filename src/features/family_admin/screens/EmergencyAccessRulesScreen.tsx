import React, { useState } from 'react';
import { KeyRound, Link2, LockKeyhole, Plus, Save } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import FFButton from '../../../shared/components/FFButton';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFieldGrid, FFFormCard, FFFormMessage, FFFormSection, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import {
  EMERGENCY_ACCESS_MODE_OPTIONS,
  EMERGENCY_LINK_EXPIRY_OPTIONS,
  FamilyAdminL2Repository,
  type EmergencyAccessRules,
  type EmergencyContact,
} from '../repositories/FamilyAdminL2Repository';

const modeIcons = { LoginRequired: LockKeyhole, PinOnly: KeyRound, NoLogin: Link2 };
const formatExpiry = (hours: number) => hours % 24 === 0
  ? `${hours / 24} ${hours === 24 ? 'day' : 'days'}`
  : `${hours} ${hours === 1 ? 'hour' : 'hours'}`;

const contactFields = [
  { key: 'name', label: 'Full name', type: 'text', required: true },
  { key: 'phoneNumber', label: 'Phone number', type: 'tel', required: true },
  { key: 'relationship', label: 'Relationship (optional)', type: 'text', required: false },
] as const;

// Layout (FF-170): one compact card — who can open the link, link expiry, contacts — and Save inline below.
const EmergencyAccessRulesScreen: React.FC = () => {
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
  const contacts = draft.emergencyContacts ?? rules?.emergencyContacts ?? [];
  const savedContacts = rules?.emergencyContacts ?? [];
  const contactsChanged = contacts.length !== savedContacts.length || contacts.some((contact, index) =>
    contactFields.some(({ key }) => contact[key] !== savedContacts[index]?.[key]),
  );
  const incompleteContact = contacts.some(contact => !contact.name.trim() || !contact.phoneNumber.trim());
  const isDirty = !!rules && (mode !== rules.accessMode || expiry !== rules.emergencyLinkExpiryHours || contactsChanged);
  const canSave = isDirty && !incompleteContact && !isSaving;

  const edit = <K extends keyof EmergencyAccessRules,>(key: K, value: EmergencyAccessRules[K]) => {
    setDraft(previous => ({ ...previous, [key]: value }));
    setSaveStatus('idle');
  };

  const addContact = () => {
    if (contacts.length < 3) edit('emergencyContacts', [...contacts, { name: '', phoneNumber: '', relationship: '' }]);
  };

  const updateContact = (index: number, field: keyof EmergencyContact, value: string) =>
    edit('emergencyContacts', contacts.map((contact, i) => i === index ? { ...contact, [field]: value } : contact));

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!familyId || !rules || !canSave) return;

    setSaveStatus('saving');
    try {
      const updated = await FamilyAdminL2Repository.updateEmergencyConfig(familyId, {
        ...(mode !== rules.accessMode ? { accessMode: mode } : {}),
        ...(expiry !== rules.emergencyLinkExpiryHours ? { emergencyLinkExpiryHours: expiry } : {}),
        ...(contactsChanged ? { emergencyContacts: contacts.map(contact => ({
          name: contact.name.trim(),
          phoneNumber: contact.phoneNumber.trim(),
          relationship: contact.relationship.trim(),
        })) } : {}),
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
      <FFPageHeader title="Emergency Access" showBack />

      {resource.isLoading ? (
        <FFShimmer className="h-48 rounded-ff" aria-label="Loading emergency access rules" />
      ) : loadError ? (
        <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
      ) : rules ? (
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
                      <label key={option.id} className={`flex min-h-11 cursor-pointer items-center gap-2.5 rounded-xl border p-2.5 transition-colors focus-within:ring-2 focus-within:ring-primary/25 ${selected ? 'border-primary/50 bg-primary/5' : 'border-black/10'}`}>
                        <Icon size={16} className="shrink-0 text-primary" aria-hidden="true" />
                        <span className="min-w-0 flex-1">
                          <span className="block font-body text-[13px] font-semibold leading-tight text-primary">{option.label}</span>
                          <span className="block font-body text-xs leading-tight text-slate-600">{option.desc}</span>
                        </span>
                        <input type="radio" name="emergency-access-mode" checked={selected} onChange={() => edit('accessMode', option.id)} className="size-4 shrink-0 accent-primary" />
                      </label>
                    );
                  })}
                </div>
                {mode === 'NoLogin' ? (
                  <p className="mt-1.5 font-body text-xs font-semibold text-alert">Anyone with the link can view emergency documents.</p>
                ) : null}
              </FFFormSection>

              <FFFormSection title="Link expiry">
                <div role="radiogroup" aria-label="Link expiry" className="grid grid-cols-5 gap-1.5">
                  {EMERGENCY_LINK_EXPIRY_OPTIONS.map(hours => (
                    <label key={hours} className={`flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-0.5 text-center font-body text-[13px] font-semibold leading-tight transition-colors focus-within:ring-2 focus-within:ring-primary/25 ${expiry === hours ? 'border-primary bg-primary text-white' : 'border-black/10 text-primary'}`}>
                      <input type="radio" name="emergency-link-expiry" checked={expiry === hours} onChange={() => edit('emergencyLinkExpiryHours', hours)} className="sr-only" />
                      {formatExpiry(hours)}
                    </label>
                  ))}
                </div>
                {expiry !== undefined && !EMERGENCY_LINK_EXPIRY_OPTIONS.includes(expiry) ? (
                  <p className="mt-1 font-body text-xs text-slate-600">Current expiry is {formatExpiry(expiry)}.</p>
                ) : null}
              </FFFormSection>

              <FFFormSection title="Emergency contacts" hint={`· receive SOS alerts · ${contacts.length}/3`}>
                {contacts.length ? (
                  <div className="space-y-3">
                    {contacts.map((contact, index) => (
                      <div key={index} role="group" aria-label={`Contact ${index + 1}`} className="space-y-1.5 rounded-xl border border-black/10 p-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-body text-[13px] font-semibold text-primary">Contact {index + 1}</p>
                          <button
                            type="button"
                            onClick={() => edit('emergencyContacts', contacts.filter((_, i) => i !== index))}
                            aria-label={`Remove contact ${index + 1}`}
                            className="min-h-11 rounded-xl px-2 font-body text-xs font-semibold text-alert"
                          >
                            Remove
                          </button>
                        </div>
                        <FFFieldGrid>
                          {contactFields.slice(0, 2).map(field => (
                            <label key={field.key} className={`${labelClass} min-w-0`}>{field.label}
                              <input type={field.type} value={contact[field.key]} required={field.required}
                                onChange={event => updateContact(index, field.key, event.target.value)}
                                className={`${stackedFieldClass} min-w-0`} />
                            </label>
                          ))}
                        </FFFieldGrid>
                        <label className={labelClass}>{contactFields[2].label}
                          <input type="text" value={contact.relationship}
                            onChange={event => updateContact(index, 'relationship', event.target.value)}
                            className={stackedFieldClass} />
                        </label>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="font-body text-xs text-slate-600">No emergency contacts yet.</p>
                )}
                <FFButton type="button" size="sm" variant="outline" className="mt-2 min-h-11! w-full" icon={<Plus size={16} aria-hidden="true" />} onClick={addContact} disabled={contacts.length >= 3}>
                  Add contact
                </FFButton>
              </FFFormSection>
            </FFFormCard>
          </fieldset>

          {saveStatus === 'error' ? (
            <FFFormMessage ok={false}>Emergency access rules could not be saved. Your edits are still here. Try saving again.</FFFormMessage>
          ) : saveStatus === 'saved' ? (
            <FFFormMessage ok>Emergency access rules saved.</FFFormMessage>
          ) : incompleteContact ? (
            <FFFormMessage ok={false}>Enter a name and phone number for each contact.</FFFormMessage>
          ) : null}
          <FFButton type="submit" className="w-full" aria-label="Save Emergency Rules" icon={<Save size={16} aria-hidden="true" />} disabled={!canSave} isLoading={isSaving}>
            Save Emergency Rules
          </FFButton>
        </form>
      ) : null}
    </div>
  );
};

export default EmergencyAccessRulesScreen;
