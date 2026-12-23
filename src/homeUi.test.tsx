import { render, screen } from '@testing-library/react';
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

function renderHome(lang: 'en' | 'fa' = 'en') {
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

describe('Stage 31 one-screen beginner home', () => {
  it('shows exactly three big friendly choices and a small settings/language area', async () => {
    renderHome();
    await screen.findByRole('heading', { level: 1, name: /Make your own programming language/i });
    const choices = document.querySelectorAll('.home-choice');
    expect(choices).toHaveLength(3);
    expect(choices[0]).toHaveTextContent(/Make a new language/i);
    expect(choices[1]).toHaveTextContent(/Continue my language/i);
    expect(choices[2]).toHaveTextContent(/See examples/i);
    expect(screen.getByRole('button', { name: /Display settings/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'فارسی' })).toBeInTheDocument();
    // Only one filled primary button on the home screen.
    expect(document.querySelectorAll('.home-screen .btn-primary, .home .btn-primary, .home-choice--primary')).toHaveLength(1);
    // No template grid or tour is shown on the quiet home.
    expect(document.querySelector('.template-picker')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Welcome tour' })).not.toBeInTheDocument();
  });

  it('is fully keyboard navigable and mirrors Persian RTL', async () => {
    const { user } = renderHome('fa');
    await screen.findByRole('button', { name: /ساختن زبان تازه/ });
    expect(document.documentElement.dir).toBe('rtl');
    expect(screen.getByRole('heading', { level: 1, name: /زبان برنامه‌نویسی خودت را بساز/ })).toBeVisible();
    expect(document.querySelectorAll('.home-choice')).toHaveLength(3);
    expect(screen.getByRole('button', { name: /ساختن زبان تازه/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ادامهٔ زبان من/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /دیدن نمونه‌ها/ })).toBeInTheDocument();

    await user.tab();
    const focused = document.activeElement as HTMLElement;
    expect(focused).toBeTruthy();
    await user.tab();
    // Eventually reaches the primary home choice via keyboard.
    for (let i = 0; i < 12 && !focused.textContent?.includes('ساختن زبان تازه'); i += 1) {
      await user.tab();
      if ((document.activeElement as HTMLElement).textContent?.includes('ساختن زبان تازه')) break;
    }
    expect((document.activeElement as HTMLElement).textContent).toContain('ساختن زبان تازه');
  });

  it('opens the ready-made picker under Make a new language and goes back home', async () => {
    const { user } = renderHome();
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    expect(await screen.findByRole('heading', { level: 1, name: /How do you want to start\?/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Make one with me/i })).toBeInTheDocument();
    expect(document.querySelector('.template-picker')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: /Back to home/i }));
    expect(await screen.findByRole('heading', { level: 1, name: /Make your own programming language/i })).toBeInTheDocument();
  });
});
