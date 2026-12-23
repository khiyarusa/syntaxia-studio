import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { encodeSharePayload } from './share';
import { BUILTIN_GALLERY, exportGalleryBundle, type GalleryEntry } from './gallery';
import {
  ADVANCED_STORAGE_KEY,
  I18nProvider,
  WELCOME_STORAGE_KEY,
} from './i18n/I18nProvider';
import {
  BROWSER_STORAGE_KEYS,
  createBrowserBridge,
  type StorageLike,
} from './bridge/browser';
import type { ProjectBridge } from './bridge/types';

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

function renderApp(options?: {
  storage?: MemoryStorage;
  lang?: 'en' | 'fa';
  bridge?: ProjectBridge;
  beginner?: boolean;
  showTour?: boolean;
}) {
  const storage = options?.storage ?? new MemoryStorage();
  const bridge = options?.bridge ?? createBrowserBridge(storage);
  window.localStorage.setItem(
    ADVANCED_STORAGE_KEY,
    options?.beginner ? 'false' : 'true',
  );
  window.localStorage.setItem(WELCOME_STORAGE_KEY, options?.showTour ? 'false' : 'true');
  const user = userEvent.setup();
  const result = render(
    <I18nProvider initialLang={options?.lang ?? 'en'}>
      <App bridge={bridge} />
    </I18nProvider>,
  );
  return { user, storage, bridge, ...result };
}

async function waitForSaved() {
  await waitFor(() => {
    expect(document.querySelector('.save-status')?.textContent ?? '').toMatch(
      /Saved|ذخیره شد/,
    );
  });
}

async function createFromTemplate(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
  await user.click(screen.getByRole('button', { name: new RegExp(name) }));
  await user.click(screen.getByRole('button', { name: new RegExp(`Start with ${name}`) }));
  await screen.findByRole('heading', { level: 1, name: /About your language/i });
}

