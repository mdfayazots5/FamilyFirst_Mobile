import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import { FamilyAdminL2Repository, FinancePrivacyConfig, FINANCE_CONSENT_REMINDER_OPTIONS } from '../repositories/FamilyAdminL2Repository';
import FFErrorState from '../../../shared/components/FFErrorState';
import { useApiResource } from '../../../core/hooks/useApiResource';
import FFButton from '../../../shared/components/FFButton';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormCard, FFFormMessage, FFFormSection, FFInlineField } from '../../../shared/components/FFFormParts';

const TIER_META = {
  1: { label: 'Full Visibility', colorOn: 'bg-alert text-white border-alert',     colorOff: 'bg-surface text-label-2 border-separator', desc: 'All transactions + merchant names' },
  2: { label: 'Category Only',   colorOn: 'bg-accent text-on-gold border-accent',  colorOff: 'bg-surface text-label-2 border-separator', desc: 'Amounts + categories; merchant private' },
  3: { label: 'Aggregate Only',  colorOn: 'bg-success text-white border-success',  colorOff: 'bg-surface text-label-2 border-separator', desc: 'Monthly total only' },
};

const REMINDER_OPTIONS = FINANCE_CONSENT_REMINDER_OPTIONS;

// Layout (FF-170): one compact card, Save inline below.
const FinancePrivacyScreen: React.FC = () => {
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource<FinancePrivacyConfig>(
    familyId ? () => FamilyAdminL2Repository.getFinancePrivacyConfig(familyId) : null,
    [familyId],
    'Finance privacy settings could not be loaded.',
  );
  const config = resource.data;
  const isLoading = resource.isLoading;
  const loadError = familyId ? resource.error : 'Family details are not available.';
  const [form, setForm] = useState<FinancePrivacyConfig>({
    defaultAdultEarningMemberTier: 2,
    defaultIndependentMemberTier: 3,
    consentReminderIntervalDays: 30,
    autoExcludeSalaryCredits: true,
  });
  const [isSaving, setIsSaving]   = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    if (config) setForm({ ...config });
  }, [config]);

  const handleSave = async () => {
    if (!familyId) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      const updated = await FamilyAdminL2Repository.updateFinancePrivacyConfig(familyId, form);
      resource.setData(updated);
    } catch {
      setSaveError('Finance privacy settings could not be saved. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const isDirty = config && (
    form.defaultAdultEarningMemberTier !== config.defaultAdultEarningMemberTier ||
    form.defaultIndependentMemberTier  !== config.defaultIndependentMemberTier  ||
    form.consentReminderIntervalDays   !== config.consentReminderIntervalDays   ||
    form.autoExcludeSalaryCredits      !== config.autoExcludeSalaryCredits
  );

  return (
    <div>
      <FFPageHeader
        title="Finance Privacy"
        subtitle="Default sharing tiers for new members"
        showBack
      />

      <main className="space-y-3 page-enter">
        {isLoading ? (
          <FFShimmer className="h-48 rounded-ff" />
        ) : loadError ? (
          <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
        ) : (
          <>
            <FFFormCard>
              {/* Privacy notice */}
              <p className="font-body text-xs leading-snug text-label-2">
                Default tiers for new member invitations. Members see their tier during consent and can decline. Tiers cannot be lowered without re-consent.
              </p>

              <TierSelector
                label="Adult earning members"
                desc="Spouse, adult children with own income"
                value={form.defaultAdultEarningMemberTier}
                onChange={t => setForm(f => ({ ...f, defaultAdultEarningMemberTier: t }))}
              />
              <TierSelector
                label="Financially independent members"
                desc="Separate household finances"
                value={form.defaultIndependentMemberTier}
                onChange={t => setForm(f => ({ ...f, defaultIndependentMemberTier: t }))}
              />

              {/* Consent reminder interval */}
              <FFFormSection title="Consent reminder interval" hint="· SMS reminder of active sharing (DPDP Act 2023)">
                <div className="flex gap-1.5">
                  {REMINDER_OPTIONS.map(d => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setForm(f => ({ ...f, consentReminderIntervalDays: d }))}
                      aria-pressed={form.consentReminderIntervalDays === d}
                      className={`min-h-11 flex-1 rounded-xl border font-body text-sm font-semibold transition-colors ${
                        form.consentReminderIntervalDays === d
                          ? 'border-tint-text bg-tint text-white'
                          : 'border-separator bg-surface text-label-2'
                      }`}
                    >
                      {d}d
                    </button>
                  ))}
                </div>
              </FFFormSection>

              {/* Auto-exclude salary */}
              <FFInlineField label="Auto-exclude salary credits" hint="(tagged as Income, left out of expenses)">
                <input
                  type="checkbox"
                  role="switch"
                  className="size-5 shrink-0 accent-primary"
                  checked={form.autoExcludeSalaryCredits}
                  onChange={event => setForm(f => ({ ...f, autoExcludeSalaryCredits: event.target.checked }))}
                  aria-label="Auto-exclude salary credits"
                />
              </FFInlineField>
            </FFFormCard>

            {saveError && <FFFormMessage ok={false}>{saveError}</FFFormMessage>}
            <FFButton
              icon={<Save className="w-4 h-4" />}
              isLoading={isSaving}
              disabled={!isDirty}
              className="w-full"
              onClick={handleSave}
            >
              Save Privacy Defaults
            </FFButton>
          </>
        )}

      </main>
    </div>
  );
};

interface TierSelectorProps {
  label: string;
  desc: string;
  value: 1 | 2 | 3;
  onChange: (t: 1 | 2 | 3) => void;
}

const TierSelector: React.FC<TierSelectorProps> = ({ label, desc, value, onChange }) => (
  <FFFormSection title={label} hint={`· ${desc}`}>
    <div className="flex gap-1.5">
      {([1, 2, 3] as const).map(tier => {
        const m = TIER_META[tier];
        return (
          <button
            key={tier}
            type="button"
            onClick={() => onChange(tier)}
            aria-pressed={value === tier}
            className={`min-h-11 flex-1 rounded-xl border px-1 font-body text-sm font-semibold transition-colors ${
              value === tier ? m.colorOn : m.colorOff
            }`}
          >
            T{tier}
          </button>
        );
      })}
    </div>
    <p className="mt-1 font-body text-xs text-label-2">{TIER_META[value].label}: {TIER_META[value].desc}</p>
  </FFFormSection>
);

export default FinancePrivacyScreen;
