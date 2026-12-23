import type { RingtonePlayer } from './Ringtone';

/**
 * Family voice call state machine (FF-175). Pure TypeScript with injected hub, peer and microphone, so it is tested
 * without a browser. Flow: caller invokes Call -> callee gets IncomingCall (rings) -> callee Answer -> caller creates
 * the WebRTC offer -> callee answers -> ICE -> audio is peer to peer. The server only relays these messages.
 */

export type CallPhase = 'idle' | 'calling' | 'incoming' | 'connecting' | 'connected' | 'ended';

export type CallEndReason =
  | 'ended' | 'declined' | 'cancelled' | 'timeout' | 'unavailable' | 'busy' | 'not-allowed'
  | 'mic-denied' | 'connect-failed' | 'disconnected' | 'error';

export interface CallState {
  phase: CallPhase;
  callId?: string;
  peerId?: string;
  peerName?: string;
  /** Phone number of the other person, used for the "Call by phone" fallback. */
  peerPhone?: string;
  direction?: 'out' | 'in';
  muted: boolean;
  /** Epoch ms when the audio connected. */
  connectedAt?: number;
  endReason?: CallEndReason;
}

export interface CallHubLike {
  start(): Promise<void>;
  stop(): Promise<void>;
  on(event: string, handler: (payload: never) => void): void;
  invoke(method: string, ...args: unknown[]): Promise<unknown>;
}

export interface PeerLike {
  addTrack(track: MediaStreamTrack, stream: MediaStream): unknown;
  createOffer(): Promise<RTCSessionDescriptionInit>;
  createAnswer(): Promise<RTCSessionDescriptionInit>;
  setLocalDescription(description: RTCSessionDescriptionInit): Promise<void>;
  setRemoteDescription(description: RTCSessionDescriptionInit): Promise<void>;
  addIceCandidate(candidate: RTCIceCandidateInit): Promise<void>;
  close(): void;
  onicecandidate: ((event: { candidate: RTCIceCandidateInit | null }) => void) | null;
  ontrack: ((event: { streams: readonly MediaStream[] }) => void) | null;
  onconnectionstatechange: (() => void) | null;
  readonly connectionState: string;
}

export interface CallEngineDeps {
  hub: CallHubLike;
  createPeer: (iceServers: RTCIceServer[]) => PeerLike;
  getIceServers: () => Promise<RTCIceServer[]>;
  getMicrophone: () => Promise<MediaStream>;
  ringtone: RingtonePlayer;
  onRemoteStream: (stream: MediaStream | null) => void;
  /** How long to wait for the audio to connect after answering. */
  connectTimeoutMs?: number;
  now?: () => number;
}

const IDLE: CallState = { phase: 'idle', muted: false };

const hubErrorCode = (error: unknown): CallEndReason => {
  const message = error instanceof Error ? error.message : String(error);
  if (message.includes('busy')) return 'busy';
  if (message.includes('not-allowed')) return 'not-allowed';
  return 'error';
};

export class CallEngine {
  private state: CallState = IDLE;
  private listeners = new Set<(state: CallState) => void>();
  private peer: PeerLike | null = null;
  private mic: MediaStream | null = null;
  private pendingIce: RTCIceCandidateInit[] = [];
  private remoteReady = false;
  private connectTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly connectTimeoutMs: number;
  private readonly now: () => number;

  constructor(private readonly deps: CallEngineDeps) {
    this.connectTimeoutMs = deps.connectTimeoutMs ?? 20_000;
    this.now = deps.now ?? Date.now;
    this.bindHub();
  }

  getState = (): CallState => this.state;

  /** The current phase read fresh (state changes while awaiting). */
  private phaseNow = (): CallPhase => this.state.phase;

