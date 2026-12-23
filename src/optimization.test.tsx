import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { I18nProvider } from './i18n/I18nProvider';
import { createBrowserBridge, type StorageLike } from './bridge/browser';

class MemoryStorage implements StorageLike {
  private values = new Map<string, string>();
  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
  removeItem(key: string): void {
    this.values.delete(key);
  }
}

describe('Stage 36 lightness budgets', () => {
  it('switches home -> create -> home in under budget (jsdom dev guard, Chromium verified)', async () => {
    render(
      <I18nProvider initialLang="en">
        <App bridge={createBrowserBridge(new MemoryStorage())} />
      </I18nProvider>,
    );
    const newButton = await screen.findByRole('button', { name: /Make a new language/i });
    // Warm once (first synthetic mount of the template screen), then measure.
    fireEvent.click(newButton);
    fireEvent.click(screen.getByRole('button', { name: /Back to home/i }));
    const start = performance.now();
    fireEvent.click(screen.getByRole('button', { name: /Make a new language/i }));
    expect(screen.getByRole('heading', { level: 1, name: /How do you want to start\?/i })).toBeInTheDocument();
    const middle = performance.now();
    fireEvent.click(screen.getByRole('button', { name: /Back to home/i }));
    expect(screen.getByRole('heading', { level: 1, name: /Make your own programming language/i })).toBeInTheDocument();
    const end = performance.now();
    // jsdom + React dev render overhead; Chromium preview measured ~100ms.
    expect(middle - start).toBeLessThan(250);
    expect(end - middle).toBeLessThan(250);
  });
});
