import React, { useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../core/auth/AuthContext';
import { useCall } from '../../core/calls/CallProvider';
import { useApiResource } from '../../core/hooks/useApiResource';
import { FamilyRepository } from '../family/repositories/FamilyRepository';
import FFErrorState from '../../shared/components/FFErrorState';
import FFShimmer from '../../shared/components/FFShimmer';

/**
 * /call/:userId — "Call back" from a missed-call notification (FF-175). Finds the family member, starts the call and
 * returns to the previous page; the call screen shows over the app.
 */
const CallBackScreen: React.FC = () => {
  const { userId } = useParams();
  const { user } = useAuth();
  const { call, isSupported } = useCall();
  const navigate = useNavigate();
  const familyId = user?.familyId;
  const members = useApiResource(familyId ? () => FamilyRepository.getMembers(familyId) : null, [familyId], 'We could not load your family.');
  const started = useRef(false);
  const member = (members.data ?? []).find((item) => (item.userId ?? item.id) === userId);

  useEffect(() => {
    if (started.current || !member || !userId || !isSupported) return;
    started.current = true;
    call(userId, member.displayName || member.name, member.phone);
    navigate('/', { replace: true });
  }, [member, userId, isSupported, call, navigate]);

  if (members.error) return <FFErrorState message={members.error} onRetry={members.reload} />;
  if (!members.isLoading && !member) return <FFErrorState message="This person is not in your family." />;
  if (!isSupported) return <FFErrorState message="Voice calls are not available on this device." />;
  return <FFShimmer className="m-4 h-40 rounded-ff" />;
};

export default CallBackScreen;
