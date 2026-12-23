import type { GrammarOptions, LanguageDefinition } from '../bridge/types';
import { defaultGrammarOptions } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';

interface GrammarPanelProps {
  language: LanguageDefinition;
  onGrammarChange: (patch: Partial<GrammarOptions>) => void;
}

const COMMENT_MARKS = ['#', '//', '--'] as const;

export function GrammarPanel({ language, onGrammarChange }: GrammarPanelProps) {
  const { t } = useI18n();
  const grammar = { ...defaultGrammarOptions(), ...(language.grammar ?? {}) };

  const toggleComment = (mark: string) => {
    const next = grammar.comments.includes(mark)
      ? grammar.comments.filter((item) => item !== mark)
      : [...grammar.comments, mark];
    onGrammarChange({ comments: next });
  };

  const toggles: Array<{
    key: 'mixedKeywords' | 'hexNumbers' | 'binaryNumbers' | 'numericUnderscores' | 'singleQuotes';
    labelKey:
      | 'grammarMixed'
      | 'grammarHex'
      | 'grammarBinary'
      | 'grammarUnderscores'
      | 'grammarSingleQuotes';
  }> = [
    { key: 'mixedKeywords', labelKey: 'grammarMixed' },
    { key: 'hexNumbers', labelKey: 'grammarHex' },
    { key: 'binaryNumbers', labelKey: 'grammarBinary' },
    { key: 'numericUnderscores', labelKey: 'grammarUnderscores' },
    { key: 'singleQuotes', labelKey: 'grammarSingleQuotes' },
  ];

  return (
    <section className="card grammar-card" aria-labelledby="grammar-title">
      <div>
        <h2 id="grammar-title">{t('grammarTitle')}</h2>
        <p className="field-hint">{t('grammarIntro')}</p>
      </div>
      <div className="grammar-grid">
        {toggles.map((item) => (
          <label className="toggle-card" key={item.key}>
            <input
              type="checkbox"
              checked={grammar[item.key]}
              onChange={(event) => onGrammarChange({ [item.key]: event.target.checked })}
            />
            <span>{t(item.labelKey)}</span>
          </label>
        ))}
      </div>
      <fieldset className="field field-fieldset">
        <legend className="field-label">{t('grammarAssoc')}</legend>
        <div className="segmented segmented--theme">
          {(['left', 'right'] as const).map((value) => (
            <label
              key={value}
              className={`segmented__option ${grammar.associativity === value ? 'is-selected' : ''}`}
            >
              <input
                type="radio"
                name="grammar-associativity"
                value={value}
                checked={grammar.associativity === value}
                onChange={() => onGrammarChange({ associativity: value })}
              />
              <span>
                {t(value === 'left' ? 'grammarAssocLeft' : 'grammarAssocRight')}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="field field-fieldset">
        <legend className="field-label">{t('grammarComments')}</legend>
        <div className="grammar-comment-marks">
          {COMMENT_MARKS.map((mark) => (
            <label className="toggle-card" key={mark}>
              <input
                type="checkbox"
                checked={grammar.comments.includes(mark)}
                onChange={() => toggleComment(mark)}
              />
              <code dir="ltr">{mark}</code>
            </label>
          ))}
        </div>
      </fieldset>
    </section>
  );
}
