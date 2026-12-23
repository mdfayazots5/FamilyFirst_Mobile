import React, { useCallback, useEffect, useReducer, useState } from 'react';
import {
  CheckCircle2,
  Send,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../core/auth/AuthContext';
import FFAvatar from '../../../shared/components/FFAvatar';
import FFButton from '../../../shared/components/FFButton';
import FFCard from '../../../shared/components/FFCard';
import { FFFormCard, FFFormSection, labelClass, stackedFieldClass } from '../../../shared/components/FFFormParts';
import FFEmptyState from '../../../shared/components/FFEmptyState';
import FFErrorState from '../../../shared/components/FFErrorState';
import FFPageHeader from '../../../shared/components/FFPageHeader';
import FFShimmer from '../../../shared/components/FFShimmer';
import { ElderRepository, GrandchildStatus } from '../repositories/ElderRepository';
import { useRefreshOnResume } from '../../../core/hooks/useRefreshOnResume';
import { logger } from '../../../core/services/logger';

type ChildLookupState =
  | { status: 'loading'; data: GrandchildStatus | null; error: string | null }
  | { status: 'ready'; data: GrandchildStatus; error: string | null }
  | { status: 'error'; data: GrandchildStatus | null; error: string };

type ChildLookupAction =
  | { type: 'LOAD_START' }
  | { type: 'LOAD_SUCCESS'; payload: GrandchildStatus }
  | { type: 'LOAD_ERROR'; error: string };

const initialState: ChildLookupState = {
  status: 'loading',
  data: null,
  error: null,
};

function reducer(state: ChildLookupState, action: ChildLookupAction): ChildLookupState {
  switch (action.type) {
    case 'LOAD_START':
      return { status: 'loading', data: state.data, error: null };
    case 'LOAD_SUCCESS':
      return { status: 'ready', data: action.payload, error: null };
    case 'LOAD_ERROR':
      return { status: 'error', data: state.data, error: action.error };
    default:
      return state;
  }
}

const stickers = [
  { emoji: '🙏', label: 'Blessings' },
  { emoji: '❤️', label: 'Love' },
  { emoji: '🌟', label: 'Star' },
  { emoji: '👏', label: 'Bravo' },
  { emoji: '🎂', label: 'Birthday' },
  { emoji: '🎉', label: 'Celebrate' },
];

const ElderSendAppreciationScreen: React.FC = () => {
  const { childId } = useParams<{ childId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [state, dispatch] = useReducer(reducer, initialState);
  const [message, setMessage] = useState('');
  const [selectedSticker, setSelectedSticker] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const familyId = user?.familyId;
  const loadChild = useCallback(async () => {
    if (!familyId || !childId) {
      dispatch({ type: 'LOAD_ERROR', error: 'Grandchild details are not available right now.' });
      return;
    }

    dispatch({ type: 'LOAD_START' });

    try {
      const children = await ElderRepository.getGrandchildren(familyId);
      const child = children.find((item) => item.id === childId);

      if (!child) {
        dispatch({ type: 'LOAD_ERROR', error: 'Grandchild not found.' });
        return;
      }

      dispatch({ type: 'LOAD_SUCCESS', payload: child });
    } catch (error) {
      logger.error('Failed to load appreciation target', error);
      dispatch({ type: 'LOAD_ERROR', error: 'Unable to load this appreciation screen right now.' });
    }
  }, [familyId, childId]);

  // FF-126: data reloads when the user returns to the app; no Refresh button.
  useRefreshOnResume(loadChild);

  useEffect(() => {
    void loadChild();
  }, [loadChild]);

  const child = state.data;

  const handleSend = async () => {
    if (!user?.familyId || !childId || !child) {
      return;
    }

    setIsSending(true);

    try {
      await ElderRepository.sendAppreciation(user.familyId, {
        childProfileId: childId,
        childName: child.name,
        authorId: user.id,
        authorName: user.name || 'Elder',
        message: message || (selectedSticker ? `Sending you ${selectedSticker}` : 'Thinking of you today.'),
        sticker: selectedSticker || undefined,
      });

      setIsSuccess(true);
      setTimeout(() => navigate('/elder'), 1500);
    } catch (error) {
      logger.error('Failed to send elder appreciation', error);
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div>
      <FFPageHeader
        title={child ? `Send to ${child.name}` : 'Send appreciation'}
        subtitle="A warm note for your grandchild"
        showBack
      />

      <main className="flex w-full flex-col gap-3">
        {state.status === 'loading' && !child ? (
          <FFCard className="p-4 shadow-card">
            <div className="flex items-center gap-3">
              <FFShimmer width={64} height={64} borderRadius="9999px" />
              <div className="flex-1 space-y-3">
                <FFShimmer width="45%" height={18} />
                <FFShimmer width="70%" height={14} />
              </div>
            </div>
          </FFCard>
        ) : null}

        {state.status === 'error' && !child ? (
          <FFErrorState message={state.error} onRetry={() => void loadChild()} />
        ) : null}

        {child ? (
          <>
            {state.status === 'error' ? (
              <FFCard className="border-alert/20 bg-alert/5 p-4 shadow-card">
                <p className="font-body text-sm text-alert-text">{state.error}</p>
              </FFCard>
            ) : null}

            <FFFormCard>
              <div className="flex items-center gap-3">
                <FFAvatar name={child.name} size="md" />
                <div className="min-w-0">
                  <h1 className="font-display text-base font-bold leading-tight text-label">{child.name}</h1>
                  <p className="font-body text-xs text-label-2">Send a loving message, blessing, or celebration note.</p>
                </div>
              </div>

              <FFFormSection title="Choose a sticker">
                <div className="grid grid-cols-6 gap-1.5">
                  {stickers.map((sticker) => (
                    <button
                      key={sticker.emoji}
                      type="button"
                      onClick={() => setSelectedSticker(sticker.emoji)}
                      aria-pressed={selectedSticker === sticker.emoji}
                      className={`min-h-11 rounded-xl border text-xl transition-colors ${
                        selectedSticker === sticker.emoji
                          ? 'border-accent bg-tint-text/10'
                          : 'border-separator bg-surface'
                      }`}
                      aria-label={sticker.label}
                    >
                      {sticker.emoji}
                    </button>
                  ))}
                </div>
              </FFFormSection>

              {/* Voice note removed with demo mode (2026-11-21): recording was simulated and sent 'demo_audio_url' to the live API. [VERIFY] Re-add with a real audio upload. */}

              <label className={labelClass}>
                Write a note
                <textarea
                  rows={3}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="I am proud of you. Keep going with your kind heart and steady effort."
                  className={stackedFieldClass}
                />
              </label>
            </FFFormCard>

            <FFButton className="w-full" isLoading={isSending} onClick={() => void handleSend()} icon={<Send size={16} />}>
              Send appreciation
            </FFButton>
          </>
        ) : null}

        {state.status === 'ready' && !child ? (
          <FFEmptyState
            title="Grandchild not found"
            message="This child may no longer be available from the elder dashboard."
          />
        ) : null}
      </main>

      {isSuccess ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <FFCard className="max-w-md p-4 text-center shadow-card">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-success/10 text-success-text">
              <CheckCircle2 size={32} />
            </div>
            <h2 className="mt-4 font-display text-lg font-bold text-label">Sent with love</h2>
            <p className="mt-2 font-body text-sm text-label-2">
              Your appreciation has been shared with {child?.name}.
            </p>
          </FFCard>
        </div>
      ) : null}
    </div>
  );
};

export default ElderSendAppreciationScreen;
