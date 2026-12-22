/** Tiny optional WebAudio helper for gentle block sounds. Never throws. */

type AudioWindow = Window & {
  AudioContext?: typeof AudioContext;
  webkitAudioContext?: typeof AudioContext;
};

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function playSoftTone(kind: 'snap' | 'gentle' | 'success' = 'snap'): void {
  if (typeof window === 'undefined' || prefersReducedMotion()) return;
  try {
    const audioWindow = window as AudioWindow;
    const Ctor = audioWindow.AudioContext ?? audioWindow.webkitAudioContext;
    if (!Ctor) return;
    const context = new Ctor();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const frequencies = { snap: 660, gentle: 440, success: 880 } as const;
    oscillator.type = 'sine';
    oscillator.frequency.value = frequencies[kind];
    const now = context.currentTime;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(0.045, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now);
    oscillator.stop(now + 0.18);
    oscillator.onended = () => {
      void context.close().catch(() => undefined);
    };
  } catch {
    // Sound is optional decoration; never let it interrupt editing.
  }
}
