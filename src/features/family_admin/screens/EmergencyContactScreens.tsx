import React, { useState } from 'react';
import { Pencil, Phone, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { classifyApiError } from '../../../core/network/apiError';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormCard, FFFormMessage, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import { FamilyAdminL2Repository, type EmergencyAccessRules, type EmergencyContact } from '../repositories/FamilyAdminL2Repository';

/**
 * Emergency contacts (FF-171): a list of rows (name, "phone · relationship") with a floating + (max 3), a Details page
 * with Edit and Remove, and separate Add / Edit pages. Routes: /family-admin/emergency-contacts, …/new, …/:index,
 * …/:index/edit. The API stores the whole contact list with the emergency rules, so each change sends the full list.
 */
const MAX_CONTACTS = 3;
const list = '/family-admin/emergency-contacts';

function useContacts() {
  const { index } = useParams();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource<EmergencyAccessRules>(
    familyId ? () => FamilyAdminL2Repository.getEmergencyConfig(familyId) : null,
    [familyId],
    'Emergency contacts could not be loaded.',
  );
  const contacts = resource.data?.emergencyContacts ?? [];
  const position = index === undefined ? -1 : Number(index);
  const contact = Number.isInteger(position) ? contacts[position] : undefined;
  const save = (next: EmergencyContact[]) => FamilyAdminL2Repository.updateEmergencyConfig(familyId ?? '', { emergencyContacts: next });
  return { familyId, resource, contacts, contact, position, save };
}

const trimmed = (items: EmergencyContact[]) => items.map((item) => ({
  name: item.name.trim(), phoneNumber: item.phoneNumber.trim(), relationship: (item.relationship ?? '').trim(),
}));

export const EmergencyContactsScreen: React.FC = () => {
  const navigate = useNavigate();
  const { familyId, resource, contacts } = useContacts();
  const canAdd = contacts.length < MAX_CONTACTS;
  return (
    <div className="page-enter pb-20">
      <FFPageHeader title="Emergency contacts" subtitle={`${contacts.length} of ${MAX_CONTACTS} added · receive SOS alerts`} />
      <main className="space-y-3">
        {resource.isLoading ? <FFShimmer className="h-32 rounded-ff" /> : null}
        {!resource.isLoading && resource.error ? (
          <FFErrorState message={resource.error} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
        ) : null}
        {!resource.isLoading && !resource.error && contacts.length === 0 ? (
          <FFEmptyState title="No emergency contacts yet" message="Add someone who should receive SOS alerts."
            actionLabel="Add contact" onAction={() => navigate(`${list}/new`)} />
        ) : null}
        {!resource.isLoading && !resource.error && contacts.length > 0 ? (
          <FFListCard>
            {contacts.map((contact, index) => (
              <FFListRow
                key={`${contact.phoneNumber}-${index}`}
                leading={<span className="flex size-9 items-center justify-center rounded-xl bg-alert/10 text-alert-text"><Phone className="h-4 w-4" /></span>}
                title={contact.name}
                subtitle={[contact.phoneNumber, contact.relationship].filter(Boolean).join(' · ')}
                onClick={() => navigate(`${list}/${index}`)}
              />
            ))}
          </FFListCard>
        ) : null}
        {!resource.isLoading && !resource.error && !canAdd ? (
          <p className="font-body text-xs text-label-2">You can add up to {MAX_CONTACTS} contacts. Remove one to add another.</p>
        ) : null}
      </main>
      {!resource.isLoading && !resource.error && canAdd ? <FFFab label="Add emergency contact" onClick={() => navigate(`${list}/new`)} /> : null}
    </div>
  );
};

export const EmergencyContactDetailScreen: React.FC = () => {
  const navigate = useNavigate();
  const { resource, contacts, contact, position, save } = useContacts();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    setRemoving(true);
    setError('');
    try {
      await save(trimmed(contacts.filter((_, index) => index !== position)));
      navigate(list, { replace: true });
    } catch (caught) {
      setError(classifyApiError(caught, 'The contact could not be removed. Please try again.').message);
      setRemoving(false);
    }
  };

  return (
    <div className="page-enter">
      <FFPageHeader title="Contact details" />
      <main className="space-y-3">
        {resource.isLoading ? <FFShimmer className="h-32 rounded-ff" /> : null}
        {!resource.isLoading && resource.error ? <FFErrorState message={resource.error} type={resource.errorKind} onRetry={resource.reload} /> : null}
        {!resource.isLoading && !resource.error && !contact ? (
          <FFEmptyState title="Contact not found" message="This contact is no longer in the list." actionLabel="Back to contacts" onAction={() => navigate(list)} />
        ) : null}
        {contact ? (
          <>
            <FFDetailRows rows={[
              { label: 'Name', value: contact.name },
              { label: 'Phone', value: contact.phoneNumber },
              { label: 'Relationship', value: contact.relationship },
            ]} />
            {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
            {confirmRemove ? (
              <FFCard className="space-y-2 border border-alert/20 bg-alert/5 p-3">
                <p className="font-body text-sm text-label">Remove {contact.name} from emergency contacts?</p>
                <div className="grid grid-cols-2 gap-2">
                  <FFButton variant="outline" disabled={removing} onClick={() => setConfirmRemove(false)}>Keep</FFButton>
                  <FFButton variant="alert" isLoading={removing} onClick={() => void remove()}>Remove</FFButton>
                </div>
              </FFCard>
            ) : (
              <div className="space-y-2">
                <FFButton className="w-full" icon={<Pencil className="h-4 w-4" />} onClick={() => navigate(`${list}/${position}/edit`)}>Edit contact</FFButton>
                <FFButton className="w-full text-alert-text" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => { setError(''); setConfirmRemove(true); }}>Remove contact</FFButton>
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
};

const ContactForm: React.FC<{ contacts: EmergencyContact[]; position: number; save: (next: EmergencyContact[]) => Promise<unknown> }> = ({ contacts, position, save }) => {
  const navigate = useNavigate();
  const existing = position >= 0 ? contacts[position] : undefined;
  const [draft, setDraft] = useState<EmergencyContact>({ name: existing?.name ?? '', phoneNumber: existing?.phoneNumber ?? '', relationship: existing?.relationship ?? '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const back = existing ? `${list}/${position}` : list;
  const set = (field: keyof EmergencyContact) => (event: React.ChangeEvent<HTMLInputElement>) => {
    setDraft((current) => ({ ...current, [field]: event.target.value }));
    setError('');
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim() || !draft.phoneNumber.trim()) { setError('Enter a name and a phone number.'); return; }
    setSaving(true);
    setError('');
    try {
      const next = existing ? contacts.map((item, index) => (index === position ? draft : item)) : [...contacts, draft];
      await save(trimmed(next));
      navigate(back, { replace: true });
    } catch (caught) {
      setError(classifyApiError(caught, 'The contact could not be saved. Please try again.').message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate aria-label={existing ? 'Edit contact' : 'Add contact'} className="space-y-3">
      <fieldset disabled={saving}>
        <FFFormCard>
          <label className={labelClass}>Full name
            <input className={stackedFieldClass} value={draft.name} onChange={set('name')} autoFocus />
          </label>
          <label className={labelClass}>Phone number
            <input type="tel" inputMode="tel" className={stackedFieldClass} value={draft.phoneNumber} onChange={set('phoneNumber')} />
          </label>
          <label className={labelClass}>Relationship <span className="font-normal text-label-2">(optional)</span>
            <input className={stackedFieldClass} value={draft.relationship ?? ''} onChange={set('relationship')} />
          </label>
        </FFFormCard>
      </fieldset>
      {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
      <div className="grid grid-cols-2 gap-2">
        <FFButton type="button" variant="outline" disabled={saving} onClick={() => navigate(back, { replace: true })}>Cancel</FFButton>
        <FFButton type="submit" isLoading={saving}>{existing ? 'Save contact' : 'Add contact'}</FFButton>
      </div>
    </form>
  );
};

export const EmergencyContactAddScreen: React.FC = () => {
  const navigate = useNavigate();
  const { resource, contacts, save } = useContacts();
  return (
    <div className="page-enter">
      <FFPageHeader title="Add contact" />
      <main>
        {resource.isLoading ? <FFShimmer className="h-32 rounded-ff" /> : null}
        {!resource.isLoading && resource.error ? <FFErrorState message={resource.error} type={resource.errorKind} onRetry={resource.reload} /> : null}
        {!resource.isLoading && !resource.error && contacts.length >= MAX_CONTACTS ? (
          <FFEmptyState title="Contact list is full" message={`You can add up to ${MAX_CONTACTS} contacts. Remove one first.`} actionLabel="Back to contacts" onAction={() => navigate(list)} />
        ) : null}
        {!resource.isLoading && !resource.error && contacts.length < MAX_CONTACTS ? <ContactForm contacts={contacts} position={-1} save={save} /> : null}
      </main>
    </div>
  );
};

export const EmergencyContactEditScreen: React.FC = () => {
  const navigate = useNavigate();
  const { resource, contacts, contact, position, save } = useContacts();
  return (
    <div className="page-enter">
      <FFPageHeader title="Edit contact" />
      <main>
        {resource.isLoading ? <FFShimmer className="h-32 rounded-ff" /> : null}
        {!resource.isLoading && resource.error ? <FFErrorState message={resource.error} type={resource.errorKind} onRetry={resource.reload} /> : null}
        {!resource.isLoading && !resource.error && !contact ? (
          <FFEmptyState title="Contact not found" message="This contact is no longer in the list." actionLabel="Back to contacts" onAction={() => navigate(list)} />
        ) : null}
        {contact ? <ContactForm contacts={contacts} position={position} save={save} /> : null}
      </main>
    </div>
  );
};
