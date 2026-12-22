import type { UserRole } from '../../../core/auth/AuthContext';

/** "FAMILY_ADMIN" -> "Family admin" (never show the raw role code). */
export const roleLabel = (role: UserRole | string): string => {
  const words = String(role).replace(/_/g, ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
