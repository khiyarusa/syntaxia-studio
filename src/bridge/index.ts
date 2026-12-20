import type { ProjectBridge } from './types';
import { createBrowserBridge } from './browser';
import { createTauriBridge } from './tauri';

export function isTauriRuntime(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ ===
      'object'
  );
}

export function createBridge(): ProjectBridge {
  return isTauriRuntime() ? createTauriBridge() : createBrowserBridge();
}

export * from './types';
export { createBrowserBridge, BROWSER_STORAGE_KEYS } from './browser';
