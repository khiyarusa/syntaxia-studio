import { useState } from 'react';
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from './i18n/I18nProvider';
import { BlockStudio, type BlockApplyPayload } from './components/BlockStudio';
import { TEMPLATES } from './templates';
import type { BlockNode } from './blocks';

const language = TEMPLATES[0]!;

function Harness({ initial }: { initial: BlockNode[] }) {
  const [state, setState] = useState({
    blocksJson: JSON.stringify(initial),
    blockPastJson: '[]',
    blockFutureJson: '[]',
    source: '',
  });
  const apply = (payload: BlockApplyPayload) => {
    setState(() => ({
      blocksJson: payload.blocksJson,
      blockPastJson: payload.blockPastJson,
      blockFutureJson: payload.blockFutureJson,
      source: payload.source,
    }));
  };
  return (
    <I18nProvider initialLang="en">
      <BlockStudio
        language={language}
        blocksJson={state.blocksJson}
        blockPastJson={state.blockPastJson}
        blockFutureJson={state.blockFutureJson}
        onApply={apply}
      />
    </I18nProvider>
  );
}

const sample: BlockNode[] = [
  { id: 'if-1', kind: 'if', condition: 'true', children: [{ id: 'p-1', kind: 'print', value: '"Hello"' }], elseChildren: [] },
  { id: 'p-2', kind: 'print', value: '"World"' },
];

describe('Stage 42 block canvas mega UI', () => {
  it('shows floating panels, live preview, find, minimap, breadcrumbs and zoom', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(<Harness initial={sample} />);

    expect(screen.getByRole('complementary', { name: 'Block list' })).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Live preview' })).toBeInTheDocument();
    expect(screen.getByText(/Your blocks make this code/)).toBeInTheDocument();
    expect(document.querySelector('.block-live-preview__code')?.textContent).toContain('چاپ("Hello")');
    expect(screen.getByRole('complementary', { name: 'Small map' })).toBeInTheDocument();
    expect(screen.getByText('Show something: 2')).toBeInTheDocument();

    // Find inside canvas highlights and reports matches.
    await user.type(screen.getByLabelText('Find in blocks'), 'World');
    expect(screen.getByText('1 of 1')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Next match' }));

    // Breadcrumb appears for the selected nested block.
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[1]!);
    expect(screen.getByRole('navigation', { name: 'Block path' })).toHaveTextContent('Show something');

    // Zoom controls persist in the per-language layout.
    await user.click(screen.getByRole('button', { name: 'Zoom out' }));
    expect(screen.getByText('Zoom 75%')).toBeInTheDocument();
    const stored = JSON.parse(
      window.localStorage.getItem(`syntaxia.studio.v4.canvas.${language.id}`) ?? '{}',
    ) as { zoom?: number };
    expect(stored.zoom).toBe(0.75);

    // Panels collapse and remember, and big canvas mode toggles.
    const palette = screen.getByRole('complementary', { name: 'Block list' });
    await user.click(within(palette).getByRole('button', { name: 'Hide' }));
    expect(within(palette).getByRole('button', { name: 'Show' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Big canvas' }));
    expect(document.querySelector('.block-studio.is-canvas-focus')).not.toBeNull();
    await user.click(screen.getByRole('button', { name: 'Back to page' }));
    expect(document.querySelector('.block-studio.is-canvas-focus')).toBeNull();
  });

  it('copies and pastes selected blocks with fresh ids', async () => {
    const user = userEvent.setup();
    window.localStorage.clear();
    render(<Harness initial={[{ id: 'p-1', kind: 'print', value: '"Hello"' }]} />);
    fireEvent.click(screen.getByRole('checkbox'));
    await user.click(screen.getByRole('button', { name: 'Copy blocks' }));
    await user.click(screen.getByRole('button', { name: 'Paste' }));
    expect(document.querySelectorAll('.block-card[data-block-id]')).toHaveLength(2);
    expect(screen.getByText(/Pasted 1 block/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Duplicate selected' }));
    expect(document.querySelectorAll('.block-card[data-block-id]')).toHaveLength(3);
  });

  it('windows large projects to 80 cards while keeping the full block count', () => {
    window.localStorage.clear();
    const large: BlockNode[] = Array.from({ length: 500 }, (_, index) => ({
      id: `big-${index}`,
      kind: 'print',
      value: `"line ${index}"`,
    }));
    render(<Harness initial={large} />);
    expect(document.querySelectorAll('.block-card')).toHaveLength(80);
    expect(screen.getByText('Showing 1–80 of 500')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'More blocks' }));
    expect(screen.getByText('Showing 81–160 of 500')).toBeInTheDocument();
    expect((document.querySelectorAll('.block-card input[type="text"]')[0] as HTMLInputElement).value).toBe('"line 80"');
  });
});
