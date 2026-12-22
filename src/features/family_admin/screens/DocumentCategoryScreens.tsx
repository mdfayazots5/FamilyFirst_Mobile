import React, { useMemo, useState } from 'react';
import { isAxiosError } from 'axios';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import type { ApiResponse } from '../../../core/network/apiTypes';
import {
  AdvancedConfigRepository,
  DOCUMENT_VISIBILITY,
  type DocumentCategoryConfig,
} from '../repositories/AdvancedConfigRepository';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormCard, FFFormMessage, FFFormSection, FFInlineField, FFSwitchField, inlineFieldClass, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';

/**
 * Document categories (FF-171): a list of rows (name, "Shown · remind 30 days before · Parents"). The categories are
 * fixed by the product, so there is no Add. A row opens its own edit page (/family-admin/document-categories/:code),
 * where the name, switches, reminder, visibility and position are changed and saved.
 */
const visibilityLabel = (code: string) => DOCUMENT_VISIBILITY.find((option) => option.code === code)?.label ?? code;
const bySort = (list: DocumentCategoryConfig[]) => [...list].sort((a, b) => a.sortOrder - b.sortOrder);

function useCategories() {
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource<DocumentCategoryConfig[]>(
    familyId ? () => AdvancedConfigRepository.getDocumentCategories(familyId) : null,
    [familyId],
    'Could not load document categories.',
  );
  const categories = useMemo(() => bySort(resource.data ?? []), [resource.data]);
  return { familyId, resource, categories };
}

export const DocumentCategoryConfigScreen: React.FC = () => {
  const navigate = useNavigate();
  const { familyId, resource, categories } = useCategories();
  return (
    <div className="page-enter">
      <FFPageHeader title="Document categories" />
      <main className="space-y-3">
        {resource.isLoading ? <FFShimmer className="h-48 rounded-ff" /> : null}
        {!resource.isLoading && resource.error ? (
          <FFErrorState message={resource.error} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
        ) : null}
        {!resource.isLoading && !resource.error && categories.length > 0 ? (
          <FFListCard>
            {categories.map((category) => (
              <FFListRow
                key={category.code}
                title={category.displayName}
                subtitle={[
                  category.trackExpiry ? `Remind ${category.expiryLeadDays} days before expiry` : 'No expiry reminder',
                  visibilityLabel(category.defaultVisibility),
                ].join(' · ')}
                badge={category.isEnabled ? undefined : <FFBadge variant="gray">Hidden</FFBadge>}
                onClick={() => navigate(`/family-admin/document-categories/${encodeURIComponent(category.code)}`)}
              />
            ))}
          </FFListCard>
        ) : null}
        {!resource.isLoading && !resource.error && categories.length === 0 ? (
          <FFEmptyState title="No categories" message="Document categories are not available for this family yet." />
        ) : null}
      </main>
    </div>
  );
};

const CategoryForm: React.FC<{ familyId: string; category: DocumentCategoryConfig; all: DocumentCategoryConfig[] }> = ({ familyId, category, all }) => {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<DocumentCategoryConfig>(category);
  const [order, setOrder] = useState<string[]>(() => all.map((item) => item.code));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const position = order.indexOf(category.code);
  const set = (patch: Partial<DocumentCategoryConfig>) => { setDraft((current) => ({ ...current, ...patch })); setError(''); };
  const move = (by: number) => {
    const next = [...order];
    const [code] = next.splice(position, 1);
    next.splice(position + by, 0, code);
    setOrder(next);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!draft.displayName.trim()) { setError('Enter a name for this category.'); return; }
    if (!Number.isFinite(draft.expiryLeadDays) || draft.expiryLeadDays < 1 || draft.expiryLeadDays > 365) { setError('Remind between 1 and 365 days before.'); return; }
    setSaving(true);
    setError('');
    try {
      const merged = all.map((item) => (item.code === draft.code ? { ...draft, displayName: draft.displayName.trim() } : item));
      const ordered = order.map((code, index) => ({ ...merged.find((item) => item.code === code)!, sortOrder: index + 1 }));
      await AdvancedConfigRepository.saveDocumentCategories(familyId, ordered);
      navigate('/family-admin/document-categories', { replace: true });
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.map((item) => item.message).filter(Boolean).join(' ') || response?.message || 'Could not save. Please try again.');
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} noValidate aria-label="Edit document category" className="space-y-3">
      <fieldset disabled={saving}>
        <FFFormCard>
          <label className={labelClass}>Name
            <input className={stackedFieldClass} maxLength={60} value={draft.displayName} onChange={(event) => set({ displayName: event.target.value })} />
          </label>
          <FFSwitchField label="Shown" hint="(visible in the vault)" checked={draft.isEnabled} onChange={(checked) => set({ isEnabled: checked })} ariaLabel="Shown" />
          <FFSwitchField label="Track expiry" hint="(send reminders)" checked={draft.trackExpiry} onChange={(checked) => set({ trackExpiry: checked })} ariaLabel="Track expiry" />
          <FFInlineField label="Remind" hint="(days before)">
            <input type="number" min={1} max={365} inputMode="numeric" className={`${inlineFieldClass} w-20`} value={draft.expiryLeadDays}
              onChange={(event) => set({ expiryLeadDays: Number(event.target.value) })} />
          </FFInlineField>
          <label className={labelClass}>Visible to
            <select className={stackedFieldClass} value={draft.defaultVisibility} onChange={(event) => set({ defaultVisibility: event.target.value })}>
              {DOCUMENT_VISIBILITY.map((option) => <option key={option.code} value={option.code}>{option.label}</option>)}
            </select>
          </label>
          <FFFormSection title="Position in the list" hint={`· ${position + 1} of ${order.length}`}>
            <div className="grid grid-cols-2 gap-2">
              <FFButton type="button" variant="outline" icon={<ArrowUp className="h-4 w-4" />} disabled={position <= 0} onClick={() => move(-1)}>Move up</FFButton>
              <FFButton type="button" variant="outline" icon={<ArrowDown className="h-4 w-4" />} disabled={position >= order.length - 1} onClick={() => move(1)}>Move down</FFButton>
            </div>
          </FFFormSection>
        </FFFormCard>
      </fieldset>
      {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
      <div className="grid grid-cols-2 gap-2">
        <FFButton type="button" variant="outline" disabled={saving} onClick={() => navigate('/family-admin/document-categories', { replace: true })}>Cancel</FFButton>
        <FFButton type="submit" isLoading={saving}>Save</FFButton>
      </div>
    </form>
  );
};

export const DocumentCategoryEditScreen: React.FC = () => {
  const { code } = useParams();
  const navigate = useNavigate();
  const { familyId, resource, categories } = useCategories();
  const category = categories.find((item) => item.code === code);
  return (
    <div className="page-enter">
      <FFPageHeader title="Edit category" />
      <main>
        {resource.isLoading ? <FFShimmer className="h-48 rounded-ff" /> : null}
        {!resource.isLoading && resource.error ? <FFErrorState message={resource.error} type={resource.errorKind} onRetry={resource.reload} /> : null}
        {!resource.isLoading && !resource.error && !category ? (
          <FFEmptyState title="Category not found" message="This document category is not available."
            actionLabel="Back to categories" onAction={() => navigate('/family-admin/document-categories')} />
        ) : null}
        {category && familyId ? <CategoryForm familyId={familyId} category={category} all={categories} /> : null}
      </main>
    </div>
  );
};
