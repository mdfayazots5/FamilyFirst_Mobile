import { useRef, useState } from 'react';
import { isAxiosError } from 'axios';
import { ClipboardList, Search } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApiResource } from '../../../core/hooks/useApiResource';
import type { ApiResponse } from '../../../core/network/apiTypes';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFStepForm from '../../../shared/components/FFStepForm';
import { TaskRepository, type PillarTag } from '../../tasks/repositories/TaskRepository';
import { AdminRepository, type TaskTemplate } from '../repositories/AdminRepository';
import { toLocalIsoDate } from '../../../core/utils/format';

const timeBlocks = [
  { value: 1, label: 'Morning' },
  { value: 3, label: 'Evening' },
  { value: 4, label: 'Night' },
] as const;
const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const inputClass = 'mt-1 w-full rounded-xl border border-primary/20 bg-white px-3 text-sm text-primary';

export default function TaskTemplatesScreen() {
  const navigate = useNavigate();
  const templates = useApiResource(AdminRepository.getTaskTemplates, [], 'Could not load task templates.');
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const matchingTemplates = templates.data?.filter(template =>
    [template.taskName, template.category, template.ageGroup].some(value => value?.toLowerCase().includes(query)),
  ) ?? [];

  return (
    <div className="pb-20">
      <FFPageHeader title="Task Templates" subtitle="Routine templates for families" />

      <main className="page-enter space-y-3">
        {templates.data?.length ? (
          <label className="flex items-center gap-2 rounded-xl border border-primary/20 bg-white px-3">
            <Search className="h-4 w-4 text-gray-500" aria-hidden="true" />
            <input type="search" aria-label="Search templates" placeholder="Search by name, category, or age group"
              className="ff-field-free h-11 w-full bg-transparent text-sm text-primary outline-none"
              value={search} onChange={event => setSearch(event.target.value)} />
          </label>
        ) : null}

        {templates.isLoading ? (
          <FFShimmer className="h-36 rounded-ff" />
        ) : templates.error ? (
          <FFErrorState message={templates.error} type={templates.errorKind} onRetry={templates.reload} />
        ) : matchingTemplates.length ? (
          <FFListCard>
            {matchingTemplates.map(template => (
              <FFListRow
                key={template.templateId}
                leading={<span className="flex size-9 items-center justify-center rounded-xl bg-primary/10 text-primary"><ClipboardList className="h-4 w-4" aria-hidden="true" /></span>}
                title={template.taskName}
                subtitle={[template.category, template.ageGroup ? `Age ${template.ageGroup}` : 'All ages', `${template.durationMinutes} min`, `${template.coinValue} coins`].join(' · ')}
                onClick={() => navigate(`/admin/task-templates/${template.templateId}`)}
              />
            ))}
          </FFListCard>
        ) : (
          <FFEmptyState icon={<ClipboardList className="h-8 w-8 text-gray-400" />}
            title={query ? 'No matching templates' : 'No templates'}
            message={query ? 'Try a different search.' : 'Add a task template to start the catalog.'}
            actionLabel={!query ? 'Add Template' : undefined}
            onAction={!query ? () => navigate('/admin/task-templates/new') : undefined} />
        )}
      </main>

      {!templates.isLoading && !templates.error ? <FFFab label="Add task template" onClick={() => navigate('/admin/task-templates/new')} /> : null}
    </div>
  );
}

