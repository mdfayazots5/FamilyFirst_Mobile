import React from 'react';
import { Phone } from 'lucide-react';
import { useAuth, UserRole } from '../../core/auth/AuthContext';
import { useCall } from '../../core/calls/CallProvider';
import { useApiResource } from '../../core/hooks/useApiResource';
import FFAvatar from '../../shared/components/FFAvatar';
import FFListRow, { FFListCard } from '../../shared/components/FFListRow';
import FFSectionHeader from '../../shared/components/FFSectionHeader';
import { FamilyRepository } from '../family/repositories/FamilyRepository';
import { roleLabel } from '../family/screens/memberLabels';

/** Roles that can voice-call each other (FF-175). The API enforces the same rule. */
export const CALLABLE_ROLES: UserRole[] = [UserRole.FAMILY_ADMIN, UserRole.PARENT, UserRole.CHILD, UserRole.ELDER];

export const canCall = (role: UserRole | undefined, peerRole: UserRole): boolean =>
  !!role && CALLABLE_ROLES.includes(role) && CALLABLE_ROLES.includes(peerRole);

/** "Call a family member": tap a name to start a free voice call. For the Child and Elder screens. */
const CallFamilyCard: React.FC = () => {
  const { user } = useAuth();
  const { call, isSupported, state } = useCall();
  const familyId = user?.familyId;
  const members = useApiResource(familyId ? () => FamilyRepository.getMembers(familyId) : null, [familyId], 'We could not load your family.');
  const people = (members.data ?? []).filter((member) => member.userId && member.userId !== user?.id && canCall(user?.role, member.role));

  if (!isSupported || people.length === 0) return null;
  return (
    <section className="space-y-2" aria-label="Call a family member">
      <FFSectionHeader icon={<Phone />} title="Call a family member" />
      <FFListCard>
        {people.map((member) => (
          <FFListRow
            key={member.userId}
            leading={<FFAvatar name={member.displayName || member.name} size="sm" />}
            title={member.displayName || member.name}
            subtitle={`${roleLabel(member.role)} · tap to call`}
            onClick={state.phase === 'idle' ? () => call(member.userId as string, member.displayName || member.name, member.phone) : undefined}
          />
        ))}
      </FFListCard>
    </section>
  );
};

export default CallFamilyCard;