  subscribe = (listener: (state: CallState) => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  /** Calls another member. Needs the microphone first, so a refusal shows before anyone is rung. */
  async call(peerId: string, peerName: string, peerPhone?: string): Promise<void> {
    if (this.state.phase !== 'idle') return;
    this.set({ phase: 'calling', direction: 'out', peerId, peerName, peerPhone, muted: false });
    try {
      this.mic = await this.deps.getMicrophone();
    } catch {
      this.finish('mic-denied');
      return;
    }
    if (this.phaseNow() !== 'calling') { this.releaseMic(); return; }
    try {
      const result = (await this.deps.hub.invoke('Call', peerId)) as { callId: string; status: string };
      if (this.phaseNow() !== 'calling') return;
      if (result.status === 'unavailable') {
        this.finish('unavailable');
        return;
      }
      this.set({ callId: result.callId });
    } catch (error) {
      this.finish(hubErrorCode(error));
    }
  }

  /** The callee picks up. */
  async answer(): Promise<void> {
    const { phase, callId } = this.state;
    if (phase !== 'incoming' || !callId) return;
    this.deps.ringtone.stop();
    try {
      this.mic = await this.deps.getMicrophone();
    } catch {
      await this.safeInvoke('Decline', callId);
      this.finish('mic-denied');
      return;
    }
    try {
      this.set({ phase: 'connecting' });
      await this.createPeer();
      this.armConnectTimer();
      await this.deps.hub.invoke('Answer', callId);
    } catch (error) {
      this.finish(hubErrorCode(error));
    }
  }

  async decline(): Promise<void> {
    const { phase, callId } = this.state;
    if (phase !== 'incoming' || !callId) return;
    await this.safeInvoke('Decline', callId);
    this.finish('declined', true);
  }

  /** Ends or cancels the call from this side. */
  async hangUp(): Promise<void> {
    const { phase, callId } = this.state;
    if (phase === 'idle' || phase === 'ended') return;
    if (callId) await this.safeInvoke('End', callId, 'ended');
    this.finish(phase === 'calling' ? 'cancelled' : 'ended', true);
  }

  setMuted(muted: boolean): void {
    this.mic?.getAudioTracks().forEach((track) => { track.enabled = !muted; });
    this.set({ muted });
  }

  /** Leaves the "call ended" screen. */
  dismiss(): void {
    if (this.state.phase === 'ended') this.set({ ...IDLE }, true);
  }

  /** Signed out or hub lost: drop everything without telling the server. */
  reset(): void {
    this.cleanup();
    this.set({ ...IDLE }, true);
  }

  // ---------------------------------------------------------------------------------------------------------------

  private bindHub(): void {
    const { hub } = this.deps;
    hub.on('IncomingCall', ((payload: { callId: string; fromUserId: string; fromName: string }) => {
      if (this.state.phase !== 'idle') {
        void this.safeInvoke('Decline', payload.callId); // already busy on this device
        return;
      }
      this.set({ phase: 'incoming', direction: 'in', callId: payload.callId, peerId: payload.fromUserId, peerName: payload.fromName, peerPhone: undefined, muted: false });
      this.deps.ringtone.start();
    }) as never);

    hub.on('CallAnswered', ((payload: { callId: string }) => {
      if (this.state.phase !== 'calling' || this.state.callId !== payload.callId) return;
      this.set({ phase: 'connecting' });
      void this.startAsCaller();
    }) as never);

    hub.on('CallTaken', ((payload: { callId: string }) => {
      // Answered or declined on another device or tab of this user.
      if (this.state.phase === 'incoming' && this.state.callId === payload.callId) {
        this.deps.ringtone.stop();
        this.cleanup();
        this.set({ ...IDLE }, true);
      }
    }) as never);

    hub.on('CallEnded', ((payload: { callId: string; reason?: string }) => {
      if (this.state.callId !== payload.callId || this.state.phase === 'idle' || this.state.phase === 'ended') return;
      const reasonMap: Record<string, CallEndReason> = {
        declined: 'declined', timeout: 'timeout', cancelled: 'cancelled', ended: 'ended', disconnected: 'disconnected', unavailable: 'unavailable',
      };
      this.finish(reasonMap[payload.reason ?? 'ended'] ?? 'ended');
    }) as never);

    hub.on('Signal', ((payload: { callId: string; kind: string; payload: string }) => {
      if (this.state.callId !== payload.callId) return;
      void this.onSignal(payload.kind, payload.payload);
    }) as never);
  }

  private async createPeer(): Promise<void> {
    let iceServers: RTCIceServer[] = [];
    try {
      iceServers = await this.deps.getIceServers();
    } catch {
      iceServers = [{ urls: ['stun:stun.l.google.com:19302'] }];
    }
    const peer = this.deps.createPeer(iceServers);
    this.peer = peer;
    this.remoteReady = false;
    this.pendingIce = [];
    this.mic?.getTracks().forEach((track) => peer.addTrack(track, this.mic as MediaStream));
    peer.onicecandidate = (event) => {
      if (event.candidate && this.state.callId) {
        void this.safeInvoke('Signal', this.state.callId, 'ice', JSON.stringify(event.candidate));
      }
    };
    peer.ontrack = (event) => this.deps.onRemoteStream(event.streams[0] ?? null);
    peer.onconnectionstatechange = () => {
      if (this.peer !== peer) return;
      if (peer.connectionState === 'connected') {
        this.clearConnectTimer();
        if (this.state.phase === 'connecting') this.set({ phase: 'connected', connectedAt: this.now() });
      } else if (peer.connectionState === 'failed') {
        void this.failConnection();
      }
    };
  }

  private async startAsCaller(): Promise<void> {
    try {
      await this.createPeer();
      this.armConnectTimer();
      const peer = this.peer!;
      const offer = await peer.createOffer();
      await peer.setLocalDescription(offer);
      await this.deps.hub.invoke('Signal', this.state.callId, 'offer', JSON.stringify(offer));
    } catch {
      await this.failConnection();
    }
  }

  private async onSignal(kind: string, payload: string): Promise<void> {
    const peer = this.peer;
    if (!peer) return;
    try {
      if (kind === 'offer') {
        await peer.setRemoteDescription(JSON.parse(payload) as RTCSessionDescriptionInit);
        this.remoteReady = true;
        await this.flushIce(peer);
        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);
        await this.deps.hub.invoke('Signal', this.state.callId, 'answer', JSON.stringify(answer));
      } else if (kind === 'answer') {
        await peer.setRemoteDescription(JSON.parse(payload) as RTCSessionDescriptionInit);
        this.remoteReady = true;
        await this.flushIce(peer);
      } else if (kind === 'ice') {
        const candidate = JSON.parse(payload) as RTCIceCandidateInit;
        if (this.remoteReady) await peer.addIceCandidate(candidate);
        else this.pendingIce.push(candidate);
      }
    } catch {
      await this.failConnection();
    }
  }

