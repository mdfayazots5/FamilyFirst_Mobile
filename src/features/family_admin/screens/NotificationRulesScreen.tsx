import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { useAuth } from '../../../core/auth/AuthContext';
import {
  FamilyAdminL2Repository,
  NotificationRuleItem,
  NOTIFICATION_RULE_LABELS,
} from '../repositories/FamilyAdminL2Repository';
import FFButton from '../../../shared/components/FFButton';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import { FFFormCard, FFFormMessage, FFFormSection, FFInlineField } from '../../../shared/components/FFFormParts';
import { useApiResource } from '../../../core/hooks/useApiResource';

// AC notification rules (R6). The API persists one `isEnabled` flag per family rule (plus priority / delay), so
// the screen edits exactly that. Before R6 it showed six hardcoded rules with ids '1'–'6' and per-role recipient
// and channel toggles that no endpoint stores; saving sent the fake ids and failed silently.
// [VERIFY — Product Document AC "notification intelligence"] per-role recipients / channels need a backend contract first.
// Layout (FF-170): one compact card, switch per row, Save inline under the card.

const NotificationRulesScreen: React.FC = () => {
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource<NotificationRuleItem[]>(
    familyId ? () => FamilyAdminL2Repository.getNotificationRules(familyId) : null,
    [familyId],
    'Notification rules could not be loaded.',
  );
  const rules = resource.data ?? [];
  const loadError = familyId ? resource.error : 'Family details are not available.';

  // Form state: enabled flag per ruleId, seeded from each load.
  const [enabled, setEnabled] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (resource.data) setEnabled(Object.fromEntries(resource.data.map(r => [r.ruleId, r.isEnabled])));
  }, [resource.data]);

  const changed = rules.filter(r => enabled[r.ruleId] !== undefined && enabled[r.ruleId] !== r.isEnabled);

  const handleSave = async () => {
    if (!familyId || changed.length === 0) return;
    setIsSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      const updated = await Promise.all(
        changed.map(rule => FamilyAdminL2Repository.updateNotificationRule(familyId, rule.ruleId, {
          isEnabled: enabled[rule.ruleId],
          priorityOverride: rule.priorityOverride,
          deliveryDelayMinutes: rule.deliveryDelayMinutes,
        })),
      );
      const byId = new Map(updated.map(r => [r.ruleId, r]));
      resource.setData(rules.map(r => byId.get(r.ruleId) ?? r));
      setSaved(true);
    } catch {
      setSaveError('Notification rules could not be saved. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div>
      <FFPageHeader title="Notification Rules" subtitle="Choose which family events send notifications" showBack />

      <main className="space-y-3 page-enter">
        {resource.isLoading ? (
          <div className="space-y-3">
            {[...Array(6)].map((_, i) => <FFShimmer key={i} className="h-11 rounded-ff" />)}
          </div>
        ) : loadError ? (
          <FFErrorState message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
        ) : rules.length === 0 ? (
          <FFEmptyState title="No notification rules" message="This family has no configurable notification rules yet." />
        ) : (
          <form className="space-y-3" noValidate onSubmit={event => { event.preventDefault(); void handleSave(); }}>
            <fieldset disabled={isSaving}>
              <FFFormCard>
                <FFFormSection title="Send a notification for">
                  {rules.map(rule => {
                    const label = NOTIFICATION_RULE_LABELS[rule.ruleKey] ?? rule.ruleKey;
                    return (
                      <FFInlineField key={rule.ruleId} label={label}>
                        <input
                          type="checkbox"
                          role="switch"
                          checked={enabled[rule.ruleId] ?? rule.isEnabled}
                          onChange={e => setEnabled(prev => ({ ...prev, [rule.ruleId]: e.target.checked }))}
                          className="size-5 shrink-0 accent-primary"
                          aria-label={`${label} notifications`}
                        />
                      </FFInlineField>
                    );
                  })}
                </FFFormSection>
              </FFFormCard>
            </fieldset>
            {saveError && <FFFormMessage ok={false}>{saveError}</FFFormMessage>}
            {saved && !saveError && <FFFormMessage ok>Notification rules saved.</FFFormMessage>}
            <FFButton type="submit" className="w-full" icon={<Save className="w-4 h-4" />} isLoading={isSaving} disabled={changed.length === 0}>
              Save
            </FFButton>
          </form>
        )}
      </main>
    </div>
  );
};

export default NotificationRulesScreen;
