import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import { classifyApiError } from '../../../core/network/apiError';
import { FamilyRepository, type FamilyMember, familyMemberIdOf } from '../../family/repositories/FamilyRepository';
import { SafetyLookupOption, SafetyRepository, SafeZone } from '../repositories/SafetyRepository';
import FFButton from '../../../shared/components/FFButton';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import { FFFieldGrid, FFFormCard, FFFormMessage, FFFormSection, FFInlineField, FFPill, FFPillGrid, FFSwitchField, inlineFieldClass, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import FFErrorState from '../../../shared/components/FFErrorState';
import { AdvancedConfigRepository } from '../../family_admin/repositories/AdvancedConfigRepository';
import { useApiResource } from '../../../core/hooks/useApiResource';


interface FormState {
  zoneName: string;
  zoneType: string;
  latitude: string;
  longitude: string;
  radiusMetres: number;
  alertOnArrival: boolean;
  alertOnDeparture: boolean;
  lateAlertEnabled: boolean;
  lateAlertTime: string;
  overrideQuietHours: boolean;
  /** Family-member ids (FamilyMemberDto.FamilyMemberId) the zone applies to; the API needs at least one. */
  memberIds: string[];
}

const DEFAULT_FORM: FormState = {
  zoneName: '',
  zoneType: 'School',
  latitude: '',
  longitude: '',
  radiusMetres: 200,
  alertOnArrival: true,
  alertOnDeparture: true,
  lateAlertEnabled: false,
  lateAlertTime: '08:30',
  overrideQuietHours: true,
  memberIds: [],
};

/** The id the safety API resolves (MasterDataCodes.FamilyMember). */
const memberKey = (member: FamilyMember) => familyMemberIdOf(member);

const AddEditSafeZoneScreen: React.FC = () => {
  const navigate = useNavigate();
  const { zoneId } = useParams<{ zoneId: string }>();
  const { user } = useAuth();
  const isEditing = Boolean(zoneId);

  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingGps, setIsLoadingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const familyId = user?.familyId;
  // FF-050: default radius per zone type comes from the family's Safe Zone rules (AC-05), not a list in the app.
  const safeZoneRules = useApiResource(familyId ? () => AdvancedConfigRepository.getSafeZoneRules(familyId) : null, [familyId], 'Could not load safe zone rules.').data;
  const zoneTypesResource = useApiResource<SafetyLookupOption[]>(
    () => SafetyRepository.getSafeZoneTypes(),
    [],
    'Safe zone types could not be loaded.',
  );
  const zoneTypes = zoneTypesResource.data ?? [];
  const membersResource = useApiResource<FamilyMember[]>(
    familyId ? () => FamilyRepository.getMembers(familyId) : null,
    [familyId],
    'Family members could not be loaded.',
  );
  const members = (membersResource.data ?? []).filter((member) => member.role !== UserRole.SUPER_ADMIN);

  // New zone: start with the children selected (who a safe zone is usually for). Edit seeds the saved list.
  useEffect(() => {
    const loaded = membersResource.data;
    if (isEditing || !loaded) return;
    setForm((current) => current.memberIds.length > 0 ? current : {
      ...current,
      memberIds: loaded.filter((member) => member.role === UserRole.CHILD).map(memberKey),
    });
  }, [isEditing, membersResource.data]);
  const zoneTypesError = zoneTypesResource.error;

  // Edit mode: load the zone (API data), then seed the form (form state).
  const zoneResource = useApiResource(
    isEditing && familyId
      ? () => SafetyRepository.listZones(familyId).then(zones => zones.find(z => z.zoneId === zoneId) ?? null)
      : null,
    [isEditing, familyId, zoneId],
    'This safe zone could not be loaded.',
  );
  const zoneLoadError = isEditing
    ? (zoneResource.error ?? (!zoneResource.isLoading && zoneResource.data === null && familyId ? 'This safe zone no longer exists.' : null))
    : null;

  useEffect(() => {
    const zone = zoneResource.data;
    if (!zone) return;
    {
      setForm({
        zoneName:           zone.zoneName,
        zoneType:           zone.zoneType,
        latitude:           zone.centerLatitude.toString(),
        longitude:          zone.centerLongitude.toString(),
        radiusMetres:       zone.radiusMetres,
        alertOnArrival:     zone.alertOnArrival,
        alertOnDeparture:   zone.alertOnDeparture,
        lateAlertEnabled:   zone.lateAlertEnabled,
        lateAlertTime:      zone.lateAlertTime ?? '08:30',
        overrideQuietHours: zone.overrideQuietHours,
        memberIds:          [...(zone.appliedToMemberIds ?? [])],
      });
    }
  }, [zoneResource.data]);

  const useCurrentLocation = () => {
    setIsLoadingGps(true);
    setGpsError(null);
    navigator.geolocation.getCurrentPosition(
      pos => {
        setForm(f => ({
          ...f,
          latitude:  pos.coords.latitude.toFixed(7),
          longitude: pos.coords.longitude.toFixed(7),
        }));
        setIsLoadingGps(false);
      },
      () => {
        setIsLoadingGps(false);
        setGpsError('Your location could not be read. Allow location access, or type the latitude and longitude.');
      },
      { timeout: 8000 },
    );
  };

  const handleZoneTypeChange = (type: string) => {
    setForm(f => ({
      ...f,
      zoneType:           type,
      radiusMetres:       safeZoneRules?.defaultRadiusMetres[type] ?? 150,
      alertOnArrival:     type !== 'Home',
      alertOnDeparture:   true,
      lateAlertEnabled:   type === 'School',
      overrideQuietHours: type === 'School' || type === 'Home',
    }));
  };

  const validate = (): boolean => {
    const e: Partial<Record<keyof FormState, string>> = {};
    if (!form.zoneName.trim())                                e.zoneName     = 'Zone name is required.';
    if (form.zoneName.length > 40)                           e.zoneName     = 'Zone name must not exceed 40 characters.';
    if (!form.latitude)                                      e.latitude     = 'Latitude is required.';
    if (!form.longitude)                                     e.longitude    = 'Longitude is required.';
    if (form.radiusMetres < 50 || form.radiusMetres > 500)  e.radiusMetres = 'Radius must be between 50 and 500 m.';
    if (form.lateAlertEnabled && !form.lateAlertTime)        e.lateAlertTime = 'Late alert time is required.';
    if (form.memberIds.length === 0)                         e.memberIds    = 'Choose at least one family member for this zone.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSave = async () => {
    if (!validate() || !user?.familyId) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const payload: Omit<SafeZone, 'zoneId'> = {
        zoneName:           form.zoneName.trim(),
        zoneType:           form.zoneType,
        centerLatitude:     parseFloat(form.latitude),
        centerLongitude:    parseFloat(form.longitude),
        radiusMetres:       form.radiusMetres,
        alertOnArrival:     form.alertOnArrival,
        alertOnDeparture:   form.alertOnDeparture,
        lateAlertEnabled:   form.lateAlertEnabled,
        lateAlertTime:      form.lateAlertEnabled ? form.lateAlertTime : undefined,
        overrideQuietHours: form.overrideQuietHours,
        appliedToMemberIds: form.memberIds,
      };
      if (isEditing && zoneId) {
        await SafetyRepository.updateZone(user.familyId, zoneId, payload);
      } else {
        await SafetyRepository.createZone(user.familyId, payload);
      }
      navigate('/safety/zones');
    } catch (error: unknown) {
      // A refused save used to leave the form silent (FF-121). Say what happened next to the button.
      setSaveError(classifyApiError(error, 'The safe zone could not be saved. Please check the details and try again.').message);
    } finally {
      setIsSaving(false);
    }
  };

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(f => ({ ...f, [key]: value }));

  return (
    <div>
      <FFPageHeader
        title={isEditing ? 'Edit Safe Zone' : 'Add Safe Zone'}
        subtitle="Configure alerts for this location"
        showBack
      />

      <div className="space-y-3">
        {zoneLoadError && (
          <FFErrorState message={zoneLoadError} onRetry={zoneResource.error ? zoneResource.reload : undefined} />
        )}
        <FFFormCard>
          <div>
            <label className={labelClass}>Zone name <span className="font-normal text-label-2">({form.zoneName.length}/40)</span>
              <input
                type="text"
                maxLength={40}
                value={form.zoneName}
                onChange={e => set('zoneName', e.target.value)}
                placeholder="e.g. Delhi Public School"
                className={stackedFieldClass}
              />
            </label>
            {errors.zoneName && <p className="mt-1 font-body text-xs text-alert-text">{errors.zoneName}</p>}
          </div>

          <FFFormSection title="Zone type">
            {zoneTypesError ? <p className="mb-1 text-sm text-alert-text">{zoneTypesError}</p> : null}
            <FFPillGrid>
              {zoneTypes.map(option => (
                <FFPill key={option.id} selected={form.zoneType === option.code} onClick={() => handleZoneTypeChange(option.code)}>
                  {option.label}
                </FFPill>
              ))}
            </FFPillGrid>
          </FFFormSection>

          <FFFormSection title="Who this zone is for">
            {membersResource.error ? (
              <FFErrorState message={membersResource.error} type={membersResource.errorKind} onRetry={membersResource.reload} />
            ) : (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Family members">
                {members.map((member) => {
                  const key = memberKey(member);
                  const selected = form.memberIds.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setForm((current) => ({
                        ...current,
                        memberIds: selected ? current.memberIds.filter((id) => id !== key) : [...current.memberIds, key],
                      }))}
                      className={`min-h-11 rounded-full px-3 font-body text-[13px] font-semibold transition-colors ${
                        selected ? 'bg-tint text-white' : 'border border-separator bg-surface text-label-2'
                      }`}
                    >
                      {member.displayName || member.name}
                    </button>
                  );
                })}
                {membersResource.isLoading && <p className="font-body text-sm text-label-2">Loading family…</p>}
              </div>
            )}
            {errors.memberIds && <p className="mt-1 font-body text-xs text-alert-text">{errors.memberIds}</p>}
          </FFFormSection>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <p className={labelClass}>Location</p>
              <button
                type="button"
                onClick={useCurrentLocation}
                disabled={isLoadingGps}
                className="flex min-h-11 items-center gap-1.5 px-1 font-body text-xs font-semibold text-tint-text"
              >
                <MapPin className="h-3.5 w-3.5" />
                {isLoadingGps ? 'Locating…' : 'Use current'}
              </button>
            </div>
            {gpsError && <p role="alert" className="mb-1 font-body text-sm text-alert-text">{gpsError}</p>}
            <FFFieldGrid>
              <div>
                <label className={labelClass}>Latitude
                  <input type="number" inputMode="decimal" value={form.latitude} onChange={e => set('latitude', e.target.value)} placeholder="28.6139" className={stackedFieldClass} />
                </label>
                {errors.latitude && <p className="mt-1 font-body text-xs text-alert-text">{errors.latitude}</p>}
              </div>
              <div>
                <label className={labelClass}>Longitude
                  <input type="number" inputMode="decimal" value={form.longitude} onChange={e => set('longitude', e.target.value)} placeholder="77.2090" className={stackedFieldClass} />
                </label>
                {errors.longitude && <p className="mt-1 font-body text-xs text-alert-text">{errors.longitude}</p>}
              </div>
            </FFFieldGrid>
          </div>

          <div>
            <label className={labelClass}>Radius <span className="font-normal text-label-2">— {form.radiusMetres} m (50–500)</span>
              <input
                type="range" min={50} max={500} step={10}
                value={form.radiusMetres}
                onChange={e => set('radiusMetres', parseInt(e.target.value))}
                className="ff-field-free mt-1 h-8 w-full accent-primary"
              />
            </label>
            {errors.radiusMetres && <p className="font-body text-xs text-alert-text">{errors.radiusMetres}</p>}
          </div>

          <FFSwitchField label="Alert on arrival" hint="(member enters the zone)" checked={form.alertOnArrival}
            onChange={(checked) => set('alertOnArrival', checked)} ariaLabel="Alert on arrival" />
          <FFSwitchField label="Alert on departure" hint="(member leaves the zone)" checked={form.alertOnDeparture}
            onChange={(checked) => set('alertOnDeparture', checked)} ariaLabel="Alert on departure" />
          <FFSwitchField label="Override quiet hours" hint="(alerts always delivered)" checked={form.overrideQuietHours}
            onChange={(checked) => set('overrideQuietHours', checked)} ariaLabel="Override quiet hours" />
          <FFSwitchField label="Late arrival alert" hint="(if not arrived by a set time)" checked={form.lateAlertEnabled}
            onChange={(checked) => set('lateAlertEnabled', checked)} ariaLabel="Late arrival alert" />

          {form.lateAlertEnabled && (
            <div>
              <FFInlineField label="Expected arrival time">
                <input
                  type="time"
                  value={form.lateAlertTime}
                  onChange={e => set('lateAlertTime', e.target.value)}
                  className={`${inlineFieldClass} w-36`}
                />
              </FFInlineField>
              {errors.lateAlertTime && <p className="font-body text-xs text-alert-text">{errors.lateAlertTime}</p>}
            </div>
          )}
        </FFFormCard>

        {saveError && <FFFormMessage ok={false}>{saveError}</FFFormMessage>}
        <FFButton onClick={handleSave} isLoading={isSaving} className="w-full">
          {isEditing ? 'Save Changes' : 'Create Zone'}
        </FFButton>
      </div>
    </div>
  );
};

export default AddEditSafeZoneScreen;
