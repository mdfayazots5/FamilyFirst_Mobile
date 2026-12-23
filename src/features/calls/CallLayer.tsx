import React, { useEffect, useState } from 'react';
import { Mic, MicOff, Phone, PhoneOff } from 'lucide-react';
import { useCall } from '../../core/calls/CallProvider';
import type { CallEndReason } from '../../core/calls/CallEngine';
import FFAvatar from '../../shared/components/FFAvatar';
import FFButton from '../../shared/components/FFButton';

/** The dialer link for the "Call by phone" fallback: the number as saved, or +91 plus the 10 digits. */
export const telHref = (phone: string): string => {
  const digits = phone.replace(/[^\d+]/g, '');
  return `tel:${digits.startsWith('+') ? digits : `+91${digits.replace(/^0+/, '')}`}`;
};

const endMessages: Record<CallEndReason, string> = {
  ended: 'Call ended',
  declined: 'Call declined',
  cancelled: 'Call cancelled',
  timeout: 'No answer',
  unavailable: 'Not reachable right now. They need to have FamilyFirst open.',
  busy: 'They are on another call',
  'not-allowed': 'You cannot call this person',
  'mic-denied': 'Allow the microphone to make a call',
  'connect-failed': 'Could not connect the call',
  disconnected: 'The other person left the call',
  error: 'The call could not be started',
};

/** Reasons where a normal phone call is a sensible next step. */
const offerPhone: CallEndReason[] = ['unavailable', 'timeout', 'connect-failed', 'busy', 'error', 'disconnected'];

const formatDuration = (seconds: number): string =>
  `${Math.floor(seconds / 60).toString().padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;

const Shell: React.FC<{ label: string; children: React.ReactNode; name?: string; status: string }> = ({ label, children, name, status }) => (
  <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-[200] flex flex-col items-center justify-between bg-primary px-6 py-12 text-white">
    <div className="flex flex-col items-center gap-3 pt-6 text-center">
      <FFAvatar name={name} size="xl" />
      <h2 className="break-words font-display text-2xl font-bold">{name || 'Family member'}</h2>
      <p aria-live="polite" className="font-body text-sm text-white/80">{status}</p>
    </div>
    {children}
  </div>
);

const roundButton = 'flex size-16 items-center justify-center rounded-full text-white shadow-elevated transition-transform active:scale-95';

export function IncomingCallOverlay() {
  const { state, answer, decline } = useCall();
  return (
    <Shell label="Incoming call" name={state.peerName} status="is calling you…">
      <div className="flex w-full max-w-xs items-center justify-around">
        <div className="flex flex-col items-center gap-2">
          <button type="button" onClick={decline} aria-label="Decline" className={`${roundButton} bg-alert`}><PhoneOff className="h-7 w-7" /></button>
          <span className="font-body text-sm">Decline</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <button type="button" onClick={answer} aria-label="Answer" className={`${roundButton} bg-success`}><Phone className="h-7 w-7" /></button>
          <span className="font-body text-sm">Answer</span>
        </div>
      </div>
    </Shell>
  );
}

export function CallScreen() {
  const { state, hangUp, setMuted, dismiss } = useCall();
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (state.phase !== 'connected' || !state.connectedAt) { setSeconds(0); return; }
    const connectedAt = state.connectedAt;
    const tick = () => setSeconds(Math.max(0, Math.floor((Date.now() - connectedAt) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [state.phase, state.connectedAt]);

  if (state.phase === 'ended') {
    const reason = state.endReason ?? 'ended';
    return (
      <Shell label="Call ended" name={state.peerName} status={endMessages[reason]}>
        <div className="flex w-full max-w-xs flex-col gap-3">
          {state.peerPhone && offerPhone.includes(reason) ? (
            <a href={telHref(state.peerPhone)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-4 font-body text-sm font-semibold text-primary">
              <Phone className="h-4 w-4" aria-hidden="true" /> Call by phone
            </a>
          ) : null}
          <FFButton variant="outline" className="w-full !border-white/40 !text-white" onClick={dismiss}>Close</FFButton>
        </div>
      </Shell>
    );
  }

  const status = state.phase === 'calling' ? 'Calling…' : state.phase === 'connecting' ? 'Connecting…' : formatDuration(seconds);
  return (
    <Shell label="Voice call" name={state.peerName} status={status}>
      <div className="flex w-full max-w-xs items-center justify-around">
        <div className="flex flex-col items-center gap-2">
          <button type="button" onClick={() => setMuted(!state.muted)} aria-pressed={state.muted} aria-label={state.muted ? 'Unmute' : 'Mute'}
            className={`${roundButton} ${state.muted ? 'bg-accent text-primary' : 'bg-white/20'}`}>
            {state.muted ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
          </button>
          <span className="font-body text-sm">{state.muted ? 'Muted' : 'Mute'}</span>
        </div>
        <div className="flex flex-col items-center gap-2">
          <button type="button" onClick={hangUp} aria-label={state.phase === 'calling' ? 'Cancel call' : 'End call'} className={`${roundButton} bg-alert`}><PhoneOff className="h-7 w-7" /></button>
          <span className="font-body text-sm">{state.phase === 'calling' ? 'Cancel' : 'End'}</span>
        </div>
      </div>
    </Shell>
  );
}

/** Shows the incoming-call or in-call screen over the whole app while a call is happening. */
export const CallLayer: React.FC = () => {
  const { state } = useCall();
  if (state.phase === 'idle') return null;
  return state.phase === 'incoming' ? <IncomingCallOverlay /> : <CallScreen />;
};

export default CallLayer;
