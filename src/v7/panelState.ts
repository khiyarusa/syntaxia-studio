/** Per-project panel size memory (plan §3.2; stored in UI state, never IR). */
export interface PanelSize {
  width: number;
  height: number;
}

export const PANEL_FLOOR_PX = 352; // 22rem at 16px
export const PANEL_MAX = { width: 1100, height: 900 };

export function clampPanelSize(size: Partial<PanelSize> | null | undefined, viewportWidth = 1280): PanelSize {
  const maxW = Math.min(PANEL_MAX.width, Math.max(PANEL_FLOOR_PX, viewportWidth - 64));
  const width = Math.min(maxW, Math.max(PANEL_FLOOR_PX, Math.round(Number(size?.width) || 720)));
  const height = Math.min(PANEL_MAX.height, Math.max(180, Math.round(Number(size?.height) || 520)));
  return { width, height };
}

export function panelStorageKey(projectId: string, kind: string): string {
  return `syntaxia.studio.v7.panel.${projectId}.${kind}`;
}

export function readPanelSize(projectId: string, kind: string): PanelSize | null {
  try {
    const raw = window.localStorage.getItem(panelStorageKey(projectId, kind));
    if (!raw) return null;
    return clampPanelSize(JSON.parse(raw) as Partial<PanelSize>, window.innerWidth || 1280);
  } catch {
    return null;
  }
}

export function savePanelSize(projectId: string, kind: string, size: PanelSize): void {
  try {
    window.localStorage.setItem(
      panelStorageKey(projectId, kind),
      JSON.stringify(clampPanelSize(size, window.innerWidth || 1280)),
    );
  } catch {
    // Preference memory is best effort.
  }
}
