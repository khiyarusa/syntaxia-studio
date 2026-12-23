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
import type { UserError } from './bridge/types';
import { FriendlyUserError } from './components/FriendlyIssue';
import { looksLikeRawTechnical } from './errors';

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
}

async function waitForSaved() {
  await waitFor(() => {
    expect(document.querySelector('.save-status')?.textContent ?? '').toMatch(/Saved/);
  });
}

describe('stage 24 human error UI', () => {
  it('shows a friendly headline, collapsed details/ELI5, undoable validation fix and live gentle warning', async () => {
    const { user } = setup();
    await startWith(user, 'Salam');
    const variableEnglish = screen.getByLabelText(/Variable — English word/i);
    await user.clear(variableEnglish);
    await user.type(variableEnglish, 'if');
    await waitFor(() => {
      expect(document.querySelector('.human-error')).not.toBeNull();
    });
    const card = document.querySelector('.human-error') as HTMLElement;
    expect(within(card).getAllByText('Two words look the same').length).toBeGreaterThan(0);
    expect(card.textContent).toContain('already used');
    // Technical code lives in a collapsed details block.
    const technical = card.querySelector('details.error-technical') as HTMLDetailsElement;
    expect(technical.open).toBe(false);
    expect(technical.textContent).toContain('E1005');
    const eli5 = card.querySelector('details.error-eli5') as HTMLDetailsElement;
    expect(eli5.open).toBe(false);
    await user.click(within(card).getByText('Explain like I’m five'));
    expect(eli5.open).toBe(true);
    expect(eli5.textContent).toMatch(/two jobs|same name/i);

    // Live gentle warning appears without blocking saving.
    const warning = document.querySelector('.live-warnings') as HTMLElement;
    expect(warning).not.toBeNull();
    expect(warning).toHaveTextContent(/A few things to tidy up/i);
    expect(warning).toHaveTextContent(/keeps saving/i);
    await waitForSaved();

    // Fix is applied and undoable.
    await user.click(within(card).getByRole('button', { name: /Fix it for me: Use “if_let” instead/i }));
    await waitFor(() => {
      expect(variableEnglish).toHaveValue('if_let');
    });
    await user.click(screen.getByRole('button', { name: /^Undo$/ }));
    expect(variableEnglish).toHaveValue('if');
    expect(screen.queryByText(/Everything looks good!/)).not.toBeInTheDocument();
    expect(looksLikeRawTechnical(document.body.textContent ?? '')).toBe(false);
  });

  it('suggests and applies a parser closing-quote fix, undoable with Undo', async () => {
    const { user } = setup();
    await startWith(user, 'Salam');
    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('بگذار x = "سلام');
    await waitFor(() => {
      expect(document.querySelector('.parser-card .human-error')).not.toBeNull();
    });
    const parserCard = document.querySelector('.parser-card') as HTMLElement;
    expect(within(parserCard).getByText('A text string is not closed')).toBeInTheDocument();
    const fixButton = within(parserCard).getByRole('button', { name: /Fix it for me:/i });
    await user.click(fixButton);
    expect(editor).toHaveValue('بگذار x = "سلام"');
    await waitFor(() => {
      expect(document.querySelector('.parser-card .human-error')).toBeNull();
    });
    await user.click(screen.getByRole('button', { name: /^Undo$/ }));
    expect(editor).toHaveValue('بگذار x = "سلام');
  });

  it('fixes a strict type annotation from the type checker and keeps the code runnable', async () => {
    const { user } = setup();
    await startWith(user, 'Core');
    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('let x = 1\nprint(x)\n');
    await waitFor(() => {
      expect(document.querySelector('.playground-card .human-error')).not.toBeNull();
    });
    const card = document.querySelector('.playground-card .human-error') as HTMLElement;
    expect(within(card).getByText('A value needs its type written down')).toBeInTheDocument();
    const fix = within(card).getByRole('button', { name: /Fix it for me:/i });
    await user.click(fix);
    await waitFor(() => {
      expect((editor as HTMLTextAreaElement).value).toMatch(/let x: (number|any) = 1/);
    });
    await waitFor(
      () => {
        expect(screen.getByText(/Types look good!/)).toBeInTheDocument();
      },
      { timeout: 3000 },
    );
  });

  it('offers the closest-name runtime fix and explains errors in a friendly way', async () => {
    const { user } = setup();
    await startWith(user, 'Salam');
    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('بگذار شمارش = 1\nچاپ(شمرش)\n');
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() => {
      expect(document.querySelector('.playground-card .human-error')).not.toBeNull();
    });
    const card = document.querySelector('.playground-card .human-error') as HTMLElement;
    expect(within(card).getByText('A name was not introduced yet')).toBeInTheDocument();
    const fix = within(card).getByRole('button', { name: /Fix it for me:/i });
    await user.click(fix);
    expect((editor as HTMLTextAreaElement).value).toContain('چاپ(شمارش)');
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() =>
      expect(screen.getByLabelText('Program output').textContent).toBe('1'),
    );
  });

  it('sanitizes raw engine messages in user error banners', () => {
    const error: UserError = {
      code: 'E0000',
      messageEn: 'TypeError: cannot read property\n    at foo (bundle.js:12:4)',
      messageFa: 'TypeError: cannot read property\n    at foo (bundle.js:12:4)',
    };
    render(
      <I18nProvider initialLang="en">
        <FriendlyUserError error={error} />
      </I18nProvider>,
    );
    expect(screen.queryByText(/TypeError/)).not.toBeInTheDocument();
    expect(screen.getAllByText('Something unexpected happened').length).toBeGreaterThan(0);
  });
});


describe('Stage 35 show me where', () => {
  it('highlights the exact source line and focuses the program box without any stack trace', async () => {
    const { user } = setup();
    await startWith(user, 'Core');
    const editor = screen.getByLabelText('Program source') as HTMLTextAreaElement;
    await user.click(editor);
    await user.paste('let a = 1\nlet b = "open');
    await waitFor(() => {
      expect(document.querySelector('.parser-card .human-error')).not.toBeNull();
    });
    const card = document.querySelector('.parser-card .human-error') as HTMLElement;
    const showButton = within(card).getByRole('button', { name: 'Show me where' });
    await user.click(showButton);
    expect(editor).toHaveFocus();
    const lineTwoStart = 'let a = 1\n'.length;
    expect(editor.selectionStart).toBe(lineTwoStart);
    expect(editor.selectionEnd).toBe(lineTwoStart + 'let b = "open'.length);
    expect(within(card).getByText('This is the spot that needs attention.')).toBeInTheDocument();
    expect(card.querySelector('.error-snippet.is-highlighted')).not.toBeNull();
    expect(looksLikeRawTechnical(document.body.textContent ?? '')).toBe(false);
  });
});
