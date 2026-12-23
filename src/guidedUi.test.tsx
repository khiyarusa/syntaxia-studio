import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import {
  ADVANCED_STORAGE_KEY,
  I18nProvider,
  WELCOME_STORAGE_KEY,
} from './i18n/I18nProvider';
import { createBrowserBridge, type StorageLike } from './bridge/browser';
import { TEMPLATES } from './templates';
import { serializeTemplateFile } from './templateFile';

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

afterEach(() => {
  vi.restoreAllMocks();
});

describe('stage 23 guided creation and template files UI', () => {
  it('walks the guided wizard with live preview, test, back and done', async () => {
    const { user } = setup();
    await screen.findByRole('heading', { level: 1, name: /Make your own programming language/i });
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    await user.click(screen.getByRole('button', { name: 'Make one with me' }));

    const wizard = document.querySelector('.guided-wizard') as HTMLElement;
    expect(within(wizard).getByRole('heading', { name: /make your language together/i })).toBeInTheDocument();
    expect(within(wizard).getByText('Step 1 of 5')).toBeInTheDocument();

    const nameInput = within(wizard).getByLabelText('Language name');
    await user.type(nameInput, 'Star Talk');
    expect(within(wizard).getByText('Star Talk')).toBeInTheDocument();

    await user.click(within(wizard).getByRole('button', { name: 'Next' }));
    expect(within(wizard).getByText('Step 2 of 5')).toBeInTheDocument();
    expect(within(wizard).getByRole('button', { name: /A chat bot/ })).toBeInTheDocument();
    await user.click(within(wizard).getByRole('button', { name: /A chat bot/ }));
    expect(window.localStorage.getItem('syntaxia.studio.v2.welcome')).toBe('true');

    // Back is reversible and keeps the name.
    await user.click(within(wizard).getByRole('button', { name: 'Back' }));
    expect(within(wizard).getByLabelText('Language name')).toHaveValue('Star Talk');
    await user.click(within(wizard).getByRole('button', { name: 'Next' }));

    await user.click(within(wizard).getByRole('button', { name: 'Next' }));
    expect(within(wizard).getByText('Step 3 of 5')).toBeInTheDocument();
    const printWord = within(wizard).getByLabelText('Word for Print');
    expect(printWord).toHaveValue('say');
    await user.clear(printWord);
    await user.type(printWord, 'speak');
    expect(wizard.querySelector('.guided-preview-name span')?.textContent).toBe('Star Talk');

    await user.click(within(wizard).getByRole('button', { name: 'Next' }));
    expect(within(wizard).getByText('Step 4 of 5')).toBeInTheDocument();
    await waitFor(() =>
      expect(document.querySelector('.guided-test-output')).toHaveTextContent('Hello, world!'),
    );
    expect(within(wizard).getByText('Step 4 of 5')).toBeInTheDocument();
    await user.click(within(wizard).getByRole('button', { name: 'Next' }));
    expect(within(wizard).getByText('Step 5 of 5')).toBeInTheDocument();
    expect(
      await within(wizard).findByRole('heading', { name: 'Your language is ready!' }),
    ).toBeInTheDocument();

    await user.click(within(wizard).getByRole('button', { name: 'Open my language' }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    expect(screen.getByLabelText('Language name')).toHaveValue('Star Talk');
    expect((screen.getByLabelText('Program source') as HTMLTextAreaElement).value).toContain(
      'speak(greeting)',
    );
  });

  it('Try it preloads and runs a sample for a new starter template in one flow', async () => {
    const { user } = setup();
    await screen.findByRole('heading', { level: 1 });
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    const card = document.querySelectorAll('.template-card');
    expect(card.length).toBeGreaterThanOrEqual(11);
    await user.click(screen.getByRole('button', { name: /Calc/ }));
    await user.click(screen.getByRole('button', { name: 'Try it with Calc' }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    expect(screen.getByLabelText('Language name')).toHaveValue('Calc');
    const source = screen.getByLabelText('Program source') as HTMLTextAreaElement;
    expect(source.value).toContain('show(greeting)');
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() =>
      expect(screen.getByLabelText('Program output').textContent).toBe('Hello, world!'),
    );
  });

  it('imports a template by drag-and-drop with error and replace handling', async () => {
    const { user } = setup();
    await screen.findByRole('heading', { level: 1 });
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    const zone = document.querySelector('.template-file-zone') as HTMLElement;

    // Invalid file shows a friendly error, nothing is replaced.
    fireEvent.drop(zone, {
      dataTransfer: { files: [{ text: async () => '{not json' }] },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/not a Syntaxia template/i);

    // Valid dropped file opens as a real editable project.
    const calcText = serializeTemplateFile(TEMPLATES.find((item) => item.id === 'calc')!, 'en');
    fireEvent.drop(zone, {
      dataTransfer: { files: [{ text: async () => calcText }] },
    });
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    expect(screen.getByLabelText('Language name')).toHaveValue('Calc');
    expect(screen.getByText(/Opened template/)).toBeInTheDocument();

    // Importing again while a project is open asks before replacing.
    await user.click(screen.getByRole('button', { name: 'Try another starter' }));
    const kiddoText = serializeTemplateFile(TEMPLATES.find((item) => item.id === 'kiddo')!, 'en');
    const zoneAgain = document.querySelector('.template-file-zone') as HTMLElement;
    fireEvent.drop(zoneAgain, {
      dataTransfer: { files: [{ text: async () => kiddoText }] },
    });
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Start with Kiddo\?/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Open Kiddo' }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    expect(screen.getByLabelText('Language name')).toHaveValue('Kiddo');
  });

  it('exports the selected template as a single downloadable file', async () => {
    const createObjectURL = vi.fn(() => 'blob:template');
    const revokeObjectURL = vi.fn();
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);
    try {
      const { user } = setup();
      await screen.findByRole('heading', { level: 1 });
      await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
      await user.click(screen.getByRole('button', { name: /Salam/ }));
      await user.click(screen.getByText('More options'));
      await user.click(screen.getByRole('button', { name: 'Save template file' }));
      expect(createObjectURL).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();
      expect(screen.getByText('Template file saved.')).toBeInTheDocument();
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });
});

describe('Stage 33 guided first language in 5 minutes', () => {
  it('resumes where the user left off, can skip/exit, clears draft on completion and finishes well under 5 minutes', async () => {
    const started = Date.now();
    const { user, unmount } = setup();
    await screen.findByRole('heading', { level: 1, name: /Make your own programming language/i });
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    await user.click(screen.getByRole('button', { name: 'Make one with me' }));

    const wizard = document.querySelector('.guided-wizard') as HTMLElement;
    await user.type(within(wizard).getByLabelText('Language name'), 'Resume Lang');
    await user.click(within(wizard).getByRole('button', { name: 'Next' }));
    expect(within(wizard).getByText('Step 2 of 5')).toBeInTheDocument();
    expect(window.localStorage.getItem('syntaxia.studio.v3.guide')).toContain('Resume Lang');

    // Exit keeps the draft; re-entering resumes at step 2.
    await user.click(within(wizard).getByRole('button', { name: 'Close' }));
    expect(document.querySelector('.guided-wizard')).toBeNull();
    unmount();

    const second = setup();
    await second.user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    await second.user.click(screen.getByRole('button', { name: 'Make one with me' }));
    const resumed = document.querySelector('.guided-wizard') as HTMLElement;
    expect(within(resumed).getByText('Step 2 of 5')).toBeInTheDocument();
    expect(within(resumed).getByText(/saved your place/i)).toBeInTheDocument();
    await second.user.click(within(resumed).getByRole('button', { name: 'Back' }));
    expect(within(resumed).getByLabelText('Language name')).toHaveValue('Resume Lang');

    // Skip jumps straight to the finish step without dead ends.
    await second.user.click(within(resumed).getByRole('button', { name: 'Skip guide' }));
    expect(within(resumed).getByText('Step 5 of 5')).toBeInTheDocument();
    expect(within(resumed).getByRole('heading', { name: 'Your language is ready!' })).toBeInTheDocument();
    await second.user.click(within(resumed).getByRole('button', { name: 'Open my language' }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    expect(screen.getByLabelText('Language name')).toHaveValue('Resume Lang');
    await waitFor(() =>
      expect(window.localStorage.getItem('syntaxia.studio.v3.guide')).toBeNull(),
    );
    expect(Date.now() - started).toBeLessThan(5 * 60 * 1000);
  });
});
