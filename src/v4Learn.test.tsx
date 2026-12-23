import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { I18nProvider, ADVANCED_STORAGE_KEY, WELCOME_STORAGE_KEY } from './i18n/I18nProvider';
import { createBrowserBridge, type StorageLike } from './bridge/browser';
import { QUESTS, QUEST_STORAGE_KEY, emptyQuestProgress } from './quests';
import { LearnDialog } from './components/LearnDialog';
import { HelpTip } from './components/HelpTip';
import { CONTEXT_HELP, searchHelp } from './contextHelp';
import { EXAMPLE_GALLERY } from './exampleGallery';
import { TEMPLATES } from './templates';
import { runProgramLocal } from './interpreter';
import { BLOCK_KINDS } from './blocks';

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

describe('Stage 45 learning system', () => {
  it('covers every panel, block family and plan template with bilingual help', () => {
    const panels = [
      'panel_identity',
      'panel_designer',
      'panel_blocks',
      'panel_parser',
      'panel_playground',
      'panel_docs',
      'panel_packs',
      'panel_packages',
      'panel_checks',
      'panel_native',
      'panel_web',
      'panel_vscode',
      'panel_gallery',
      'panel_settings',
    ];
    const templates = ['calc', 'chatty', 'quest', 'parsi', 'dataflow'];
    for (const id of [
      ...panels,
      ...BLOCK_KINDS.map((info) => `block_${info.kind}`),
      ...templates.map((id) => `template_${id}`),
    ]) {
      const entry = CONTEXT_HELP[id];
      expect(entry, `missing help for ${id}`).toBeDefined();
      expect(entry!.title.en.length, id).toBeGreaterThan(2);
      expect(entry!.summary.en.length, id).toBeGreaterThan(20);
      expect(entry!.summary.fa, id).toMatch(/[\u0600-\u06FF]/);
      expect(entry!.example.en.length, id).toBeGreaterThan(3);
      expect(entry!.example.fa.length, id).toBeGreaterThan(3);
    }
  });

  it('searches help in English and Persian', () => {
    expect(searchHelp('workshop', 'en').some((item) => item.id === 'panel_blocks')).toBe(true);
    expect(searchHelp('بلاک', 'fa').some((item) => item.id === 'panel_blocks')).toBe(true);
    expect(searchHelp('calculator', 'en').some((item) => item.id === 'template_calc')).toBe(true);
    expect(searchHelp('zzzzunknown', 'en')).toEqual([]);
  });

  it('opens and closes a contextual help tip with one example', async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider initialLang="en">
        <HelpTip helpId="panel_blocks" />
      </I18nProvider>,
    );
    await user.click(screen.getByRole('button', { name: /What is this\? About Block workshop/ }));
    const note = screen.getByRole('note');
    expect(note).toHaveTextContent(/Drag or add blocks/);
    expect(note).toHaveTextContent(/Example/);
    await user.click(within(note).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
  });

  it('runs every plan template example and explains it', () => {
    for (const id of ['calc', 'chatty', 'quest', 'parsi', 'dataflow']) {
      const language = TEMPLATES.find((item) => item.id === id);
      expect(language, id).toBeDefined();
      const example = EXAMPLE_GALLERY.find((item) => item.templateId === id);
      expect(example, `example for ${id}`).toBeDefined();
      const run = runProgramLocal(language!, example!.source, { maxSteps: 5000 });
      expect(run.ok, `${id}: ${JSON.stringify(run.diagnostics)}`).toBe(true);
      expect(run.output.length).toBeGreaterThan(0);
      expect(CONTEXT_HELP[`template_${id}`]).toBeDefined();
    }
  });

  it('shows a certificate of skill and searchable help tab when all quests are complete', async () => {
    const user = userEvent.setup();
    const completed = QUESTS.map((quest) => quest.id);
    const progress = { ...emptyQuestProgress(), completed };
    render(
      <I18nProvider initialLang="en">
        <LearnDialog
          bridge={createBrowserBridge(new MemoryStorage())}
          progress={progress}
          onClose={vi.fn()}
          onStartQuest={vi.fn()}
          onOpenExample={vi.fn()}
          onResetProgress={vi.fn()}
          onOpenGallery={vi.fn()}
        />
      </I18nProvider>,
    );
    expect(screen.getByRole('region', { name: 'Certificate of skill' })).toHaveTextContent(
      /You finished all 12 quests/,
    );
    await user.click(screen.getByRole('tab', { name: 'Help' }));
    await user.type(screen.getByLabelText('Search help'), 'calculator');
    expect(screen.getByRole('heading', { name: 'Calculator template' })).toBeInTheDocument();
  });

  it('scripted zero-knowledge path completes quests 1–3 unaided in the real app UI', async () => {
    window.localStorage.setItem(ADVANCED_STORAGE_KEY, 'true');
    window.localStorage.setItem(WELCOME_STORAGE_KEY, 'true');
    window.localStorage.removeItem(QUEST_STORAGE_KEY);
    const user = userEvent.setup();
    render(
      <I18nProvider initialLang="en">
        <App bridge={createBrowserBridge(new MemoryStorage())} />
      </I18nProvider>,
    );
    await screen.findByRole('heading', { level: 1 });
    await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    await user.click(screen.getByRole('button', { name: /Salam/ }));
    await user.click(screen.getByRole('button', { name: /Start with Salam/ }));
    await screen.findByRole('heading', { level: 1, name: /About your language/i });
    await user.click(screen.getByRole('button', { name: /More options/i }));

    const openQuest = async (title: string) => {
      await user.click(screen.getByRole('button', { name: /^Quests$/ }));
      const dialog = await screen.findByRole('dialog', { name: 'Learn by doing' });
      const card = within(dialog)
        .getAllByRole('article')
        .find((item) => item.textContent?.includes(title))!;
      await user.click(within(card).getByRole('button', { name: /Start quest|Do again/ }));
    };
    const addPalette = async (label: string) => {
      const palette = within(document.querySelector('.block-studio') as HTMLElement);
      const button = palette
        .getAllByRole('button')
        .find(
          (item) =>
            item.classList.contains('block-palette-button') &&
            item.textContent?.includes(label),
        )!;
      await user.click(button);
    };

    // Quest 1 — First words
    await openQuest('First words');
    let coach = screen.getByRole('region', { name: /First words/ });
    await addPalette('Show something');
    await waitFor(() => expect(within(coach).getByText('Looks good! You did it.')).toBeInTheDocument());
    await user.click(within(coach).getByRole('button', { name: 'Next step' }));
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() => expect(screen.getByLabelText('Program output').textContent).toBe('Hello'));
    await waitFor(() => expect(within(coach).getByText('Looks good! You did it.')).toBeInTheDocument());
    await user.click(within(coach).getByRole('button', { name: 'Finish quest' }));

    // Quest 2 — Remember a value
    await openQuest('Remember a value');
    coach = screen.getByRole('region', { name: /Remember a value/ });
    await addPalette('Remember a value');
    await waitFor(() => expect(within(coach).getByText('Looks good! You did it.')).toBeInTheDocument());
    await user.click(within(coach).getByRole('button', { name: 'Next step' }));
    await user.click(within(coach).getByRole('button', { name: 'Next step' }));
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() => expect(within(coach).getByText('Looks good! You did it.')).toBeInTheDocument());
    await user.click(within(coach).getByRole('button', { name: 'Finish quest' }));

    // Quest 3 — Choose a path
    await openQuest('Choose a path');
    coach = screen.getByRole('region', { name: /Choose a path/ });
    await addPalette('If something is true');
    await waitFor(() => expect(within(coach).getByText('Looks good! You did it.')).toBeInTheDocument());
    await user.click(within(coach).getByRole('button', { name: 'Next step' }));
    await user.click(
      within(document.querySelector('.block-studio') as HTMLElement).getByRole('button', {
        name: /Add block inside If something is true/,
      }),
    );
    await addPalette('Show something');
    await waitFor(() => expect(within(coach).getByText('Looks good! You did it.')).toBeInTheDocument());
    await user.click(within(coach).getByRole('button', { name: 'Next step' }));
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() => expect(within(coach).getByText('Looks good! You did it.')).toBeInTheDocument());
    await user.click(within(coach).getByRole('button', { name: 'Finish quest' }));

    const saved = window.localStorage.getItem(QUEST_STORAGE_KEY) ?? '';
    expect(saved).toContain('first-words');
    expect(saved).toContain('remember-value');
    expect(saved).toContain('choose-path');
  }, 60000);
});
