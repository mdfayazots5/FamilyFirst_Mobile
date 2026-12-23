import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CallEngine, type CallHubLike, type PeerLike } from './CallEngine';

type Handler = (payload: never) => void;

class FakeHub implements CallHubLike {
  handlers = new Map<string, Handler>();
  invoke = vi.fn(async (method: string, ..._args: unknown[]): Promise<unknown> => (method === 'Call' ? { callId: 'call-1', status: 'ringing' } : undefined));
  start = vi.fn(async () => undefined);
  stop = vi.fn(async () => undefined);
  on(event: string, handler: Handler) { this.handlers.set(event, handler); }
  emit(event: string, payload: unknown) { this.handlers.get(event)?.(payload as never); }
  calls(method: string) { return this.invoke.mock.calls.filter(([name]) => name === method); }
}

class FakePeer implements PeerLike {
  onicecandidate: PeerLike['onicecandidate'] = null;
  ontrack: PeerLike['ontrack'] = null;
  onconnectionstatechange: PeerLike['onconnectionstatechange'] = null;
  connectionState = 'new';
  tracks: unknown[] = [];
  remote: RTCSessionDescriptionInit | null = null;
  iceAdded: RTCIceCandidateInit[] = [];
  closed = false;
  addTrack(track: MediaStreamTrack) { this.tracks.push(track); return undefined; }
  createOffer = vi.fn(async () => ({ type: 'offer' as const, sdp: 'offer-sdp' }));
  createAnswer = vi.fn(async () => ({ type: 'answer' as const, sdp: 'answer-sdp' }));
  setLocalDescription = vi.fn(async () => undefined);
  setRemoteDescription = vi.fn(async (description: RTCSessionDescriptionInit) => { this.remote = description; });
  addIceCandidate = vi.fn(async (candidate: RTCIceCandidateInit) => { this.iceAdded.push(candidate); });
  close() { this.closed = true; }
  connect() { this.connectionState = 'connected'; this.onconnectionstatechange?.(); }
  fail() { this.connectionState = 'failed'; this.onconnectionstatechange?.(); }
}

const flush = async () => { for (let i = 0; i < 10; i += 1) await Promise.resolve(); };

function setup(options: { micDenied?: boolean; connectTimeoutMs?: number } = {}) {
  const hub = new FakeHub();
  const peers: FakePeer[] = [];
  const track = { stop: vi.fn(), enabled: true };
  const mic = { getTracks: () => [track], getAudioTracks: () => [track] } as unknown as MediaStream;
  const ringtone = { start: vi.fn(), stop: vi.fn() };
  const onRemoteStream = vi.fn();
  const engine = new CallEngine({
    hub,
    createPeer: () => { const peer = new FakePeer(); peers.push(peer); return peer; },
    getIceServers: async () => [{ urls: ['stun:test'] }],
    getMicrophone: async () => { if (options.micDenied) throw new Error('denied'); return mic; },
    ringtone,
    onRemoteStream,
    connectTimeoutMs: options.connectTimeoutMs,
    now: () => 1_000,
  });
  return { hub, peers, track, ringtone, engine, onRemoteStream };
}

