/** Stage 41: comfortable (beginner) and compact (expert) density modes. */
export type DensityMode = 'comfortable' | 'compact';

export const DENSITY_STORAGE_KEY = 'syntaxia.studio.v4.density';

export function isDensityMode(value: unknown): value is DensityMode {
  return value === 'comfortable' || value === 'compact';
}

export function readDensity(): DensityMode {
  try {
    const stored = window.localStorage.getItem(DENSITY_STORAGE_KEY);
    if (isDensityMode(stored)) return stored;
  } catch {
    // Storage can be unavailable in hardened browsers; use the beginner default.
  }
  return 'comfortable';
}

export function saveDensity(mode: DensityMode): void {
  try {
    window.localStorage.setItem(DENSITY_STORAGE_KEY, mode);
  } catch {
    // The mode still applies for this session.
  }
}

export function applyDensity(
  mode: DensityMode,
  root: HTMLElement = document.documentElement,
): void {
  if (mode === 'compact') root.dataset.density = 'compact';
  else delete root.dataset.density;
}
