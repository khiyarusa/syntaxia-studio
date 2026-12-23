import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import {
  ADVANCED_STORAGE_KEY,
  I18nProvider,
  WELCOME_STORAGE_KEY,
} from './i18n/I18nProvider';
import { createBrowserBridge, type StorageLike } from './bridge/browser';
import { CONTRAST_STORAGE_KEY } from './design/contrastMode';
import { HumanErrorCard } from './components/HumanErrorCard';
import { ShortcutsDialog } from './components/ShortcutsDialog';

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

function setup() {
  window.localStorage.setItem(ADVANCED_STORAGE_KEY, 'true');
  window.localStorage.setItem(WELCOME_STORAGE_KEY, 'true');
  window.localStorage.removeItem(CONTRAST_STORAGE_KEY);
  const user = userEvent.setup();
  return {
    user,
    ...render(
      <I18nProvider initialLang="en">
        <App bridge={createBrowserBridge(new MemoryStorage())} />
      </I18nProvider>,
    ),
  };
}

describe('stage 28 accessibility and i18n deep UI', () => {
  it('toggles and persists high contrast mode in Display settings', async () => {
    const { user } = setup();
    await screen.findByRole('heading', { level: 1 });
    await user.click(screen.getByRole('button', { name: 'Display settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Display settings' });
    await user.click(within(dialog).getByText('More settings'));
    const toggle = within(dialog).getByRole('checkbox', { name: /High contrast/i });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    await waitFor(() => {
      expect(document.documentElement.dataset.contrast).toBe('high');
    });
    expect(window.localStorage.getItem(CONTRAST_STORAGE_KEY)).toBe('true');
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect(document.documentElement.dataset.contrast).toBe('high');
    // Toggle back so other tests/providers see the normal palette.
    await user.click(screen.getByRole('button', { name: 'Display settings' }));
    const again = await screen.findByRole('dialog', { name: 'Display settings' });
    await user.click(within(again).getByText('More settings'));
    await user.click(within(again).getByRole('checkbox', { name: /High contrast/i }));
    await waitFor(() => {
      expect(document.documentElement.dataset.contrast).toBeUndefined();
    });
  });

  it('exposes accessible error cards, keyboard shortcuts and screen-reader copy', async () => {
    render(
      <I18nProvider initialLang="en">
        <HumanErrorCard
          diagnostic={{
            code: 'E5002',
            line: 1,
            column: 9,
            message: {
              en: 'This text string never closes.',
              fa: 'این رشتهٔ متنی بسته نمی‌شود.',
            },
          }}
        />
        <ShortcutsDialog onClose={() => undefined} />
      </I18nProvider>,
    );
    const card = screen.getByRole('group', { name: 'A text string is not closed' });
    expect(within(card).getByText('This text string never closes.').closest('p')).toHaveAttribute(
      'dir',
      'auto',
    );
    expect(within(card).getByText('Technical details').closest('details')?.open).toBe(false);
    expect(screen.getByText('Move the focused block up or down')).toBeInTheDocument();
    expect(screen.getByText('Delete selected blocks')).toBeInTheDocument();
    expect(screen.getAllByText('Space').length).toBeGreaterThan(0);
  });

  it('announces run output and program state in live regions', async () => {
    const { user } = setup();
    await screen.findByRole('heading', { level: 1 });
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    await user.click(screen.getByRole('button', { name: /Salam/ }));
    await user.click(screen.getByRole('button', { name: /Start with Salam/ }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('چاپ("سلام")');
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    const output = await screen.findByLabelText('Program output');
    await waitFor(() => expect(output.textContent).toBe('سلام'));
    expect(output).toHaveAttribute('aria-live', 'polite');
    expect(output).toHaveAttribute('aria-atomic', 'true');
    expect(output).toHaveAttribute('role', 'status');
    expect(screen.getByText(/Program finished with 1 output line/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: /Run program/i }).getAttribute('aria-keyshortcuts'),
    ).toContain('Control+Enter');
  });
});
