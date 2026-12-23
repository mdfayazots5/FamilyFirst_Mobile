/**
 * Plain ringtone for an incoming call (FF-175): two short beeps every two seconds, made with the Web Audio API so no
 * audio file has to ship. Browsers only allow sound after the person has touched the page once; when sound is blocked
 * the incoming-call screen still shows and the phone vibrates.
 */
export interface RingtonePlayer {
  start(): void;
  stop(): void;
}

export function createRingtone(): RingtonePlayer {
  let context: AudioContext | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  const beep = (offsetSeconds: number) => {
    if (!context) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, context.currentTime + offsetSeconds);
    gain.gain.exponentialRampToValueAtTime(0.25, context.currentTime + offsetSeconds + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + offsetSeconds + 0.35);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(context.currentTime + offsetSeconds);
    oscillator.stop(context.currentTime + offsetSeconds + 0.4);
  };

  const ring = () => {
    try {
      if (context?.state === 'suspended') void context.resume();
      beep(0);
      beep(0.5);
      navigator.vibrate?.([400, 200, 400]);
    } catch {
      // Sound or vibration blocked: the screen is still shown.
    }
  };

  return {
    start() {
      if (timer) return;
      try {
        const AudioContextClass = window.AudioContext
          ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        context = AudioContextClass ? new AudioContextClass() : null;
      } catch {
        context = null;
      }
      ring();
      timer = setInterval(ring, 2000);
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = null;
      try { navigator.vibrate?.(0); } catch { /* not supported */ }
      void context?.close().catch(() => undefined);
      context = null;
    },
  };
}