describe('CallEngine (FF-175)', () => {
  beforeEach(() => vi.useRealTimers());

  it('places a call, builds the offer once answered, and connects', async () => {
    const { hub, peers, engine } = setup();
    await engine.call('user-2', 'Ravi', '9000000002');
    expect(hub.calls('Call')[0][1]).toBe('user-2');
    expect(engine.getState()).toMatchObject({ phase: 'calling', callId: 'call-1', peerName: 'Ravi', direction: 'out' });

    hub.emit('CallAnswered', { callId: 'call-1' });
    await flush();
    expect(engine.getState().phase).toBe('connecting');
    expect(peers).toHaveLength(1);
    expect(hub.calls('Signal')[0].slice(1, 3)).toEqual(['call-1', 'offer']);

    hub.emit('Signal', { callId: 'call-1', kind: 'answer', payload: JSON.stringify({ type: 'answer', sdp: 'x' }) });
    await flush();
    expect(peers[0].remote?.type).toBe('answer');

    peers[0].connect();
    expect(engine.getState()).toMatchObject({ phase: 'connected', connectedAt: 1_000 });
  });

  it('rings on an incoming call and answers: stops the ringtone, answers the offer, queues early ICE', async () => {
    const { hub, peers, ringtone, engine } = setup();
    hub.emit('IncomingCall', { callId: 'c9', fromUserId: 'u1', fromName: 'Asha' });
    expect(engine.getState()).toMatchObject({ phase: 'incoming', peerName: 'Asha', direction: 'in' });
    expect(ringtone.start).toHaveBeenCalledTimes(1);

    await engine.answer();
    expect(ringtone.stop).toHaveBeenCalled();
    expect(hub.calls('Answer')[0][1]).toBe('c9');
    expect(engine.getState().phase).toBe('connecting');

    // ICE arrives before the offer: it must wait.
    hub.emit('Signal', { callId: 'c9', kind: 'ice', payload: JSON.stringify({ candidate: 'early' }) });
    await flush();
    expect(peers[0].iceAdded).toHaveLength(0);

    hub.emit('Signal', { callId: 'c9', kind: 'offer', payload: JSON.stringify({ type: 'offer', sdp: 'o' }) });
    await flush();
    expect(peers[0].iceAdded).toEqual([{ candidate: 'early' }]);
    expect(hub.calls('Signal').some(([, id, kind]) => id === 'c9' && kind === 'answer')).toBe(true);
  });

  it('declines an incoming call and goes back to idle', async () => {
    const { hub, ringtone, engine } = setup();
    hub.emit('IncomingCall', { callId: 'c2', fromUserId: 'u1', fromName: 'Asha' });
    await engine.decline();
    expect(hub.calls('Decline')[0][1]).toBe('c2');
    expect(ringtone.stop).toHaveBeenCalled();
    expect(engine.getState().phase).toBe('idle');
  });

  it('does not ring a second call while busy: it declines it', async () => {
    const { hub, engine } = setup();
    await engine.call('user-2', 'Ravi');
    hub.emit('IncomingCall', { callId: 'other', fromUserId: 'u3', fromName: 'Meera' });
    await flush();
    expect(hub.calls('Decline')[0][1]).toBe('other');
    expect(engine.getState().peerName).toBe('Ravi');
  });

  it('shows "not reachable" with the phone number kept when the other person is offline', async () => {
    const { hub, engine } = setup();
    hub.invoke.mockImplementation(async (method: string) => (method === 'Call' ? { callId: 'c3', status: 'unavailable' } : undefined));
    await engine.call('user-2', 'Ravi', '9000000002');
    expect(engine.getState()).toMatchObject({ phase: 'ended', endReason: 'unavailable', peerPhone: '9000000002' });
    engine.dismiss();
    expect(engine.getState().phase).toBe('idle');
  });

  it('asks for the microphone first and never rings anyone when it is refused', async () => {
    const { hub, engine } = setup({ micDenied: true });
    await engine.call('user-2', 'Ravi');
    expect(engine.getState()).toMatchObject({ phase: 'ended', endReason: 'mic-denied' });
    expect(hub.calls('Call')).toHaveLength(0);
  });

  it('maps server refusals to a reason', async () => {
    const busy = setup();
    busy.hub.invoke.mockRejectedValueOnce(new Error('An unexpected error occurred invoking Call: busy'));
    await busy.engine.call('user-2', 'Ravi');
    expect(busy.engine.getState().endReason).toBe('busy');

    const refused = setup();
    refused.hub.invoke.mockRejectedValueOnce(new Error('not-allowed'));
    await refused.engine.call('user-2', 'Ravi');
    expect(refused.engine.getState().endReason).toBe('not-allowed');
  });

  it('shows why the call ended when the other side ends it, and releases the microphone and peer', async () => {
    const { hub, peers, track, engine, onRemoteStream } = setup();
    await engine.call('user-2', 'Ravi');
    hub.emit('CallAnswered', { callId: 'call-1' });
    await flush();
    hub.emit('CallEnded', { callId: 'call-1', reason: 'declined' });
    expect(engine.getState()).toMatchObject({ phase: 'ended', endReason: 'declined' });
    expect(peers[0].closed).toBe(true);
    expect(track.stop).toHaveBeenCalled();
    expect(onRemoteStream).toHaveBeenLastCalledWith(null);
  });

  it('ignores events for a different call', async () => {
    const { hub, engine } = setup();
    await engine.call('user-2', 'Ravi');
    hub.emit('CallEnded', { callId: 'not-this-one', reason: 'ended' });
    expect(engine.getState().phase).toBe('calling');
  });

  it('stops ringing when the call was answered on another device', () => {
    const { hub, ringtone, engine } = setup();
    hub.emit('IncomingCall', { callId: 'c5', fromUserId: 'u1', fromName: 'Asha' });
    hub.emit('CallTaken', { callId: 'c5' });
    expect(ringtone.stop).toHaveBeenCalled();
    expect(engine.getState().phase).toBe('idle');
  });

  it('cancels a ringing outgoing call with End and returns to idle', async () => {
    const { hub, track, engine } = setup();
    await engine.call('user-2', 'Ravi');
    await engine.hangUp();
    expect(hub.calls('End')[0][1]).toBe('call-1');
    expect(engine.getState().phase).toBe('idle');
    expect(track.stop).toHaveBeenCalled();
  });

  it('mutes and unmutes the microphone track', async () => {
    const { track, engine } = setup();
    await engine.call('user-2', 'Ravi');
    engine.setMuted(true);
    expect(track.enabled).toBe(false);
    expect(engine.getState().muted).toBe(true);
    engine.setMuted(false);
    expect(track.enabled).toBe(true);
  });

  it('gives up with "could not connect" when the audio does not connect in time', async () => {
    vi.useFakeTimers();
    const { hub, engine } = setup({ connectTimeoutMs: 5_000 });
    await engine.call('user-2', 'Ravi', '9000000002');
    hub.emit('CallAnswered', { callId: 'call-1' });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(5_001);
    expect(engine.getState()).toMatchObject({ phase: 'ended', endReason: 'connect-failed', peerPhone: '9000000002' });
    expect(hub.calls('End')).toHaveLength(1);
  });

  it('fails the call when the peer connection fails', async () => {
    const { hub, peers, engine } = setup();
    await engine.call('user-2', 'Ravi');
    hub.emit('CallAnswered', { callId: 'call-1' });
    await flush();
    peers[0].fail();
    await flush();
    expect(engine.getState().endReason).toBe('connect-failed');
  });

  it('reset drops everything without contacting the server (signed out)', async () => {
    const { hub, engine } = setup();
    await engine.call('user-2', 'Ravi');
    hub.invoke.mockClear();
    engine.reset();
    expect(engine.getState().phase).toBe('idle');
    expect(hub.invoke).not.toHaveBeenCalled();
  });
});
