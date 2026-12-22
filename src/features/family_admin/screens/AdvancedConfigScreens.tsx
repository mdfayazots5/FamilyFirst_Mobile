import React, { useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { useAuth } from '../../../core/auth/AuthContext';
import type { ApiResponse } from '../../../core/network/apiTypes';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { getMasters } from '../../../core/repositories/MasterDataRepository';
import { FamilyRepository, familyMemberIdOf } from '../../family/repositories/FamilyRepository';
import {
  AdvancedConfigRepository,
  DIGEST_MODULES,
  DOCUMENT_VISIBILITY,
  WEEK_DAYS,
  type DocumentCategoryConfig,
  type EscalationConfig,
  type ReportAutomation,
  type SafeZoneRules,
} from '../repositories/AdvancedConfigRepository';
import FFButton from '../../../shared/components/FFButton';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import {
  FFCheckGrid,
  FFCheckRow,
  FFFieldGrid,
  FFFormCard,
  FFFormMessage,
  FFFormSection,
  FFInlineField,
  inlineFieldClass,
  labelClass,
  stackedFieldClass,
} from '../../../shared/components/FFFormParts';

/**
 * Level 2 Advanced Admin Configuration screens (Product Document §13): FF-049, FF-050, FF-051, FF-052.
 * Layout (FF-170): one compact card per screen — label + short field on one row, short fields in two columns.
 */

const apiReason = (caught: unknown) => {
  const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
  return response?.errors?.map((item) => item.message).filter(Boolean).join(' ') || response?.message || 'Could not save. Please try again.';
};

/** Loads a config, keeps an editable copy, saves it and shows the result. */
function useConfig<T>(load: ((familyId: string) => Promise<T>) | null, save: (familyId: string, value: T) => Promise<T>, errorText: string) {
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource<T>(familyId && load ? () => load(familyId) : null, [familyId], errorText);
  const [draft, setDraft] = useState<T | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  useEffect(() => { if (resource.data) setDraft(resource.data); }, [resource.data]);
  const submit = async () => {
    if (!familyId || !draft) return;
    setSaving(true);
    setMessage(null);
    try {
      const saved = await save(familyId, draft);
      setDraft(saved);
      resource.setData(saved);
      setMessage({ ok: true, text: 'Saved.' });
    } catch (caught) {
      setMessage({ ok: false, text: apiReason(caught) });
    } finally {
      setSaving(false);
    }
  };
  return { familyId, resource, draft, setDraft, saving, message, submit };
}

function Frame<T>({ title, config, children }: {
  title: string;
  config: ReturnType<typeof useConfig<T>>;
  children: (draft: T, set: (next: T) => void) => React.ReactNode;
}) {
  const { resource, draft, setDraft, saving, message, submit } = config;
  return (
    <div>
      <FFPageHeader title={title} />
      <main className="space-y-3">
        {resource.isLoading && !draft ? <FFShimmer className="h-48 rounded-ff" /> : null}
        {resource.error && !draft ? <FFErrorState message={resource.error} type={resource.errorKind} onRetry={resource.reload} /> : null}
        {draft ? (
          <form className="space-y-3" noValidate onSubmit={(event) => { event.preventDefault(); void submit(); }}>
            <fieldset disabled={saving} className="space-y-3">{children(draft, (next) => setDraft(next))}</fieldset>
            {message ? <FFFormMessage ok={message.ok}>{message.text}</FFFormMessage> : null}
            <FFButton type="submit" className="w-full" isLoading={saving}>Save</FFButton>
          </form>
        ) : null}
      </main>
    </div>
  );
}

function useMembers() {
  const { user } = useAuth();
  const familyId = user?.familyId;
  return useApiResource(familyId ? () => FamilyRepository.getMembers(familyId) : null, [familyId], 'Could not load family members.').data ?? [];
}

/** Members as two columns of checkboxes (names wrap, never truncate). */
const MemberChecklist: React.FC<{ selected: string[]; onChange: (ids: string[]) => void; legend: React.ReactNode }> = ({ selected, onChange, legend }) => {
  const members = useMembers();
  return (
    <FFFormSection title={legend}>
      <FFCheckGrid>
        {members.map((member) => {
          const id = familyMemberIdOf(member);
          const checked = selected.includes(id);
          return (
            <FFCheckRow key={id} checked={checked}
              onChange={() => onChange(checked ? selected.filter((value) => value !== id) : [...selected, id])}>
              {member.name}
            </FFCheckRow>
          );
        })}
      </FFCheckGrid>
    </FFFormSection>
  );
};

/** AC-05 · FF-050 */
export const SafeZoneRulesScreen: React.FC = () => {
  const config = useConfig<SafeZoneRules>(AdvancedConfigRepository.getSafeZoneRules, AdvancedConfigRepository.saveSafeZoneRules, 'Could not load safe zone rules.');
  const zoneTypes = useApiResource(() => getMasters('SafeZoneType'), [], 'Could not load zone types.').data ?? [];
  return (
    <Frame title="Safe zone rules" config={config}>
      {(draft, set) => (
        <FFFormCard>
          <FFFormSection title="Default radius by zone type (50–500 m)">
            <FFFieldGrid>
              {zoneTypes.map((type) => (
                <FFInlineField key={type.code} label={type.name}>
                  <input type="number" min={50} max={500} step={10} inputMode="numeric" className={`${inlineFieldClass} w-16`}
                    value={draft.defaultRadiusMetres[type.code] ?? 150}
                    onChange={(event) => set({ ...draft, defaultRadiusMetres: { ...draft.defaultRadiusMetres, [type.code]: Number(event.target.value) } })} />
                </FFInlineField>
              ))}
            </FFFieldGrid>
          </FFFormSection>
          <FFInlineField label="Late-arrival alert time" hint="(optional)">
            <input type="time" className={`${inlineFieldClass} w-36`} value={draft.defaultLateAlertTime ?? ''}
              onChange={(event) => set({ ...draft, defaultLateAlertTime: event.target.value || null })} />
          </FFInlineField>
          <MemberChecklist legend={<>Tracked by default <span className="font-normal">(none ticked = everyone)</span></>}
            selected={draft.defaultTrackedMemberIds} onChange={(ids) => set({ ...draft, defaultTrackedMemberIds: ids })} />
        </FFFormCard>
      )}
    </Frame>
  );
};

/** AC-07 · FF-051 */
export const ReportAutomationScreen: React.FC = () => {
  const config = useConfig<ReportAutomation>(AdvancedConfigRepository.getReportAutomation, AdvancedConfigRepository.saveReportAutomation, 'Could not load report settings.');
  return (
    <Frame title="Report automation" config={config}>
      {(draft, set) => (
        <FFFormCard>
          <FFFieldGrid>
            <label className={labelClass}>Weekly digest day
              <select className={stackedFieldClass} value={draft.weeklyDigestDay} onChange={(event) => set({ ...draft, weeklyDigestDay: event.target.value })}>
                {WEEK_DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
              </select>
            </label>
            <label className={labelClass}>Time
              <input type="time" className={stackedFieldClass} value={draft.weeklyDigestTime} onChange={(event) => set({ ...draft, weeklyDigestTime: event.target.value })} />
            </label>
          </FFFieldGrid>
          <FFInlineField label="Monthly report closes on day" hint="(1–28)">
            <input type="number" min={1} max={28} inputMode="numeric" className={`${inlineFieldClass} w-16`} value={draft.monthlyCutoffDay}
              onChange={(event) => set({ ...draft, monthlyCutoffDay: Number(event.target.value) })} />
          </FFInlineField>
          <FFFormSection title="In the weekly digest">
            <FFCheckGrid>
              {DIGEST_MODULES.map((module) => {
                const checked = draft.digestModules.includes(module);
                return (
                  <FFCheckRow key={module} checked={checked}
                    onChange={() => set({ ...draft, digestModules: checked ? draft.digestModules.filter((m) => m !== module) : [...draft.digestModules, module] })}>
                    {module}
                  </FFCheckRow>
                );
              })}
            </FFCheckGrid>
          </FFFormSection>
          <FFInlineField label="Offer to share the digest to the family WhatsApp group">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={draft.autoShareWhatsApp}
              onChange={(event) => set({ ...draft, autoShareWhatsApp: event.target.checked })} />
          </FFInlineField>
        </FFFormCard>
      )}
    </Frame>
  );
};

/** Escalation · FF-052 */
export const EscalationSettingsScreen: React.FC = () => {
  const config = useConfig<EscalationConfig>(AdvancedConfigRepository.getEscalation, AdvancedConfigRepository.saveEscalation, 'Could not load escalation settings.');
  return (
    <Frame title="Escalation" config={config}>
      {(draft, set) => (
        <FFFormCard>
          <FFInlineField label="Escalate urgent alerts">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={draft.enabled} onChange={(event) => set({ ...draft, enabled: event.target.checked })} />
          </FFInlineField>
          <FFInlineField label="If nobody responds within" hint="(5–60 min)">
            <input type="number" min={5} max={60} inputMode="numeric" className={`${inlineFieldClass} w-16`} value={draft.waitMinutes}
              onChange={(event) => set({ ...draft, waitMinutes: Number(event.target.value) })} />
          </FFInlineField>
          <MemberChecklist legend="Escalate to" selected={draft.escalateToMemberIds} onChange={(ids) => set({ ...draft, escalateToMemberIds: ids })} />
          <FFFieldGrid>
            <label className={labelClass}>Backup contact name
              <input className={stackedFieldClass} maxLength={100} value={draft.backupContactName ?? ''} onChange={(event) => set({ ...draft, backupContactName: event.target.value || null })} />
            </label>
            <label className={labelClass}>Backup contact mobile
              <div className="mt-1 flex items-center gap-1.5">
                <span className="font-body text-sm font-semibold text-primary">+91</span>
                <input type="tel" inputMode="numeric" maxLength={10} className={`${stackedFieldClass} mt-0 min-w-0`}
                  value={(draft.backupContactPhone ?? '').replace(/^\+91/, '')}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '').slice(0, 10);
                    set({ ...draft, backupContactPhone: digits ? `+91${digits}` : null });
                  }} />
              </div>
            </label>
          </FFFieldGrid>
        </FFFormCard>
      )}
    </Frame>
  );
};

