import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { MapPin } from 'lucide-react';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import { classifyApiError } from '../../../core/network/apiError';
import { FamilyRepository, type FamilyMember, familyMemberIdOf } from '../../family/repositories/FamilyRepository';
import { SafetyLookupOption, SafetyRepository, SafeZone } from '../repositories/SafetyRepository';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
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

const inputClass = "w-full border border-black/5 rounded-xl px-3 py-2.5 font-body text-sm focus:outline-none focus:ring-1 focus:ring-primary/20";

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

  const labelClass = "font-body text-xs font-semibold text-gray-400 uppercase tracking-wider block mb-1.5";

  return (
    <div className="pb-44">
      <FFPageHeader
        title={isEditing ? 'Edit Safe Zone' : 'Add Safe Zone'}
        subtitle="Configure alerts for this location"
        showBack
      />

      <div className="space-y-4">
        {zoneLoadError && (
          <FFErrorState message={zoneLoadError} onRetry={zoneResource.error ? zoneResource.reload : undefined} />
        )}
        {/* Zone details */}
        <FFCard className="p-4 space-y-3">
          <p className="font-display font-semibold text-sm text-primary">Zone Details</p>
          <div>
            <label className={labelClass}>Zone Name</label>
            <input
              type="text"
              maxLength={40}
              value={form.zoneName}
              onChange={e => set('zoneName', e.target.value)}
              placeholder="e.g. Delhi Public School"
              className={inputClass}
            />
            {errors.zoneName && <p className="font-body text-xs text-alert mt-1">{errors.zoneName}</p>}
            <p className="font-body text-xs text-gray-400 mt-1 text-right">{form.zoneName.length}/40</p>
          </div>

          <div>
            <label className={labelClass}>Zone Type</label>
            <div className="grid grid-cols-2 gap-2">
              {zoneTypesError ? (
                <p className="col-span-2 text-sm text-alert">{zoneTypesError}</p>
              ) : null}
              {zoneTypes.map(option => (
                <button
                  key={option.id}
                  onClick={() => handleZoneTypeChange(option.code)}
                  className={`py-2 px-3 rounded-xl font-body text-xs font-medium border transition-colors ${
                    form.zoneType === option.code
                      ? 'bg-primary text-white border-primary'
                      : 'bg-white text-gray-600 border-black/5'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </FFCard>

        {/* Who the zone is for */}
        <FFCard className="p-4 space-y-3">
          <p className="font-display font-semibold text-sm text-primary">Who this zone is for</p>
          {membersResource.error ? (
            <FFErrorState message={membersResource.error} type={membersResource.errorKind} onRetry={membersResource.reload} />
          ) : (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Family members">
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
                    className={`min-h-11 rounded-full px-4 py-2 font-body text-sm font-semibold transition-colors ${
                      selected ? 'bg-primary text-white' : 'border border-black/10 bg-white text-slate-600'
                    }`}
                  >
                    {member.displayName || member.name}
                  </button>
                );
              })}
              {membersResource.isLoading && <p className="font-body text-sm text-slate-600">Loading family…</p>}
            </div>
          )}
          {errors.memberIds && <p className="font-body text-sm text-alert">{errors.memberIds}</p>}
        </FFCard>

        {/* Location */}
        <FFCard className="p-4 space-y-3">
          <div className="flex items-center justify-between">
            <p className="font-display font-semibold text-sm text-primary">Location</p>
            <button
              onClick={useCurrentLocation}
              disabled={isLoadingGps}
              className="flex items-center gap-1.5 font-body text-xs text-accent font-medium"
            >
              <MapPin className="w-3.5 h-3.5" />
              {isLoadingGps ? 'Locating…' : 'Use current'}
            </button>
          </div>
          {gpsError && <p role="alert" className="font-body text-sm text-alert">{gpsError}</p>}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelClass}>Latitude</label>
              <input type="number" value={form.latitude} onChange={e => set('latitude', e.target.value)} placeholder="28.6139" className={inputClass} />
              {errors.latitude && <p className="font-body text-xs text-alert mt-1">{errors.latitude}</p>}
            </div>
            <div>
              <label className={labelClass}>Longitude</label>
              <input type="number" value={form.longitude} onChange={e => set('longitude', e.target.value)} placeholder="77.2090" className={inputClass} />
              {errors.longitude && <p className="font-body text-xs text-alert mt-1">{errors.longitude}</p>}
            </div>
          </div>

          <div>
            <label className={labelClass}>Radius — {form.radiusMetres}m</label>
            <input
              type="range" min={50} max={500} step={10}
              value={form.radiusMetres}
              onChange={e => set('radiusMetres', parseInt(e.target.value))}
              className="w-full accent-primary"
            />
            <div className="flex justify-between font-body text-xs text-gray-400 mt-1">
              <span>50m</span><span>500m</span>
            </div>
            {errors.radiusMetres && <p className="font-body text-xs text-alert mt-1">{errors.radiusMetres}</p>}
          </div>

          <div className="flex items-center justify-center py-2">
            <div
              className="rounded-full border-2 border-dashed border-primary bg-primary/5 flex items-center justify-center"
              style={{ width: Math.max(40, form.radiusMetres / 5), height: Math.max(40, form.radiusMetres / 5) }}
            >
              <MapPin className="w-4 h-4 text-primary" />
            </div>
          </div>
        </FFCard>

        {/* Alert settings */}
        <FFCard className="p-4 space-y-3">
          <p className="font-display font-semibold text-sm text-primary">Alert Settings</p>

          {([
            { key: 'alertOnArrival' as const,     label: 'Alert on arrival',      desc: 'Notify when member enters this zone' },
            { key: 'alertOnDeparture' as const,   label: 'Alert on departure',    desc: 'Notify when member leaves this zone' },
            { key: 'overrideQuietHours' as const, label: 'Override quiet hours',  desc: 'Alerts always delivered — even during quiet hours' },
          ]).map(({ key, label, desc }) => (
            <div key={key} className="flex items-start justify-between gap-3">
              <div className="flex-1">
                <p className="font-body text-sm font-medium text-primary">{label}</p>
                <p className="font-body text-xs text-gray-400">{desc}</p>
              </div>
              <button
                onClick={() => set(key, !form[key])}
                className={`relative w-12 h-6 rounded-full transition-colors flex-shrink-0 ${form[key] ? 'bg-primary' : 'bg-black/10'}`}
                aria-label={label}
              >
                <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form[key] ? 'translate-x-6' : 'translate-x-0'}`} />
              </button>
            </div>
          ))}

          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <p className="font-body text-sm font-medium text-primary">Late arrival alert</p>
              <p className="font-body text-xs text-gray-400">Alert if member hasn't arrived by set time</p>
            </div>
            <button
              onClick={() => set('lateAlertEnabled', !form.lateAlertEnabled)}
              className={`relative w-12 h-6 rounded-full transition-colors flex-shrink-0 ${form.lateAlertEnabled ? 'bg-primary' : 'bg-black/10'}`}
              aria-label="Late arrival alert"
            >
              <span className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${form.lateAlertEnabled ? 'translate-x-6' : 'translate-x-0'}`} />
            </button>
          </div>

          {form.lateAlertEnabled && (
            <div>
              <label className={labelClass}>Expected arrival time</label>
              <input
                type="time"
                value={form.lateAlertTime}
                onChange={e => set('lateAlertTime', e.target.value)}
                className={inputClass}
              />
              {errors.lateAlertTime && <p className="font-body text-xs text-alert mt-1">{errors.lateAlertTime}</p>}
            </div>
          )}
        </FFCard>
      </div>

      {/* Save button */}
      <div className="ff-action-bar space-y-2 bg-white border-t border-black/5 px-4 py-4">
        {saveError && <p role="alert" className="font-body text-sm font-semibold text-alert">{saveError}</p>}
        <FFButton onClick={handleSave} isLoading={isSaving} className="w-full">
          {isEditing ? 'Save Changes' : 'Create Zone'}
        </FFButton>
      </div>
    </div>
  );
};

export default AddEditSafeZoneScreen;
