/**
 * v7 canvas viewport (plan §3.1, §3.4).
 * requires: finite zoom/pan inputs.
 * ensures: zoom stays clamped 25–400%, pan stays finite/bounded, fit reset
 * recovers every block at 100% with zero pan, transform-only rendering.
 */
export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4;
export const MAX_PAN = 4000;

export interface Viewport {
  zoom: number;
  panX: number;
  panY: number;
}

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 100) / 100));
}

export function clampPan(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(-MAX_PAN, Math.min(MAX_PAN, Math.round(value)));
}

export function makeViewport(zoom = 1, panX = 0, panY = 0): Viewport {
  return { zoom: clampZoom(zoom), panX: clampPan(panX), panY: clampPan(panY) };
}

export function zoomViewport(vp: Viewport, direction: 1 | -1 | 'in' | 'out'): Viewport {
  const sign = direction === 1 || direction === 'in' ? 1 : -1;
  return { ...vp, zoom: clampZoom(vp.zoom * (sign > 0 ? 1.1 : 1 / 1.1)) };
}

export function panViewport(vp: Viewport, dx: number, dy: number): Viewport {
  return { ...vp, panX: clampPan(vp.panX + dx), panY: clampPan(vp.panY + dy) };
}

export function fitViewport(): Viewport {
  return { zoom: 1, panX: 0, panY: 0 };
}

/** Convert a click/drag ratio (0..1) on the minimap into a pan. */
export function minimapPan(ratioX: number, ratioY: number, contentHeight: number): { panX: number; panY: number } {
  const clampedX = Math.min(1, Math.max(0, Number.isFinite(ratioX) ? ratioX : 0.5));
  const clampedY = Math.min(1, Math.max(0, Number.isFinite(ratioY) ? ratioY : 0.5));
  const span = Math.max(200, Math.min(MAX_PAN, contentHeight * 0.6));
  return {
    panX: clampPan((0.5 - clampedX) * span * 2),
    panY: clampPan((0.5 - clampedY) * span * 2),
  };
}

export function viewportTransform(vp: Viewport): string {
  return `translate3d(${vp.panX}px, ${vp.panY}px, 0) scale(${vp.zoom})`;
}
