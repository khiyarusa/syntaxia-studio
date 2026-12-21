import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { I18nProvider } from './i18n/I18nProvider';
import { TypesEditor } from './components/TypesEditor';
import { TEMPLATES } from './templates';
import { runProgramLocal } from './interpreter';
import { validateLanguage } from './validation';
import { initialProjectHistory, projectReducer } from './state/projectReducer';
import type { LanguageDefinition, TypeDefinitions } from './bridge/types';

function template(id: string): LanguageDefinition {
  const found = TEMPLATES.find((item) => item.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return JSON.parse(JSON.stringify(found)) as LanguageDefinition;
}

describe('stage 15 performance budgets', () => {
  it('runs a small playground program under 100ms in the browser interpreter', () => {
    const pixel = template('pixel');
    const source =
      'let total = 0\nlet i = 0\nrepeat i < 50 {\n  total = total + i\n  i = i + 1\n}\ndraw(total)\n';
    const times: number[] = [];
    for (let run = 0; run < 15; run += 1) {
      const started = performance.now();
      const result = runProgramLocal(pixel, source);
      times.push(performance.now() - started);
      expect(result.ok).toBe(true);
      expect(result.output).toEqual(['1225']);
    }
    times.sort((a, b) => a - b);
    const median = times[Math.floor(times.length / 2)]!;
    expect(median).toBeLessThan(100);
  });

  it('validates and updates a language with 5,000 blocks quickly', () => {
    const language = template('core');
    language.types.structs = Array.from({ length: 5000 }, (_, index) => ({
      name: `Block${index}`,
      fields: [{ name: 'value', type: 'number' }],
    }));
    const started = performance.now();
    const diagnostics = validateLanguage(language).filter(
      (diagnostic) => diagnostic.severity === 'error',
    );
    const validationMs = performance.now() - started;
    expect(diagnostics).toEqual([]);
    expect(validationMs).toBeLessThan(250);

    const project = {
      formatVersion: 1,
      revision: 1,
      language,
      workspace: {
        selectedBlockId: null,
        playgroundCode: '',
        playgroundOutput: [],
        rtlCode: false,
      },
    };
    const state = projectReducer(initialProjectHistory, { type: 'load', project });
    const updateStarted = performance.now();
    const next = projectReducer(state, { type: 'setName', value: 'Large Language' });
    const updateMs = performance.now() - updateStarted;
    expect(next.project?.language.name).toBe('Large Language');
    expect(next.past.length).toBe(1);
    expect(updateMs).toBeLessThan(50);
  });

  it('windows a 5,000-block custom types list so the designer DOM stays small', async () => {
    const user = userEvent.setup();
    const big: TypeDefinitions = {
      structs: Array.from({ length: 5000 }, (_, index) => ({
        name: `Block${index}`,
        fields: [{ name: 'value', type: 'number' }],
      })),
      enums: [],
      unions: [],
    };
    render(
      <I18nProvider initialLang="en">
        <TypesEditor types={big} onChange={() => undefined} />
      </I18nProvider>,
    );
    expect(document.querySelectorAll('.type-block').length).toBe(40);
    expect(screen.getByRole('button', { name: /Show more \(40 of 5000\)/ })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Show more \(40 of 5000\)/ }));
    expect(document.querySelectorAll('.type-block').length).toBe(80);
  });
});
