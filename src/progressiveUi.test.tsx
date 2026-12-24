import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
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

async function openBeginnerEditor(storage = new MemoryStorage()) {
  window.localStorage.clear();
  window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
  const user = userEvent.setup();
  const rendered = render(
    <I18nProvider initialLang="en">
      <App bridge={createBrowserBridge(storage)} />
    </I18nProvider>,
  );
  await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
  await user.click(await screen.findByRole('button', { name: 'Skip guide' }));
  await screen.findByRole('button', { name: '▶ Run' });
  return { user, storage, rendered };
}

beforeEach(() => {
  window.localStorage.clear();
});

describe('v5 progressive disclosure', () => {
  it('keeps the beginner canvas calm and hides every advanced panel', async () => {
    const { user } = await openBeginnerEditor();
    expect(document.querySelectorAll('.btn-primary').length).toBeLessThanOrEqual(1);
    expect(screen.queryByRole('heading', { name: 'Shape your language' })).not.toBeInTheDocument();
    expect(screen.queryByText(/For experts:/i)).not.toBeInTheDocument();
    expect(document.querySelector('.palette-sidebar')).toBeNull();
    expect(document.querySelectorAll('.v5-tray-block')).toHaveLength(7);
    expect(screen.getByRole('combobox', { name: /What should your language do/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Advanced' }));
    await waitFor(() =>
      expect(document.querySelectorAll('.v5-advanced-item').length).toBeGreaterThanOrEqual(24),
      { timeout: 12000 },
    );
    expect(screen.queryByRole('heading', { name: 'Extra tools' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Language options/i }));
    expect(await screen.findByRole('heading', { name: 'Shape your language' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Typing strictness' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('.v5-panel-layer')).toBeNull());
  });

  it('slims settings to language, theme and sound outside Advanced', async () => {
    const { user, storage } = await openBeginnerEditor();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const palette = await screen.findByRole('dialog', { name: 'Find anything' });
    const paletteSearch = palette.querySelector('input') as HTMLInputElement;
    await user.type(paletteSearch, 'settings');
    await user.keyboard('{Enter}');
    const dialog = await screen.findByRole('dialog', { name: 'Quick settings' });
    expect(dialog).toHaveTextContent(/Light/);
    expect(dialog).toHaveTextContent(/Sound off/);
    expect(dialog).not.toHaveTextContent(/density/i);
    expect(dialog).not.toHaveTextContent(/numerals/i);
    void storage;
  });

  it('keeps template file save/open inside the Advanced vault', async () => {
    const { user } = await openBeginnerEditor();
    await user.click(screen.getByRole('button', { name: 'Advanced' }));
    await waitFor(() =>
      expect(document.querySelector('[data-v5-feature="savecopy"]')).not.toBeNull(),
      { timeout: 12000 },
    );
    expect(document.querySelector('[data-v5-feature="openfile"]')).not.toBeNull();
    expect(document.querySelector('[data-v5-feature="starters"]')).not.toBeNull();
    expect(document.querySelector('[data-v5-feature="native"]')).not.toBeNull();
    expect(document.querySelector('[data-v5-feature="web"]')).not.toBeNull();
  });
});
