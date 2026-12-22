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
import FFCard from '../../../shared/components/FFCard';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';

/** Level 2 Advanced Admin Configuration screens (Product Document §13): FF-049, FF-050, FF-051, FF-052. */

const field = 'mt-1 w-full rounded-xl border border-primary/20 bg-white px-3 font-body text-sm text-primary';
const label = 'block font-body text-[13px] font-semibold text-primary';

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
            {message ? <p role={message.ok ? 'status' : 'alert'} className={`font-body text-sm ${message.ok ? 'text-success' : 'text-alert'}`}>{message.text}</p> : null}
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

const MemberChecklist: React.FC<{ selected: string[]; onChange: (ids: string[]) => void; legend: string }> = ({ selected, onChange, legend }) => {
  const members = useMembers();
  return (
    <FFCard className="space-y-2 p-4">
      <p className={label}>{legend}</p>
      {members.map((member) => {
        const id = familyMemberIdOf(member);
        const checked = selected.includes(id);
        return (
          <label key={id} className="flex min-h-11 items-center gap-3 font-body text-sm text-primary">
            <input type="checkbox" className="size-5 accent-primary" checked={checked}
              onChange={() => onChange(checked ? selected.filter((value) => value !== id) : [...selected, id])} />
            {member.name}
          </label>
        );
      })}
    </FFCard>
  );
};

