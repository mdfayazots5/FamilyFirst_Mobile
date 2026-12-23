import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, Users } from 'lucide-react';
import {
  AdminRepository,
  type AdminFamilyFilter,
} from '../repositories/AdminRepository';
import FFBadge from '../../../shared/components/FFBadge';
import FFButton from '../../../shared/components/FFButton';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFShimmer from '../../../shared/components/FFShimmer';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFSectionHeader from '../../../shared/components/FFSectionHeader';
import FFFab from '../../../shared/components/FFFab';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { APP_LOCALE } from '../../../core/utils/format';

const FamilyManagementScreen: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const searchQuery = (searchParams.get('query') ?? '').slice(0, 100);
  // Statuses come from the live AdminFamilyStatus lookup (FF-083); 'All' is the screen's no-filter choice.
  const statusOptions = ['All', ...(useApiResource(AdminRepository.getFamilyStatusOptions, [], 'Could not load statuses.').data ?? []).map(option => option.code)];
  const filterStatus = statusOptions.find(status => status === searchParams.get('status')) ?? 'All';
  const [query, setQuery] = useState(searchQuery.trim());

  useEffect(() => {
    const timeout = window.setTimeout(() => setQuery(searchQuery.trim()), 250);
    return () => window.clearTimeout(timeout);
  }, [searchQuery]);

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next, { replace: true, preventScrollReset: true });
  };

  return (
    <div className="space-y-4 pb-20 page-enter">

      {/* FF-174: only the SuperAdmin adds a family (with its FamilyAdmin and first PIN). */}
      <FFFab label="Add family" onClick={() => navigate('/admin/families/new')} />

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-label-3 w-4 h-4" />
        <input
          type="search"
          aria-label="Search families"
          maxLength={100}
          placeholder="Search families..."
          className="w-full h-12 pl-11 pr-4 bg-surface border border-separator rounded-xl font-body text-sm text-label focus:outline-none focus:ring-1 focus:ring-tint-text/20 placeholder:text-label-3"
          value={searchQuery}
          onChange={(e) => updateFilter('query', e.target.value)}
        />
      </div>

      {/* Status Filters */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {statusOptions.map(s => (
          <button
            key={s}
            type="button"
            aria-pressed={filterStatus === s}
            onClick={() => updateFilter('status', s === 'All' ? '' : s)}
            className={`flex-shrink-0 h-8 px-4 rounded-full font-body font-semibold text-xs transition-all ${
              filterStatus === s
                ? 'bg-tint text-white'
                : 'bg-surface text-label-3 border border-separator'
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      <FamilyResults key={JSON.stringify([query, filterStatus])} query={query} filterStatus={filterStatus} />
    </div>
  );
};

const getStatusVariant = (status: string): 'success' | 'accent' | 'gray' | 'alert' => {
  switch (status) {
    case 'Active':  return 'success';
    case 'Flagged': return 'alert';
    default:        return 'gray';
  }
};

const FamilyResults: React.FC<{ query: string; filterStatus: AdminFamilyFilter }> = ({ query, filterStatus }) => {
  const navigate = useNavigate();
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const pendingPage = useRef<AbortController | null>(null);
  const filters = { query: query || undefined, status: filterStatus === 'All' ? undefined : filterStatus };
  const { data, isLoading, error, reload, setData } = useApiResource(
    () => AdminRepository.getFamilies({ ...filters, page: 1 }),
    [],
    'Could not load families. Please try again.',
  );

  useEffect(() => () => pendingPage.current?.abort(), []);

  const loadMore = async () => {
    if (!data?.hasNextPage || pendingPage.current) return;
    const controller = new AbortController();
    pendingPage.current = controller;
    setIsLoadingMore(true);
    setLoadMoreError(false);

    try {
      const page = await AdminRepository.getFamilies({ ...filters, page: data.pageNumber + 1 }, controller.signal);
      if (controller.signal.aborted) return;
      const existingIds = new Set(data.items.map(family => family.id));
      setData({ ...page, items: [...data.items, ...page.items.filter(family => !existingIds.has(family.id))] });
    } catch {
      if (!controller.signal.aborted) setLoadMoreError(true);
    } finally {
      pendingPage.current = null;
      if (!controller.signal.aborted) setIsLoadingMore(false);
    }
  };

  return isLoading ? (
    <div className="space-y-3">
      {[...Array(5)].map((_, i) => <FFShimmer key={i} className="h-20 rounded-ff" />)}
    </div>
  ) : error ? (
    <FFErrorState message={error} onRetry={reload} />
  ) : !data?.items.length ? (
    <FFEmptyState
      icon={<Users className="w-8 h-8 text-label-3" />}
      title="No Families Found"
      message={query ? 'Try a different search term.' : 'No families match the selected filters.'}
    />
  ) : (
    <div className="space-y-3">
      <FFSectionHeader
        icon={<Users className="w-[18px] h-[18px]" />}
        title="Families"
        rightAction={
          <span className="font-body text-xs text-gold-text font-semibold">
            {data.totalCount} total
          </span>
        }
      />

      <FFListCard>
        {data.items.map(family => (
          <FFListRow
            key={family.id}
            leading={<span className="flex size-9 items-center justify-center rounded-xl bg-tint-text/10"><Users className="h-4 w-4 text-label" /></span>}
            title={family.name}
            subtitle={[`${family.memberCount} members`, family.city, new Date(family.createdAt).toLocaleDateString(APP_LOCALE)].filter(Boolean).join(' · ')}
            badge={<FFBadge variant={getStatusVariant(family.status)}>{family.status}</FFBadge>}
            onClick={() => navigate(`/admin/families/${family.id}`, { state: { fromFamilies: true } })}
          />
        ))}
      </FFListCard>

      {loadMoreError && <p role="alert" className="text-center text-sm text-alert-text">Could not load more families. Please try again.</p>}
      {data.hasNextPage && (
        <FFButton variant="outline" className="w-full" isLoading={isLoadingMore} aria-label="Load More" onClick={loadMore}>
          Load More
        </FFButton>
      )}
    </div>
  );
};

export default FamilyManagementScreen;
