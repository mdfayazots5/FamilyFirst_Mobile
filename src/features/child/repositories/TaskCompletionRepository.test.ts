import { expect, it, vi } from 'vitest';
import apiClient from '../../../core/network/apiClient';
import { TaskRepository, type TaskItem } from '../../tasks/repositories/TaskRepository';
import { TaskCompletionRepository } from './TaskCompletionRepository';

it("lists the day's tasks that have no completion yet as 'To do' (FF-133)", async () => {
  vi.spyOn(TaskRepository, 'getTasks').mockResolvedValue([
    { id: 'brush', name: 'Brush teeth', timeBlock: 'Morning', coinValue: 5 },
    { id: 'homework', name: 'Homework', timeBlock: 'Evening', coinValue: 15 },
  ] as TaskItem[]);
  vi.spyOn(apiClient, 'get').mockResolvedValue({
    data: { succeeded: true, data: [{ completionId: 'c1', taskId: 'homework', taskName: 'Homework', status: 3, childProfileId: 'arjun' }] },
  });

  const day = await TaskCompletionRepository.getCompletions('family', 'arjun', '2026-12-22');

  expect(day.map(item => [item.id, item.taskId, item.status, item.timeBlock, item.coinValue])).toEqual([
    ['c1', 'homework', 'submitted', 'Evening', 15],
    ['task-brush', 'brush', 'pending', 'Morning', 5],
  ]);
});
