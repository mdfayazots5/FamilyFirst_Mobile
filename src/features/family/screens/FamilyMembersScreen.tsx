import React from 'react';
import { useNavigate } from 'react-router-dom';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFCard from '../../../shared/components/FFCard';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFFab from '../../../shared/components/FFFab';
import FFListRow, { FFListCard } from '../../../shared/components/FFListRow';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { FamilyRepository } from '../repositories/FamilyRepository';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import { roleLabel } from './memberLabels';

/**
 * Family members list (FF-171): one card of compact rows (name + role · relationship). Tapping a row opens the
 * member's Details page (/parent/members/:memberId); Add is the floating + (FamilyAdmin only).
 */
const FamilyMembersScreen: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const isFamilyAdmin = user?.role === UserRole.FAMILY_ADMIN;
  const familyId = user?.familyId;
  const resource = useApiResource(
    familyId ? () => FamilyRepository.getMembers(familyId) : null,
    [familyId],
    'We could not load your family members.',
  );
  const members = resource.data ?? [];
  const loadError = familyId ? resource.error : 'Family membership is required to view this screen.';
  const childCount = members.filter((member) => member.role === UserRole.CHILD).length;

  return (
    <div className="page-enter pb-20">
      <FFPageHeader title="Family members" subtitle="Everyone in your home" />

      <main className="space-y-3">
        {!resource.isLoading && !loadError && members.length > 0 ? (
          <FFCard className="grid grid-cols-3 divide-x divide-black/5 py-2 text-center">
            <div><p className="font-numbers text-lg text-primary">{members.length}</p><p className="text-xs text-slate-600">Members</p></div>
            <div><p className="font-numbers text-lg text-primary">{childCount}</p><p className="text-xs text-slate-600">Children</p></div>
            <div><p className="font-numbers text-lg text-primary">{members.length - childCount}</p><p className="text-xs text-slate-600">Adults</p></div>
          </FFCard>
        ) : null}

        {resource.isLoading ? <FFShimmer className="h-48 rounded-ff" /> : null}

        {!resource.isLoading && loadError ? (
          <FFErrorState title="Members could not load" message={loadError} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
        ) : null}

        {!resource.isLoading && !loadError && members.length === 0 ? (
          <FFEmptyState
            title="No family members yet"
            message={isFamilyAdmin ? 'Add the first person with the + button.' : 'Your Family Admin manages this list.'}
          />
        ) : null}

        {!resource.isLoading && !loadError && members.length > 0 ? (
          <FFListCard>
            {members.map((member) => (
              <FFListRow
                key={member.id}
                leading={<FFAvatar name={member.name} size="sm" src={member.avatarUrl} />}
                title={member.displayName || member.name}
                subtitle={[roleLabel(member.role), member.linkType].filter(Boolean).join(' · ')}
                onClick={() => navigate(`/parent/members/${member.memberId ?? member.id}`)}
              />
            ))}
          </FFListCard>
        ) : null}
      </main>

      {isFamilyAdmin ? <FFFab label="Add member" onClick={() => navigate('/parent/add-member')} /> : null}
    </div>
  );
};

export default FamilyMembersScreen;