/** Task template Details (FF-171): /admin/task-templates/:templateId. Templates can be added but not edited by the API. */
export function TaskTemplateDetailScreen() {
  const { templateId } = useParams();
  const navigate = useNavigate();
  const templates = useApiResource(AdminRepository.getTaskTemplates, [], 'Could not load task templates.');
  const template = (templates.data ?? []).find(item => item.templateId === templateId);
  return (
    <div className="page-enter">
      <FFPageHeader title="Template details" />
      <main className="space-y-3">
        {templates.isLoading ? <FFShimmer className="h-40 rounded-ff" /> : null}
        {!templates.isLoading && templates.error ? <FFErrorState message={templates.error} type={templates.errorKind} onRetry={templates.reload} /> : null}
        {!templates.isLoading && !templates.error && !template ? (
          <FFEmptyState title="Template not found" message="This template is no longer in the catalog."
            actionLabel="Back to templates" onAction={() => navigate('/admin/task-templates')} />
        ) : null}
        {template ? (
          <FFDetailRows rows={[
            { label: 'Task', value: template.taskName },
            { label: 'Category', value: template.category },
            { label: 'Age group', value: template.ageGroup || 'All ages' },
            { label: 'Time of day', value: timeBlocks.find(block => block.value === template.timeBlock)?.label },
            { label: 'Duration', value: `${template.durationMinutes} min` },
            { label: 'Coins', value: `${template.coinValue} coins` },
            { label: 'Focus area', value: template.pillarTag },
            { label: 'Photo proof', value: template.isPhotoRequired ? 'Required' : 'Not required' },
            { label: 'Instructions', value: template.instructions },
          ]} />
        ) : null}
      </main>
    </div>
  );
}

export function TaskTemplateAddScreen() {
  const navigate = useNavigate();
  return (
    <div className="page-enter">
      <FFPageHeader title="New task template" />
      <main>
        <TemplateForm onCancel={() => navigate('/admin/task-templates', { replace: true })} onCreated={() => navigate('/admin/task-templates', { replace: true })} />
      </main>
    </div>
  );
}

