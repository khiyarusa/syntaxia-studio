import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import {
  AutoDir,
  Bdi,
  BodyText,
  ButtonLabel,
  Label,
  PanelTitle,
  TipText,
  V7Button,
  V7IconButton,
  V7Panel,
  V7Tip,
} from './primitives';

describe('v7 text primitives', () => {
  it('renders fa and en longest strings inside safe wrappers', () => {
    const longFa = 'یک بلوک را روی این صفحه بکش و دکمهٔ اجرا را بزن تا بشنوی زبانت چه می‌گوید.';
    const { container } = render(
      <div>
        <Label htmlFor="n">نام زبان</Label>
        <BodyText>{longFa}</BodyText>
        <TipText>{longFa}</TipText>
        <PanelTitle>عنوان پنل</PanelTitle>
        <V7Button>ساخت زبان</V7Button>
        <V7Panel title="پنل" closeLabel="بستن" onClose={() => undefined}>
          <p>درون پنل</p>
        </V7Panel>
        <V7Tip dismissLabel="بستن" onDismiss={() => undefined}>راهنمای کوتاه</V7Tip>
      </div>,
    );
    expect(screen.getAllByText(longFa).length).toBeGreaterThanOrEqual(2);
    expect(container.querySelectorAll('.v7-text').length).toBeGreaterThanOrEqual(4);
    expect(screen.getByRole('dialog', { name: 'پنل' })).toBeInTheDocument();
    const closeButtons = screen.getAllByTitle('بستن');
    expect(closeButtons.length).toBeGreaterThanOrEqual(1);
    expect(closeButtons[0]).toHaveAttribute('aria-label', 'بستن');
  });

  it('isolates handles and gives user names dir=auto', () => {
    render(
      <p>
        <Bdi>@mozrd</Bdi>
        <AutoDir as="span">زبان من</AutoDir>
      </p>,
    );
    expect(screen.getByText('@mozrd')).toHaveAttribute('dir', 'ltr');
    expect(screen.getByText('زبان من')).toHaveAttribute('dir', 'auto');
  });

  it('icon button always has a plain accessible label', () => {
    render(<V7IconButton label="Close panel" icon="×" />);
    const button = screen.getByRole('button', { name: 'Close panel' });
    expect(button).toHaveAttribute('aria-label', 'Close panel');
    expect(button).toHaveAttribute('title', 'Close panel');
  });

  it('property: arbitrary long words stay intact inside safe primitives', () => {
    fc.assert(
      fc.property(
        fc
          .array(fc.constantFrom('a', 'ب', 'ح', ' ', 'ز'), { minLength: 8, maxLength: 80 })
          .map((chars) => chars.join('')),
        (value) => {
          const { container, unmount } = render(
            <div>
              <ButtonLabel>{value}</ButtonLabel>
              <TipText>{value}</TipText>
              <BodyText>{value}</BodyText>
            </div>,
          );
          const text = container.textContent || '';
          expect(text).toContain(value);
          expect(container.querySelectorAll('.v7-text, .v7-button-label').length).toBeGreaterThanOrEqual(3);
          unmount();
        },
      ),
      { numRuns: 60, seed: 71 },
    );
  });
});
