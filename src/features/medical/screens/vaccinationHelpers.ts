import type { VaccinationEntry } from '../repositories/MedicalRepository';

export const STATUS_ORDER: Record<string, number> = { Overdue: 0, Due: 1, Given: 2, NotApplicable: 3 };

/** Words for the API's fixed VaccinationStatus values (AddVaccinationRequestValidator). */
export const STATUS_LABEL: Record<string, string> = { Given: 'Given', Due: 'Due', Overdue: 'Overdue', NotApplicable: 'Not needed' };

export const statusVariant = (status: string): 'success' | 'accent' | 'alert' | 'gray' =>
  status === 'Given' ? 'success' : status === 'Due' ? 'accent' : status === 'Overdue' ? 'alert' : 'gray';

const fmt = (value: string) => new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export const vaccinationDateLine = (v: VaccinationEntry): string =>
  v.status === 'Given' && v.givenDate ? `Given: ${fmt(v.givenDate)}` : v.dueDate ? `Due: ${fmt(v.dueDate)}` : STATUS_LABEL[v.status] ?? v.status;
