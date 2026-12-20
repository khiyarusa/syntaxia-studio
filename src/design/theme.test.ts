import { describe, expect, it } from 'vitest';
import {
  applyTheme,
  isThemePreference,
  readThemePreference,
  resolveTheme,
  saveThemePreference,
  THEME_STORAGE_KEY,
} from './theme';

describe('theme preference helpers', () => {
  it('resolves system/light/dark preferences', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('validates preference values', () => {
    expect(isThemePreference('system')).toBe(true);
    expect(isThemePreference('light')).toBe(true);
    expect(isThemePreference('dark')).toBe(true);
    expect(isThemePreference('sepia')).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });

  it('reads defaults and persists valid themes', () => {
    expect(readThemePreference()).toBe('system');
    saveThemePreference('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(readThemePreference()).toBe('dark');
    window.localStorage.setItem(THEME_STORAGE_KEY, 'nonsense');
    expect(readThemePreference()).toBe('system');
  });

  it('applies resolved theme to the root data attribute', () => {
    const root = document.createElement('div');
    expect(applyTheme('dark', false, root)).toBe('dark');
    expect(root.dataset.theme).toBe('dark');
    expect(applyTheme('light', true, root)).toBe('light');
    expect(root.dataset.theme).toBe('light');
    expect(applyTheme('system', true, root)).toBe('dark');
  });
});
