import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { I18nProvider } from './i18n/I18nProvider';
import { PreferencesDialog } from './components/PreferencesDialog';
import { EmptyState } from './components/EmptyState';
import { readDensity } from './design/density';
import { motion, densityModes } from './design/tokens';

describe('Stage 41 design system 2.0', () => {
  it('switches density from comfortable to compact in one click and remembers it', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    const { unmount } = render(
      <I18nProvider initialLang="en">
        <PreferencesDialog onClose={vi.fn()} />
      </I18nProvider>,
    );
    expect(screen.getByRole('radio', { name: 'Comfortable' })).toBeChecked();
    await user.click(screen.getByRole('radio', { name: 'Compact' }));
    await waitFor(() =>
      expect(document.documentElement.dataset.density).toBe('compact'),
    );
    expect(readDensity()).toBe('compact');
    unmount();
    render(
      <I18nProvider initialLang="fa">
        <PreferencesDialog onClose={vi.fn()} />
      </I18nProvider>,
    );
    expect(screen.getByRole('radio', { name: 'فشرده' })).toBeChecked();
  });

  it('publishes spring motion and both density tokens', () => {
    expect(motion.spring).toContain('cubic-bezier(0.34, 1.56, 0.64, 1)');
    expect(motion.springSoft).toContain('cubic-bezier');
    expect(densityModes.comfortable.controlHeight).toBe('44px');
    expect(densityModes.compact.controlHeight).toBe('36px');
  });

  it('teaches the next step with one action in an empty state', async () => {
    const user = userEvent.setup();
    const onAction = vi.fn();
    render(
      <EmptyState
        title="Start with one block"
        body="Add a block to see your language."
        actionLabel="Add a print block"
        onAction={onAction}
      />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Start with one block');
    await user.click(screen.getByRole('button', { name: 'Add a print block' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
