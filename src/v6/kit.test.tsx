import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  V6Button,
  V6Card,
  V6Celebration,
  V6EmptyState,
  V6ErrorBanner,
  V6ListRow,
  V6Mascot,
  V6PanelShell,
  V6ProgressWhisper,
  V6Segmented,
  V6Select,
  V6Skeleton,
  V6Slider,
  V6TextInput,
  V6Toast,
  V6Toggle,
} from './kit';

describe('Design System 4.0 components', () => {
  it('renders tokenized buttons, cards, panel shell and close button with plain labels', async () => {
    const onClose = vi.fn();
    const user = userEvent.setup();
    render(
      <div>
        <V6Button variant="primary">Make it</V6Button>
        <V6Button variant="ghost">Edit words</V6Button>
        <V6Button variant="quiet">Later</V6Button>
        <V6Button variant="danger">Remove</V6Button>
        <V6Card title="Start small" hint="One step" icon="✦" primary onClick={() => undefined} />
        <V6PanelShell title="A quiet panel" closeLabel="Close panel" onClose={onClose}>
          body
        </V6PanelShell>
      </div>,
    );
    for (const name of ['Make it', 'Edit words', 'Later', 'Remove', 'Start small']) {
      expect(screen.getByRole('button', { name: new RegExp(name) })).toBeInTheDocument();
    }
    const dialog = screen.getByRole('dialog', { name: 'A quiet panel' });
    await user.click(within(dialog).getByRole('button', { name: 'Close panel' }));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('toggle, segmented control and slider are keyboard operable and announce state', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();
    const onSegment = vi.fn();
    const onSlider = vi.fn();
    render(
      <div>
        <V6Toggle label="Gentle reminders" hint="Small nudge" checked={false} onChange={onToggle} />
        <V6Segmented
          label="How should numbers behave?"
          value="gentle"
          onChange={onSegment}
          options={[
            { value: 'gentle', label: 'Gentle' },
            { value: 'strict', label: 'Strict' },
          ]}
        />
        <V6Slider label="Read it slowly" min={1} max={5} value={2} valueLabel="Speed 2" onChange={onSlider} />
      </div>,
    );
    const toggle = screen.getByRole('checkbox', { name: /Gentle reminders/ });
    await user.click(toggle);
    expect(onToggle).toHaveBeenCalledWith(true);
    const group = screen.getByRole('radiogroup', { name: 'How should numbers behave?' });
    const gentle = within(group).getByRole('radio', { name: 'Gentle' });
    expect(gentle).toHaveAttribute('aria-checked', 'true');
    gentle.focus();
    fireEvent.keyDown(gentle, { key: 'ArrowRight' });
    expect(onSegment).toHaveBeenCalledWith('strict');
    const slider = screen.getByRole('slider', { name: 'Read it slowly' });
    expect(slider).toHaveAttribute('aria-valuetext', 'Speed 2');
    fireEvent.change(slider, { target: { value: '4' } });
    expect(onSlider).toHaveBeenCalledWith(4);
  });

  it('text input shows error linkage, select/list/empty/skeleton/toast/error/mascot expose plain labels', () => {
    render(
      <div>
        <V6TextInput label="Your language name" value="My" error="A word is missing" onChange={() => undefined} />
        <V6Select
          label="Pick a sound"
          value="bell"
          onChange={() => undefined}
          options={[
            { value: 'bell', label: 'Soft bell' },
            { value: 'drum', label: 'Quiet drum' },
          ]}
        />
        <V6ListRow label="Saved words" hint="Tap one" onSelect={() => undefined} onRemove={() => undefined} removeLabel="Remove" />
        <V6EmptyState title="Nothing here yet" body="Pick one block" actionLabel="Add a block" onAction={() => undefined} />
        <V6Skeleton label="Getting things ready" />
        <V6Toast message="Block added" actionLabel="Undo" onAction={() => undefined} />
        <V6ErrorBanner message="A word is missing" actionLabel="Show me where" onAction={() => undefined} />
        <V6ProgressWhisper current={2} total={5} label="Step 2 of 5" />
        <V6Celebration label="Hooray!" />
        <V6Mascot label="Golden fox helper" mood="idle" />
      </div>,
    );
    const input = screen.getByLabelText('Your language name');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('A word is missing');
    expect(screen.getByRole('combobox', { name: 'Pick a sound' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove — Saved words' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a block' })).toBeInTheDocument();
    expect(screen.getByText('Getting things ready')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Undo' })).toBeInTheDocument();
    expect(screen.getAllByRole('alert').some((el) => el.textContent?.includes('A word is missing'))).toBe(true);
    expect(screen.getByText('Step 2 of 5')).toBeInTheDocument();
    expect(screen.getByText('Hooray!')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Golden fox helper' })).toBeInTheDocument();
  });

  it('kit CSS uses transform/opacity motion only and respects reduced motion', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/v6/kit.css'), 'utf8');
    expect(css).toContain('prefers-reduced-motion: reduce');
    expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    const animated = [...css.matchAll(/transition\s*:\s*([^;]+);/g)].map((m) => m[1]);
    for (const value of animated) {
      expect(value, `transition ${value}`).toMatch(/^(transform|opacity)/);
      expect(value, `transition ${value}`).not.toMatch(/width|height|top|left|margin|padding|background|box-shadow/);
    }
    const keyframes = [...css.matchAll(/@keyframes\s+[\w-]+\s*\{([\s\S]*?)\n\}/g)].map((m) => m[1]);
    expect(keyframes.length).toBeGreaterThan(0);
    for (const block of keyframes) {
      expect(block).not.toMatch(/\b(width|height|top|left|margin|padding)\s*:/);
    }
  });
});
