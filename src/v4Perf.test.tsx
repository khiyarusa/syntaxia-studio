import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from './i18n/I18nProvider';
import { PreferencesDialog } from './components/PreferencesDialog';
import { PrerequisitesPanel } from './components/PrerequisitesPanel';
import { checkPrerequisites } from './prerequisites';
import {
  applyQuality,
  detectQuality,
  isQualityPreference,
  readQualityPreference,
  resolveQuality,
  saveQualityPreference,
} from './design/adaptiveQuality';

describe('Stage 47 performance and weak systems', () => {
  it('detects weak hardware automatically and allows manual quality override', async () => {
    expect(detectQuality({ cores: 2, memoryGb: 2, reducedMotion: false })).toBe('low');
    expect(detectQuality({ cores: 8, memoryGb: 8, reducedMotion: false })).toBe('high');
    expect(detectQuality({ cores: 8, memoryGb: 8, reducedMotion: true })).toBe('low');
    expect(resolveQuality('auto', { cores: 2, memoryGb: 2 })).toBe('low');
    expect(resolveQuality('high', { cores: 2, memoryGb: 2 })).toBe('high');
    expect(resolveQuality('low', { cores: 16, memoryGb: 16 })).toBe('low');
    expect(isQualityPreference('auto')).toBe(true);
    expect(isQualityPreference('ultra')).toBe(false);
    window.localStorage.clear();
    expect(readQualityPreference()).toBe('auto');
    saveQualityPreference('low');
    expect(readQualityPreference()).toBe('low');
    applyQuality('low');
    expect(document.documentElement.dataset.quality).toBe('low');
    applyQuality('high');
    expect(document.documentElement.dataset.quality).toBeUndefined();
  });

  it('switches adaptive quality from settings and persists it', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(
      <I18nProvider initialLang="en">
        <PreferencesDialog onClose={vi.fn()} />
      </I18nProvider>,
    );
    await user.click(screen.getByText('More settings'));
    const auto = screen.getByRole('radio', { name: 'Automatic' });
    expect(auto).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Gentle effects' }));
    expect(window.localStorage.getItem('syntaxia.studio.v4.quality')).toBe('low');
    expect(document.documentElement.dataset.quality).toBe('low');
  });

  it('reports plain-language prerequisites with progress and no terminal', () => {
    const web = checkPrerequisites({ platform: 'web' });
    expect(web.length).toBeGreaterThanOrEqual(3);
    for (const item of web) {
      expect(item.label.en.length).toBeGreaterThan(2);
      expect(item.detail.fa).toMatch(/[\u0600-\u06FF]/);
      expect(item.progress).toBeGreaterThanOrEqual(0);
      expect(item.progress).toBeLessThanOrEqual(100);
    }
    const desktop = checkPrerequisites({ platform: 'desktop', hasBuildTools: false });
    expect(desktop.find((item) => item.id === 'native-build-tools')?.progress).toBe(35);
    render(
      <I18nProvider initialLang="en">
        <PrerequisitesPanel platform="web" />
      </I18nProvider>,
    );
    expect(screen.getByRole('heading', { name: 'What this app needs' })).toBeInTheDocument();
    expect(screen.getAllByRole('progressbar').length).toBeGreaterThanOrEqual(3);
  });

  it('keeps the branch budgets recorded and enforced by CI scripts', async () => {
    const budgets = await import('../docs/perf-budgets.json');
    // v5 plan budget: cold start to interactive canvas < 1.5 s (docs/103-v5-perf.md).
    expect(budgets.coldStartMs).toBeLessThanOrEqual(1500);
    expect(budgets.homeIdleHeapMb).toBeLessThanOrEqual(16);
    expect(budgets.mainJsGzipBytes).toBeLessThanOrEqual(128000);
    expect(budgets.canvasFpsFloor).toBeGreaterThanOrEqual(15);
  });
});