/** AC-05 · FF-050 */
export const SafeZoneRulesScreen: React.FC = () => {
  const config = useConfig<SafeZoneRules>(AdvancedConfigRepository.getSafeZoneRules, AdvancedConfigRepository.saveSafeZoneRules, 'Could not load safe zone rules.');
  const zoneTypes = useApiResource(() => getMasters('SafeZoneType'), [], 'Could not load zone types.').data ?? [];
  return (
    <Frame title="Safe zone rules" config={config}>
      {(draft, set) => (
        <>
          <FFCard className="space-y-3 p-4">
            <p className={label}>Default radius by zone type (50–500 m)</p>
            {zoneTypes.map((type) => (
              <label key={type.code} className="flex items-center justify-between gap-3 font-body text-sm text-primary">
                {type.name}
                <input type="number" min={50} max={500} step={10} inputMode="numeric" className={`${field} w-28 text-right`}
                  value={draft.defaultRadiusMetres[type.code] ?? 150}
                  onChange={(event) => set({ ...draft, defaultRadiusMetres: { ...draft.defaultRadiusMetres, [type.code]: Number(event.target.value) } })} />
              </label>
            ))}
          </FFCard>
          <FFCard className="p-4">
            <label className={label}>Default late-arrival alert time (optional)
              <input type="time" className={field} value={draft.defaultLateAlertTime ?? ''}
                onChange={(event) => set({ ...draft, defaultLateAlertTime: event.target.value || null })} />
            </label>
          </FFCard>
          <MemberChecklist legend="Tracked by default (none ticked = everyone)" selected={draft.defaultTrackedMemberIds}
            onChange={(ids) => set({ ...draft, defaultTrackedMemberIds: ids })} />
        </>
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
        <>
          <FFCard className="grid grid-cols-2 gap-3 p-4">
            <label className={label}>Weekly digest day
              <select className={field} value={draft.weeklyDigestDay} onChange={(event) => set({ ...draft, weeklyDigestDay: event.target.value })}>
                {WEEK_DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
              </select>
            </label>
            <label className={label}>Time
              <input type="time" className={field} value={draft.weeklyDigestTime} onChange={(event) => set({ ...draft, weeklyDigestTime: event.target.value })} />
            </label>
            <label className={`${label} col-span-2`}>Monthly report closes on day (1–28)
              <input type="number" min={1} max={28} inputMode="numeric" className={field} value={draft.monthlyCutoffDay}
                onChange={(event) => set({ ...draft, monthlyCutoffDay: Number(event.target.value) })} />
            </label>
          </FFCard>
          <FFCard className="space-y-2 p-4">
            <p className={label}>In the weekly digest</p>
            {DIGEST_MODULES.map((module) => {
              const checked = draft.digestModules.includes(module);
              return (
                <label key={module} className="flex min-h-11 items-center gap-3 font-body text-sm text-primary">
                  <input type="checkbox" className="size-5 accent-primary" checked={checked}
                    onChange={() => set({ ...draft, digestModules: checked ? draft.digestModules.filter((m) => m !== module) : [...draft.digestModules, module] })} />
                  {module}
                </label>
              );
            })}
          </FFCard>
          <FFCard className="p-4">
            <label className="flex min-h-11 items-center justify-between gap-3 font-body text-sm text-primary">
              Offer to share the digest to the family WhatsApp group
              <input type="checkbox" className="size-5 accent-primary" checked={draft.autoShareWhatsApp}
                onChange={(event) => set({ ...draft, autoShareWhatsApp: event.target.checked })} />
            </label>
          </FFCard>
        </>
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
        <>
          <FFCard className="space-y-3 p-4">
            <label className="flex min-h-11 items-center justify-between gap-3 font-body text-sm font-semibold text-primary">
              Escalate urgent alerts
              <input type="checkbox" className="size-5 accent-primary" checked={draft.enabled} onChange={(event) => set({ ...draft, enabled: event.target.checked })} />
            </label>
            <label className={label}>If nobody responds within (5–60 minutes)
              <input type="number" min={5} max={60} inputMode="numeric" className={field} value={draft.waitMinutes}
                onChange={(event) => set({ ...draft, waitMinutes: Number(event.target.value) })} />
            </label>
          </FFCard>
          <MemberChecklist legend="Escalate to" selected={draft.escalateToMemberIds} onChange={(ids) => set({ ...draft, escalateToMemberIds: ids })} />
          <FFCard className="space-y-3 p-4">
            <label className={label}>Backup contact name
              <input className={field} maxLength={100} value={draft.backupContactName ?? ''} onChange={(event) => set({ ...draft, backupContactName: event.target.value || null })} />
            </label>
            <label className={label}>Backup contact mobile
              <div className="mt-1 flex items-center gap-2">
                <span className="font-body text-sm font-semibold text-primary">+91</span>
                <input type="tel" inputMode="numeric" maxLength={10} className={field.replace('mt-1 ', '')}
                  value={(draft.backupContactPhone ?? '').replace(/^\+91/, '')}
                  onChange={(event) => {
                    const digits = event.target.value.replace(/\D/g, '').slice(0, 10);
                    set({ ...draft, backupContactPhone: digits ? `+91${digits}` : null });
                  }} />
              </div>
            </label>
          </FFCard>
        </>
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
  return (
    <Frame title="Document categories" config={config}>
      {(draft, set) => (
        <>
          {draft.map((category, index) => {
            const update = (patch: Partial<DocumentCategoryConfig>) => set(draft.map((c) => (c.code === category.code ? { ...c, ...patch } : c)));
            return (
              <FFCard key={category.code} className="space-y-2 p-4">
                <div className="flex items-center gap-2">
                  <input aria-label={`Name for ${category.code}`} className={`${field.replace('mt-1 ', '')} flex-1`} maxLength={60} value={category.displayName}
                    onChange={(event) => update({ displayName: event.target.value })} />
                  <FFButton type="button" size="sm" variant="outline" aria-label="Move up" disabled={index === 0} onClick={() => set(move(draft, index, -1))}>↑</FFButton>
                  <FFButton type="button" size="sm" variant="outline" aria-label="Move down" disabled={index === draft.length - 1} onClick={() => set(move(draft, index, 1))}>↓</FFButton>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex min-h-11 items-center gap-2 font-body text-sm text-primary">
                    <input type="checkbox" className="size-5 accent-primary" checked={category.isEnabled} onChange={(event) => update({ isEnabled: event.target.checked })} /> Shown
                  </label>
                  <label className="flex min-h-11 items-center gap-2 font-body text-sm text-primary">
                    <input type="checkbox" className="size-5 accent-primary" checked={category.trackExpiry} onChange={(event) => update({ trackExpiry: event.target.checked })} /> Track expiry
                  </label>
                  <label className={label}>Remind (days before)
                    <input type="number" min={1} max={365} inputMode="numeric" className={field} value={category.expiryLeadDays}
                      onChange={(event) => update({ expiryLeadDays: Number(event.target.value) })} />
                  </label>
                  <label className={label}>Visible to
                    <select className={field} value={category.defaultVisibility} onChange={(event) => update({ defaultVisibility: event.target.value })}>
                      {DOCUMENT_VISIBILITY.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
                    </select>
                  </label>
                </div>
              </FFCard>
            );
          })}
        </>
      )}
    </Frame>
  );
};
