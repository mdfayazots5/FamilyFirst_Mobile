import apiClient from '../../../core/network/apiClient';
import { MasterApiReference, resolvePath } from '../../../core/api/MasterApiReference';
import type { ApiResponse } from '../../../core/network/apiTypes';
import { requireApiData } from '../../../core/network/apiTypes';

export interface FamilyGoal {
  id: string;
  title: string;
  description: string;
  targetValue: number;
  currentValue: number;
  unit: string;
  deadline: string;
  reward: string;
  status: 'Active' | 'Completed' | 'Failed';
}

/** FamilyGoalDto (API/…/DTOs/FamilyGoals) → FamilyGoal, with safe defaults: never a raw cast (contract-drift guard). */
export function mapFamilyGoalDto(raw: unknown): FamilyGoal {
  const dto = (raw ?? {}) as Record<string, unknown>;
  const text = (key: string) => {
    const value = dto[key] ?? dto[key.charAt(0).toUpperCase() + key.slice(1)];
    return typeof value === 'string' ? value : '';
  };
  const num = (key: string) => {
    const value = Number(dto[key] ?? dto[key.charAt(0).toUpperCase() + key.slice(1)]);
    return Number.isFinite(value) ? value : 0;
  };
  const status = text('status');
  return {
    id: text('id'),
    title: text('title'),
    description: text('description'),
    targetValue: num('targetValue'),
    currentValue: num('currentValue'),
    unit: text('unit'),
    deadline: text('deadline'),
    reward: text('reward'),
    status: status === 'Completed' || status === 'Failed' ? status : 'Active',
  };
}

export const FamilyGoalRepository = {
  getGoals: async (familyId: string): Promise<FamilyGoal[]> => {
    const response = await apiClient.get<ApiResponse<unknown[]>>(
      resolvePath(MasterApiReference.Families.Goals, { familyId }),
    );
    return (Array.isArray(response.data.data) ? response.data.data : []).map(mapFamilyGoalDto);
  },

  createGoal: async (familyId: string, data: Partial<FamilyGoal>): Promise<FamilyGoal> => {
    const response = await apiClient.post<ApiResponse<FamilyGoal>>(
      resolvePath(MasterApiReference.Families.Goals, { familyId }),
      data,
    );
    return mapFamilyGoalDto(requireApiData(response.data, 'FamilyGoalRepository.createGoal'));
  },

  updateGoal: async (familyId: string, goalId: string, data: Partial<FamilyGoal>): Promise<FamilyGoal> => {
    const response = await apiClient.put<ApiResponse<FamilyGoal>>(
      resolvePath(MasterApiReference.Families.Goal, { familyId, goalId }),
      data,
    );
    return mapFamilyGoalDto(requireApiData(response.data, 'FamilyGoalRepository.updateGoal'));
  },

  /** DELETE /families/{familyId}/goals/{goalId} → ApiResponse<bool> (soft delete; FamilyAdmin or the creating Parent). */
  deleteGoal: async (familyId: string, goalId: string): Promise<boolean> => {
    const response = await apiClient.delete<ApiResponse<boolean>>(
      resolvePath(MasterApiReference.Families.Goal, { familyId, goalId }),
    );
    return response.data.data === true;
  }
};
