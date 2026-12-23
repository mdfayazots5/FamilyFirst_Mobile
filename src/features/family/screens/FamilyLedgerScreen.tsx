import React, { useCallback, useEffect, useReducer } from 'react';
import { ArrowDownLeft, ArrowUpRight, Coins, Search } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'motion/react';
import { useAuth } from '../../../core/auth/AuthContext';
import { RewardRepository, CoinTransaction } from '../../parent/repositories/RewardRepository';
import { ReportsRepository, type ReportLookupOption } from '../../reports/repositories/ReportsRepository';
import { classifyApiError, type ApiErrorKind } from '../../../core/network/apiError';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFButton from '../../../shared/components/FFButton';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import { FFStatRow, FFStatTile } from '../../../shared/components/FFStatTile';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import RewardsSectionTabs from '../../../shared/components/RewardsSectionTabs';
import FFShimmer from '../../../shared/components/FFShimmer';
import { APP_LOCALE, formatSignedCoins } from '../../../core/utils/format';

interface ExtendedTransaction extends CoinTransaction {
  childName: string;
}

type State = {
  transactions: ExtendedTransaction[];
  children: ReportLookupOption[];
  isLoading: boolean;
  error: string | null;
  errorKind: ApiErrorKind | null;
  searchQuery: string;
  filterType: 'all' | 'Earned' | 'Spent';
};

type Action =
  | { type: 'SET_TRANSACTIONS'; transactions: ExtendedTransaction[] }
  | { type: 'SET_CHILDREN'; children: ReportLookupOption[] }
  | { type: 'SET_LOADING'; isLoading: boolean }
  | { type: 'SET_ERROR'; error: string | null; errorKind?: ApiErrorKind | null }
  | { type: 'SET_SEARCH'; searchQuery: string }
  | { type: 'SET_FILTER'; filterType: 'all' | 'Earned' | 'Spent' };

const initialState: State = {
  transactions: [],
  children: [],
  isLoading: true,
  error: null,
  errorKind: null,
  searchQuery: '',
  filterType: 'all',
};

const reducer = (state: State, action: Action): State => {
  switch (action.type) {
    case 'SET_TRANSACTIONS':
      return { ...state, transactions: action.transactions, error: null, errorKind: null };
    case 'SET_CHILDREN':
      return { ...state, children: action.children };
    case 'SET_LOADING':
      return { ...state, isLoading: action.isLoading };
    case 'SET_ERROR':
      return { ...state, error: action.error, errorKind: action.error ? action.errorKind ?? 'generic' : null };
    case 'SET_SEARCH':
      return { ...state, searchQuery: action.searchQuery };
    case 'SET_FILTER':
      return { ...state, filterType: action.filterType };
    default:
      return state;
  }
};

const FamilyLedgerScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);

  const familyId = user?.familyId;
  const loadLedger = useCallback(async () => {
    if (!familyId) {
      dispatch({ type: 'SET_LOADING', isLoading: false });
      dispatch({ type: 'SET_ERROR', error: 'Family membership is required to view the ledger.' });
      return;
    }

    dispatch({ type: 'SET_LOADING', isLoading: true });
    dispatch({ type: 'SET_ERROR', error: null });

    try {
      // coin-history takes a ChildProfile id, not a family-member id (MOB-005). The ChildProfile master
      // returns ChildProfile ids for this family (same source as the report child pickers).
      const children = await ReportsRepository.getChildren();
      dispatch({ type: 'SET_CHILDREN', children });

      const history = await Promise.all(
        children.map(async (child) => {
          const items = await RewardRepository.getCoinHistory(child.id);
          return items.map((item) => ({ ...item, childName: child.label }));
        }),
      );

      const transactions = history
        .flat()
        .sort((left, right) => new Date(right.date).getTime() - new Date(left.date).getTime());

      dispatch({ type: 'SET_TRANSACTIONS', transactions });
    } catch (caughtError: unknown) {
      const classified = classifyApiError(caughtError, 'We could not load the family ledger. Please try again.');
      dispatch({ type: 'SET_TRANSACTIONS', transactions: [] });
      dispatch({ type: 'SET_ERROR', error: classified.message, errorKind: classified.kind });
    } finally {
      dispatch({ type: 'SET_LOADING', isLoading: false });
    }
  }, [familyId]);

  useEffect(() => {
    void loadLedger();
  }, [loadLedger]);

  const filteredTransactions = state.transactions.filter((transaction) => {
    const matchesSearch =
      transaction.description.toLowerCase().includes(state.searchQuery.toLowerCase()) ||
      transaction.childName.toLowerCase().includes(state.searchQuery.toLowerCase());
    const matchesFilter =
      state.filterType === 'all' || transaction.type === state.filterType;
    return matchesSearch && matchesFilter;
  });

  const totals = state.transactions.reduce(
    (summary, transaction) => {
      if (transaction.type === 'Earned') {
        summary.earned += transaction.amount;
      } else {
        summary.spent += transaction.amount;
      }
      return summary;
    },
    { earned: 0, spent: 0 },
  );

  return (
    <div className="page-enter">
      <FFPageHeader
        title="Family ledger"
        subtitle="A clear view of coins earned and spent"
        showBack
        onBack={() => navigate(-1)}
      />

      <main>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="space-y-4"
        >
          <RewardsSectionTabs />

          {/* Totals only from a successful load: zeros after a failure looked like real data (MOB-005). */}
          {!state.isLoading && !state.error && (
            <FFStatRow>
              <FFStatTile icon={<ArrowDownLeft />} value={totals.earned} label="Coins earned" />
              <FFStatTile icon={<ArrowUpRight />} value={totals.spent} label="Coins spent" />
              <FFStatTile icon={<Coins />} value={state.children.length} label={state.children.length === 1 ? 'Child tracked' : 'Children tracked'} />
            </FFStatRow>
          )}

          {/* FF-176: search and one scrollable filter row, no card around them; the filter reads "All", not "all". */}
          <div className="space-y-2">
            <div className="relative">
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-label-3" />
              <input
                type="text"
                value={state.searchQuery}
                onChange={(event) => dispatch({ type: 'SET_SEARCH', searchQuery: event.target.value })}
                placeholder="Search by child or description"
                className="min-h-12 w-full rounded-xl border border-separator bg-surface px-10 py-3 text-sm text-label outline-none transition focus:border-accent"
              />
            </div>
            <div className="flex gap-2 overflow-x-auto" role="group" aria-label="Show">
              {([['all', 'All'], ['Earned', 'Earned'], ['Spent', 'Spent']] as const).map(([filterType, label]) => (
                <FFButton
                  key={filterType}
                  size="sm"
                  className="shrink-0"
                  variant={state.filterType === filterType ? 'primary' : 'outline'}
                  onClick={() => dispatch({ type: 'SET_FILTER', filterType })}
                >
                  {label}
                </FFButton>
              ))}
            </div>
          </div>

          {state.isLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <FFShimmer key={index} height="3.5rem" borderRadius="1rem" className="shimmer" />
              ))}
            </div>
          ) : null}

          {!state.isLoading && state.error ? (
            <FFErrorState title="Ledger could not load" message={state.error} type={state.errorKind} onRetry={() => void loadLedger()} />
          ) : null}

          {!state.isLoading && !state.error && filteredTransactions.length === 0 ? (
            <FFEmptyState
              title={state.transactions.length === 0 ? 'No coin activity yet' : 'No matching ledger entries'}
              message={state.transactions.length === 0
                ? 'Coins appear here when children finish approved tasks or redeem rewards.'
                : 'Try a different search or filter to see more of your family activity.'}
            />
          ) : null}

          {!state.isLoading && !state.error && filteredTransactions.length > 0 ? (
            <FFListCard>
              {filteredTransactions.map((transaction) => (
                <FFListRow
                  key={transaction.id}
                  leading={<FFAvatar name={transaction.childName} size="sm" />}
                  title={transaction.description}
                  subtitle={`${transaction.childName} · ${new Date(transaction.date).toLocaleDateString(APP_LOCALE)}`}
                  badge={
                    <span className={`font-numbers text-base font-bold ${transaction.type === 'Earned' ? 'text-success-text' : 'text-alert-text'}`}>
                      {formatSignedCoins(transaction.type === 'Earned' ? transaction.amount : -transaction.amount)}
                    </span>
                  }
                />
              ))}
            </FFListCard>
          ) : null}
        </motion.div>
      </main>
    </div>
  );
};

export default FamilyLedgerScreen;
