import React, { useState } from 'react';
import { isAxiosError } from 'axios';
import { KeyRound, Pencil, Phone, Trash2 } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import FFDetailRows from '../../../shared/components/FFDetailRows';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { FFFormMessage } from '../../../shared/components/FFFormParts';
import type { ApiResponse } from '../../../core/network/apiTypes';
import { useApiResource } from '../../../core/hooks/useApiResource';
import { useAuth, UserRole } from '../../../core/auth/AuthContext';
import { FamilyRepository, type FamilyMember } from '../repositories/FamilyRepository';
import FamilyMemberEditor from './FamilyMemberEditor';
import MemberPinEditor from './MemberPinEditor';
import { roleLabel } from './memberLabels';
import { useCall } from '../../../core/calls/CallProvider';
import { canCall } from '../../calls/CallFamilyCard';

/**
 * Member Details, Edit and PIN pages (FF-171). The list (/parent/members) only shows a name and one line; everything
 * else, and every action, lives here. Routes: /parent/members/:memberId, …/edit, …/pin.
 */

function useMember() {
  const { memberId } = useParams();
  const { user } = useAuth();
  const familyId = user?.familyId;
  const resource = useApiResource(
    familyId ? () => FamilyRepository.getMembers(familyId) : null,
    [familyId],
    'We could not load this family member.',
  );
  const members = resource.data ?? [];
  const member = members.find((item) => (item.memberId ?? item.id) === memberId);
  const adminCount = members.filter((item) => item.role === UserRole.FAMILY_ADMIN).length;
  const isFamilyAdmin = user?.role === UserRole.FAMILY_ADMIN;
  // FF-174: only the FamilyAdmin sets or resets a member's PIN (any role). Your own PIN: Profile → Change PIN.
  const isSelf = !!member && (member.userId ?? member.id) === user?.id;
  const canManagePins = isFamilyAdmin && !!member && !isSelf;
  const canChangeAccess = !!member && !isSelf && (member.role !== UserRole.FAMILY_ADMIN || adminCount > 1);
  return { familyId, memberId: memberId ?? '', member, resource, isFamilyAdmin, canManagePins, canChangeAccess };
}

/** Loading, error and not-found states shared by the three pages. */
const MemberFrame: React.FC<{
  title: string;
  state: ReturnType<typeof useMember>;
  children: (member: FamilyMember) => React.ReactNode;
}> = ({ title, state, children }) => {
  const navigate = useNavigate();
  const { resource, member, familyId } = state;
  return (
    <div className="page-enter">
      <FFPageHeader title={title} />
      <main className="space-y-3">
        {resource.isLoading ? <FFShimmer className="h-48 rounded-ff" /> : null}
        {!resource.isLoading && resource.error ? (
          <FFErrorState message={resource.error} type={resource.errorKind} onRetry={familyId ? resource.reload : undefined} />
        ) : null}
        {!resource.isLoading && !resource.error && !member ? (
          <FFEmptyState title="Member not found" message="This person is no longer in the family list."
            actionLabel="Back to members" onAction={() => navigate('/parent/members')} />
        ) : null}
        {member ? children(member) : null}
      </main>
    </div>
  );
};

