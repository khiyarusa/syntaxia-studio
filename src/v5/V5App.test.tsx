import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { I18nProvider } from '../i18n/I18nProvider';
import { createBrowserBridge, type StorageLike } from '../bridge/browser';
import { countPrimaryActions, findV5Jargon } from '../v5Guards';
import { v5Text } from './v5Text';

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

function renderV5(lang?: 'en' | 'fa', storage = new MemoryStorage()) {
  const bridge = createBrowserBridge(storage);
  const user = userEvent.setup();
  const result = render(
    <I18nProvider initialLang={lang} initialTheme="light">
      <App bridge={bridge} />
    </I18nProvider>,
  );
  return { user, storage, bridge, ...result };
}

beforeEach(() => {
  window.localStorage.clear();
  window.localStorage.setItem('syntaxia.studio.v2.advanced', 'false');
});

async function completeGuide(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: /Make a new language/i }));
  const name = await screen.findByLabelText(/What should we call it\?/);
  await user.type(name, 'Star Talk');
  await user.click(screen.getByRole('button', { name: 'Next' }));
  const word = screen.getByLabelText(/Which word should mean/);
  await user.clear(word);
  await user.type(word, 'speak');
  await user.click(screen.getByRole('button', { name: 'Next' }));
  await user.click(screen.getByRole('button', { name: /Add this block/ }));
  await user.click(screen.getByRole('button', { name: 'Next' }));
  await user.click(screen.getByRole('button', { name: '▶ Run' }));
  await screen.findByText('You did it!');
  await user.click(screen.getByRole('button', { name: 'Open my language' }));
  await screen.findByText(/Say: Hello!/);
}

