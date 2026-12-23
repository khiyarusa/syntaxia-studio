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
import { QUEST_STORAGE_KEY } from './quests';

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
  window.localStorage.removeItem(QUEST_STORAGE_KEY);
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

async function startWith(user: ReturnType<typeof userEvent.setup>, name: string) {
  await screen.findByRole('heading', { level: 1 });
  await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
  await user.click(screen.getByRole('button', { name: new RegExp(name) }));
  await user.click(screen.getByRole('button', { name: new RegExp(`Start with ${name}`) }));
  await screen.findByRole('heading', { level: 1, name: /About your language/i });
  await user.click(screen.getByRole('button', { name: /More options/i }));
}

describe('stage 27 quests and examples gallery UI', () => {
  it('starts a quest, highlights and checks real blocks, reveals hints, finishes and saves progress', async () => {
    const { user } = setup();
    await startWith(user, 'Salam');
    await user.click(screen.getByRole('button', { name: /^Quests$/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Learn by doing' });
    expect(within(dialog).getAllByRole('article').length).toBeGreaterThanOrEqual(12);
    expect(within(dialog).getByText(/0 of 12 quests done/)).toBeInTheDocument();
    const firstCard = within(dialog)
      .getAllByRole('article')
      .find((card) => card.textContent?.includes('First words'))!;
    await user.click(within(firstCard).getByRole('button', { name: 'Start quest' }));
    expect(screen.queryByRole('dialog', { name: 'Learn by doing' })).not.toBeInTheDocument();

    const coach = screen.getByRole('region', { name: /First words/ });
    expect(within(coach).getByText('Step 1 of 2')).toBeInTheDocument();
    await waitFor(() => {
      expect(document.querySelector('.block-studio.is-quest-target')).not.toBeNull();
    });

    await user.click(within(coach).getByRole('button', { name: /I am stuck/i }));
    await waitFor(() => {
      expect(within(coach).getByText(/Block workshop card/)).toBeInTheDocument();
    });
    await user.click(within(coach).getByRole('button', { name: /Another hint/i }));
    await waitFor(() => {
      expect(within(coach).getAllByRole('listitem').length).toBeGreaterThanOrEqual(2);
    });

    const addShow = within(document.querySelector('.block-studio') as HTMLElement)
      .getAllByRole('button')
      .find((button) => button.classList.contains('block-palette-button') && button.textContent?.includes('Show something'))!;
    await user.click(addShow);
    await waitFor(() => {
      expect(within(coach).getByText('Looks good! You did it.')).toBeInTheDocument();
    });
    await user.click(within(coach).getByRole('button', { name: 'Next step' }));
    expect(within(coach).getByText('Step 2 of 2')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() => {
      expect(screen.getByLabelText('Program output').textContent).toBe('Hello');
    });
    await waitFor(() => {
      expect(within(coach).getByText('Looks good! You did it.')).toBeInTheDocument();
    });
    await user.click(within(coach).getByRole('button', { name: 'Finish quest' }));
    expect(screen.getByText(/You finished “First words”!/)).toBeInTheDocument();
    await waitFor(() => {
      expect(window.localStorage.getItem(QUEST_STORAGE_KEY)).toContain('first-words');
    });
    await user.click(screen.getByRole('button', { name: /^Quests$/ }));
    const again = await screen.findByRole('dialog', { name: 'Learn by doing' });
    expect(within(again).getByText(/1 of 12 quests done/)).toBeInTheDocument();
    expect(within(again).getByText('Reset progress')).toBeInTheDocument();
    await user.click(within(again).getByRole('button', { name: 'Done' }));

    // Skip a quest without being marked complete.
    await user.click(screen.getByRole('button', { name: /^Quests$/ }));
    const secondDialog = await screen.findByRole('dialog', { name: 'Learn by doing' });
    const secondCard = within(secondDialog)
      .getAllByRole('article')
      .find((card) => card.textContent?.includes('Leave a note'))!;
    await user.click(within(secondCard).getByRole('button', { name: 'Start quest' }));
    await user.click(screen.getByRole('button', { name: 'Skip quest' }));
    expect(screen.queryByRole('region', { name: /Leave a note/ })).not.toBeInTheDocument();
    expect(window.localStorage.getItem(QUEST_STORAGE_KEY)).not.toContain('leave-note');
  });

  it('runs an example and opens it to remix with safe confirm when replacing', async () => {
    const { user } = setup();
    await startWith(user, 'Salam');
    await user.click(screen.getByRole('button', { name: /^Quests$/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Learn by doing' });
    await user.click(within(dialog).getByRole('tab', { name: 'Examples' }));
    const cards = within(dialog).getAllByRole('article');
    expect(cards.length).toBeGreaterThanOrEqual(10);
    const pizza = within(dialog)
      .getAllByRole('article')
      .find((card) => card.textContent?.includes('Pixel greeting'))!;
    await user.click(within(pizza).getByRole('button', { name: 'Run example' }));
    await waitFor(() => {
      expect(within(pizza).getByText('Hello, game!')).toBeInTheDocument();
    });
    await user.click(within(pizza).getByRole('button', { name: 'Open & remix' }));
    const confirm = screen.getByRole('dialog');
    expect(confirm).toHaveTextContent(/replaces your current language/i);
    await user.click(within(confirm).getByRole('button', { name: /Keep editing|Cancel/i }));
  });
});
