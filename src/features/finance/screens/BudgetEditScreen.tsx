import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import { FinanceProvider, useFinance } from '../providers/FinanceProvider';
import { FinanceRepository } from '../repositories/FinanceRepository';
import FFButton from '../../../shared/components/FFButton';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormCard, FFFormMessage, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';

/** Budget for one category on its own page (FF-171): /finance/budget/:category — this month's numbers and the monthly amount. */
const BudgetEditContent: React.FC = () => {
  const { category = '' } = useParams<{ category: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { budgets, isLoading, error, errorKind, loadBudgets, categoryLabel } = useFinance();
  const budget = budgets.find((item) => item.category === category);
  const [amount, setAmount] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');

  useEffect(() => { loadBudgets(); }, [loadBudgets]);
  useEffect(() => { if (budget) setAmount(budget.budgetAmount > 0 ? String(budget.budgetAmount) : ''); }, [budget]);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user?.familyId || !budget) return;
    setSaving(true);
    setSaveError('');
    try {
      await FinanceRepository.setBudget(user.familyId, { category: budget.category, budgetAmount: parseFloat(amount) || 0 });
      navigate('/finance/budget', { replace: true });
    } catch {
      setSaveError('The budget could not be saved. Please try again.');
      setSaving(false);
    }
  };

  return (
    <div className="page-enter">
      <FFPageHeader title={budget ? `${categoryLabel(budget.category)} budget` : 'Budget'} />
      <main className="space-y-3">
        {isLoading ? <FFShimmer className="h-40 rounded-ff" /> : null}
        {!isLoading && error ? <FFErrorState message={error} type={errorKind} onRetry={() => void loadBudgets()} /> : null}
        {!isLoading && !error && !budget ? (
          <FFEmptyState title="Category not found" message="This budget category is not available." actionLabel="Back to budgets" onAction={() => navigate('/finance/budget')} />
        ) : null}
        {budget ? (
          <form onSubmit={save} noValidate className="space-y-3">
            <FFDetailRows rows={[
              { label: 'Spent this month', value: `₹${budget.actualSpend.toLocaleString('en-IN')}` },
              { label: 'Current budget', value: budget.budgetAmount > 0 ? `₹${budget.budgetAmount.toLocaleString('en-IN')}` : 'Not set' },
              { label: 'Remaining', value: budget.budgetAmount > 0 ? `₹${budget.remaining.toLocaleString('en-IN')}` : '' },
            ]} />
            <fieldset disabled={saving}>
              <FFFormCard>
                <label className={labelClass}>Monthly budget (₹)
                  <input type="number" inputMode="numeric" min={0} value={amount} onChange={(event) => { setAmount(event.target.value); setSaveError(''); }}
                    placeholder="Monthly budget" autoFocus className={stackedFieldClass} />
                </label>
              </FFFormCard>
            </fieldset>
            {saveError ? <FFFormMessage ok={false}>{saveError}</FFFormMessage> : null}
            <div className="grid grid-cols-2 gap-2">
              <FFButton type="button" variant="outline" disabled={saving} onClick={() => navigate('/finance/budget', { replace: true })}>Cancel</FFButton>
              <FFButton type="submit" isLoading={saving} disabled={!amount}>Save budget</FFButton>
            </div>
          </form>
        ) : null}
      </main>
    </div>
  );
};

const BudgetEditScreen: React.FC = () => (
  <FinanceProvider>
    <BudgetEditContent />
  </FinanceProvider>
);

export default BudgetEditScreen;
