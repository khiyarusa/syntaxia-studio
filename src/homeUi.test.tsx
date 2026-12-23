import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { I18nProvider } from './i18n/I18nProvider';
import { createBrowserBridge, type StorageLike } from './bridge/browser';
import { countPrimaryActions } from './v5Guards';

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

function renderHome(lang: 'en' | 'fa' = 'en') {
  window.localStorage.clear();
  window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
  const user = userEvent.setup();
  return {
    user,
    ...render(
      <I18nProvider initialLang={lang}>
        <App bridge={createBrowserBridge(new MemoryStorage())} />
      </I18nProvider>,
    ),
  };
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('v5 one-screen beginner home', () => {
  it('shows exactly three big friendly choices and a small settings/language area', async () => {
    renderHome();
    await screen.findByRole('heading', { level: 1, name: 'Make your own language.' });
    const choices = document.querySelectorAll('.v5-home-card');
    expect(choices).toHaveLength(3);
    expect(choices[0]).toHaveTextContent(/Make a new language/i);
    expect(choices[1]).toHaveTextContent(/Start from an example/i);
    expect(choices[2]).toHaveTextContent(/Open my project/i);
    expect(countPrimaryActions(document.body)).toHaveLength(3);
    expect(screen.getByRole('button', { name: /English/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /فارسی/ })).toBeInTheDocument();
    // No template grid, dashboard or tour competes with the three cards.
    expect(document.querySelector('.template-picker')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Welcome tour' })).not.toBeInTheDocument();
    expect(document.querySelectorAll('.v5-home .btn-primary')).toHaveLength(0);
  });

  it('is fully keyboard navigable and mirrors Persian RTL', async () => {
    const { user } = renderHome('fa');
    await screen.findByRole('button', { name: /زبان جدید بساز/ });
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('heading', { level: 1, name: 'زبان خودت را بساز.' })).toBeVisible();
    expect(document.querySelectorAll('.v5-home-card')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /زبان جدید بساز/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /از نمونه شروع کن/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /پروژه‌ام را باز کن/ })).toBeInTheDocument();
    await user.tab();
    let found = false;
    for (let i = 0; i < 12; i += 1) {
      if ((document.activeElement as HTMLElement).textContent?.includes('زبان جدید بساز')) {
        found = true;
        break;
      }
      await user.tab();
    }
    expect(found).toBe(true);
  });

  it('opens the calm guided path under Make a new language and come back home', async () => {
    const { user } = renderHome();
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    expect(await screen.findByRole('heading', { name: /Let’s make your language/i })).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 5')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close panel' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Make your own language.' })).toBeInTheDocument();
  });
});
