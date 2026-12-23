/** Stage 47: adaptive quality scales effects on weak hardware with manual override. */
export type AdaptiveQualityPreference = 'auto' | 'high' | 'low';
export type ResolvedQuality = 'high' | 'low';

export const QUALITY_STORAGE_KEY = 'syntaxia.studio.v4.quality';

export function isQualityPreference(value: unknown): value is AdaptiveQualityPreference {
  return value === 'auto' || value === 'high' || value === 'low';
}

export function readQualityPreference(): AdaptiveQualityPreference {
  try {
    const stored = window.localStorage.getItem(QUALITY_STORAGE_KEY);
    if (isQualityPreference(stored)) return stored;
  } catch {
    // fall through to auto
  }
  return 'auto';
}

export function saveQualityPreference(preference: AdaptiveQualityPreference): void {
  try {
    window.localStorage.setItem(QUALITY_STORAGE_KEY, preference);
  } catch {
    // still applies for this session
  }
}

export function detectQuality(input?: {
  cores?: number;
  memoryGb?: number;
  reducedMotion?: boolean;
}): ResolvedQuality {
  const cores =
    input?.cores ??
    (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency ?? 4 : 4);
  const memory =
    input?.memoryGb ??
    (typeof navigator !== 'undefined'
      ? ((navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4)
      : 4);
  const reduced =
    input?.reducedMotion ??
    (typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false);
  if (reduced || cores <= 2 || memory <= 2) return 'low';
  return 'high';
}

export function resolveQuality(
  preference: AdaptiveQualityPreference,
  input?: Parameters<typeof detectQuality>[0],
): ResolvedQuality {
  if (preference === 'high' || preference === 'low') return preference;
  return detectQuality(input);
}

export function applyQuality(
  quality: ResolvedQuality,
  root: HTMLElement = document.documentElement,
): void {
  if (quality === 'low') root.dataset.quality = 'low';
  else delete root.dataset.quality;
}
