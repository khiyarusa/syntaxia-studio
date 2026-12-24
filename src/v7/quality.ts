/**
 * v7 visual quality tiers (plan §6.3, §11).
 * requires: frame-timing signal or manual preference.
 * ensures: weak profiles switch to light/minimal automatically, manual
 * override is respected, and the resolved tier is announced in settings.
 */
export type QualityPreference = 'auto' | 'full' | 'light' | 'minimal';
export type QualityTier = 'full' | 'light' | 'minimal';

export const QUALITY_STORAGE_KEY = 'syntaxia.studio.v7.quality';

export function readQualityPreference(): QualityPreference {
  try {
    const raw = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    return raw === 'full' || raw === 'light' || raw === 'minimal' ? raw : 'auto';
  } catch {
    return 'auto';
  }
}

export function saveQualityPreference(pref: QualityPreference): void {
  try {
    window.localStorage.setItem(QUALITY_STORAGE_KEY, pref);
  } catch {
    // Session still applies the choice.
  }
}

export function computeTier(pref: QualityPreference, avgFrameMs: number | null): QualityTier {
  if (pref !== 'auto') return pref;
  if (avgFrameMs === null || !Number.isFinite(avgFrameMs)) return 'full';
  if (avgFrameMs > 34) return 'minimal';
  if (avgFrameMs > 20) return 'light';
  return 'full';
}

export function applyQuality(
  pref: QualityPreference,
  avgFrameMs: number | null = null,
  root: HTMLElement = document.documentElement,
): QualityTier {
  const tier = computeTier(pref, avgFrameMs);
  root.dataset.v7Quality = tier;
  return tier;
}

export function currentQuality(root: HTMLElement = document.documentElement): QualityTier {
  const value = root.dataset.v7Quality;
  return value === 'light' || value === 'minimal' ? value : 'full';
}

let samplingInstalled = false;

/** Sample frame times only around interactions (never a permanent loop). */
export function installQualitySampling(doc: Document = document): void {
  if (samplingInstalled || typeof window === 'undefined') return;
  samplingInstalled = true;
  let sampling = false;
  const sample = () => {
    if (sampling) return;
    if (readQualityPreference() !== 'auto') return;
    sampling = true;
    const frames: number[] = [];
    let last = performance.now();
    const tick = (now: number) => {
      frames.push(now - last);
      last = now;
      if (frames.length < 16) {
        window.requestAnimationFrame(tick);
        return;
      }
      sampling = false;
      const sorted = [...frames].sort((a, b) => a - b);
      const median = sorted[Math.floor(sorted.length / 2)];
      applyQuality('auto', median, doc.documentElement);
    };
    window.requestAnimationFrame(tick);
  };
  doc.addEventListener('pointerdown', sample, { passive: true });
  doc.addEventListener('keydown', sample, { passive: true });
}

export function initQuality(): void {
  applyQuality(readQualityPreference());
  installQualitySampling();
}
