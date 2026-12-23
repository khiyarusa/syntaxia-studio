import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

describe('Stage 37 fresh bug sweep regressions', () => {
  it('Persian RTL home -> create -> guided -> home works with no dead ends', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider initialLang="fa">
        <App bridge={createBrowserBridge(new MemoryStorage())} />
      </I18nProvider>,
    );
    await user.click(await screen.findByRole('button', { name: /ساختن زبان تازه/ }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('heading', { level: 1, name: /چطور شروع کنیم؟/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'با هم بسازیم' }));
    const wizard = document.querySelector('.guided-wizard') as HTMLElement;
    expect(within(wizard).getByText('گام ۱ از ۵')).toBeInTheDocument();
    await user.click(within(wizard).getByRole('button', { name: 'بستن' }));
    expect(screen.getByRole('button', { name: /با هم بسازیم/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /بازگشت به خانه/ }));
    expect(await screen.findByRole('button', { name: /دیدن نمونه‌ها/ })).toBeInTheDocument();
  });

  it('shows only one Display settings button even when More options is open', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider initialLang="en">
        <App bridge={createBrowserBridge(new MemoryStorage())} />
      </I18nProvider>,
    );
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    await user.click(screen.getByRole('button', { name: /Salam/ }));
    await user.click(screen.getByRole('button', { name: /Start with Salam/i }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    await user.click(screen.getByRole('button', { name: /More options/i }));
    expect(screen.getAllByRole('button', { name: 'Display settings' })).toHaveLength(1);
  });

  it('keeps reduced-motion rules for home choices and guided highlight', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/styles/app.css'), 'utf8');
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.home-choice/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.guided-step\.is-current/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)[\s\S]*\.editor-more|\.home-choice\s*\{\s*transition: none/);
  });

  it('loading view and keyboard skip link are present before boot finishes', async () => {
    let resolveLoad: () => void = () => undefined;
    const base = createBrowserBridge(new MemoryStorage());
    const slow = {
      ...base,
      loadProject: () =>
        new Promise<Awaited<ReturnType<typeof base.loadProject>>>((resolve) => {
          resolveLoad = () => resolve(null);
        }),
    };
    render(
      <I18nProvider initialLang="en">
        <App bridge={slow} />
      </I18nProvider>,
    );
    expect(screen.getByText('Getting your workshop ready…')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Skip to main content/i })).toHaveAttribute(
      'href',
      '#main-content',
    );
    resolveLoad();
    expect(await screen.findByRole('button', { name: /Make a new language/i })).toBeInTheDocument();
  });
});