describe('v5 one-screen app', () => {
  it('home has exactly 3 big cards, one calm line, no jargon and language pick', async () => {
    renderV5('en');
    await screen.findByRole('heading', { level: 1, name: 'Make your own language.' });
    const cards = document.querySelectorAll('.v5-home-card');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveTextContent('Make a new language');
    expect(cards[1]).toHaveTextContent('Start from an example');
    expect(cards[2]).toHaveTextContent('Open my project');
    expect(countPrimaryActions(document.body)).toHaveLength(3);
    expect(document.querySelectorAll('.v5-home .btn-primary')).toHaveLength(0);
    const text = document.body.textContent ?? '';
    expect(findV5Jargon(text)).toEqual([]);
    expect(screen.getByRole('button', { name: /English/ })).toHaveAttribute('aria-pressed', 'true');
    await userEvent.setup().click(screen.getByRole('button', { name: /فارسی/ }));
    expect(document.documentElement.dir).toBe('rtl');
    expect(await screen.findByText('زبان جدید بساز')).toBeInTheDocument();
    expect(findV5Jargon(document.body.textContent ?? '')).toEqual([]);
  });

  it('home examples sheet has exactly 3 one-click runnable examples', async () => {
    const { user } = renderV5('en');
    await user.click(await screen.findByRole('button', { name: /Start from an example/i }));
    const panel = await screen.findByRole('dialog', { name: /Pick a little program/i });
    const exampleButtons = panel.querySelectorAll('.v5-example-card');
    expect(exampleButtons).toHaveLength(3);
    await user.click(exampleButtons[0] as HTMLElement);
    const output = await screen.findByLabelText('Output');
    expect(output.textContent?.length).toBeGreaterThan(0);
    expect(document.querySelectorAll('.v5-panel-layer')).toHaveLength(1);
  });

  it('guided path completes in 5 steps, resumes after reload and output is visible', async () => {
    const storage = new MemoryStorage();
    const first = renderV5('en', storage);
    await first.user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    await first.user.type(await screen.findByLabelText(/What should we call it\?/), 'Resume Lang');
    await first.user.click(screen.getByRole('button', { name: 'Next' }));
    expect(window.localStorage.getItem('syntaxia.studio.v5.guide')).toContain('Resume Lang');
    first.unmount();

    const second = renderV5('en', storage);
    await second.user.click(await screen.findByRole('button', { name: /Make a new language/i }));
    expect(await screen.findByText('Step 2 of 5')).toBeInTheDocument();
    expect(screen.getByLabelText(/Which word should mean/)).toHaveValue('say');
    await second.user.click(screen.getByRole('button', { name: 'Skip guide' }));
    await screen.findByRole('button', { name: /Advanced/ });
    expect(window.localStorage.getItem('syntaxia.studio.v5.guide')).toBeNull();
    second.unmount();

    const third = renderV5();
    await completeGuide(third.user);
    expect(screen.getByRole('button', { name: '▶ Run' })).toBeInTheDocument();
    expect(screen.getByText(/First it says Hello!/)).toBeInTheDocument();
    expect(window.localStorage.getItem('syntaxia.studio.v5.guide')).toBeNull();
  });

  it('one-screen editor: slim top bar, tray <= 7, adds say/if/repeat, live sentence updates', async () => {
    const { user } = renderV5();
    await completeGuide(user);
    const topbarButtons = Array.from(document.querySelectorAll('.v5-topbar button')).map((b) =>
      (b.textContent ?? '').trim(),
    );
    expect(topbarButtons.join(' ')).toMatch(/Run/);
    expect(topbarButtons.join(' ')).toMatch(/Save/);
    expect(topbarButtons.join(' ')).toMatch(/Undo/);
    expect(topbarButtons.join(' ')).toMatch(/Redo/);
    expect(topbarButtons.join(' ')).toMatch(/Advanced/);
    expect(countPrimaryActions(document.body).length).toBeLessThanOrEqual(3);
    const tray = document.querySelectorAll('.v5-tray-block');
    expect(tray.length).toBeLessThanOrEqual(7);

    await user.click(screen.getByRole('button', { name: /If/ }));
    await waitFor(() => expect(document.querySelectorAll('.v5-block').length).toBeGreaterThanOrEqual(2));
    await user.click(screen.getByRole('button', { name: /Repeat/ }));
    await waitFor(() => expect(document.querySelectorAll('.v5-block').length).toBeGreaterThanOrEqual(3));
    expect(findV5Jargon(document.body.textContent ?? '')).toEqual([]);

    await user.click(screen.getByRole('button', { name: /All blocks/i }));
    const panel = await screen.findByRole('dialog', { name: 'All blocks' });
    const search = within(panel).getByLabelText('Search blocks');
    await user.type(search, 'helper');
    expect(within(panel).getByRole('button', { name: /Make a helper/i })).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: /Make a helper/i }));
    await waitFor(() => expect(document.querySelectorAll('.v5-block').length).toBeGreaterThanOrEqual(4));

    // intent bar returns at most 3 suggestions and adds a block
    const intent = document.querySelector('#v5-intent-input') as HTMLInputElement;
    fireEvent.change(intent, { target: { value: 'say hello' } });
    const suggestions = document.querySelectorAll('.v5-intent__suggestion');
    expect(suggestions.length).toBeGreaterThan(0);
    expect(suggestions.length).toBeLessThanOrEqual(3);
    fireEvent.click(suggestions[0] as HTMLElement);
    await waitFor(() => expect(document.querySelectorAll('.v5-block').length).toBeGreaterThanOrEqual(5));
  });

  it('run panel shows friendly error + show me where, copy/clear and stops infinite loops quickly', async () => {
    const { user } = renderV5();
    await completeGuide(user);
    await user.click(screen.getByRole('button', { name: '▶ Run' }));
    const output = await screen.findByLabelText('Output');
    expect(output.textContent).toContain('Hello!');
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await screen.findByRole('button', { name: 'Copied!' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Clear' }));
    expect(screen.getByText(/Press Run to see/)).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(document.querySelector('.v5-panel-layer')).toBeNull();

    // Break the block into an endless loop via inline edit: replace value with loop block then edit condition.
    await user.click(screen.getByRole('button', { name: /Repeat/ }));
    await waitFor(() => expect(document.querySelectorAll('.v5-block').length).toBeGreaterThanOrEqual(2));
    await user.click(document.querySelectorAll('.v5-block')[1] as HTMLElement);
    const conditionInput = await screen.findByLabelText(/When should it happen\?/);
    await user.clear(conditionInput);
    await user.type(conditionInput, '1 < 2');
    const started = Date.now();
    await user.click(screen.getByRole('button', { name: '▶ Run' }));
    await screen.findByText(/We stopped it safely|took too many steps|too long|took too long/i, {}, { timeout: 2500 });
    expect(Date.now() - started).toBeLessThan(2500);
    const errorCard = document.querySelector('.v5-error-card');
    expect(errorCard).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Show me where' }));
    expect(document.querySelector('.v5-block.is-guilty')).not.toBeNull();
  });


  it('drag uses a transform-only ghost, drops a block, and invalid drops shake with a plain hint', async () => {
    const { user } = renderV5();
    await completeGuide(user);
    const board = document.querySelector('.v5-board') as HTMLElement;
    board.getBoundingClientRect = () =>
      ({ left: 0, top: 0, right: 800, bottom: 600, width: 800, height: 600, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect;
    const trayButtons = document.querySelectorAll<HTMLButtonElement>('.v5-tray-block');
    fireEvent(trayButtons[0]!, new MouseEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10, button: 0 }));
    fireEvent(window, new MouseEvent('pointermove', { bubbles: true, clientX: 120, clientY: 140 }));
    await waitFor(() => expect(document.querySelector('.v5-drag-ghost')).not.toBeNull());
    const ghost = document.querySelector('.v5-drag-ghost') as HTMLElement;
    expect(ghost.style.transform).toContain('translate3d');
    fireEvent(window, new MouseEvent('pointerup', { bubbles: true, clientX: 120, clientY: 140 }));
    await waitFor(() => expect(document.querySelectorAll('.v5-block').length).toBe(2));
    expect(document.querySelector('.v5-drag-ghost')).toBeNull();

    // Invalid drop outside the page: gentle shake + one plain hint, nothing added.
    fireEvent(trayButtons[1]!, new MouseEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10, button: 0 }));
    fireEvent(window, new MouseEvent('pointermove', { bubbles: true, clientX: 1200, clientY: 900 }));
    fireEvent(window, new MouseEvent('pointerup', { bubbles: true, clientX: 1200, clientY: 900 }));
    await waitFor(() => expect(document.querySelectorAll('.v5-block').length).toBe(2));
    expect(await screen.findByText('Drop the block on your page to add it.')).toBeInTheDocument();
  });

  it('focus mode (F), Esc closes panel, Ctrl+K palette reaches Advanced feature', async () => {
    const { user } = renderV5();
    await completeGuide(user);
    fireEvent.keyDown(window, { key: 'f' });
    await waitFor(() => expect(document.querySelector('.v5-tray')).toBeNull());
    expect(document.querySelector('#v5-intent-input')).toBeNull();
    fireEvent.keyDown(window, { key: 'f' });
    await waitFor(() => expect(document.querySelector('.v5-tray')).not.toBeNull());

    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const palette = await screen.findByRole('dialog', { name: 'Find anything' });
    const input = within(palette).getByPlaceholderText(/Type what you want/i);
    await user.type(input, 'language options');
    await user.keyboard('{Enter}');
    await waitFor(() => expect(document.querySelector('.v5-advanced-panel .designer-card')).not.toBeNull(), {
      timeout: 12000,
    });
    expect(document.querySelectorAll('.v5-panel-layer').length).toBe(1);
    expect(document.querySelector('.v5-advanced-panel')).not.toBeNull();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(document.querySelector('.v5-panel-layer')).toBeNull());
  });

  it('Advanced vault exposes every v4 feature behind one entry', async () => {
    const { user } = renderV5();
    await completeGuide(user);
    await user.click(screen.getByRole('button', { name: 'Advanced' }));
    await waitFor(() => expect(document.querySelectorAll('.v5-advanced-item').length).toBeGreaterThanOrEqual(24), {
      timeout: 12000,
    });
    const ids = Array.from(document.querySelectorAll('.v5-advanced-item')).map((el) =>
      el.getAttribute('data-v5-feature'),
    );
    for (const expected of [
      'identity', 'designer', 'palette', 'grammar', 'packs', 'starters',
      'blocks', 'parser', 'playground', 'sample', 'expert', 'native', 'web',
      'vscode', 'docs', 'savecopy', 'openfile', 'share', 'packages', 'gallery',
      'copilot', 'learn', 'settings', 'shortcuts', 'about',
    ]) {
      expect(ids, expected).toContain(expected);
    }
    await user.click(document.querySelector('[data-v5-feature="identity"]') as HTMLElement);
    expect(await screen.findByLabelText(/Language name/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Back to Advanced/i }));
    await user.click(document.querySelector('[data-v5-feature="settings"]') as HTMLElement);
    expect(await screen.findByRole('dialog', { name: /Display settings/i })).toBeInTheDocument();
    expect(document.querySelectorAll('.v5-panel-layer')).toHaveLength(0);
  });

  it('two-tap language pick remembers the choice across remount', async () => {
    const first = renderV5('en');
    await first.user.click(await screen.findByRole('button', { name: /فارسی/ }));
    await screen.findByText('زبان جدید بساز');
    expect(window.localStorage.getItem('syntaxia.studio.lang')).toBe('fa');
    first.unmount();
    renderV5(undefined);
    expect(await screen.findByText('زبان جدید بساز')).toBeInTheDocument();
    expect(document.documentElement.dir).toBe('rtl');
  });

  it('save status appears and undo/redo works from the slim top bar', async () => {
    const { user } = renderV5();
    await completeGuide(user);
    await screen.findByRole('button', { name: /If/ });
    await user.click(screen.getByRole('button', { name: /If/ }));
    await waitFor(() => expect(document.querySelectorAll('.v5-block').length).toBe(2));
    expect(screen.getByRole('button', { name: 'Undo' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(document.querySelectorAll('.v5-block').length).toBe(1));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    await user.click(screen.getByRole('button', { name: 'Redo' }));
    await waitFor(() => expect(document.querySelectorAll('.v5-block').length).toBe(2));
    expect(v5Text('en', 'saved')).toBe('Saved');
  });
});
