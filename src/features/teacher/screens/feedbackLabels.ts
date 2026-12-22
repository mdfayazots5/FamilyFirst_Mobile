import type { FeedbackType } from '../repositories/FeedbackRepository';

/** "WeeklySummary" -> "Weekly summary" (never show the raw type code). */
export const typeLabel = (type: FeedbackType | string): string => {
  const words = String(type).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};

/** Teachers can edit or delete their own feedback for 24 hours (product rule 5). */
export const isFeedbackEditable = (date: string): boolean => {
  const submitted = new Date(date);
  return !Number.isNaN(submitted.getTime()) && Date.now() - submitted.getTime() < 24 * 60 * 60 * 1000;
};
