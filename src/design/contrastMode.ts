/** High-contrast display mode (Stage 28). Mirrors theme.ts's safe storage pattern. */
export const CONTRAST_STORAGE_KEY = 'syntaxia.studio.v2.contrast';

export function readHighContrast(): boolean {
  try {
    return window.localStorage.getItem(CONTRAST_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveHighContrast(enabled: boolean): void {
  try {
    window.localStorage.setItem(CONTRAST_STORAGE_KEY, String(enabled));
  } catch {
    // Still applies for this session if storage is unavailable.
  }
}

export function applyHighContrast(
  enabled: boolean,
  root: HTMLElement = document.documentElement,
): void {
  if (enabled) root.dataset.contrast = 'high';
  else delete root.dataset.contrast;
}

export function initHighContrast(): void {
  applyHighContrast(readHighContrast());
}