  private async flushIce(peer: PeerLike): Promise<void> {
    const queued = this.pendingIce;
    this.pendingIce = [];
    for (const candidate of queued) await peer.addIceCandidate(candidate);
  }

  private armConnectTimer(): void {
    this.clearConnectTimer();
    this.connectTimer = setTimeout(() => { void this.failConnection(); }, this.connectTimeoutMs);
  }

  private clearConnectTimer(): void {
    if (this.connectTimer) clearTimeout(this.connectTimer);
    this.connectTimer = null;
  }

  private async failConnection(): Promise<void> {
    if (this.state.phase !== 'connecting' && this.state.phase !== 'connected') return;
    const { callId } = this.state;
    if (callId) await this.safeInvoke('End', callId, 'connectfailed');
    this.finish('connect-failed', true);
  }

  private async safeInvoke(method: string, ...args: unknown[]): Promise<void> {
    try {
      await this.deps.hub.invoke(method, ...args);
    } catch {
      // The server may already have ended the call; the local state is what matters now.
    }
  }

  /** Shows the "call ended" screen and releases the microphone and the peer connection. */
  private finish(reason: CallEndReason, silent = false): void {
    this.cleanup();
    // A call this person ended or declined themselves goes straight back to idle; anything else shows why it ended.
    if (silent && (reason === 'ended' || reason === 'declined' || reason === 'cancelled')) {
      this.set({ ...IDLE }, true);
      return;
    }
    this.set({ phase: 'ended', endReason: reason, connectedAt: undefined });
  }

  private cleanup(): void {
    this.clearConnectTimer();
    this.deps.ringtone.stop();
    if (this.peer) {
      this.peer.onicecandidate = null;
      this.peer.ontrack = null;
      this.peer.onconnectionstatechange = null;
      try { this.peer.close(); } catch { /* already closed */ }
    }
    this.peer = null;
    this.pendingIce = [];
    this.remoteReady = false;
    this.releaseMic();
    this.deps.onRemoteStream(null);
  }

  private releaseMic(): void {
    this.mic?.getTracks().forEach((track) => track.stop());
    this.mic = null;
  }

  private set(patch: Partial<CallState>, replace = false): void {
    this.state = replace ? { ...(patch as CallState) } : { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener(this.state));
  }
}
