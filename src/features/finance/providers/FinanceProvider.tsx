import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useAuth } from '../../../core/auth/AuthContext';
import { classifyApiError, type ApiErrorKind } from '../../../core/network/apiError';
import {
  FinanceRepository,
  FinanceDashboard,
  BudgetItem,
  CategorySpend,
  Commitment,
  FinanceSettings,
} from '../repositories/FinanceRepository';

interface FinanceContextType {
  dashboard: FinanceDashboard | null;
  budgets: BudgetItem[];
  categories: CategorySpend[];
  commitments: Commitment[];
  settings: FinanceSettings | null;
  isLoading: boolean;
  error: string | null;
  /** forbidden = this member is not the family's finance manager (non-CFO 403, MOB-007). */
  errorKind: ApiErrorKind | null;
  loadDashboard: () => Promise<void>;
  loadBudgets: () => Promise<void>;
  loadCategories: () => Promise<void>;
  loadCommitments: () => Promise<void>;
  loadSettings: () => Promise<void>;
  clearError: () => void;
  /** Display name for a FinanceCategory code (from GetMasters); falls back to the code itself. */
  categoryLabel: (code: string) => string;
}

const FinanceContext = createContext<FinanceContextType | undefined>(undefined);

export const FinanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();

  const [dashboard,    setDashboard]    = useState<FinanceDashboard | null>(null);
  const [budgets,      setBudgets]      = useState<BudgetItem[]>([]);
  const [categories,   setCategories]   = useState<CategorySpend[]>([]);
  const [commitments,  setCommitments]  = useState<Commitment[]>([]);
  const [settings,     setSettings]     = useState<FinanceSettings | null>(null);
  const [isLoading,    setIsLoading]    = useState(false);
  const [error,        setError]        = useState<string | null>(null);
  const [errorKind,    setErrorKind]    = useState<ApiErrorKind | null>(null);

  /**
   * managerOnly: the data is visible only to the family's finance manager. FF-155: the app used to load it and show
   * the private state on 403, so a normal visit by any other Parent produced denied reads. It now asks
   * GET …/finance/access first and shows the private state without calling the data endpoint.
   */
  const withLoad = useCallback(async (fn: (familyId: string) => Promise<void>, managerOnly = false) => {
    const familyId = user?.familyId;
    if (!familyId) { setError('Family details are not available.'); setErrorKind('generic'); return; }
    setIsLoading(true);
    setError(null);
    setErrorKind(null);
    try {
      if (managerOnly) {
        const access = await FinanceRepository.getAccess(familyId);
        if (access && !access.isModuleEnabled) {
          setErrorKind('forbidden');
          setError('Family finance is turned off. Your family admin can turn it on in Finance settings.');
          return;
        }
        if (access && !access.isFinanceManager) {
          setErrorKind('forbidden');
          setError('Family finances are visible only to the family member chosen as finance manager. Ask your family admin if you need access.');
          return;
        }
      }
      await fn(familyId);
    }
    catch (caught: unknown) {
      const classified = classifyApiError(caught);
      setErrorKind(classified.kind);
      setError(classified.kind === 'forbidden'
        ? 'Family finances are visible only to the family member chosen as finance manager. Ask your family admin if you need access.'
        : 'We could not load family finances right now. Please try again.');
    }
    finally { setIsLoading(false); }
  }, [user?.familyId]);

  const loadDashboard  = useCallback(() => withLoad(async (familyId) => {
    const data = await FinanceRepository.getDashboard(familyId);
    setDashboard(data);
  }, true), [withLoad]);

  const loadBudgets    = useCallback(() => withLoad(async (familyId) => {
    const data = await FinanceRepository.getBudgets(familyId);
    setBudgets(data);
  }, true), [withLoad]);

  const loadCategories = useCallback(() => withLoad(async (familyId) => {
    const data = await FinanceRepository.getCategoryBreakdown(familyId);
    setCategories(data);
  }, true), [withLoad]);

  const loadCommitments = useCallback(() => withLoad(async (familyId) => {
    const data = await FinanceRepository.listCommitments(familyId);
    setCommitments(data);
  }, true), [withLoad]);

  const loadSettings   = useCallback(() => withLoad(async (familyId) => {
    const data = await FinanceRepository.getSettings(familyId);
    setSettings(data);
  }), [withLoad]);

  const clearError = useCallback(() => { setError(null); setErrorKind(null); }, []);

  // Category names are master data (P8). A failed lookup leaves codes as labels rather than blocking the screen.
  const [categoryNames, setCategoryNames] = useState<Record<string, string>>({});
  useEffect(() => {
    let active = true;
    FinanceRepository.getFinanceCategories()
      .then((items) => { if (active) setCategoryNames(Object.fromEntries(items.map((i) => [i.code, i.label]))); })
      .catch(() => { /* labels fall back to the category code */ });
    return () => { active = false; };
  }, []);
  const categoryLabel = useCallback((code: string) => categoryNames[code] ?? code, [categoryNames]);

  return (
    <FinanceContext.Provider value={{
      dashboard, budgets, categories, commitments, settings,
      isLoading, error, errorKind,
      loadDashboard, loadBudgets, loadCategories, loadCommitments, loadSettings,
      clearError, categoryLabel,
    }}>
      {children}
    </FinanceContext.Provider>
  );
};

export const useFinance = (): FinanceContextType => {
  const ctx = useContext(FinanceContext);
  if (!ctx) throw new Error('useFinance must be used within a FinanceProvider');
  return ctx;
};
