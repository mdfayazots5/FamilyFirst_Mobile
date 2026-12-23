import React, { useState } from 'react';
import { CheckCircle, Filter, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import {
  SafetyRepository,
  LocationAlert,
} from '../repositories/SafetyRepository';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFCard from '../../../shared/components/FFCard';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFErrorState from '../../../shared/components/FFErrorState';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';

const ALERT_META: Record<string, { label: string; badge: string }> = {
  ZoneArrival:           { label: 'Arrived',        badge: 'text-success-text bg-success/10 border-success/20' },
  ZoneDeparture:         { label: 'Departed',       badge: 'text-label bg-tint-text/10 border-tint-text/20' },
  LateAlert:             { label: 'Late Alert',     badge: 'text-tint-text bg-tint-text/10 border-accent/20' },
  SOS:                   { label: 'SOS',            badge: 'text-alert-text bg-alert/10 border-alert/20' },
  BatteryWarning:        { label: 'Low Battery',    badge: 'text-tint-text bg-tint-text/10 border-accent/20' },
  LocationStale:         { label: 'Stale',          badge: 'text-label-2 bg-fill border-separator' },
  LocationSharingPaused: { label: 'Sharing Paused', badge: 'text-label-2 bg-fill border-separator' },
};


const LocationAlertHistoryScreen: React.FC = () => {
  const { user } = useAuth();
  const familyId = user?.familyId;
  const [filterType, setFilterType] = useState<string>('All');
  // Filter chips come from the live SafetyAlertType lookup (FF-087), shown by name, never by code.
  const alertTypes = useApiResource(SafetyRepository.getAlertTypes, [], 'Could not load alert types.').data ?? [];
  const filterOptions = [{ code: 'All', label: 'All' }, ...alertTypes];
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Re-runs whenever the family or the selected filter changes; reload() re-fetches the current filter.
  const resource = useApiResource<LocationAlert[]>(
    familyId
      ? () => SafetyRepository.listAlerts(familyId, { alertType: filterType === 'All' ? undefined : filterType })
          .then(({ items }) => items)
      : null,
    [familyId, filterType],
    'Alerts could not be loaded.',
  );
  const alerts = resource.data ?? [];
  const isLoading = resource.isLoading;
  const loadError = familyId ? resource.error : 'Family details are not available.';
  const load = resource.reload;
  // FF-126: reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(load);

  const handleFilterChange = (type: string) => {
    setFilterType(type);
    setShowFilters(false);
  };

  const handleResolve = async (alertId: string) => {
    if (!familyId) return;
    setResolvingId(alertId);
    setActionError(null);
    try {
      await SafetyRepository.resolveAlert(familyId, alertId);
      resource.setData(alerts.map(a => a.alertId === alertId ? { ...a, isResolved: true } : a));
    } catch {
      setActionError('The alert could not be resolved. Please try again.');
    } finally {
      setResolvingId(null);
    }
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const today = new Date();
    const isToday = d.toDateString() === today.toDateString();
    return isToday
      ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
      : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) +
        ' ' + d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  };

  const unresolvedSos = alerts.filter(a => a.alertType === 'SOS' && !a.isResolved);

  return (
    <div>
      <FFPageHeader
        title="Alert History"
        subtitle={`${alerts.length} alert${alerts.length !== 1 ? 's' : ''}`}
        showBack
        rightAction={
          <div className="flex items-center gap-1">
            <button onClick={() => setShowFilters(!showFilters)} className="p-2 rounded-xl bg-white/10" aria-label="Filter">
              <Filter className="w-4 h-4 text-white" />
            </button>
          </div>
        }
      />

      {/* Filter chips — inside header extension */}
      {showFilters && (
        <div className="mb-3 flex flex-wrap gap-2">
          {filterOptions.map(opt => (
            <button
              key={opt.code}
              onClick={() => handleFilterChange(opt.code)}
              className={`min-h-10 px-4 rounded-full font-body text-sm font-semibold transition-colors ${
                filterType === opt.code ? 'bg-tint text-white' : 'border border-separator bg-surface text-label-2'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      <div className="space-y-3">
        {/* Active SOS prompt */}
        {unresolvedSos.length > 0 && (
          <div className="bg-alert text-white rounded-ff p-4 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <div className="flex-1">
              <p className="font-display font-bold text-sm">
                {unresolvedSos.length} unresolved SOS alert{unresolvedSos.length > 1 ? 's' : ''}
              </p>
              <p className="font-body text-xs text-white/70 mt-0.5">Mark as resolved once child is confirmed safe.</p>
            </div>
          </div>
        )}

        {actionError && <p role="alert" className="font-body text-sm text-alert-text">{actionError}</p>}
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(5)].map((_, i) => <FFShimmer key={i} className="h-16 rounded-ff" />)}
          </div>
        ) : loadError ? (
          <FFErrorState message={loadError} onRetry={familyId ? load : undefined} />
        ) : alerts.length === 0 ? (
          <FFEmptyState
            title="No alerts"
            message={filterType === 'All' ? 'All safe zones are quiet.' : `No ${filterType} alerts found.`}
          />
        ) : (
          alerts.map(alert => {
            const meta = ALERT_META[alert.alertType] ?? { label: alert.alertType, badge: 'text-label-2 bg-fill border-separator' };
            return (
              <FFCard
                key={alert.alertId}
                className={`p-4 ${
                  alert.alertType === 'SOS' && !alert.isResolved
                    ? 'border border-alert/40'
                    : alert.isResolved ? 'opacity-70' : ''
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className={`font-body text-xs font-medium px-2 py-0.5 rounded-full border flex-shrink-0 ${meta.badge}`}>
                    {meta.label}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="font-body text-sm font-semibold text-label">{alert.memberName}</p>
                    {alert.zoneName && <p className="font-body text-xs text-label-2">{alert.zoneName}</p>}
                    {alert.latitude != null && (
                      <p className="font-numbers text-xs text-label-3">
                        {alert.latitude.toFixed(4)}, {alert.longitude?.toFixed(4)}
                      </p>
                    )}
                    {alert.isResolved && (
                      <p className="font-body text-xs text-success-text mt-1 flex items-center gap-1">
                        <CheckCircle className="w-3 h-3" />
                        Resolved {alert.resolvedAt ? formatTime(alert.resolvedAt) : ''}
                        {alert.resolutionNote ? ` — ${alert.resolutionNote}` : ''}
                      </p>
                    )}
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="font-numbers text-xs text-label-3">{formatTime(alert.triggeredAt)}</p>
                    {!alert.isResolved && alert.alertType === 'SOS' && (
                      <button
                        onClick={() => handleResolve(alert.alertId)}
                        disabled={resolvingId === alert.alertId}
                        className="mt-2 font-body text-xs font-semibold text-white bg-tint px-3 py-1.5 rounded-xl disabled:opacity-60"
                      >
                        {resolvingId === alert.alertId ? '…' : 'Resolve'}
                      </button>
                    )}
                  </div>
                </div>
              </FFCard>
            );
          })
        )}
      </div>
    </div>
  );
};

export default LocationAlertHistoryScreen;
