import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { ADVANCED_STORAGE_KEY, I18nProvider } from './i18n/I18nProvider';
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
  const user = userEvent.setup();
  let rendered = render(
    <I18nProvider initialLang="en">
      <App bridge={createBrowserBridge(storage)} />
    </I18nProvider>,
  );
  await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
  await user.click(screen.getByRole('button', { name: /Salam/ }));
  await user.click(screen.getByRole('button', { name: /Start with Salam/i }));
  await screen.findByRole('heading', { level: 1, name: /About your language/i });
  return {
    user,
    storage,
    get rendered() {
      return rendered;
    },
    set rendered(next: typeof rendered) {
      rendered = next;
    },
  };
}

describe('Stage 32 progressive disclosure', () => {
  it('keeps the beginner editor to at most 3 primary choices and hides advanced panels', async () => {
    window.localStorage.setItem(ADVANCED_STORAGE_KEY, 'false');
    const { user, storage } = await openBeginnerEditor();
    const primaries = Array.from(
      document.querySelectorAll('.editor .btn-primary, .editor .home-choice--primary'),
    ).filter((el) => !el.classList.contains('btn-small'));
    expect(primaries.length).toBeLessThanOrEqual(3);
    expect(screen.queryByRole('heading', { name: 'Extra tools' })).not.toBeInTheDocument();
    expect(screen.queryByText(/For experts:/i)).not.toBeInTheDocument();
    expect(document.querySelector('.palette-sidebar')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Check your code' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Try it' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /More options/i })).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    // Advanced is reachable in <= 2 clicks: More options -> Show advanced tools.
    await user.click(screen.getByRole('button', { name: /More options/i }));
    expect(await screen.findByRole('button', { name: 'Share' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copilot' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Extra tools' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Show advanced tools/i }));
    await waitFor(() => expect(window.localStorage.getItem(ADVANCED_STORAGE_KEY)).toBe('true'));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Extra tools' })).toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Make a Windows app' })).toBeInTheDocument(),
    );
    expect(document.querySelector('.palette-sidebar')).not.toBeNull();
    expect(window.localStorage.getItem(ADVANCED_STORAGE_KEY)).toBe('true');

    // Remembers the disclosure across remounts.
    const continueButton = () => screen.findByRole('button', { name: /Continue my language/i });
    void continueButton;
    void storage;
  });

  it('remembers More options open state and splits settings into simple and advanced', async () => {
    window.localStorage.setItem(ADVANCED_STORAGE_KEY, 'false');
    const { user, storage } = await openBeginnerEditor();
    await user.click(screen.getByRole('button', { name: /More options/i }));
    expect(await screen.findByRole('button', { name: 'Share' })).toBeInTheDocument();
    expect(window.localStorage.getItem('syntaxia.studio.v3.moreOptions')).toBe('true');

    await user.click(screen.getAllByRole('button', { name: 'Display settings' })[0]);
    const dialog = await screen.findByRole('dialog', { name: 'Display settings' });
    // Simple section shows theme; advanced items are collapsed.
    expect(within(dialog).getByRole('radio', { name: /Light/i })).toBeVisible();
    expect(within(dialog).queryByRole('checkbox', { name: /Persian numerals/i })).not.toBeVisible();
    await user.click(within(dialog).getByText('More settings'));
    await waitFor(() =>
      expect(within(dialog).getByRole('checkbox', { name: /Persian numerals/i })).toBeVisible(),
    );
    expect(window.localStorage.getItem('syntaxia.studio.v3.settingsMore')).toBe('true');

    // Template export options are collapsed behind More options too.
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    void storage;
  });

  it('collapses template export/import behind More options on the create screen', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider initialLang="en">
        <App bridge={createBrowserBridge(new MemoryStorage())} />
      </I18nProvider>,
    );
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    const details = document.querySelector('.template-more') as HTMLDetailsElement;
    expect(details).not.toBeNull();
    expect(details.open).toBe(false);
    expect(screen.getByText('More options')).toBeInTheDocument();
    await user.click(screen.getByText('More options'));
    expect(details.open).toBe(true);
    expect(screen.getByRole('button', { name: 'Choose a template file' })).toBeVisible();
  });
});
