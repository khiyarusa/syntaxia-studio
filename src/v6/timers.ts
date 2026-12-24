/** Visibility-aware one-shot timer: hidden windows never wake a sleeping laptop. */
export interface VisibilityTimer {
  cancel: () => void;
}

export function createVisibilityTimer(
  callback: () => void,
  delayMs: number,
  doc: Document = document,
): VisibilityTimer {
  let remaining = delayMs;
  let startedAt = 0;
  let handle: number | null = null;
  let cancelled = false;

  const clear = () => {
    if (handle !== null) {
      window.clearTimeout(handle);
      handle = null;
    }
  };

  const arm = () => {
    if (cancelled || doc.hidden) return;
    startedAt = Date.now();
    handle = window.setTimeout(() => {
      handle = null;
      if (cancelled) return;
      if (doc.hidden) return;
      callback();
    }, remaining);
  };

  const onVisibility = () => {
    if (cancelled) return;
    if (doc.hidden) {
      if (handle !== null) {
        remaining = Math.max(0, remaining - (Date.now() - startedAt));
        clear();
      }
    } else if (handle === null) {
      arm();
    }
  };

  clear();
  arm();
  doc.addEventListener('visibilitychange', onVisibility);
  return {
    cancel: () => {
      cancelled = true;
      clear();
      doc.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
