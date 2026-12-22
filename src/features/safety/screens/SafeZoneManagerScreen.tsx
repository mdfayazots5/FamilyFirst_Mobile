import React from 'react';
import { Shield } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { SafetyRepository, SafeZone } from '../repositories/SafetyRepository';
import { formatZoneType } from '../zoneTypeLabels';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { useApiResource } from '../../../core/hooks/useApiResource';

/**
 * Safe zones list (FF-171): one card of rows (name, "type · radius"). A row opens the zone's Details page
 * (/safety/zones/:zoneId) where Edit and Delete live; Add is the floating + (/safety/zones/add).
 */
const SafeZoneManagerScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource<SafeZone[]>(
    familyId ? () => SafetyRepository.listZones(familyId) : null,
    [familyId],
    'Safe zones could not be loaded.',
  );
  const zones = resource.data ?? [];
  const loadError = familyId ? resource.error : 'Family details are not available.';

  return (
    <div className="pb-20">
      <FFPageHeader title="Safe Zones" subtitle={`${zones.length} zone${zones.length !== 1 ? 's' : ''} configured`} />

      <div className="space-y-3">
        {resource.isLoading ? <FFShimmer className="h-40 rounded-ff" /> : null}
        {!resource.isLoading && loadError ? (
          <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
        ) : null}
        {!resource.isLoading && !loadError && zones.length === 0 ? (
          <FFEmptyState
            title="No safe zones yet"
            message="Add your child's school or home to get arrival and departure alerts."
            actionLabel="Add First Zone"
            onAction={() => navigate('/safety/zones/add')}
          />
        ) : null}
        {!resource.isLoading && !loadError && zones.length > 0 ? (
          <FFListCard>
            {zones.map((zone) => (
              <FFListRow
                key={zone.zoneId}
                leading={<span className="flex size-9 items-center justify-center rounded-xl bg-black/5 text-gray-600"><Shield className="h-4 w-4" /></span>}
                title={zone.zoneName}
                subtitle={`${formatZoneType(zone.zoneType)} · ${zone.radiusMetres} m${zone.lateAlertEnabled && zone.lateAlertTime ? ` · late alert ${zone.lateAlertTime}` : ''}`}
                onClick={() => navigate(`/safety/zones/${zone.zoneId}`)}
              />
            ))}
          </FFListCard>
        ) : null}
      </div>

      {!resource.isLoading && !loadError ? <FFFab label="Add safe zone" onClick={() => navigate('/safety/zones/add')} /> : null}
    </div>
  );
};

export default SafeZoneManagerScreen;
