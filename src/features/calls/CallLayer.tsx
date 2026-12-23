import React, { useEffect, useState } from 'react';
import { ChevronDown, Mic, MicOff, Phone, PhoneOff } from 'lucide-react';
import { useCall } from '../../core/calls/CallProvider';
import type { CallEndReason } from '../../core/calls/CallEngine';
import FFAvatar from '../../shared/components/FFAvatar';
import FFButton from '../../shared/components/FFButton';
import FFIsland from '../../shared/components/FFIsland';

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
  <div role="dialog" aria-modal="true" aria-label={label} className="fixed inset-0 z-[200] flex flex-col items-center justify-between bg-tint px-6 py-12 text-white">
    <div className="flex flex-col items-center gap-3 pt-6 text-center">
      <FFAvatar name={name} size="xl" />
      <h2 className="break-words font-display text-2xl font-bold">{name || 'Family member'}</h2>
      <p aria-live="polite" className="font-body text-sm text-white/80">{status}</p>
    </div>
    {children}
  </div>
);

const roundButton = 'flex size-16 items-center justify-center rounded-full text-white shadow-elevated transition-transform active:scale-95';

const islandButton = 'flex size-12 shrink-0 items-center justify-center rounded-full text-white transition-transform active:scale-95';

/** An incoming call drops down as a panel from the top, so the screen underneath stays usable. */
export function IncomingCallOverlay() {
  const { state, answer, decline } = useCall();
  return (
    <FFIsland expanded role="dialog" aria-label="Incoming call">
      <div className="flex items-center gap-3">
        <FFAvatar name={state.peerName} />
        <div className="min-w-0 flex-1">
          <p className="font-body text-xs text-white/60">FamilyFirst call</p>
          <p className="truncate font-body text-base font-semibold">{state.peerName || 'Family member'}</p>
        </div>
        <button type="button" onClick={decline} aria-label="Decline" className={`${islandButton} bg-red-500`}><PhoneOff className="h-6 w-6" /></button>
        <button type="button" onClick={answer} aria-label="Answer" className={`${islandButton} bg-green-500`}><Phone className="h-6 w-6" /></button>
      </div>
    </FFIsland>
  );
}

const useCallSeconds = (): number => {
  const { state } = useCall();
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (state.phase !== 'connected' || !state.connectedAt) { setSeconds(0); return; }
    const connectedAt = state.connectedAt;
    const tick = () => setSeconds(Math.max(0, Math.floor((Date.now() - connectedAt) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [state.phase, state.connectedAt]);
  return seconds;
};

const callStatus = (phase: string, seconds: number): string =>
  phase === 'calling' ? 'Calling…' : phase === 'connecting' ? 'Connecting…' : formatDuration(seconds);

/** The call shrunk into the top pill, so the rest of the app can be used while talking. */
function CallPill({ onOpen }: { onOpen: () => void }) {
  const { state, hangUp } = useCall();
  const seconds = useCallSeconds();
  return (
    <FFIsland>
      <div className="flex items-center gap-2">
        <button type="button" onClick={onOpen} aria-label="Open call" className="flex min-h-11 items-center gap-2 px-3 font-body text-sm font-semibold text-green-400">
          <Phone className="h-4 w-4" aria-hidden="true" />
          <span className="tabular-nums">{callStatus(state.phase, seconds)}</span>
          <span className="max-w-32 truncate text-white">{state.peerName}</span>
        </button>
        <button type="button" onClick={hangUp} aria-label="End call" className="flex size-11 items-center justify-center rounded-full">
          <span className="flex size-8 items-center justify-center rounded-full bg-red-500"><PhoneOff className="h-4 w-4" /></span>
        </button>
      </div>
    </FFIsland>
  );
}

export function CallScreen({ onMinimise }: { onMinimise?: () => void }) {
  const { state, hangUp, setMuted, dismiss } = useCall();
  const seconds = useCallSeconds();

  if (state.phase === 'ended') {
    const reason = state.endReason ?? 'ended';
    return (
      <Shell label="Call ended" name={state.peerName} status={endMessages[reason]}>
        <div className="flex w-full max-w-xs flex-col gap-3">
          {state.peerPhone && offerPhone.includes(reason) ? (
            <a href={telHref(state.peerPhone)} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-accent px-4 font-body text-sm font-semibold text-on-gold">
              <Phone className="h-4 w-4" aria-hidden="true" /> Call by phone
            </a>
          ) : null}
          <FFButton variant="outline" className="w-full !border-white/40 !text-white" onClick={dismiss}>Close</FFButton>
        </div>
      </Shell>
    );
  }

  return (
    <Shell label="Voice call" name={state.peerName} status={callStatus(state.phase, seconds)}>
      {onMinimise ? (
        <button type="button" onClick={onMinimise} aria-label="Minimise call" className="absolute left-4 top-[calc(env(safe-area-inset-top)+1rem)] flex size-11 items-center justify-center rounded-full bg-white/15">
          <ChevronDown className="h-6 w-6" />
        </button>
      ) : null}
      <div className="flex w-full max-w-xs items-center justify-around">
        <div className="flex flex-col items-center gap-2">
          <button type="button" onClick={() => setMuted(!state.muted)} aria-pressed={state.muted} aria-label={state.muted ? 'Unmute' : 'Mute'}
            className={`${roundButton} ${state.muted ? 'bg-accent text-on-gold' : 'bg-white/20'}`}>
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

/** Shows the incoming-call panel, the in-call screen or its top pill while a call is happening. */
export const CallLayer: React.FC = () => {
  const { state } = useCall();
  const [minimised, setMinimised] = useState(false);
  const active = state.phase === 'calling' || state.phase === 'connecting' || state.phase === 'connected';
  useEffect(() => { if (!active) setMinimised(false); }, [active]);

  if (state.phase === 'idle') return null;
  if (state.phase === 'incoming') return <IncomingCallOverlay />;
  if (active && minimised) return <CallPill onOpen={() => setMinimised(false)} />;
  return <CallScreen onMinimise={active ? () => setMinimised(true) : undefined} />;
};

export default CallLayer;