/** AC-03 · FF-049 */
export const DocumentCategoryConfigScreen: React.FC = () => {
  const config = useConfig<DocumentCategoryConfig[]>(AdvancedConfigRepository.getDocumentCategories, AdvancedConfigRepository.saveDocumentCategories, 'Could not load document categories.');
  const move = (list: DocumentCategoryConfig[], index: number, by: number) => {
    const next = [...list];
    const [item] = next.splice(index, 1);
    next.splice(index + by, 0, item);
    return next.map((category, position) => ({ ...category, sortOrder: position + 1 }));
  };
  const moveButton = 'flex size-11 shrink-0 items-center justify-center rounded-xl border border-primary/20 font-body text-sm font-bold text-primary disabled:opacity-40';
  return (
    <Frame title="Document categories" config={config}>
      {(draft, set) => (
        <FFFormCard className="divide-y divide-black/5 [&>*]:py-3 [&>*:first-child]:pt-0 [&>*:last-child]:pb-0">
          {draft.map((category, index) => {
            const update = (patch: Partial<DocumentCategoryConfig>) => set(draft.map((c) => (c.code === category.code ? { ...c, ...patch } : c)));
            return (
              <div key={category.code} className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <input aria-label={`Name for ${category.code}`} className={`${stackedFieldClass} mt-0 min-w-0 flex-1`} maxLength={60} value={category.displayName}
                    onChange={(event) => update({ displayName: event.target.value })} />
                  <button type="button" className={moveButton} aria-label="Move up" disabled={index === 0} onClick={() => set(move(draft, index, -1))}>↑</button>
                  <button type="button" className={moveButton} aria-label="Move down" disabled={index === draft.length - 1} onClick={() => set(move(draft, index, 1))}>↓</button>
                </div>
                <FFFieldGrid>
                  <FFCheckRow checked={category.isEnabled} onChange={(checked) => update({ isEnabled: checked })}>Shown</FFCheckRow>
                  <FFCheckRow checked={category.trackExpiry} onChange={(checked) => update({ trackExpiry: checked })}>Track expiry</FFCheckRow>
                  <label className={labelClass}>Remind (days before)
                    <input type="number" min={1} max={365} inputMode="numeric" className={stackedFieldClass} value={category.expiryLeadDays}
                      onChange={(event) => update({ expiryLeadDays: Number(event.target.value) })} />
                  </label>
                  <label className={labelClass}>Visible to
                    <select className={stackedFieldClass} value={category.defaultVisibility} onChange={(event) => update({ defaultVisibility: event.target.value })}>
                      {DOCUMENT_VISIBILITY.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
                    </select>
                  </label>
                </FFFieldGrid>
              </div>
            );
          })}
        </FFFormCard>
      )}
    </Frame>
  );
};