export const MemberDetailScreen: React.FC = () => {
  const navigate = useNavigate();
  const state = useMember();
  const { familyId, memberId, isFamilyAdmin, canManagePins, canChangeAccess } = state;
  const { user } = useAuth();
  const { call, isSupported, state: callState } = useCall();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState('');

  const remove = async () => {
    if (!familyId) return;
    setRemoving(true);
    setError('');
    try {
      await FamilyRepository.removeMember(familyId, memberId);
      navigate('/parent/members', { replace: true });
    } catch (caught) {
      const response = isAxiosError<ApiResponse<unknown>>(caught) ? caught.response?.data : undefined;
      setError(response?.errors?.[0]?.message || response?.message || 'Could not remove this member. Please try again.');
      setRemoving(false);
    }
  };

  return (
    <MemberFrame title="Member details" state={state}>
      {(member) => (
        <>
          <FFCard className="flex items-center gap-3 p-3">
            <FFAvatar name={member.name} size="md" src={member.avatarUrl} />
            <div className="min-w-0">
              <p className="break-words font-display text-base font-semibold leading-tight text-primary">{member.displayName || member.name}</p>
              <p className="font-body text-xs text-slate-600">{roleLabel(member.role)}</p>
            </div>
          </FFCard>
          <FFDetailRows rows={[
            { label: 'Full name', value: member.name },
            { label: 'Display name', value: member.displayName && member.displayName !== member.name ? member.displayName : '' },
            { label: 'Role', value: roleLabel(member.role) },
            { label: 'Relationship', value: member.linkType },
            { label: 'Phone', value: member.phone },
            { label: 'Age', value: member.age },
          ]} />

          {error ? <FFFormMessage ok={false}>{error}</FFFormMessage> : null}

          {confirmRemove ? (
            <FFCard className="space-y-2 border border-alert/20 bg-alert/5 p-3">
              <p className="font-body text-sm text-primary">Remove {member.displayName || member.name} from this family?</p>
              <div className="grid grid-cols-2 gap-2">
                <FFButton variant="outline" disabled={removing} onClick={() => setConfirmRemove(false)}>Keep member</FFButton>
                <FFButton variant="alert" isLoading={removing} onClick={() => void remove()}>Remove</FFButton>
              </div>
            </FFCard>
          ) : (
            <div className="space-y-2">
              {isSupported && member.userId && member.userId !== user?.id && canCall(user?.role, member.role) ? (
                <FFButton className="w-full" icon={<Phone className="h-4 w-4" />} disabled={callState.phase !== 'idle'}
                  onClick={() => call(member.userId as string, member.displayName || member.name, member.phone)}>
                  Call {(member.displayName || member.name).split(' ')[0]}
                </FFButton>
              ) : null}
              {isFamilyAdmin ? (
                <FFButton className="w-full" icon={<Pencil className="h-4 w-4" />} onClick={() => navigate(`/parent/members/${memberId}/edit`)}>
                  Edit member
                </FFButton>
              ) : null}
              {canManagePins ? (
                <FFButton className="w-full" variant="outline" icon={<KeyRound className="h-4 w-4" />} onClick={() => navigate(`/parent/members/${memberId}/pin`)}>
                  Set PIN
                </FFButton>
              ) : null}
              {isFamilyAdmin && canChangeAccess ? (
                <FFButton className="w-full text-alert" variant="ghost" icon={<Trash2 className="h-4 w-4" />} onClick={() => { setError(''); setConfirmRemove(true); }}>
                  Remove member
                </FFButton>
              ) : null}
            </div>
          )}
        </>
      )}
    </MemberFrame>
  );
};

const flatEditor = '[&>form]:mt-0 [&>form]:border-0 [&>form]:pt-0';

export const MemberEditScreen: React.FC = () => {
  const navigate = useNavigate();
  const state = useMember();
  const { familyId, memberId, isFamilyAdmin, canChangeAccess } = state;
  return (
    <MemberFrame title="Edit member" state={state}>
      {(member) => !isFamilyAdmin || !familyId ? (
        <FFEmptyState title="Not allowed" message="Only the Family Admin can edit members."
          actionLabel="Back" onAction={() => navigate(`/parent/members/${memberId}`)} />
      ) : (
        <FFCard className={`p-3 ${flatEditor}`}>
          <FamilyMemberEditor
            familyId={familyId}
            member={member}
            memberId={memberId}
            canChangeAccess={canChangeAccess}
            onCancel={() => navigate(`/parent/members/${memberId}`, { replace: true })}
            onSave={() => navigate(`/parent/members/${memberId}`, { replace: true })}
            onRemove={() => navigate('/parent/members', { replace: true })}
          />
        </FFCard>
      )}
    </MemberFrame>
  );
};

export const MemberPinScreen: React.FC = () => {
  const navigate = useNavigate();
  const state = useMember();
  const { familyId, memberId, canManagePins } = state;
  return (
    <MemberFrame title="Set PIN" state={state}>
      {(member) => !canManagePins || !familyId ? (
        <FFEmptyState title="No PIN to set" message="Only the family administrator sets a member's PIN. Change your own PIN in Profile."
          actionLabel="Back" onAction={() => navigate(`/parent/members/${memberId}`)} />
      ) : (
        <FFCard className={`p-3 ${flatEditor}`}>
          <MemberPinEditor
            familyId={familyId}
            member={member}
            memberId={memberId}
            onCancel={() => navigate(`/parent/members/${memberId}`, { replace: true })}
            onSaved={() => navigate(`/parent/members/${memberId}`, { replace: true })}
          />
        </FFCard>
      )}
    </MemberFrame>
  );
};