/** Two steps (FF-176 N4): the task itself, then when and how it repeats. Each step fits one phone screen. */
function TemplateForm({ onCancel, onCreated }: { onCancel: () => void; onCreated: (template: TaskTemplate) => void }) {
  // Focus areas come from the live PillarTag lookup (FF-078).
  const pillars = useApiResource(TaskRepository.getPillarTags, [], 'Could not load focus areas.');
  const [draft, setDraft] = useState({
    taskName: '', category: '', ageGroup: '', timeBlock: 1 as number, duration: '15', coins: '10',
    pillar: '', activeFrom: toLocalIsoDate(), instructions: '', photo: false, isRecurring: true,
  });
  const [recurringDays, setRecurringDays] = useState(() => weekdays.map((_, index) => index + 1));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const set = <K extends keyof typeof draft>(key: K, value: (typeof draft)[K]) => setDraft((current) => ({ ...current, [key]: value }));

  const save = async () => {
    if (pending.current) return;
    pending.current = true;
    setIsSaving(true);
    setError('');
    try {
      const created = await AdminRepository.createTaskTemplate({
        taskName: draft.taskName.trim(),
        category: draft.category.trim(),
        ageGroup: draft.ageGroup.trim() || undefined,
        instructions: draft.instructions.trim() || undefined,
        timeBlock: timeBlocks.find(block => block.value === draft.timeBlock)?.value ?? 1,
        durationMinutes: Number(draft.duration),
        coinValue: Number(draft.coins),
        pillarTag: (draft.pillar || undefined) as PillarTag | undefined,
        isPhotoRequired: draft.photo,
        isRecurring: draft.isRecurring,
        recurringDays: draft.isRecurring ? [...recurringDays].sort((a, b) => a - b) : [],
        activeFromDate: draft.activeFrom,
      });
      onCreated(created);
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.map(item => item.message).join(' ') || response?.message || 'Could not save the template. Please try again.');
    } finally {
      pending.current = false;
      setIsSaving(false);
    }
  };

  return (
    <FFStepForm
      ariaLabel="New task template"
      submitLabel="Save template"
      isSubmitting={isSaving}
      error={error}
      onCancel={onCancel}
      onSubmit={() => void save()}
      steps={[
        {
          title: 'The task',
          validate: () => {
            if (draft.taskName.trim().length < 2) return 'Enter a task name of at least two characters.';
            if (!draft.category.trim()) return 'Enter a category, for example Study or Home.';
            const duration = Number(draft.duration);
            const coins = Number(draft.coins);
            if (!(duration >= 5 && duration <= 120)) return 'Duration must be between 5 and 120 minutes.';
            if (!(coins >= 5 && coins <= 200)) return 'Coins must be between 5 and 200.';
            return null;
          },
          content: (
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              <label className="col-span-2 text-[13px] font-semibold text-primary">
                Task name
                <input value={draft.taskName} onChange={(e) => set('taskName', e.target.value)} className={inputClass} maxLength={200} autoFocus />
              </label>
              <label className="text-[13px] font-semibold text-primary">
                Category
                <input value={draft.category} onChange={(e) => set('category', e.target.value)} className={inputClass} maxLength={50} placeholder="e.g. Study" />
              </label>
              <label className="text-[13px] font-semibold text-primary">
                Age group
                <input value={draft.ageGroup} onChange={(e) => set('ageGroup', e.target.value)} className={inputClass} placeholder="e.g. 8–12 (optional)" maxLength={50} />
              </label>
              <label className="text-[13px] font-semibold text-primary">
                Time of day
                <select value={draft.timeBlock} onChange={(e) => set('timeBlock', Number(e.target.value))} className={inputClass}>
                  {timeBlocks.map(block => <option key={block.value} value={block.value}>{block.label}</option>)}
                </select>
              </label>
              <label className="text-[13px] font-semibold text-primary">
                Minutes
                <input type="number" inputMode="numeric" value={draft.duration} onChange={(e) => set('duration', e.target.value)} className={inputClass} min={5} max={120} />
              </label>
              <label className="text-[13px] font-semibold text-primary">
                Coins
                <input type="number" inputMode="numeric" value={draft.coins} onChange={(e) => set('coins', e.target.value)} className={inputClass} min={5} max={200} />
              </label>
              <label className="text-[13px] font-semibold text-primary">
                Focus area
                <select value={draft.pillar} onChange={(e) => set('pillar', e.target.value)} className={inputClass}>
                  <option value="">None</option>
                  {(pillars.data ?? []).map(tag => <option key={tag.code} value={tag.code}>{tag.label}</option>)}
                </select>
              </label>
            </div>
          ),
        },
        {
          title: 'When and how',
          validate: () => {
            if (!draft.activeFrom) return 'Choose the date this template starts.';
            if (draft.isRecurring && recurringDays.length === 0) return 'Choose at least one day, or turn off repeating.';
            return null;
          },
          content: (
            <div className="space-y-3">
              <label className="block text-[13px] font-semibold text-primary">
                Active from
                <input type="date" value={draft.activeFrom} onChange={(e) => set('activeFrom', e.target.value)} className={inputClass} />
              </label>
              <label className="flex min-h-11 items-center gap-2 text-[13px] font-semibold text-primary">
                <input type="checkbox" className="accent-primary" checked={draft.isRecurring} onChange={event => set('isRecurring', event.target.checked)} /> Repeat weekly
              </label>
              {draft.isRecurring && (
                <fieldset>
                  <legend className="mb-2 text-sm font-semibold text-primary">Repeat on</legend>
                  <div className="flex flex-wrap gap-2">
                    {weekdays.map((day, index) => {
                      const id = index + 1;
                      return (
                        <label key={day} className="flex items-center gap-2 rounded-xl border border-primary/15 px-3 py-2 text-sm text-primary">
                          <input type="checkbox" className="accent-primary" checked={recurringDays.includes(id)}
                            onChange={event => setRecurringDays(event.target.checked ? [...recurringDays, id] : recurringDays.filter(item => item !== id))} />
                          {day}
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              )}
              <label className="flex min-h-11 items-center gap-2 text-[13px] font-semibold text-primary">
                <input type="checkbox" className="accent-primary" checked={draft.photo} onChange={(e) => set('photo', e.target.checked)} /> Require photo evidence
              </label>
              <label className="block text-[13px] font-semibold text-primary">
                Instructions
                <textarea value={draft.instructions} onChange={(e) => set('instructions', e.target.value)} rows={3} maxLength={1000} className={`${inputClass} py-2`} placeholder="Optional" />
              </label>
            </div>
          ),
        },
      ]}
    />
  );
}
