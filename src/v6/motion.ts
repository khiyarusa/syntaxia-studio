/**
 * Stage 63 motion foundation: in-app reduced-motion preference, adaptive
 * degrade to fades on weak GPUs, and hidden-window animation pause.
 */
export const MOTION_STORAGE_KEY = 'syntaxia.studio.v6.motion';
export type MotionPreference = 'system' | 'reduce';
export type AdaptiveMotionMode = 'full' | 'lite';

export function readMotionPreference(): MotionPreference {
  try {
    const raw = window.localStorage.getItem(MOTION_STORAGE_KEY);
    return raw === 'reduce' ? 'reduce' : 'system';
  } catch {
    return 'system';
  }
}

export function saveMotionPreference(preference: MotionPreference): void {
  try {
    window.localStorage.setItem(MOTION_STORAGE_KEY, preference);
  } catch {
    // The preference still applies for this session.
  }
}

export function applyMotionPreference(
  preference: MotionPreference,
  root: HTMLElement = document.documentElement,
): boolean {
  if (preference === 'reduce') {
    root.dataset.motion = 'reduce';
    return true;
  }
  delete root.dataset.motion;
  return false;
}

/** Pure helper so the weak-GPU degrade rule is unit-testable. */
export function shouldDegradeMotion(frameDurations: number[]): boolean {
  if (frameDurations.length < 8) return false;
  const recent = frameDurations.slice(-12);
  const blown = recent.filter((duration) => duration > 34).length;
  return blown >= 5;
}

let adaptiveInstalled = false;

/**
 * Samples frame times only around user interactions (never a permanent rAF
 * loop) and switches to fade-only motion if frames repeatedly blow the budget.
 */
export function installAdaptiveMotion(doc: Document = document): void {
  if (adaptiveInstalled || typeof window === 'undefined') return;
  adaptiveInstalled = true;
  let sampling = false;
  const sample = () => {
    if (sampling) return;
    sampling = true;
    const frames: number[] = [];
    let last = performance.now();
    const tick = (now: number) => {
      frames.push(now - last);
      last = now;
      if (frames.length < 14) {
        window.requestAnimationFrame(tick);
        return;
      }
      sampling = false;
      const prefersReduced =
        doc.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
      if (
        !prefersReduced &&
        doc.documentElement.dataset.motion !== 'reduce' &&
        shouldDegradeMotion(frames)
      ) {
        doc.documentElement.dataset.motion = 'lite';
      }
    };
    window.requestAnimationFrame(tick);
  };
  const onInteraction = () => sample();
  doc.addEventListener('pointerdown', onInteraction, { passive: true });
  doc.addEventListener('keydown', onInteraction, { passive: true });
}

export function installVisibilityPause(doc: Document = document): () => void {
  const apply = () => {
    if (doc.hidden) doc.documentElement.dataset.hidden = 'true';
    else delete doc.documentElement.dataset.hidden;
  };
  apply();
  doc.addEventListener('visibilitychange', apply);
  return () => doc.removeEventListener('visibilitychange', apply);
}

export function initMotion(): void {
  applyMotionPreference(readMotionPreference());
  installVisibilityPause();
  installAdaptiveMotion();
}