describe('Syntaxia Studio Stage 00 foundation flow', () => {
  it('shows the welcome screen, starter cards and disabled start button until selected', async () => {
    renderApp();
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Make your own programming language/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Make a new language/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue my language/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /See examples/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Skip to main content/i })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(screen.getAllByText(/Browser preview/i).length).toBeGreaterThan(0);

    await userEvent.setup().click(await screen.findByRole('button', { name: /Make a new language/i }));
    const startButton = await screen.findByRole('button', {
      name: /Pick a starting language/i,
    });
    expect(startButton).toBeDisabled();
    expect(screen.getByRole('button', { name: /Salam/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Bolt/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Core/ })).toBeInTheDocument();
  });

  it('creates a starter language, edits it, undoes and redoes, and autosaves', async () => {
    const { user, storage } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    const nameInput = screen.getByLabelText(/Language name/i);
    expect(nameInput).toHaveValue('Salam');
    await waitForSaved();

    await user.clear(nameInput);
    await user.type(nameInput, 'Salaam');
    expect(nameInput).toHaveValue('Salaam');
    await waitForSaved();
    expect(storage.getItem(BROWSER_STORAGE_KEYS.project)).toContain('"name": "Salaam"');

    const undoButton = screen.getByRole('button', { name: /^Undo/i });
    const redoButton = screen.getByRole('button', { name: /^Redo/i });
    expect(undoButton).toBeEnabled();
    expect(redoButton).toBeDisabled();

    await user.click(undoButton);
    expect(nameInput).toHaveValue('Salaa');
    await user.keyboard('{Control>}z{/Control}');
    expect(nameInput).toHaveValue('Sala');
    expect(redoButton).toBeEnabled();
    await user.keyboard('{Control>}{Shift>}z{/Shift}{/Control}');
    expect(nameInput).toHaveValue('Salaa');
  });

  it('restores the saved project on next launch', async () => {
    const storage = new MemoryStorage();
    const first = renderApp({ storage });
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(first.user, 'Salam');
    const nameInput = screen.getByLabelText(/Language name/i);
    await first.user.clear(nameInput);
    await first.user.type(nameInput, 'Persisted Language');
    await waitForSaved();
    first.unmount();

    const second = renderApp({ storage });
    await screen.findByRole('heading', { level: 1, name: /Make your own programming language/i });
    const continueButton = screen.getByRole('button', { name: /Continue my language/i });
    expect(continueButton).toBeEnabled();
    expect(continueButton).toHaveTextContent('Persisted Language');
    await second.user.click(continueButton);
    expect(
      await screen.findByRole('heading', { level: 1, name: /About your language/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Language name/i)).toHaveValue('Persisted Language');
  });

  it('shows a friendly duplicate warning and resolves it with one click', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    const englishVariable = screen.getByLabelText('Variable — English word');
    await user.clear(englishVariable);
    await user.type(englishVariable, 'if');

    expect(await screen.findByText('E1005')).toBeInTheDocument();
    expect(
      screen.getAllByText(/The word “if” is already used for “condition”/i).length,
    ).toBeGreaterThanOrEqual(1);
    expect(englishVariable).toHaveAttribute('aria-invalid', 'true');

    const fixButton = screen.getByRole('button', {
      name: /Fix it for me: Use “if_let” instead/i,
    });
    await user.click(fixButton);
    expect(englishVariable).toHaveValue('if_let');
    expect(screen.queryByText('E1005')).not.toBeInTheDocument();
    expect(screen.getByText(/Everything looks good!/i)).toBeInTheDocument();
  });

  it('switches to Persian with RTL, Persian copy and back to English', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    await user.click(screen.getByRole('button', { name: 'فارسی' }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(document.documentElement.lang).toBe('fa');
    expect(
      screen.getByRole('heading', { level: 1, name: 'دربارهٔ زبان تو' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('نام زبان')).toHaveValue('Salam');
    expect(screen.getByRole('button', { name: 'English' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'English' }));
    expect(document.documentElement.dir).toBe('ltr');
    expect(document.documentElement.lang).toBe('en');
    expect(
      screen.getByRole('heading', { level: 1, name: 'About your language' }),
    ).toBeInTheDocument();
  });

  it('recovers a newer autosave draft and shows the recovery banner', async () => {
    const storage = new MemoryStorage();
    const seedBridge = createBrowserBridge(storage);
    const project = await seedBridge.createProject('bolt');
    project.language.name = 'Saved Copy';
    project.revision = 1;
    storage.setItem(BROWSER_STORAGE_KEYS.project, JSON.stringify(project));
    project.language.name = 'Rescued Draft';
    project.revision = 2;
    storage.setItem(BROWSER_STORAGE_KEYS.journal, JSON.stringify(project));

    const { user } = renderApp({ storage });
    await user.click(await screen.findByRole('button', { name: /Continue my language/i }));
    expect(
      await screen.findByText(/We restored your latest draft/i),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Language name/i)).toHaveValue('Rescued Draft');
    await user.click(screen.getByRole('button', { name: /Got it/i }));
    expect(
      screen.queryByText(/We restored your latest draft/i),
    ).not.toBeInTheDocument();
    await waitForSaved();
    expect(storage.getItem(BROWSER_STORAGE_KEYS.journal)).toBeNull();
  });

  it('shows a friendly load error when all copies are damaged and can start fresh', async () => {
    const storage = new MemoryStorage();
    storage.setItem(BROWSER_STORAGE_KEYS.project, '{ damaged');
    storage.setItem(BROWSER_STORAGE_KEYS.journal, 'damaged too');
    storage.setItem(BROWSER_STORAGE_KEYS.backup, 'also damaged');

    const { user } = renderApp({ storage });
    expect(
      await screen.findByRole('heading', {
        name: /We couldn't open your saved project/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/none could be opened safely/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Try again/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Start a new language/i }));
    expect(
      await screen.findByRole('heading', {
        name: /Make your own programming language/i,
      }),
    ).toBeInTheDocument();
    await createFromTemplate(user, 'Bolt');
    await waitForSaved();
    expect(storage.getItem(BROWSER_STORAGE_KEYS.corruptProject)).toBe('{ damaged');
    expect(storage.getItem(BROWSER_STORAGE_KEYS.corruptJournal)).toBe('damaged too');
    expect(storage.getItem(BROWSER_STORAGE_KEYS.project)).toContain('"name": "Bolt"');
  });

  it('asks before replacing the current language and keeps editing on cancel', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    const nameInput = screen.getByLabelText(/Language name/i);
    await user.clear(nameInput);
    await user.type(nameInput, 'My Keep');
    await waitForSaved();

    await user.click(screen.getByRole('button', { name: /Try another starter/i }));
    await screen.findByRole('heading', { name: /Pick a starting language/i });

    // Keep editing returns to the same project.
    await user.click(screen.getByRole('button', { name: /^Keep editing$/i }));
    expect(screen.getByLabelText(/Language name/i)).toHaveValue('My Keep');

    await user.click(screen.getByRole('button', { name: /Try another starter/i }));
    await user.click(screen.getByRole('button', { name: /Bolt/ }));
    await user.click(screen.getByRole('button', { name: /Start with Bolt/i }));

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Start with Bolt\?/i)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: /Keep editing/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Start with Bolt/i }));
    const confirmDialog = await screen.findByRole('dialog');
    await user.click(
      within(confirmDialog).getByRole('button', { name: /Replace with Bolt/i }),
    );
    expect(
      await screen.findByRole('heading', { level: 1, name: /About your language/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Language name/i)).toHaveValue('Bolt');
  });

  it('shows a friendly retryable alert if creating a project fails', async () => {
    const storage = new MemoryStorage();
    const base = createBrowserBridge(storage);
    let attempts = 0;
    const flakyBridge: ProjectBridge = {
      ...base,
      async createProject(templateId: string) {
        attempts += 1;
        if (attempts === 1) {
          throw {
            code: 'E4002',
            messageEn: 'Custom friendly error',
            messageFa: 'خطای دوستانه',
          };
        }
        return base.createProject(templateId);
      },
    };
    const { user } = renderApp({ storage, bridge: flakyBridge });
    await screen.findByRole('heading', { level: 1 });
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    await user.click(screen.getByRole('button', { name: /Core/ }));
    await user.click(screen.getByRole('button', { name: /Start with Core/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Custom friendly error');
    await user.click(screen.getByRole('button', { name: /Try again/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /About your language/i }),
    ).toBeInTheDocument();
  });
});

describe('Syntaxia Studio Stage 01 cute shell', () => {
  it('filters words by palette category, searches, focuses results and pins favorites', async () => {
    const { user, storage, unmount } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    // Category filter shows only that category's words.
    await user.click(screen.getByRole('button', { name: /^Logic/ }));
    expect(screen.getByText('Showing Logic')).toBeInTheDocument();
    expect(screen.getByLabelText('If — English word')).toBeInTheDocument();
    expect(screen.queryByLabelText('Variable — English word')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Show all words/i }));
    expect(screen.getByLabelText('Variable — English word')).toBeInTheDocument();

    // Search jumps to the matching word input and clears the search box.
    const search = screen.getByLabelText(/Search words and categories/i);
    await user.type(search, 'چاپ');
    const result = await screen.findByRole('button', { name: /Print/ });
    await user.click(result);
    expect(search).toHaveValue('');
    expect(screen.getByLabelText(/Print — Persian word/)).toHaveFocus();

    // Empty search shows a friendly message and a clear action.
    await user.type(search, 'zzz-nope');
    expect(screen.getByText(/No words match/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Show all words/i }));
    expect(search).toHaveValue('');

    // Pinning persists across remounts.
    await user.click(screen.getByRole('button', { name: 'Pin Logic' }));
    expect(window.localStorage.getItem('syntaxia.studio.palette.favorites')).toContain(
      'logic',
    );
    expect(screen.getByRole('button', { name: 'Unpin Logic' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    unmount();
    const second = renderApp({ storage });
    await second.user.click(await screen.findByRole('button', { name: /Continue my language/i }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    expect(screen.getByRole('button', { name: 'Unpin Logic' })).toBeInTheDocument();
  });

  it('updates the live sample program as words are renamed', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    const sample = screen.getByLabelText('Sample program in Salam');
    expect(sample).toHaveTextContent('بگذار');
    expect(sample).toHaveTextContent('Hello, world!');

    const persianVariable = screen.getByLabelText(/Variable — Persian word/);
    await user.clear(persianVariable);
    await user.type(persianVariable, 'بساز');
    expect(sample).toHaveTextContent('بساز');
  });

  it('switches light/dark/system themes and persists the choice', async () => {
    const { user, storage, unmount } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    await user.click(screen.getByRole('button', { name: 'Display settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Display settings' });
    expect(within(dialog).getByRole('radio', { name: /System/i })).toBeChecked();

    await user.click(within(dialog).getByRole('radio', { name: /Dark/i }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('syntaxia.studio.theme')).toBe('dark');

    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();

    const second = renderApp({ storage });
    await second.user.click(await screen.findByRole('button', { name: /Continue my language/i }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    expect(document.documentElement.dataset.theme).toBe('dark');

    await user.click(screen.getByRole('button', { name: 'Display settings' }));
    const dialogAgain = await screen.findByRole('dialog', { name: 'Display settings' });
    expect(within(dialogAgain).getByRole('radio', { name: /Dark/i })).toBeChecked();
    await user.click(within(dialogAgain).getByRole('radio', { name: /Light/i }));
    expect(document.documentElement.dataset.theme).toBe('light');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('toggles Persian numerals and applies them to counts, times and dates', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    expect(document.querySelector('.status-bar')).toHaveTextContent('Version 2');

    await user.click(screen.getByRole('button', { name: 'Display settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Display settings' });
    await user.click(within(dialog).getByText('More settings'));
    const toggle = within(dialog).getByRole('checkbox', { name: /Persian numerals/i });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    expect(toggle).toBeChecked();
    expect(window.localStorage.getItem('syntaxia.studio.numerals')).toBe('true');
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));

    expect(document.querySelector('.status-bar')).toHaveTextContent('Version ۲');
    const statusText = document.querySelector('.status-bar')?.textContent ?? '';
    expect(statusText).toMatch(/[۰-۹]/);
  });

  it('opens the shortcuts dialog from the help button and the ? key', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    await user.keyboard('?');
    const dialog = await screen.findByRole('dialog', { name: 'Keyboard shortcuts' });
    expect(within(dialog).getByText('Undo')).toBeInTheDocument();
    expect(within(dialog).getByText('Redo')).toBeInTheDocument();
    expect(within(dialog).getByText('Save now')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /More options/i }));
    await user.click(screen.getByRole('button', { name: 'Keyboard shortcuts' }));
    expect(
      await screen.findByRole('dialog', { name: 'Keyboard shortcuts' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('celebrates the first language with golden confetti and mascot dance, once', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    expect(document.querySelector('.confetti')).toBeInTheDocument();
    expect(window.localStorage.getItem('syntaxia.studio.celebrated')).toBe('true');
    expect(screen.getByText(/Golden confetti for your first language/i)).toBeInTheDocument();

    await waitFor(
      () => expect(document.querySelector('.confetti')).not.toBeInTheDocument(),
      { timeout: 3000 },
    );

    // Replacing with another starter does not replay the first-run celebration.
    await user.click(screen.getByRole('button', { name: /Try another starter/i }));
    await user.click(screen.getByRole('button', { name: /Bolt/ }));
    await user.click(screen.getByRole('button', { name: /Start with Bolt/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Replace with Bolt/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /About your language/i }),
    ).toBeInTheDocument();
    expect(document.querySelector('.confetti')).not.toBeInTheDocument();
  });
});

describe('Syntaxia Studio Stage 06 native Rust output', () => {
  it('browser preview shows an honest native-build capability notice', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    expect(screen.getByRole('heading', { name: 'Make a Windows app' })).toBeInTheDocument();
    expect(
      screen.getByText(/run in the Windows desktop app/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Build executable/i }),
    ).not.toBeInTheDocument();
  });

  it('desktop bridge generates Rust source and builds an executable', async () => {
    const storage = new MemoryStorage();
    const base = createBrowserBridge(storage);
    let lastOptimization = '';
    const desktopBridge: ProjectBridge = {
      ...base,
      mode: 'desktop',
      generateRust: async () => ({
        ok: true,
        code: 'fn main() { println!("hi"); }',
        diagnostics: [],
      }),
      buildNative: async (_language, _source, optimization = 'release') => {
        lastOptimization = optimization;
        return {
          ok: true,
          executablePath: 'C:\\builds\\program.exe',
          sourcePath: 'C:\\builds\\program.rs',
          rustSource: 'fn main() { println!("hi"); }',
          diagnostics: [],
          compilerOutput: null,
          compileMs: 42,
          optimization,
        };
      },
    };
    const { user } = renderApp({ storage, bridge: desktopBridge });
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('چاپ("سلام")');

    await user.click(screen.getByRole('button', { name: /Generate Rust/i }));
    await waitFor(() =>
      expect(document.querySelector('.native-code')?.textContent).toContain(
        'fn main()',
      ),
    );

    await user.click(screen.getByRole('radio', { name: /Small size/i }));
    await user.click(screen.getByRole('button', { name: /Build executable/i }));
    expect(await screen.findByText('Native build ready!')).toBeInTheDocument();
    expect(lastOptimization).toBe('size');
    expect(screen.getByText(/program\.exe/)).toBeInTheDocument();
  });
});

describe('Syntaxia Studio Stage 05 type system', () => {
  it('adds custom types in the designer and fixes a cyclic definition with one click', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    expect(screen.getByRole('heading', { name: 'Custom types' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Add struct/i }));

    const nameInput = screen.getByDisplayValue('NewStruct');
    await user.clear(nameInput);
    await user.type(nameInput, 'Node');
    const fieldTypeInput = screen.getByDisplayValue('any');
    await user.clear(fieldTypeInput);
    await user.type(fieldTypeInput, 'Node');

    expect(await screen.findByText('E1012')).toBeInTheDocument();
    expect(screen.getByText(/refers to itself through/i)).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: /Fix it for me: Use “any” to break the cycle/i }),
    );
    await waitFor(() => expect(screen.queryByText('E1012')).not.toBeInTheDocument());
    expect(screen.getByLabelText(/Field type — Node #1/)).toHaveValue('any');
    await waitForSaved();
  });

  it('strict mode checks typed Core programs, shows inferred types and runs them', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Core');

    await user.click(screen.getByRole('button', { name: /Put a sample program here/i }));
    const editor = screen.getByLabelText('Program source');
    expect((editor as HTMLTextAreaElement).value).toContain(': text');
    expect((editor as HTMLTextAreaElement).value).toContain(': number');
    expect(await screen.findByText(/Types look good!/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    const output = await screen.findByLabelText('Program output');
    await waitFor(() => expect(output.textContent).toBe('Hello, world!'));

    await user.clear(editor);
    await user.paste(
      'let p: Point = Point { x: 1, y: 2 }\nprint(p.x)\nlet c: Status = Status.Ok\nprint(c)\n',
    );
    expect(await screen.findByText(/Types look good!/)).toBeInTheDocument();
    expect(screen.getByText('p: Point')).toBeInTheDocument();
    expect(screen.getByText('c: Status')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() =>
      expect(screen.getByLabelText('Program output').textContent).toBe('1\nStatus.Ok'),
    );
  });

  it('blocks running on type errors and shows plain-language examples', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Core');
    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('let x: number = null');

    expect(await screen.findByText('E7010')).toBeInTheDocument();
    expect(screen.getByText(/Make the type nullable/)).toBeInTheDocument();
    expect(screen.getByText(/Example:/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    expect(screen.queryByLabelText('Program output')).not.toBeInTheDocument();

    await user.clear(editor);
    await user.paste('let total = 1 + 2');
    expect(await screen.findByText('E7001')).toBeInTheDocument();
    expect(screen.getByText(/Strict mode needs a type/)).toBeInTheDocument();

    await user.clear(editor);
    await user.paste('let total: number = 1 + 2\nprint(total)');
    expect(await screen.findByText(/Types look good!/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    const output = await screen.findByLabelText('Program output');
    await waitFor(() => expect(output.textContent).toBe('3'));
  });

  it('inferred mode shows inferred variable types for unannotated programs', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Core');
    const slider = screen.getByLabelText(/How strictly should the language check types/i);
    fireEvent.change(slider, { target: { value: '1' } });
    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('let total = 1 + 2\nprint(total)');
    expect(await screen.findByText(/Types look good!/)).toBeInTheDocument();
    expect(screen.getByText('total: number')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    const output = await screen.findByLabelText('Program output');
    await waitFor(() => expect(output.textContent).toBe('3'));
  });
});

describe('Syntaxia Studio Stage 04 interpreter playground', () => {
  it('runs a loop, inspects variables and travels through time along the trace', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    expect(screen.getByRole('heading', { name: 'Try it' })).toBeInTheDocument();
    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('بگذار x = 1\nتا x < 3\n  چاپ(x)\n  x = x + 1\n');

    await user.click(screen.getByRole('button', { name: /Run program/i }));
    const output = await screen.findByLabelText('Program output');
    await waitFor(() => expect(output.textContent).toBe('1\n2'));
    expect(await screen.findByText('Step 8 of 8')).toBeInTheDocument();

    const slider = screen.getByLabelText('Choose a step to travel to');
    expect(slider).toHaveValue('7');
    fireEvent.change(slider, { target: { value: '2' } });
    expect(await screen.findByText('Step 3 of 8')).toBeInTheDocument();
    expect(screen.getByLabelText('Program output').textContent).toBe('1');
    expect(screen.getByText('Show a line')).toBeInTheDocument();
    const variableRow = document.querySelector('.variable-row');
    expect(variableRow?.textContent).toContain('x');
    expect(variableRow?.textContent).toContain('1');
    expect(variableRow?.textContent).not.toContain('3');

    await user.click(screen.getByRole('button', { name: 'Latest' }));
    expect(await screen.findByText('Step 8 of 8')).toBeInTheDocument();
    expect(screen.getByLabelText('Program output').textContent).toBe('1\n2');
  });

  it('asks for sandbox permission and reports browser preview limitations honestly', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    await user.click(screen.getByRole('checkbox', { name: /^files/i }));

    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('چاپ(readFile("note.txt"))');
    await user.click(screen.getByRole('button', { name: /Run program/i }));

    expect(
      await screen.findByRole('heading', {
        name: /Allow this program to read a file/i,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText('E6010')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Deny' }));
    expect(
      screen.queryByRole('heading', { name: /Allow this program/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText('E6010')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await screen.findByRole('heading', { name: /Allow this program to read a file/i });
    await user.click(screen.getByRole('button', { name: 'Allow once' }));
    expect(await screen.findByText('E6011')).toBeInTheDocument();
    expect(
      screen.getByText(/File access is only available in the Windows app/i),
    ).toBeInTheDocument();
  });

  it('shows Persian playground headings and executes from the shared source', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    await user.click(screen.getByRole('button', { name: /Put a sample program here/i }));
    await user.click(screen.getByRole('button', { name: 'فارسی' }));

    expect(
      await screen.findByRole('heading', { name: 'امتحانش کن' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /اجرای برنامه/ }));
    const output = await screen.findByLabelText('خروجی برنامه');
    await waitFor(() => expect(output.textContent).toBe('Hello, world!'));
  });
});

describe('Syntaxia Studio Stage 03 grammar & parser', () => {
  it('parses the inserted sample, shows AST/tokens and reports friendly errors with undo', async () => {
    const { user, storage, unmount } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    expect(
      screen.getByRole('heading', { name: /Check your code/i }),
    ).toBeInTheDocument();
    const editor = screen.getByLabelText('Program source');
    expect(editor).toHaveValue('');
    expect(
      screen.getByRole('button', { name: /Put a sample program here/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Put a sample program here/i }));
    expect((editor as HTMLTextAreaElement).value).toContain('بگذار');
    expect(await screen.findByText('Your code looks good!')).toBeInTheDocument();
    expect(screen.getByText(/Steps:/)).toHaveTextContent(/Steps: 5/);

    // Syntax tree and tokens are available to experts.
    await user.click(screen.getByText(/For experts: how the program is put together/i));
    expect(screen.getByLabelText(/For experts: how the program is put together/i)).toHaveTextContent(
      '"kind": "if"',
    );
    const tokensSummary = screen
      .getAllByText(/^Pieces/)
      .find((element) => element.tagName.toLowerCase() === 'summary');
    expect(tokensSummary).toBeDefined();
    await user.click(tokensSummary as HTMLElement);
    expect(document.querySelector('.token-chip--keyword')).not.toBeNull();

    // Invalid character -> localized diagnostic with location.
    await user.clear(editor);
    await user.type(editor, 'بگذار x = 1 $');
    expect(await screen.findByText('E5001')).toBeInTheDocument();
    expect(screen.getByText(/Line 1, column 13/)).toBeInTheDocument();
    expect(screen.getByText(/don't recognise the character/i)).toBeInTheDocument();

    // App-level undo reverts the last typed character and restores a valid parse.
    await user.keyboard('{Control>}z{/Control}');
    expect(await screen.findByText('Your code looks good!')).toBeInTheDocument();

    // RTL code display option persists in workspace state.
    await user.click(screen.getByRole('checkbox', { name: /Show code right-to-left/i }));
    expect(editor).toHaveAttribute('dir', 'rtl');
    await waitForSaved();
    unmount();

    const second = renderApp({ storage });
    await second.user.click(await screen.findByRole('button', { name: /Continue my language/i }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    expect(screen.getByLabelText('Program source')).toHaveValue('بگذار x = 1 ');
    expect(screen.getByLabelText('Program source')).toHaveAttribute('dir', 'rtl');
  });

  it('reports disabled features in the parser and shows Persian parser UI', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    await user.click(screen.getByRole('checkbox', { name: /^lists/i }));
    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('بگذار items = [1, 2]');
    expect(await screen.findByText('E5006')).toBeInTheDocument();
    expect(screen.getByText(/Lists are turned off/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'فارسی' }));
    expect(
      await screen.findByRole('heading', { name: 'کدت را بررسی کن' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('کد برنامه')).toBeInTheDocument();
    expect(await screen.findByText(/فهرست‌ها در این زبان خاموش‌اند/)).toBeInTheDocument();
    expect(screen.getByText(/خط ۱، ستون /)).toBeInTheDocument();
  });
});

describe('Syntaxia Studio Stage 02 language designer core', () => {
  it('filters starter languages by template kind and clears hidden selection', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1, name: /Make your own programming language/i });
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    expect(await screen.findByRole('button', { name: /Salam/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Webby/ })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Game' }));
    expect(screen.getByRole('button', { name: /Pixel/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Salam/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'All' }));
    await user.click(screen.getByRole('button', { name: /Salam/ }));
    expect(screen.getByRole('button', { name: /Start with Salam/ })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: 'Web' }));
    expect(screen.getByRole('button', { name: /Webby/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Pick a starting language/i })).toBeDisabled();
  });

  it('updates syntax style, typing slider, operators and features live', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    const sample = screen.getByLabelText('Sample program in Salam');
    expect(sample).toHaveTextContent('total = 2 + 3');
    expect(sample).toHaveTextContent('1 < 2');
    expect(sample).toHaveTextContent('کار');
    expect(sample).not.toHaveTextContent('{');

    await user.click(screen.getByRole('radio', { name: /Braces/ }));
    expect(sample).toHaveTextContent('{');
    expect(await screen.findByText(/Blocks live between/)).toBeInTheDocument();

    const slider = screen.getByLabelText(/How strictly should the language check types/i);
    fireEvent.change(slider, { target: { value: '2' } });
    expect(slider).toHaveValue('2');
    expect(slider).toHaveAttribute('aria-valuetext', 'Strict');
    expect(screen.getByText(/Every value needs a clear type/i)).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /^arithmetic/i }));
    expect(sample).not.toHaveTextContent('total = 2 + 3');
    await user.click(screen.getByRole('checkbox', { name: /^comparison/i }));
    expect(sample).not.toHaveTextContent('1 < 2');
    expect(sample).toHaveTextContent('درست');
    await user.click(screen.getByRole('checkbox', { name: /^Logic/ }));
    await user.click(screen.getByRole('checkbox', { name: /^Assignment/ }));
    expect(screen.getByText(/None of the operator groups are turned on/i)).toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: /^lists/i }));
    expect(sample).not.toHaveTextContent('items = [1, 2, 3]');
  });

  it('offers one-click guided repairs for designer warnings', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');

    const sample = screen.getByLabelText('Sample program in Salam');
    await user.click(screen.getByRole('checkbox', { name: /^functions/i }));
    expect(sample).not.toHaveTextContent('کار');
    await user.click(screen.getByRole('checkbox', { name: /^async/i }));
    expect(await screen.findByText('W1004')).toBeInTheDocument();
    expect(screen.getByText(/Async work needs functions/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Fix it for me: Turn on functions/i }));
    expect(screen.getByRole('checkbox', { name: /^functions/i })).toBeChecked();
    expect(screen.queryByText('W1004')).not.toBeInTheDocument();
    expect(sample).toHaveTextContent('کار');

    await user.click(screen.getByRole('checkbox', { name: /^null safety/i }));
    expect(await screen.findByText('W1005')).toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: /Fix it for me: Switch typing to Inferred/i }),
    );
    expect(screen.queryByText('W1005')).not.toBeInTheDocument();
    expect(
      screen.getByLabelText(/How strictly should the language check types/i),
    ).toHaveAttribute('aria-valuetext', 'Inferred');
  });

  it('persists designer choices across relaunch', async () => {
    const storage = new MemoryStorage();
    const first = renderApp({ storage });
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(first.user, 'Salam');
    await first.user.click(screen.getByRole('radio', { name: /Braces/ }));
    await first.user.click(screen.getByRole('checkbox', { name: /^classes/i }));
    await waitForSaved();
    first.unmount();

    const second = renderApp({ storage });
    await second.user.click(await screen.findByRole('button', { name: /Continue my language/i }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    expect(screen.getByRole('radio', { name: /Braces/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /^classes/i })).toBeChecked();
  });
});

describe('Syntaxia Studio Stage 07 WASM and web export', () => {
  it('opens the share dialog, copies a stateless link and shows the embed snippet', async () => {
    const { user } = renderApp();
    const writeText = vi
      .spyOn(navigator.clipboard, 'writeText')
      .mockResolvedValue(undefined);
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    await user.click(await screen.findByRole('button', { name: /More options/i }));
    await user.click(screen.getByRole('button', { name: /^Share$/ }));

    const linkField = await screen.findByLabelText('Share link URL', {}, { timeout: 5000 });
    expect((linkField as HTMLTextAreaElement).value).toContain('#share=');
    const embedField = screen.getByLabelText('Embed iframe code');
    expect((embedField as HTMLTextAreaElement).value).toContain('embed.html#share=');
    expect(screen.getByText(/nothing is uploaded to a server/i)).toBeInTheDocument();

    const copyButtons = screen.getAllByRole('button', { name: /^Copy$/ });
    await user.click(copyButtons[0]);
    expect(writeText).toHaveBeenCalledWith(String((linkField as HTMLTextAreaElement).value));
    expect(await screen.findByText('Copied!')).toBeInTheDocument();
    expect(copyButtons).toHaveLength(2);

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('opens a shared project from the URL hash and shows a notice', async () => {
    const storage = new MemoryStorage();
    const bridge = createBrowserBridge(storage);
    const project = await bridge.createProject('pixel');
    project.language.name = 'Shared Pixel';
    const encoded = encodeSharePayload(project);
    window.history.replaceState(null, '', `/#share=${encoded}`);
    renderApp({ storage, bridge });
    expect(
      await screen.findByRole('heading', { level: 1, name: /About your language/i }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/Opened from a share link/i)).toBeInTheDocument();
    expect(screen.getAllByText('Shared Pixel').length).toBeGreaterThan(0);
    expect(window.location.hash).toBe('');
    window.history.replaceState(null, '', '/');
  });

  it('shows a friendly bilingual error for a damaged share link', async () => {
    window.history.replaceState(null, '', '/#share=not-a-project!');
    renderApp();
    expect(await screen.findByRole('alert')).toHaveTextContent(/damaged or incomplete/i);
    window.history.replaceState(null, '', '/');
  });

  it('browser preview shows honest web export notice; desktop export shows the widget result', async () => {
    const first = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(first.user, 'Salam');
    expect(screen.getByRole('heading', { name: 'Put it on a web page' })).toBeInTheDocument();
    expect(
      screen.getByText(/Web widget files are made in the Windows desktop app/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Export web widget/i })).not.toBeInTheDocument();
    first.unmount();

    const storage = new MemoryStorage();
    const base = createBrowserBridge(storage);
    const desktopBridge: ProjectBridge = {
      ...base,
      mode: 'desktop',
      exportWeb: async () => ({
        ok: true,
        widgetPath: 'C:\\builds\\web\\widget.html',
        wasmPath: 'C:\\builds\\web\\program.wasm',
        sourcePath: 'C:\\builds\\web\\program.rs',
        wasmBytes: 4096,
        diagnostics: [],
        compilerOutput: null,
        compileMs: 120,
      }),
    };
    const second = renderApp({ storage, bridge: desktopBridge });
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(second.user, 'Salam');
    const editor = screen.getByLabelText('Program source');
    await second.user.click(editor);
    await second.user.paste('چاپ("سلام")');
    await second.user.click(screen.getByRole('button', { name: /Export web widget/i }));
    expect(await screen.findByText('Web widget ready!')).toBeInTheDocument();
    expect(screen.getByText(/widget\.html/)).toBeInTheDocument();
    expect(screen.getByText(/4 KB/)).toBeInTheDocument();
  });
});

describe('Syntaxia Studio Stage 08 standard library packs', () => {
  it('toggles library packs, autosaves, restores with undo and shows planned packs honestly', async () => {
    const { user, storage } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    expect(screen.getByRole('heading', { name: 'Extra tools' })).toBeInTheDocument();
    const math = screen.getByRole('checkbox', { name: 'Turn Math pack on or off' });
    expect(math).toBeChecked();
    await user.click(math);
    expect(math).not.toBeChecked();
    await waitForSaved();
    expect(storage.getItem(BROWSER_STORAGE_KEYS.project)).toContain('"math": false');

    await user.click(screen.getByRole('button', { name: /^Undo/i }));
    expect(screen.getByRole('checkbox', { name: 'Turn Math pack on or off' })).toBeChecked();

    const gamesCard = screen
      .getByRole('heading', { name: 'Games 2D' })
      .closest('article') as HTMLElement;
    expect(within(gamesCard).getByRole('checkbox', { name: 'Turn Games 2D pack on or off' })).toBeChecked();
    const automationCard = screen
      .getByRole('heading', { name: 'Automation' })
      .closest('article') as HTMLElement;
    expect(within(automationCard).getByText('Coming soon')).toBeInTheDocument();
    expect(within(automationCard).queryByRole('checkbox')).not.toBeInTheDocument();
    expect(within(automationCard).getByText(/nothing is missing silently/i)).toBeInTheDocument();
  });

  it('shows Persian pack names, descriptions and planned-stage labels', async () => {
    const { user } = renderApp({ lang: 'fa' });
    await screen.findByRole('heading', { level: 1 });
    await user.click(await screen.findByRole('button', { name: /ساختن زبان تازه/ }));
    await user.click(screen.getByRole('button', { name: /Salam/ }));
    await user.click(screen.getByRole('button', { name: /شروع با Salam/ }));
    await screen.findByRole('heading', { level: 1 });
    expect(screen.getByRole('heading', { name: 'ابزارهای اضافه' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'بستهٔ ریاضی را روشن یا خاموش کن' })).toBeChecked();
    expect(
      screen.getByRole('checkbox', { name: 'بستهٔ بازی‌های دوبعدی را روشن یا خاموش کن' }),
    ).toBeChecked();
    expect(screen.getAllByText(/به‌زودی/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText(/هنوز آماده نیست/).length).toBeGreaterThanOrEqual(2);
  });
});

describe('Syntaxia Studio Stage 09 VS Code extension generator', () => {
  it('browser preview shows an honest capability notice with no fake export button', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    expect(screen.getByRole('heading', { name: 'Code editor add-on' })).toBeInTheDocument();
    expect(
      screen.getByText(/VS Code extension generation runs in the Windows desktop app/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Export VS Code extension/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/Publishing to the VS Code Marketplace needs your own/i)).toBeInTheDocument();
  });

  it('desktop bridge exports the extension folder and VSIX package', async () => {
    const storage = new MemoryStorage();
    const base = createBrowserBridge(storage);
    let exportedLanguage = '';
    const desktopBridge: ProjectBridge = {
      ...base,
      mode: 'desktop',
      exportVscode: async (language) => {
        exportedLanguage = language.id;
        return {
          ok: true,
          folderPath: 'C:\\builds\\vscode\\salam-vscode',
          vsixPath: 'C:\\builds\\vscode\\salam-0.1.0.vsix',
          vsixBytes: 12 * 1024,
          files: [
            'package.json',
            'language-configuration.json',
            'syntaxes/salam.tmLanguage.json',
            'snippets/salam.json',
            'extension.js',
          ],
          diagnostics: [],
          elapsedMs: 21,
        };
      },
    };
    const { user } = renderApp({ storage, bridge: desktopBridge });
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    await user.click(screen.getByRole('button', { name: /Export VS Code extension/i }));
    expect(await screen.findByText('VS Code extension ready!')).toBeInTheDocument();
    expect(exportedLanguage).toBe('salam');
    expect(screen.getByText(/salam-0\.1\.0\.vsix/)).toBeInTheDocument();
    expect(screen.getByText(/salam-vscode/)).toBeInTheDocument();
    expect(screen.getByText(/5 files/)).toBeInTheDocument();
    expect(screen.getByText('syntaxes/salam.tmLanguage.json')).toBeInTheDocument();
  });
});

describe('Syntaxia Studio Stage 10 docs and examples', () => {
  it('walks the animated tutorial, runs examples, browses the reference and shows honest export notice', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    expect(screen.getByRole('heading', { name: 'Guide & examples' })).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 5')).toBeInTheDocument();
    expect(
      screen.getByText(/docs folder export .* runs in the Windows desktop app/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Export documentation/i }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Run this step' }));
    expect(await screen.findByText('Hello, Salam!')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(screen.getByText('Step 2 of 5')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Run this step' }));
    await waitFor(() => {
      const outputs = Array.from(document.querySelectorAll('.docs-output pre')).map(
        (node) => node.textContent,
      );
      expect(outputs).toContain('2');
    });

    await user.click(screen.getByRole('tab', { name: 'Cookbook' }));
    expect(screen.getByRole('heading', { name: 'Hello world' })).toBeInTheDocument();
    const mathExample = screen
      .getByRole('heading', { name: 'Math pack' })
      .closest('article') as HTMLElement;
    await user.click(within(mathExample).getByRole('button', { name: 'Run example' }));
    expect(await within(mathExample).findByText('5')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Reference' }));
    const docsCard = screen
      .getByRole('heading', { name: 'Guide & examples' })
      .closest('section') as HTMLElement;
    expect(within(docsCard).getByRole('heading', { name: 'Keywords' })).toBeInTheDocument();
    expect(within(docsCard).getByText('چاپ')).toBeInTheDocument();
    expect(within(docsCard).getByText('Math')).toBeInTheDocument();
  });

  it('desktop bridge exports Markdown, HTML site and runnable examples', async () => {
    const storage = new MemoryStorage();
    const base = createBrowserBridge(storage);
    const desktopBridge: ProjectBridge = {
      ...base,
      mode: 'desktop',
      exportDocs: async () => ({
        ok: true,
        folderPath: 'C:\\builds\\docs\\salam-docs',
        files: [
          'README.md',
          'README.en.md',
          'README.fa.md',
          'getting-started.en.md',
          'getting-started.fa.md',
          'reference.en.md',
          'reference.fa.md',
          'cookbook.en.md',
          'cookbook.fa.md',
          'index.html',
          'examples/hello.syntaxia',
        ],
        exampleCount: 6,
        diagnostics: [],
        elapsedMs: 32,
      }),
    };
    const { user } = renderApp({ storage, bridge: desktopBridge });
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    await user.click(screen.getByRole('button', { name: 'Export documentation' }));
    expect(await screen.findByText('Documentation ready!')).toBeInTheDocument();
    expect(screen.getByText(/salam-docs/)).toBeInTheDocument();
    expect(screen.getByText(/11 files · 6 runnable examples/)).toBeInTheDocument();
  });
});

describe('Syntaxia Studio Stage 11 package manager', () => {
  it('installs packages with dependencies, runs examples, inserts helpers, and protects dependencies on uninstall', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    expect(await screen.findByRole('heading', { name: 'Shared helpers' })).toBeInTheDocument();
    const greetings = (
      await screen.findByRole('heading', { name: 'Salam Greetings' })
    ).closest('article') as HTMLElement;
    expect(screen.getByRole('heading', { name: 'Salam Polish' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Pixel Math' })).not.toBeInTheDocument();

    await user.click(within(greetings).getByRole('button', { name: /^Install$/ }));
    expect(await within(greetings).findByText('Installed')).toBeInTheDocument();
    await user.click(within(greetings).getByRole('button', { name: 'Try example' }));
    expect(await within(greetings).findByText('سلام دنیا')).toBeInTheDocument();

    await user.click(within(greetings).getByRole('button', { name: 'Insert helpers' }));
    expect((screen.getByLabelText('Program source') as HTMLTextAreaElement).value).toContain(
      'کار خوشامد',
    );

    const polish = screen
      .getByRole('heading', { name: 'Salam Polish' })
      .closest('article') as HTMLElement;
    await user.click(within(polish).getByRole('button', { name: /^Install$/ }));
    await waitFor(() =>
      expect(within(polish).getByText('Installed')).toBeInTheDocument(),
    );
    expect(within(greetings).getByText('Installed')).toBeInTheDocument();
    await user.click(within(polish).getByRole('button', { name: 'Try example' }));
    expect(await within(polish).findByText('سلام دنیا!')).toBeInTheDocument();

    await user.click(within(greetings).getByRole('button', { name: 'Uninstall' }));
    expect(await within(greetings).findByText('E1105')).toBeInTheDocument();
    await user.click(within(polish).getByRole('button', { name: 'Uninstall' }));
    await waitFor(() =>
      expect(within(polish).queryByText('Installed')).not.toBeInTheDocument(),
    );
    await user.click(within(greetings).getByRole('button', { name: 'Uninstall' }));
    await waitFor(() =>
      expect(within(greetings).queryByText('Installed')).not.toBeInTheDocument(),
    );
  });

  it('blocks sensitive packages until the user reviews and opts in', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Pixel');
    const net = (
      await screen.findByRole('heading', { name: /Pixel Net/ })
    ).closest('article') as HTMLElement;
    await user.click(within(net).getByRole('button', { name: /^Install$/ }));
    expect(within(net).getAllByText(/opt in before installing/i).length).toBeGreaterThan(0);
    await user.click(
      within(net).getByRole('checkbox', { name: /allow file and network helpers/i }),
    );
    await user.click(within(net).getByRole('button', { name: /^Install$/ }));
    expect(await within(net).findByText('Installed')).toBeInTheDocument();
  });
});

describe('Syntaxia Studio Stage 12 community gallery', () => {
  function friendBundle() {
    const base = BUILTIN_GALLERY.find((entry) => entry.id === 'nava') as GalleryEntry;
    const copy = JSON.parse(JSON.stringify(base)) as GalleryEntry;
    copy.id = 'nava-friend';
    copy.language.id = 'nava-friend';
    copy.language.name = 'Nava Friend';
    copy.author = 'Friend';
    return exportGalleryBundle(copy);
  }

  it('searches, runs examples, rates with persistence and installs a language in one click', async () => {
    const storage = new MemoryStorage();
    const { user } = renderApp({ storage });
    await screen.findByRole('heading', { level: 1 });
    await user.click(await screen.findByRole('button', { name: /See examples/i }));
    await user.click(await screen.findByRole('button', { name: 'Gallery' }));
    expect(await screen.findByRole('heading', { name: 'Community gallery' })).toBeInTheDocument();
    const search = screen.getByLabelText('Search languages');
    await user.type(search, 'Nava');
    expect(screen.getByRole('heading', { name: 'Nava' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /^Salam$/ })).not.toBeInTheDocument();
    const card = screen.getByRole('heading', { name: 'Nava' }).closest('article') as HTMLElement;
    expect(within(card).getByText(/4\.5 out of 5/)).toBeInTheDocument();
    await user.click(within(card).getAllByRole('button', { name: 'Run example' })[0]);
    expect(await within(card).findByText('Hello from Nava!')).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Rate 5 stars' }));
    expect(await within(card).findByText(/4\.6 out of 5/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Done' }));
    await user.click(await screen.findByRole('button', { name: /See examples/i }));
    await user.click(await screen.findByRole('button', { name: 'Gallery' }));
    await user.type(await screen.findByLabelText('Search languages'), 'Nava');
    const reopened = screen
      .getByRole('heading', { name: 'Nava' })
      .closest('article') as HTMLElement;
    expect(
      await within(reopened).findByRole('button', { name: 'Rate 5 stars' }),
    ).toHaveAttribute('aria-pressed', 'true');

    await user.click(within(reopened).getAllByRole('button', { name: 'Use this language' })[0]);
    expect(
      await screen.findByRole('heading', { level: 1, name: /About your language/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Language name/i)).toHaveValue('Nava');
    expect((screen.getByLabelText('Program source') as HTMLTextAreaElement).value).toContain(
      'Hello from Nava!',
    );
    await waitForSaved();
  });

  it('imports shared bundles with validation, persists them, and confirms replacement in the editor', async () => {
    const storage = new MemoryStorage();
    const first = renderApp({ storage });
    await screen.findByRole('heading', { level: 1 });
    await first.user.click(await screen.findByRole('button', { name: /See examples/i }));
    await first.user.click(await screen.findByRole('button', { name: 'Gallery' }));
    await first.user.click(screen.getByText('Share or import a language bundle'));
    const bundleField = await screen.findByLabelText('Language bundle text (advanced)');
    await first.user.click(bundleField);
    await first.user.paste('not json');
    await first.user.click(screen.getByRole('button', { name: 'Import language' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be read/i);

    await first.user.clear(bundleField);
    await first.user.click(bundleField);
    await first.user.paste(friendBundle());
    await first.user.click(screen.getByRole('button', { name: 'Import language' }));
    expect(await screen.findByText(/Imported “Nava Friend”/)).toBeInTheDocument();
    const importedCard = screen
      .getByRole('heading', { name: 'Nava Friend' })
      .closest('article') as HTMLElement;
    expect(within(importedCard).getByText('Imported')).toBeInTheDocument();
    first.unmount();

    const second = renderApp({ storage });
    await screen.findByRole('heading', { level: 1 });
    await second.user.click(await screen.findByRole('button', { name: /See examples/i }));
    await second.user.click(await screen.findByRole('button', { name: 'Gallery' }));
    expect(await screen.findByRole('heading', { name: 'Nava Friend' })).toBeInTheDocument();
    await second.user.click(screen.getByRole('button', { name: 'Done' }));

    await createFromTemplate(second.user, 'Salam');
    await second.user.click(await screen.findByRole('button', { name: /More options/i }));
    await second.user.click(screen.getByRole('button', { name: 'Gallery' }));
    await second.user.type(await screen.findByLabelText('Search languages'), 'Bolt');
    const boltCard = screen
      .getByRole('heading', { name: 'Bolt' })
      .closest('article') as HTMLElement;
    await second.user.click(within(boltCard).getAllByRole('button', { name: 'Use this language' })[0]);
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Start with Bolt?')).toBeInTheDocument();
    await second.user.click(within(dialog).getByRole('button', { name: /Replace with Bolt/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /About your language/i }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/Language name/i)).toHaveValue('Bolt');
  });
});

describe('Syntaxia Studio Stage 14 offline copilot', () => {
  it('suggests keywords, applies them, generates examples, runs binding demos and answers chat offline', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    await user.click(await screen.findByRole('button', { name: /More options/i }));
    await user.click(screen.getByRole('button', { name: 'Copilot' }));
    const dialog = await screen.findByRole('dialog', { name: 'Offline copilot' });
    expect(within(dialog).getByText(/no network · no telemetry · nothing leaves this device/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Suggest keywords' }));
    expect(within(dialog).getByRole('heading', { name: 'Keyword ideas' })).toBeInTheDocument();
    await user.click(
      within(dialog).getByRole('button', { name: 'Use Persian keyword بساز' }),
    );
    expect(await within(dialog).findByText(/use Undo if you change your mind/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Variable — Persian word/)).toHaveValue('بساز');

    await user.click(within(dialog).getByRole('button', { name: 'Generate example' }));
    expect(within(dialog).getByRole('heading', { name: 'Runnable examples' })).toBeInTheDocument();
    await user.click(within(dialog).getAllByRole('button', { name: 'Use in playground' })[0]);
    expect((screen.getByLabelText('Program source') as HTMLTextAreaElement).value).toContain(
      'Hello, Salam!',
    );

    await user.click(within(dialog).getByRole('button', { name: 'Binding demos' }));
    expect(within(dialog).getByRole('heading', { name: 'Library binding demos' })).toBeInTheDocument();
    const coreCard = within(dialog)
      .getByRole('heading', { name: 'Core helpers' })
      .closest('article') as HTMLElement;
    await user.click(within(coreCard).getByRole('button', { name: 'Try sample' }));
    expect(await within(coreCard).findByText('5')).toBeInTheDocument();

    const ask = within(dialog).getByLabelText('Ask the copilot');
    await user.type(ask, 'review');
    await user.click(within(dialog).getByRole('button', { name: 'Ask' }));
    expect(await within(dialog).findByText(/offline review of your language setup/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { name: 'Language design review' })).toBeInTheDocument();
    expect(within(dialog).getByText(/No pitfalls found/i)).toBeInTheDocument();
  });

  it('explains parser errors with next steps and applies a design fix', async () => {
    const { user } = renderApp();
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    const editor = screen.getByLabelText('Program source');
    await user.click(editor);
    await user.paste('چاپ(');
    await user.click(await screen.findByRole('button', { name: /More options/i }));
    await user.click(screen.getByRole('button', { name: 'Copilot' }));
    const dialog = await screen.findByRole('dialog', { name: 'Offline copilot' });
    await user.click(within(dialog).getByRole('button', { name: 'Explain problems' }));
    expect((await within(dialog).findAllByText(/Syntax issue/i)).length).toBeGreaterThan(0);
    expect(within(dialog).getAllByText(/Next step/i).length).toBeGreaterThan(0);
    expect(dialog.querySelectorAll('.diagnostic__code').length).toBeGreaterThan(0);

    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    const variableEnglish = screen.getByLabelText('Variable — English word');
    await user.clear(variableEnglish);
    await user.type(variableEnglish, 'if');
    await user.click(screen.getByRole('button', { name: 'Copilot' }));
    const reopened = await screen.findByRole('dialog', { name: 'Offline copilot' });
    await user.click(within(reopened).getByRole('button', { name: 'Explain problems' }));
    expect((await within(reopened).findAllByText('E1005')).length).toBeGreaterThan(0);
    await user.click(within(reopened).getByRole('button', { name: /Use “if_let” instead/i }));
    await waitFor(() => expect(variableEnglish).toHaveValue('if_let'));
  });
});


describe('Syntaxia Studio Stage 21 onboarding & plain language', () => {
  it('opens on a quiet three-choice home with no blocking tour', async () => {
    const { user } = renderApp({ beginner: true, showTour: true });
    expect(
      await screen.findByRole('heading', { level: 1, name: /Make your own programming language/i }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Welcome tour' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Make a new language/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue my language/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /See examples/i })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /See examples/i }));
    expect(await screen.findByRole('dialog', { name: 'Learn by doing' })).toBeInTheDocument();
  });

  it('starts in beginner mode with plain labels, tooltips and an empty-state action', async () => {
    const { user } = renderApp({ beginner: true, showTour: false });
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    await waitForSaved();
    expect(screen.getByRole('heading', { name: 'Shape your language' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Check your code' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Try it' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Extra tools' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Typing strictness/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Custom types/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/For experts:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Stage 14/)).not.toBeInTheDocument();
    expect(document.querySelectorAll('.keyword-role__id')).toHaveLength(0);
    expect(screen.getByText('What to do next')).toBeInTheDocument();
    expect(screen.getByLabelText(/Variable — English word/i)).toHaveAttribute(
      'title',
      expect.stringMatching(/named box/i),
    );

    const emptyState = document.querySelector('.playground-empty-state') as HTMLElement;
    await user.click(within(emptyState).getByRole('button', { name: /Put a sample program/i }));
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() =>
      expect(screen.getByLabelText('Program output').textContent).toBe('Hello, world!'),
    );
  });

  it('turning on advanced tools reveals expert panels and remembers the choice', async () => {
    const { user } = renderApp({ beginner: true, showTour: false });
    await screen.findByRole('heading', { level: 1 });
    await createFromTemplate(user, 'Salam');
    await user.click(screen.getByRole('button', { name: 'Display settings' }));
    const dialog = await screen.findByRole('dialog', { name: 'Display settings' });
    await user.click(within(dialog).getByText('More settings'));
    const toggle = within(dialog).getByRole('checkbox', { name: /Show advanced tools/i });
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    expect(window.localStorage.getItem(ADVANCED_STORAGE_KEY)).toBe('true');
    await user.click(within(dialog).getByRole('button', { name: 'Done' }));
    expect(screen.getByRole('heading', { name: 'Extra tools' })).toBeInTheDocument();
    expect(screen.getByText(/Typing strictness/i)).toBeInTheDocument();
    expect(screen.getByText(/For experts:/i)).toBeInTheDocument();
    expect(document.querySelectorAll('.keyword-role__id').length).toBeGreaterThan(0);
  });
});
