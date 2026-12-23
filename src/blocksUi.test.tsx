import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import {
  ADVANCED_STORAGE_KEY,
  I18nProvider,
  SOUND_STORAGE_KEY,
  WELCOME_STORAGE_KEY,
} from './i18n/I18nProvider';
import { createBrowserBridge, BROWSER_STORAGE_KEYS, type StorageLike } from './bridge/browser';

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

function setup(storage = new MemoryStorage()) {
  window.localStorage.setItem(ADVANCED_STORAGE_KEY, 'true');
  window.localStorage.setItem(WELCOME_STORAGE_KEY, 'true');
  const user = userEvent.setup();
  const result = render(
    <I18nProvider initialLang="en">
      <App bridge={createBrowserBridge(storage)} />
    </I18nProvider>,
  );
  return { user, storage, ...result };
}

async function startSalam(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole('heading', { level: 1 });
  await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
  await user.click(screen.getByRole('button', { name: /Salam/ }));
  await user.click(screen.getByRole('button', { name: /Start with Salam/ }));
  await screen.findByRole('heading', { level: 1, name: /About your language/i });
}

async function waitForSaved() {
  await waitFor(() => {
    expect(document.querySelector('.save-status')?.textContent ?? '').toMatch(/Saved/);
  });
}

describe('block workshop UI (stage 22)', () => {
  it('adds blocks, runs generated code, searches synonyms and remembers favorites', async () => {
    const { user } = setup();
    await startSalam(user);
    expect(screen.getByRole('heading', { name: 'Block workshop' })).toBeInTheDocument();
    expect(screen.getByText(/No blocks yet/)).toBeInTheDocument();

    // Add a "show" block from the palette; it writes code for the active language.
    const printButton = screen
      .getAllByRole('button')
      .find((button) => button.classList.contains('block-palette-button') && button.textContent?.includes('Show something'))!;
    await user.click(printButton);
    expect(screen.getByLabelText('Program source')).toHaveValue('چاپ("Hello")\n');
    await waitForSaved();

    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() =>
      expect(screen.getByLabelText('Program output').textContent).toBe('Hello'),
    );

    // Persian and English synonyms find the right block.
    const search = screen.getByLabelText('Find a block');
    await user.type(search, 'بگو');
    expect(screen.getByRole('button', { name: /^Show something/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Write a note/ })).not.toBeInTheDocument();
    await user.clear(search);
    await user.type(search, 'reminder');
    expect(screen.getByRole('button', { name: /^Write a note/ })).toBeInTheDocument();
    await user.clear(search);

    // Favorites + recent blocks persist locally.
    await user.click(screen.getByRole('button', { name: 'Add Write a note to favorites' }));
    expect(window.localStorage.getItem('syntaxia.studio.blocks.favorites')).toContain(
      '"comment"',
    );
    expect(screen.getByRole('heading', { name: 'Favorites' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Recently used' })).toBeInTheDocument();
  }, 60000);

  it('edits, duplicates, comments, deletes and supports undo/redo across reload', async () => {
    const storage = new MemoryStorage();
    const first = setup(storage);
    await startSalam(first.user);

    const addKind = async (label: string) => {
      const button = screen
        .getAllByRole('button')
        .find((item) => item.classList.contains('block-palette-button') && item.textContent?.includes(label))!;
      await first.user.click(button);
    };
    await addKind('Remember a value');
    const codeAfterLet = (screen.getByLabelText('Program source') as HTMLTextAreaElement).value;
    expect(codeAfterLet).toContain('بگذار x = 1');
    await addKind('Show something');
    await waitForSaved();

    // Edit a field.
    const printCard = screen.getByRole('article', { name: /Show something/ });
    const valueInput = within(printCard).getByLabelText('Value');
    await first.user.clear(valueInput);
    await first.user.type(valueInput, '"Salam"');
    expect(screen.getByLabelText('Program source')).toHaveValue('بگذار x = 1\nچاپ("Salam")\n');

    // Duplicate, comment and delete using block action buttons.
    const duplicateButtons = screen.getAllByRole('button', { name: /Duplicate Show something/ });
    await first.user.click(duplicateButtons[0]!);
    expect((screen.getByLabelText('Program source') as HTMLTextAreaElement).value.match(/چاپ/g)).toHaveLength(2);
    const commentButtons = screen.getAllByRole('button', { name: /Comment on Show something/ });
    await first.user.click(commentButtons[0]!);
    expect(screen.getAllByLabelText('Note').length).toBeGreaterThan(0);
    const deleteButtons = screen.getAllByRole('button', { name: /Delete Show something/ });
    await first.user.click(deleteButtons[0]!);
    expect((screen.getByLabelText('Program source') as HTMLTextAreaElement).value.match(/چاپ/g)).toHaveLength(1);

    // Block undo/redo buttons work.
    const undoBlock = screen.getByRole('button', { name: 'Block undo' });
    const redoBlock = screen.getByRole('button', { name: 'Block redo' });
    expect(redoBlock).toBeDisabled();
    await first.user.click(undoBlock);
    expect(redoBlock).toBeEnabled();
    await first.user.click(redoBlock);
    expect(redoBlock).toBeDisabled();

    await waitForSaved();
    const saved = JSON.parse(storage.getItem(BROWSER_STORAGE_KEYS.project) ?? '{}') as {
      workspace: { blocksJson?: string; blockPastJson?: string };
    };
    expect(saved.workspace.blocksJson).toContain('"kind":"print"');
    expect(saved.workspace.blockPastJson).toBeTruthy();

    // History survives save/reload.
    first.unmount();
    const second = setup(storage);
    await second.user.click(await screen.findByRole('button', { name: /Continue my language/i }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    expect(screen.getByLabelText('Program source')).toHaveValue(
      'بگذار x = 1\nچاپ("Salam")\n',
    );
    await second.user.click(screen.getByRole('button', { name: 'Block undo' }));
    expect(screen.getByLabelText('Program source')).toHaveValue(
      'بگذار x = 1\nچاپ("Salam")\nچاپ("Salam")\n',
    );
  }, 60000);

  it('supports keyboard-only reordering, invalid-drop bounce hints, tidy up and sound setting', async () => {
    const { user } = setup();
    await startSalam(user);
    const addKind = async (label: string) => {
      const button = screen
        .getAllByRole('button')
        .find((item) => item.classList.contains('block-palette-button') && item.textContent?.includes(label))!;
      await user.click(button);
    };
    await addKind('Show something');
    await addKind('Remember a value');

    // Tidy up sorts setup blocks (let) before actions (print).
    await user.click(screen.getByRole('button', { name: /Tidy up/ }));
    expect((screen.getByLabelText('Program source') as HTMLTextAreaElement).value).toMatch(
      /^بگذار x = 1\nچاپ/,
    );

    // Keyboard reorder with Alt+ArrowUp on the focused block card.
    const printCard = screen.getByRole('article', { name: /Show something/ });
    printCard.focus();
    await user.keyboard('{Alt>}{ArrowUp}{/Alt}');
    expect((screen.getByLabelText('Program source') as HTMLTextAreaElement).value).toMatch(
      /^چاپ\("Hello"\)\nبگذار/,
    );

    // Invalid keyboard move shows a gentle bounce + live hint.
    const firstCard = screen.getByRole('article', { name: /Show something/ });
    firstCard.focus();
    await user.keyboard('{Alt>}{ArrowLeft}{/Alt}');
    expect(firstCard.className).toContain('is-bounced');
    expect(document.querySelector('.block-studio [role="status"]')?.textContent).toMatch(
      /cannot go there/i,
    );

    // Drag-and-drop reorder using native drag events.
    const dataTransfer = {
      data: {} as Record<string, string>,
      effectAllowed: '',
      dropEffect: '',
      setData(type: string, value: string) {
        this.data[type] = value;
      },
      getData(type: string) {
        return this.data[type] ?? '';
      },
    };
    const cards = Array.from(document.querySelectorAll<HTMLElement>('.block-canvas .block-card'));
    const sourceCard = cards[0]!;
    const targetCard = cards[1]!;
    fireEvent.dragStart(sourceCard, { dataTransfer });
    const rect = targetCard.getBoundingClientRect();
    fireEvent.dragOver(targetCard, {
      dataTransfer,
      clientY: rect.bottom,
    });
    expect(targetCard.className).toContain('is-drop-after');
    fireEvent.drop(targetCard, { dataTransfer, clientY: rect.bottom });
    expect((screen.getByLabelText('Program source') as HTMLTextAreaElement).value).toMatch(
      /^بگذار x = 1\nچاپ/,
    );

    // Gentle sounds preference is persisted and shown in settings.
    await user.click(screen.getByRole('button', { name: 'Display settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Display settings' });
    await user.click(within(dialog).getByText('More settings'));
    const sound = within(dialog).getByRole('checkbox', { name: /Gentle sounds/i });
    expect(sound).not.toBeChecked();
    await user.click(sound);
    expect(window.localStorage.getItem(SOUND_STORAGE_KEY)).toBe('true');
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
  }, 60000);
});
