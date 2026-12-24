const GUIDE_KEY = 'syntaxia.studio.v5.guide';

/** Clear the saved guided-wizard draft so the next "new language" starts fresh. */
export function resetV5Guide(): void {
  try {
    window.localStorage.removeItem(GUIDE_KEY);
  } catch {
    // Storage unavailable: there is no draft to clear.
  }
}
