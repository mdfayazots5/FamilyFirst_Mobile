import { UserRole } from '../auth/UserRole';

/**
 * One role map for routes and the buttons that lead to them. Each list mirrors the backend service gate,
 * so a screen never renders for a role whose API calls would all be refused (audit FF-102, MOB-009/010/011).
 */
export const RouteRoles = {
  /** Every role that belongs to a family (SuperAdmin has no family scope). */
  familyMember: [UserRole.FAMILY_ADMIN, UserRole.PARENT, UserRole.CHILD, UserRole.TEACHER, UserRole.ELDER],
  /** Parent and FamilyAdmin. */
  guardian: [UserRole.PARENT, UserRole.FAMILY_ADMIN],
  /** DocumentVaultService.EnsureParentOrAdminAsync. */
  vault: [UserRole.PARENT, UserRole.FAMILY_ADMIN],
  /** MedicalService: Child reads only their own profile, Elder reads a summary; Teacher has no access. */
  medicalProfileRead: [UserRole.PARENT, UserRole.FAMILY_ADMIN, UserRole.CHILD, UserRole.ELDER],
  /** MedicalService.EnsureParentOrAdminAsync: lists, create, edit, emergency card, vaccinations. */
  medicalManage: [UserRole.PARENT, UserRole.FAMILY_ADMIN],
  /** CalendarService.CreateEventAsync: Parent, FamilyAdmin and Teacher may write events. */
  calendarWrite: [UserRole.PARENT, UserRole.FAMILY_ADMIN, UserRole.TEACHER],
} as const satisfies Record<string, readonly UserRole[]>;

export const roleCan = (allowed: readonly UserRole[], role: UserRole | undefined): boolean =>
  role !== undefined && allowed.includes(role);
