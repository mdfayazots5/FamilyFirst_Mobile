import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { FinanceProvider, useFinance } from '../providers/FinanceProvider';
import { FINANCE_CATEGORY_ICONS, FINANCE_DEFAULT_ICON } from '../repositories/FinanceRepository';
import FFBadge from '../../../shared/components/FFBadge';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';

/**
 * Budget list (FF-171): one card of rows (category, "₹spent of ₹budget"). A row opens that category's budget page
 * (/finance/budget/:category). Categories are fixed, so there is no Add button.
 */
const BudgetManagerContent: React.FC = () => {
  const navigate = useNavigate();
  const { budgets, isLoading, error, errorKind, loadBudgets, categoryLabel } = useFinance();

  useEffect(() => { loadBudgets(); }, [loadBudgets]);

  return (
    <div>
      <FFPageHeader title="Budget Manager" subtitle={new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} />

      <div className="space-y-3">
        {isLoading ? <FFShimmer className="h-40 rounded-ff" /> : error ? (
          <FFErrorState
            title={errorKind === 'forbidden' ? 'Finance is private' : undefined}
            message={error}
            type={errorKind}
            onRetry={() => void loadBudgets()}
          />
        ) : (
          <FFListCard>
            {budgets.map((budget) => (
              <FFListRow
                key={budget.category}
                leading={<span className="text-lg" aria-hidden="true">{FINANCE_CATEGORY_ICONS[budget.category] ?? FINANCE_DEFAULT_ICON}</span>}
                title={categoryLabel(budget.category)}
                subtitle={budget.budgetAmount > 0
                  ? `₹${budget.actualSpend.toLocaleString('en-IN')} of ₹${budget.budgetAmount.toLocaleString('en-IN')} spent`
                  : `₹${budget.actualSpend.toLocaleString('en-IN')} spent · no budget set`}
                badge={budget.budgetAmount > 0 ? (
                  <FFBadge variant={budget.status === 'Red' ? 'alert' : budget.status === 'Amber' ? 'accent' : 'success'}>
                    {budget.status === 'Red' ? 'Over' : budget.status === 'Amber' ? 'Close' : 'On track'}
                  </FFBadge>
                ) : undefined}
                onClick={() => navigate(`/finance/budget/${encodeURIComponent(budget.category)}`)}
              />
            ))}
          </FFListCard>
        )}
      </div>
    </div>
  );
};

const BudgetManagerScreen: React.FC = () => (
  <FinanceProvider>
    <BudgetManagerContent />
  </FinanceProvider>
);

export default BudgetManagerScreen;
