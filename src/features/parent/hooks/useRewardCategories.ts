import { useApiResource } from '../../../core/hooks/useApiResource';
import { RewardRepository, type RewardCategoryOption } from '../repositories/RewardRepository';

/** Reward categories from the live RewardCategory lookup (FF-080). Empty until loaded; GetMasters is cached per session. */
export function useRewardCategories(): RewardCategoryOption[] {
  return useApiResource(RewardRepository.getRewardCategories, [], 'Could not load reward categories.').data ?? [];
}
