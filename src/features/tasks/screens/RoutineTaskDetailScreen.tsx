import React, { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { APP_LOCALE } from '../../../core/utils/format';
import { TaskRepository } from '../repositories/TaskRepository';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormMessage } from '../../../shared/components/FFFormParts';

const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/** Routine task Details (FF-171): /parent/routine/:childId/task/:taskId, with Edit and Delete (confirm). */
const RoutineTaskDetailScreen: React.FC = () => {
  const { childId, taskId } = useParams<{ childId: string; taskId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource(
    familyId && childId ? () => TaskRepository.getRoutineTasks(familyId, childId) : null,
    [familyId, childId],
    'We could not load this task.',
  );
  const task = (resource.data ?? []).find((item) => item.id === taskId);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    if (!familyId || !task) return;
    setDeleting(true);
    setError('');
    try {
      await TaskRepository.deleteTask(familyId, task.id);
      navigate(`/parent/routine/${childId}`, { replace: true });
    } catch {
      setError('The task could not be removed. Try again.');
      setDeleting(false);
    }
  };

  const startDate = task?.activeFromDate
    ? new Date(`${task.activeFromDate.slice(0, 10)}T00:00:00`).toLocaleDateString(APP_LOCALE, { day: 'numeric', month: 'short', year: 'numeric' })
    : '';

  return (
    <div className="page-enter">
      <FFPageHeader title="Task details" />
      <main className="space-y-3">
        {resource.isLoading ? <FFShimmer className="h-48 rounded-ff" /> : null}
        {!resource.isLoading && resource.error ? (
          <FFErrorState message={resource.error} type={resource.errorKind} onRetry={resource.reload} />
        ) : null}
        {!resource.isLoading && !resource.error && !task ? (
          <FFEmptyState title="Task not found" message="This task is no longer in the routine."
            actionLabel="Back to routine" onAction={() => navigate(`/parent/routine/${childId}`)} />
        ) : null}
        {task ? (
          <>
            <FFDetailRows rows={[
              { label: 'Task', value: task.name },
              { label: 'Time of day', value: task.timeBlock },
              { label: 'Duration', value: `${task.duration} min` },
              { label: 'Coins', value: `${task.coinValue} coins` },
              { label: 'Focus area', value: task.pillarTag },
              { label: 'Photo proof', value: task.isPhotoRequired ? 'Required' : 'Not required' },
              { label: 'Repeats', value: task.isRecurring ? task.recurringDays.map((day) => dayNames[day - 1]).filter(Boolean).join(', ') : 'One-off' },
              { label: task.isRecurring ? 'Starts' : 'Date', value: startDate },
              { label: 'Instructions', value: task.instructions },
            ]} />
            {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}
            {confirmDelete ? (
              <FFCard className="space-y-2 border border-alert/20 bg-alert/5 p-3">
                <p className="font-body text-sm text-label">Remove this task from the routine? Existing history stays intact.</p>
                <div className="grid grid-cols-2 gap-2">
                  <FFButton variant="outline" disabled={deleting} onClick={() => setConfirmDelete(false)}>Keep task</FFButton>
                  <FFButton variant="alert" isLoading={deleting} onClick={() => void remove()}>Delete task</FFButton>
                </div>
              </FFCard>
            ) : (
              <div className="space-y-2">
                <FFButton className="w-full" icon={<Pencil className="h-4 w-4" />} onClick={() => navigate(`/parent/routine/${childId}/edit/${task.id}`)}>Edit task</FFButton>
                <FFButton className="w-full text-alert-text" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => { setError(''); setConfirmDelete(true); }}>Delete task</FFButton>
              </div>
            )}
          </>
        ) : null}
      </main>
    </div>
  );
};

export default RoutineTaskDetailScreen;
