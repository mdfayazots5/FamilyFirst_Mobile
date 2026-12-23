import React, { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { classifyApiError } from '../../../core/network/apiError';
import { FamilyRepository, familyMemberIdOf } from '../../family/repositories/FamilyRepository';
import { SafetyRepository } from '../repositories/SafetyRepository';
import { formatZoneType } from '../zoneTypeLabels';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormMessage } from '../../../shared/components/FFFormParts';

/** Safe zone Details (FF-171): /safety/zones/:zoneId with Edit and Delete (confirm). */
const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

const SafeZoneDetailScreen: React.FC = () => {
  const { zoneId } = useParams<{ zoneId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const zones = useApiResource(familyId ? () => SafetyRepository.listZones(familyId) : null, [familyId], 'Safe zones could not be loaded.');
  const members = useApiResource(familyId ? () => FamilyRepository.getMembers(familyId) : null, [familyId], 'Family members could not be loaded.');
  const zone = (zones.data ?? []).find((item) => item.zoneId === zoneId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    if (!familyId || !zone) return;
    setDeleting(true);
    setError('');
    try {
      await SafetyRepository.deleteZone(familyId, zone.zoneId);
      navigate('/safety/zones', { replace: true });
    } catch (caught) {
      setError(classifyApiError(caught, 'The zone could not be deleted. Please try again.').message);
      setDeleting(false);
    }
  };

  const names = zone
    ? zone.appliedToMemberIds
      .map((id) => (members.data ?? []).find((member) => familyMemberIdOf(member) === id))
      .map((member) => member?.displayName || member?.name)
      .filter(Boolean)
      .join(', ')
    : '';

  return (
    <div className="page-enter">
      <FFPageHeader title="Safe zone details" />
      <main className="space-y-3">
        {zones.isLoading ? <FFShimmer className="h-48 rounded-ff" /> : null}
        {!zones.isLoading && zones.error ? <FFErrorState message={zones.error} type={zones.errorKind} onRetry={zones.reload} /> : null}
        {!zones.isLoading && !zones.error && !zone ? (
          <FFEmptyState title="Zone not found" message="This safe zone is no longer available."
            actionLabel="Back to zones" onAction={() => navigate('/safety/zones')} />
        ) : null}
        {zone ? (
          <>
            <FFDetailRows rows={[
              { label: 'Name', value: zone.zoneName },
              { label: 'Type', value: formatZoneType(zone.zoneType) },
              { label: 'Radius', value: `${zone.radiusMetres} m` },
              { label: 'Location', value: `${zone.centerLatitude.toFixed(5)}, ${zone.centerLongitude.toFixed(5)}` },
              { label: 'Alert on arrival', value: yesNo(zone.alertOnArrival) },
              { label: 'Alert on departure', value: yesNo(zone.alertOnDeparture) },
              { label: 'Late arrival alert', value: zone.lateAlertEnabled ? `Yes, by ${zone.lateAlertTime ?? '—'}` : 'No' },
              { label: 'Override quiet hours', value: yesNo(zone.overrideQuietHours) },
              { label: 'Applies to', value: names || `${zone.appliedToMemberIds.length} member(s)` },
            ]} />
            {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
            {confirmDelete ? (
              <FFCard className="space-y-2 border border-alert/20 bg-alert/5 p-3">
                <p className="font-body text-sm text-label">Delete the zone “{zone.zoneName}”?</p>
                <div className="grid grid-cols-2 gap-2">
                  <FFButton variant="outline" disabled={deleting} onClick={() => setConfirmDelete(false)}>Keep zone</FFButton>
                  <FFButton variant="alert" isLoading={deleting} onClick={() => void remove()}>Delete</FFButton>
                </div>
              </FFCard>
            ) : (
              <div className="space-y-2">
                <FFButton className="w-full" icon={<Pencil className="h-4 w-4" />} onClick={() => navigate(`/safety/zones/edit/${zone.zoneId}`)}>Edit zone</FFButton>
                <FFButton className="w-full text-alert-text" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => { setError(''); setConfirmDelete(true); }}>Delete zone</FFButton>
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
};

export default SafeZoneDetailScreen;
