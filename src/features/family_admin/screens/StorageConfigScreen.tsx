import React, { useEffect, useState } from 'react';
import { HardDrive, Cloud, Save } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import {
  FamilyAdminL2Repository,
  StorageConfig,
  STORAGE_MODE_OPTIONS,
  STORAGE_QUOTA_ALERT_OPTIONS,
  OFFLINE_CACHE_SIZE_OPTIONS,
} from '../repositories/FamilyAdminL2Repository';
import FFErrorState from '../../../shared/components/FFErrorState';
import { useApiResource } from '../../../core/hooks/useApiResource';
import FFButton from '../../../shared/components/FFButton';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormCard, FFFormMessage, FFFormSection } from '../../../shared/components/FFFormParts';

// Presentation only — option data comes from the repository.
const STORAGE_MODE_ICONS: Record<string, React.ReactNode> = {
  AppManaged:  <HardDrive className="w-4 h-4 text-primary" />,
  GoogleDrive: <Cloud className="w-4 h-4 text-primary" />,
  Hybrid:      <Cloud className="w-4 h-4 text-primary" />,
};
const STORAGE_MODES = STORAGE_MODE_OPTIONS.map(m => ({ ...m, icon: STORAGE_MODE_ICONS[m.id] }));
const QUOTA_OPTIONS = STORAGE_QUOTA_ALERT_OPTIONS;
const CACHE_OPTIONS = OFFLINE_CACHE_SIZE_OPTIONS;

const pill = (selected: boolean) =>
  `min-h-11 flex-1 rounded-xl border font-body text-sm font-semibold transition-colors ${
    selected ? 'border-primary bg-primary text-white' : 'border-black/10 bg-white text-gray-600'
  }`;

// Layout (FF-170): one compact card — usage, provider, alert threshold, offline cache — and Save inline below.
const StorageConfigScreen: React.FC = () => {
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource<StorageConfig>(
    familyId ? () => FamilyAdminL2Repository.getStorageConfig(familyId) : null,
    [familyId],
    'Storage settings could not be loaded.',
  );
  const config = resource.data;
  const isLoading = resource.isLoading;
  const loadError = familyId ? resource.error : 'Family details are not available.';
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const isSaving = saveStatus === 'saving';
  const [form, setForm]         = useState<Partial<StorageConfig>>({});

  useEffect(() => {
    if (config) {
      setForm({ storageMode: config.storageMode, storageQuotaAlertThresholdPct: config.storageQuotaAlertThresholdPct, offlineCacheSizeMb: config.offlineCacheSizeMb });
    }
  }, [config]);

  const isDirty = !!config && (
    form.storageMode !== config.storageMode ||
    form.storageQuotaAlertThresholdPct !== config.storageQuotaAlertThresholdPct ||
    form.offlineCacheSizeMb !== config.offlineCacheSizeMb
  );

  const edit = (change: Partial<StorageConfig>) => {
    setSaveStatus('idle');
    setForm(previous => ({ ...previous, ...change }));
  };

  const handleSave = async () => {
    if (!familyId || !form.storageMode || !isDirty || isSaving) return;
    setSaveStatus('saving');
    try {
      const updated = await FamilyAdminL2Repository.updateStorageConfig(familyId, form);
      resource.setData(updated);
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  };

  const usedPct = config ? Math.round(config.storageUsedBytes / config.storageQuotaBytes * 100) : 0;

  return (
    <div>
      <FFPageHeader
        title="Storage"
        subtitle="Document storage provider and limits"
        showBack
      />

      <main className="space-y-3 page-enter">

        {isLoading ? (
          <FFShimmer className="h-48 rounded-ff" />
        ) : loadError ? (
          <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
        ) : (
          <fieldset disabled={isSaving} className="min-w-0 space-y-3">
            <legend className="sr-only">Storage settings</legend>
            <FFFormCard>
              {/* Storage usage */}
              {config && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <p className="font-body text-[13px] font-semibold text-primary">Storage used · {usedPct}%</p>
                    <p className="font-numbers text-xs text-gray-500">
                      {(config.storageUsedBytes / 1024 / 1024).toFixed(0)} MB / {(config.storageQuotaBytes / 1024 / 1024 / 1024).toFixed(0)} GB
                    </p>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-black/5">
                    <div
                      className={`h-2 rounded-full transition-all ${
                        usedPct > 90 ? 'bg-alert' : usedPct > 75 ? 'bg-accent' : 'bg-success'
                      }`}
                      style={{ width: `${usedPct}%` }}
                    />
                  </div>
                </div>
              )}

              {/* Storage provider */}
              <FFFormSection title="Storage provider">
                <div className="space-y-1.5">
                  {STORAGE_MODES.map(mode => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => edit({ storageMode: mode.id })}
                      aria-pressed={form.storageMode === mode.id}
                      className={`flex min-h-11 w-full items-start gap-2.5 rounded-xl border p-2.5 text-left transition-colors ${
                        form.storageMode === mode.id
                          ? 'border-primary bg-primary/5'
                          : 'border-black/10 hover:bg-black/[0.02]'
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">{mode.icon}</div>
                      <div>
                        <p className="font-body text-[13px] font-semibold leading-tight text-primary">{mode.label}</p>
                        <p className="font-body text-xs leading-tight text-gray-500">{mode.desc}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </FFFormSection>

              {/* Quota alert threshold */}
              <FFFormSection title="Storage alert threshold" hint="· notify when storage reaches this percentage">
                <div className="flex gap-2">
                  {QUOTA_OPTIONS.map(pct => (
                    <button key={pct} type="button" onClick={() => edit({ storageQuotaAlertThresholdPct: pct })}
                      aria-pressed={form.storageQuotaAlertThresholdPct === pct}
                      className={pill(form.storageQuotaAlertThresholdPct === pct)}>
                      {pct}%
                    </button>
                  ))}
                </div>
              </FFFormSection>

              {/* Offline cache */}
              <FFFormSection title="Offline cache size" hint="· documents kept for offline use">
                <div className="flex gap-2">
                  {CACHE_OPTIONS.map(mb => (
                    <button key={mb} type="button" onClick={() => edit({ offlineCacheSizeMb: mb })}
                      aria-pressed={form.offlineCacheSizeMb === mb}
                      className={pill(form.offlineCacheSizeMb === mb)}>
                      {mb >= 1000 ? `${mb / 1000} GB` : `${mb} MB`}
                    </button>
                  ))}
                </div>
              </FFFormSection>
            </FFFormCard>

            {saveStatus === 'saved' ? <FFFormMessage ok>Storage configuration saved.</FFFormMessage> : null}
            {saveStatus === 'error' ? (
              <FFFormMessage ok={false}>Storage settings could not be saved. Your edits are still here. Try saving again.</FFFormMessage>
            ) : null}
            <FFButton
              icon={<Save className="w-4 h-4" />}
              isLoading={isSaving}
              disabled={!isDirty}
              className="w-full"
              onClick={handleSave}
            >
              Save Configuration
            </FFButton>
          </fieldset>
        )}

      </main>
    </div>
  );
};

export default StorageConfigScreen;
