import React, { createContext, useContext, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { AppConfig } from '../config/appConfig';
import { SecureStorageService } from '../storage/SecureStorageService';
import { useAuth } from '../auth/AuthContext';
import { CallEngine, type CallHubLike, type CallState, type PeerLike } from './CallEngine';
import { CallRepository } from './CallRepository';
import { createRingtone } from './Ringtone';

const hubUrl = (): string => `${new URL(AppConfig.apiBaseUrl).origin}/hubs/call`;

function createHub(): CallHubLike {
  const connection = new HubConnectionBuilder()
    .withUrl(hubUrl(), { accessTokenFactory: () => SecureStorageService.getAccessToken() ?? '' })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 20000])
    .configureLogging(LogLevel.Warning)
    .build();
  return {
    start: () => connection.start(),
    stop: () => connection.stop(),
    on: (event, handler) => connection.on(event, handler as (...args: unknown[]) => void),
    invoke: (method, ...args) => connection.invoke(method, ...args),
  };
}

const getMicrophone = (): Promise<MediaStream> =>
  navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });

const createPeer = (iceServers: RTCIceServer[]): PeerLike => {
  const connection = new RTCPeerConnection({ iceServers });
  const peer: PeerLike = {
    addTrack: (track, stream) => connection.addTrack(track, stream),
    createOffer: () => connection.createOffer(),
    createAnswer: () => connection.createAnswer(),
    setLocalDescription: (description) => connection.setLocalDescription(description),
    setRemoteDescription: (description) => connection.setRemoteDescription(description),
    addIceCandidate: (candidate) => connection.addIceCandidate(candidate),
    close: () => connection.close(),
    onicecandidate: null,
    ontrack: null,
    onconnectionstatechange: null,
    get connectionState() { return connection.connectionState; },
  };
  connection.onicecandidate = (event) => peer.onicecandidate?.({ candidate: event.candidate ? event.candidate.toJSON() : null });
  connection.ontrack = (event) => peer.ontrack?.({ streams: event.streams });
  connection.onconnectionstatechange = () => peer.onconnectionstatechange?.();
  return peer;
};

interface CallContextValue {
  state: CallState;
  call: (peerId: string, peerName: string, peerPhone?: string) => void;
  answer: () => void;
  decline: () => void;
  hangUp: () => void;
  setMuted: (muted: boolean) => void;
  dismiss: () => void;
  /** False when the browser cannot do a call (no microphone API or WebRTC). */
  isSupported: boolean;
}

const idleState: CallState = { phase: 'idle', muted: false };
const CallContext = createContext<CallContextValue>({
  state: idleState, call: () => undefined, answer: () => undefined, decline: () => undefined,
  hangUp: () => undefined, setMuted: () => undefined, dismiss: () => undefined, isSupported: false,
});

export const useCall = () => useContext(CallContext);

const supportsCalls = (): boolean =>
  typeof RTCPeerConnection !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;

/**
 * Keeps the call hub connected while someone is signed in (FF-175), so the app or browser tab can ring. Renders a
 * hidden audio element for the other person's voice. The call screens live in features/calls/CallLayer.
 */
export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isAuthReady } = useAuth();
  const audioRef = useRef<HTMLAudioElement>(null);
  const userId = user?.id;

  const engineRef = useRef<{ engine: CallEngine; hub: CallHubLike } | null>(null);
  if (!engineRef.current && typeof window !== 'undefined') {
    const hub = createHub();
    const engine = new CallEngine({
      hub,
      createPeer,
      getIceServers: CallRepository.getIceServers,
      getMicrophone,
      ringtone: createRingtone(),
      onRemoteStream: (stream) => {
        const audio = audioRef.current;
        if (!audio) return;
        audio.srcObject = stream;
        if (stream) void audio.play().catch(() => undefined);
      },
    });
    engineRef.current = { engine, hub };
  }
  const engine = engineRef.current?.engine;
  const state = useSyncExternalStore(
    engine?.subscribe ?? (() => () => undefined),
    engine?.getState ?? (() => idleState),
  );

  useEffect(() => {
    const current = engineRef.current;
    if (!current || !isAuthReady || !userId || !supportsCalls()) return;
    let cancelled = false;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const connect = async (attempt: number) => {
      try {
        await current.hub.start();
      } catch {
        if (!cancelled) retry = setTimeout(() => void connect(attempt + 1), Math.min(30_000, 2_000 * (attempt + 1)));
      }
    };
    void connect(0);
    return () => {
      cancelled = true;
      if (retry) clearTimeout(retry);
      current.engine.reset();
      void current.hub.stop().catch(() => undefined);
    };
  }, [isAuthReady, userId]);

  const value = useMemo<CallContextValue>(() => ({
    state,
    call: (peerId, peerName, peerPhone) => { void engine?.call(peerId, peerName, peerPhone); },
    answer: () => { void engine?.answer(); },
    decline: () => { void engine?.decline(); },
    hangUp: () => { void engine?.hangUp(); },
    setMuted: (muted) => engine?.setMuted(muted),
    dismiss: () => engine?.dismiss(),
    isSupported: supportsCalls(),
  }), [engine, state]);

  return (
    <CallContext.Provider value={value}>
      {children}
      <audio ref={audioRef} autoPlay playsInline className="hidden" />
    </CallContext.Provider>
  );
};
