import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from './i18n/I18nProvider';
import { PlaygroundPanel } from './components/PlaygroundPanel';
import { createBrowserBridge, type StorageLike } from './bridge/browser';
import { TEMPLATES, cloneTemplate } from './templates';
import { ERROR_HELP } from './errorCatalog';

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

const core = (() => {
  const language = cloneTemplate(TEMPLATES.find((item) => item.id === 'core')!);
  language.typing = 'dynamic';
  return language;
})();

function renderPlayground(source: string) {
  window.localStorage.clear();
  return render(
    <I18nProvider initialLang="en">
      <PlaygroundPanel
        bridge={createBrowserBridge(new MemoryStorage())}
        language={core}
        source={source}
        onSourceChange={() => undefined}
      />
    </I18nProvider>,
  );
}

describe('Stage 44 live playground and human debugger', () => {
  it('runs as you type after a short debounce and remembers the live switch', async () => {
    renderPlayground('let x = 1\nx = 2\nprint(x)\n');
    const live = screen.getByLabelText(/Run as I type/i);
    fireEvent.click(live);
    expect(window.localStorage.getItem('syntaxia.studio.v4.liveRun')).toBe('true');
    await waitFor(
      () => expect(screen.getByLabelText('Program output').textContent).toBe('2'),
      { timeout: 4000 },
    );
  });

  it('pauses at a breakpoint, highlights changed values and explains the call stack in plain words', async () => {
    const user = userEvent.setup();
    renderPlayground('let x = 1\nx = 2\nprint(x)\n');
    await user.click(screen.getByRole('button', { name: 'Pause at line 2' }));
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() =>
      expect(document.querySelector('.trace-status')?.textContent).toMatch(/1|2/),
    );
    expect(screen.getByText('At the top of your program')).toBeInTheDocument();
    await waitFor(() =>
      expect(document.querySelector('.variable-row.is-changed')).not.toBeNull(),
    );
    expect(screen.getByText(/was 1/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next step' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Program output').textContent).toBe('2'),
    );

    // Watch filter narrows the plain-value list.
    await user.type(screen.getByLabelText('Watch a value'), 'x');
    expect(document.querySelectorAll('.variable-row')).toHaveLength(1);
  });

  it('shows helper names in the plain-language call stack and step controls', async () => {
    const user = userEvent.setup();
    renderPlayground('fn add(a) {\n  return a + 1\n}\nlet x = add(2)\nprint(x)\n');
    await user.click(screen.getByRole('button', { name: 'Pause at line 2' }));
    await user.click(screen.getByRole('button', { name: /Run program/i }));
    await waitFor(() =>
      expect(document.querySelector('.debug-call-stack')?.textContent).toMatch(/add/),
    );
    expect(screen.getByRole('button', { name: 'Step over' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Step out' })).toBeInTheDocument();
  });

  it('has bilingual friendly help for every documented error code', () => {
    const entries = Object.entries(ERROR_HELP);
    expect(entries.length).toBeGreaterThanOrEqual(30);
    for (const [code, entry] of entries) {
      for (const lang of ['en', 'fa'] as const) {
        expect(entry.title[lang], `${code} title ${lang}`).not.toBe('');
        expect(entry.why[lang], `${code} why ${lang}`).not.toBe('');
        expect(entry.fix[lang], `${code} fix ${lang}`).not.toBe('');
        expect(entry.five[lang], `${code} five ${lang}`).not.toBe('');
      }
      expect(entry.title.fa, code).toMatch(/[\u0600-\u06FF]/);
    }
  });
});
