import React, { useEffect, useReducer, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Plus, Trash2, CheckCircle } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { FamilyRepository, familyMemberIdOf, type FamilyMember } from '../../family/repositories/FamilyRepository';
import {
  MedicalRepository,
  AllergyEntry,
} from '../repositories/MedicalRepository';
import FFButton from '../../../shared/components/FFButton';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFieldGrid, FFFormCard, FFFormSection, FFSwitchField, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFShimmer from '../../../shared/components/FFShimmer';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { INDIA_COUNTRY_CODE, INDIAN_MOBILE_ERROR, INDIAN_MOBILE_LENGTH, isValidIndianMobile, toIndianE164, toIndianMobileDigits } from '../../../core/utils/indianPhone';

const fieldClass = 'w-full rounded-xl border border-tint-text/20 bg-surface px-3 font-body text-sm text-label';

type LoadState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'ready'; members: FamilyMember[] };

const EditHealthProfileScreen: React.FC<{ createMode?: boolean }> = ({ createMode = false }) => {
  const navigate = useNavigate();
  const { memberId: routeMemberId } = useParams<{ memberId: string }>();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const [loadState, setLoadState] = useReducer(
    (_previous: LoadState, next: LoadState) => next,
    { status: 'loading' },
  );
  const [selectedId, setSelectedId] = useState('');
  const memberId = createMode ? selectedId : routeMemberId;
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const [bloodGroup, setBloodGroup] = useState('');
  const [allergies, setAllergies] = useState<AllergyEntry[]>([]);
  const [newAllergyText, setNewAllergyText] = useState('');
  const [newAllergyCategory, setNewAllergyCategory] = useState('Food');
  // Choices come from the live BloodGroup, AllergyCategory and ChronicCondition lookups (FF-086).
  const bloodGroups = useApiResource(MedicalRepository.getBloodGroups, [], 'Could not load blood groups.').data ?? [];
  const allergyCategories = useApiResource(MedicalRepository.getAllergyCategories, [], 'Could not load allergy types.').data ?? [];
  const conditionOptions = useApiResource(MedicalRepository.getChronicConditions, [], 'Could not load conditions.').data ?? [];
  const [chronicConditions, setChronicConditions] = useState<string[]>([]);
  const [doctorName, setDoctorName] = useState('');
  const [doctorPhone, setDoctorPhone] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactRelationship, setContactRelationship] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const [organDonor, setOrganDonor] = useState(false);

  useEffect(() => {
    let active = true;
    setLoadState({ status: 'loading' });
    const load = async () => {
      if (!familyId) throw new Error('Family unavailable');
      if (createMode) {
        const [familyMembers, profiles] = await Promise.all([
          FamilyRepository.getMembers(familyId),
          MedicalRepository.listHealthProfiles(familyId),
        ]);
        if (!active) return;
        const existingIds = new Set(profiles.map(profile => profile.memberId));
        const eligible = familyMembers.filter(member => familyMemberIdOf(member) && !existingIds.has(familyMemberIdOf(member)));
        setLoadState({ status: 'ready', members: eligible });
        setSelectedId(previous => eligible.some(member => familyMemberIdOf(member) === previous) ? previous : '');
        return;
      }
      if (!routeMemberId) throw new Error('Family member unavailable');
      const p = await MedicalRepository.getHealthProfile(familyId, routeMemberId);
      if (!active) return;
      setBloodGroup(p.bloodGroup);
      setAllergies(p.knownAllergies);
      setChronicConditions(p.chronicConditions);
      setDoctorName(p.primaryDoctor?.name ?? '');
      setDoctorPhone(toIndianMobileDigits(p.primaryDoctor?.phone ?? ''));
      setContactName(p.emergencyContact?.name ?? '');
      setContactRelationship(p.emergencyContact?.relationship ?? '');
      setContactPhone(toIndianMobileDigits(p.emergencyContact?.phone ?? ''));
      setOrganDonor(p.organDonor);
      setLoadState({ status: 'ready', members: [] });
    };
    void load().catch(() => { if (active) setLoadState({ status: 'failed' }); });
    return () => { active = false; };
  }, [familyId, routeMemberId, createMode, loadAttempt]);

  const addAllergy = () => {
    if (!newAllergyText.trim()) return;
    setAllergies(prev => [...prev, { text: newAllergyText.trim(), category: newAllergyCategory }]);
    setNewAllergyText('');
  };

  const removeAllergy = (index: number) =>
    setAllergies(prev => prev.filter((_, i) => i !== index));

  const toggleCondition = (c: string) =>
    setChronicConditions(prev =>
      prev.includes(c) ? prev.filter(x => x !== c) : [...prev, c],
    );

  const handleSave = async () => {
    if (!familyId || !memberId || loadState.status !== 'ready' || isSaving) return;
    if ((doctorPhone && !isValidIndianMobile(doctorPhone)) || (contactPhone && !isValidIndianMobile(contactPhone))) {
      setPhoneError(INDIAN_MOBILE_ERROR);
      return;
    }
    setPhoneError(null);
    setIsSaving(true);
    setSaveFailed(false);
    try {
      await MedicalRepository.updateHealthProfile(familyId, memberId, {
        bloodGroup,
        knownAllergies: allergies,
        chronicConditions,
        primaryDoctorName: doctorName || undefined,
        primaryDoctorPhone: doctorPhone ? toIndianE164(doctorPhone) : undefined,
        emergencyContactName: contactName || undefined,
        emergencyContactRelationship: contactRelationship || undefined,
        emergencyContactPhone: contactPhone ? toIndianE164(contactPhone) : undefined,
        organDonor,
      });
      setIsSaved(true);
      if (createMode) {
        navigate(`/medical/${memberId}`, { replace: true });
      } else {
        setTimeout(() => navigate(-1), 800);
      }
    } catch {
      setSaveFailed(true);
    } finally {
      setIsSaving(false);
    }
  };

  const header = <FFPageHeader title={createMode ? 'Add Health Profile' : 'Edit Health Profile'} showBack />;
  if (loadState.status !== 'ready' || (createMode && loadState.members.length === 0)) {
    return (
      <div>
        {header}
        <div>
          {loadState.status === 'loading' && <FFShimmer className="h-32 rounded-ff" />}
          {loadState.status === 'failed' && (
            <FFErrorState message="Unable to load health profile details." onRetry={() => setLoadAttempt(attempt => attempt + 1)} />
          )}
          {loadState.status === 'ready' && (
            <p className="font-body text-sm text-label">All family members already have a health profile.</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      {header}

      <div className="space-y-3">
        <FFFormCard>
          {createMode && (
            <label className={labelClass}>
              Family member
              <select className={stackedFieldClass} value={selectedId} disabled={isSaving} onChange={event => setSelectedId(event.target.value)}>
                <option value="">Select a family member</option>
                {loadState.members.map(member => <option key={familyMemberIdOf(member)} value={familyMemberIdOf(member)}>{member.name}</option>)}
              </select>
            </label>
          )}

          {/* Blood Group */}
          <FFFormSection title="Blood group *">
            <div className="grid grid-cols-4 gap-1.5">
              {bloodGroups.map(({ code: bg }) => (
                <button
                  key={bg}
                  type="button"
                  aria-pressed={bloodGroup === bg}
                  onClick={() => setBloodGroup(bg)}
                  className={`min-h-11 rounded-xl border font-numbers text-sm font-bold transition-colors ${
                    bloodGroup === bg
                      ? 'border-alert bg-alert text-white'
                      : 'border-separator bg-surface text-label-2'
                  }`}
                >
                  {bg}
                </button>
              ))}
            </div>
          </FFFormSection>

          {/* Allergies */}
          <FFFormSection title="Known allergies" hint={allergies.length === 0 ? '· important for emergency care' : undefined}>
            {allergies.length > 0 && (
              <div className="mb-1.5 space-y-1">
                {allergies.map((a, i) => (
                  <div key={i} className="flex min-h-11 items-center gap-2 rounded-xl border border-separator bg-surface px-3">
                    <span className="flex-1 font-body text-[13px] text-label">{a.text}</span>
                    <span className="rounded-full bg-tint-text/10 px-2 py-0.5 font-body text-xs text-tint-text">{a.category}</span>
                    <button type="button" onClick={() => removeAllergy(i)} aria-label="Remove allergy" className="flex size-11 items-center justify-center">
                      <Trash2 className="h-4 w-4 text-alert-text" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-1.5">
              <input
                value={newAllergyText}
                onChange={e => setNewAllergyText(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addAllergy()}
                placeholder="Add allergy…"
                className="min-w-0 flex-1 rounded-xl border border-tint-text/20 bg-surface px-3 font-body text-sm text-label"
              />
              <select
                value={newAllergyCategory}
                onChange={e => setNewAllergyCategory(e.target.value)}
                className="w-28 rounded-xl border border-tint-text/20 bg-surface px-2 font-body text-xs text-label"
              >
                {allergyCategories.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}
              </select>
              <button
                type="button"
                onClick={addAllergy}
                className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-tint text-white"
                aria-label="Add allergy"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </FFFormSection>

          {/* Chronic Conditions */}
          <FFFormSection title="Chronic conditions">
            <div className="flex flex-wrap gap-1.5">
              {conditionOptions.map(({ code: c }) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={chronicConditions.includes(c)}
                  onClick={() => toggleCondition(c)}
                  className={`min-h-11 rounded-full px-3 font-body text-[13px] font-semibold transition-colors ${
                    chronicConditions.includes(c)
                      ? 'bg-tint text-white'
                      : 'border border-separator bg-surface text-label-2'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </FFFormSection>

          {/* Primary Doctor */}
          <FFFormSection title="Primary doctor">
            <FFFieldGrid>
              <input value={doctorName} onChange={e => setDoctorName(e.target.value)} placeholder="Doctor name" aria-label="Doctor name" className={fieldClass} />
              <div className="flex items-center gap-1.5">
                <span className="font-body text-sm font-semibold text-label">{INDIA_COUNTRY_CODE}</span>
                <input value={doctorPhone} onChange={e => { setDoctorPhone(toIndianMobileDigits(e.target.value)); setPhoneError(null); }} placeholder="Mobile" type="tel" inputMode="numeric" maxLength={INDIAN_MOBILE_LENGTH} aria-label="Doctor mobile number" className={`${fieldClass} min-w-0`} />
              </div>
            </FFFieldGrid>
          </FFFormSection>

          {/* Emergency Contact */}
          <FFFormSection title="Emergency contact">
            <FFFieldGrid>
              <input value={contactName} onChange={e => setContactName(e.target.value)} placeholder="Contact name" aria-label="Contact name" className={fieldClass} />
              <input value={contactRelationship} onChange={e => setContactRelationship(e.target.value)} placeholder="Relationship" aria-label="Relationship" className={fieldClass} />
            </FFFieldGrid>
            <div className="mt-1.5 flex items-center gap-1.5">
              <span className="font-body text-sm font-semibold text-label">{INDIA_COUNTRY_CODE}</span>
              <input value={contactPhone} onChange={e => { setContactPhone(toIndianMobileDigits(e.target.value)); setPhoneError(null); }} placeholder="10-digit mobile number" type="tel" inputMode="numeric" maxLength={INDIAN_MOBILE_LENGTH} aria-label="Emergency contact mobile number" className={`${fieldClass} min-w-0 flex-1`} />
            </div>
            {phoneError ? <p role="alert" className="mt-1 font-body text-xs text-alert-text">{phoneError}</p> : null}
          </FFFormSection>

          {/* Organ Donor */}
          <FFSwitchField label="Organ donor" hint="(adults only · shown on the emergency card)" checked={organDonor}
            onChange={setOrganDonor} ariaLabel="Toggle organ donor" />
        </FFFormCard>

        {isSaved ? (
          <div className="flex items-center justify-center gap-2 rounded-ff bg-success/10 py-3">
            <CheckCircle className="h-5 w-5 text-success-text" />
            <span className="font-body text-sm font-medium text-success-text">Profile saved!</span>
          </div>
        ) : (
          <FFButton onClick={handleSave} disabled={!memberId || !bloodGroup || isSaving} isLoading={isSaving} className="w-full">
            Save Profile
          </FFButton>
        )}
        {saveFailed && <p role="alert" className="font-body text-sm text-alert-text">Unable to save the health profile. Try again.</p>}
      </div>
    </div>
  );
};

export default EditHealthProfileScreen;
