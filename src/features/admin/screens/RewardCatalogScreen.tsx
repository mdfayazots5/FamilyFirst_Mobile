import { ShoppingBag } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useApiResource } from '../../../core/hooks/useApiResource';
import FFBadge from '../../../shared/components/FFBadge';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import RewardIcon from '../../../shared/components/RewardIcon';
import { AdminRepository } from '../repositories/AdminRepository';
import { useRewardCategories } from '../../parent/hooks/useRewardCategories';
import { rewardCategoryLabel } from '../../parent/repositories/RewardRepository';

/**
 * Reward catalog list (FF-171): one card of rows (icon, title, "category · coins", Available / Disabled). A row opens
 * the reward's Details page (/admin/reward-catalog/:rewardId); Add is the floating + (/admin/reward-catalog/new).
 */
export default function RewardCatalogScreen() {
  const navigate = useNavigate();
  const catalog = useApiResource(AdminRepository.getRewardCatalog, [], 'Could not load the reward catalog. Please try again.');
  const categories = useRewardCategories();

  return (
    <div className="pb-20">
      <FFPageHeader title="Reward Catalog" subtitle="Global reward templates for families" />

      <main className="page-enter space-y-3">
        {catalog.isLoading ? (
          <FFShimmer className="h-40 rounded-ff" />
        ) : catalog.error ? (
          <FFErrorState message={catalog.error} type={catalog.errorKind} onRetry={catalog.reload} />
        ) : catalog.data?.length ? (
          <FFListCard>
            {catalog.data.map(reward => (
              <FFListRow
                key={reward.id}
                leading={<span aria-hidden="true" className="flex size-9 items-center justify-center rounded-xl bg-accent/15 text-primary"><RewardIcon code={reward.icon} /></span>}
                title={reward.title}
                subtitle={[rewardCategoryLabel(reward.category, categories), `${reward.cost.toLocaleString('en-IN')} coins`].filter(Boolean).join(' · ')}
                badge={<FFBadge variant={reward.isEnabled ? 'success' : 'gray'} size="sm">{reward.isEnabled ? 'Available' : 'Disabled'}</FFBadge>}
                onClick={() => navigate(`/admin/reward-catalog/${reward.id}`)}
              />
            ))}
          </FFListCard>
        ) : (
          <FFEmptyState icon={<ShoppingBag className="h-8 w-8 text-gray-400" />} title="No rewards yet"
            message="Add a reward template for families to use." actionLabel="Add first reward" onAction={() => navigate('/admin/reward-catalog/new')} />
        )}
      </main>

      {!catalog.isLoading && !catalog.error ? <FFFab label="Add reward template" onClick={() => navigate('/admin/reward-catalog/new')} /> : null}
    </div>
  );
}
