import { describe, expect, it } from 'vitest';
import { UserRole } from '../auth/UserRole';
import { RouteRoles, roleCan } from './routeRoles';

describe('RouteRoles mirror the backend gates (FF-102, MOB-009/010)', () => {
  it('keeps the Vault to Parent and FamilyAdmin', () => {
    expect(roleCan(RouteRoles.vault, UserRole.PARENT)).toBe(true);
    expect(roleCan(RouteRoles.vault, UserRole.FAMILY_ADMIN)).toBe(true);
    for (const role of [UserRole.CHILD, UserRole.TEACHER, UserRole.ELDER, UserRole.SUPER_ADMIN]) {
      expect(roleCan(RouteRoles.vault, role)).toBe(false);
    }
  });

  it('lets Child and Elder read one health profile, but not manage records', () => {
    expect(roleCan(RouteRoles.medicalProfileRead, UserRole.CHILD)).toBe(true);
    expect(roleCan(RouteRoles.medicalProfileRead, UserRole.ELDER)).toBe(true);
    expect(roleCan(RouteRoles.medicalManage, UserRole.CHILD)).toBe(false);
    expect(roleCan(RouteRoles.medicalManage, UserRole.ELDER)).toBe(false);
    expect(roleCan(RouteRoles.medicalProfileRead, UserRole.TEACHER)).toBe(false);
  });

  it('keeps calendar writes from Child and Elder (Elder is read-only)', () => {
    expect(roleCan(RouteRoles.calendarWrite, UserRole.ELDER)).toBe(false);
    expect(roleCan(RouteRoles.calendarWrite, UserRole.CHILD)).toBe(false);
    expect(roleCan(RouteRoles.calendarWrite, UserRole.TEACHER)).toBe(true);
    expect(roleCan(RouteRoles.calendarWrite, UserRole.PARENT)).toBe(true);
  });

  it('never gives SuperAdmin a family module', () => {
    expect(roleCan(RouteRoles.familyMember, UserRole.SUPER_ADMIN)).toBe(false);
  });

  it('refuses an unknown role', () => {
    expect(roleCan(RouteRoles.guardian, undefined)).toBe(false);
  });
});
