import type { CSSProperties } from 'react';
import type { FeatureFlags, LanguageDefinition } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { formatList } from '../i18n/format';
import { TEMPLATE_ACCENTS, TEMPLATE_GLYPHS } from '../templates';
import type { MessageKey } from '../i18n/translations';

const FEATURE_KEYS: Array<keyof FeatureFlags> = [
  'functions',
  'classes',
  'lists',
  'maps',
  'files',
  'network',
  'async',
  'generics',
  'nullSafety',
];

interface TemplatePickerProps {
  templates: LanguageDefinition[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onStart: (id: string) => void;
  onBack?: () => void;
  creating: boolean;
}

export function TemplatePicker({
  templates,
  selectedId,
  onSelect,
  onStart,
  onBack,
  creating,
}: TemplatePickerProps) {
  const { t, lang, formatNumber } = useI18n();
  const selected = templates.find((template) => template.id === selectedId) ?? null;

  const featureLabel = (key: keyof FeatureFlags): string =>
    t(`feature_${key}` as MessageKey);

  return (
    <section className="template-picker" aria-labelledby="template-heading">
      <div className="section-heading">
        <h2 id="template-heading">{t('pickTemplateTitle')}</h2>
        <p>{t('pickTemplateHint')}</p>
      </div>

      <div className="template-grid">
        {templates.map((template) => {
          const isSelected = template.id === selectedId;
          const accent = TEMPLATE_ACCENTS[template.id] ?? '#D4A017';
          const glyph = TEMPLATE_GLYPHS[template.id] ?? '◇';
          const features = FEATURE_KEYS.filter((key) => template.features[key]);
          const sampleWords = ['let', 'print', 'if']
            .map((role) => template.keywords[role]?.[template.keywordLanguage])
            .filter((word): word is string => Boolean(word));
          const wordCount = Object.keys(template.keywords).length;

          return (
            <button
              key={template.id}
              type="button"
              className={`template-card ${isSelected ? 'is-selected' : ''}`}
              aria-pressed={isSelected}
              onClick={() => onSelect(template.id)}
              style={{ '--jewel': accent } as CSSProperties}
            >
              <span className="template-card__head">
                <span className="template-glyph" aria-hidden="true">
                  {glyph}
                </span>
                <span className="template-card__title">
                  <span className="template-name">{template.name}</span>
                  <span className="template-typing">
                    {t('typingLabel')}: {t(`typing_${template.typing}` as MessageKey)}
                  </span>
                </span>
                <span className="template-check" aria-hidden="true">
                  {isSelected ? '✓' : ''}
                </span>
              </span>

              <span className="template-desc">{template.description[lang]}</span>

              <span className="template-sample">
                <span className="template-sample__label">
                  {t('sampleWordsLabel')}
                </span>
                <code dir="auto">{sampleWords.join(' · ')}</code>
              </span>

              <span
                className="template-features"
                aria-label={`${t('includes')}: ${formatList(
                  features.map(featureLabel),
                  lang,
                )}`}
              >
                {features.map((key) => (
                  <span className="chip" key={key} aria-hidden="true">
                    {featureLabel(key)}
                  </span>
                ))}
              </span>

              <span className="template-footer">
                {t(wordCount === 1 ? 'wordCountOne' : 'wordCountMany', {
                  count: formatNumber(wordCount),
                })}
              </span>
            </button>
          );
        })}
      </div>

      <div className="picker-actions">
        {onBack && (
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            {t('keepEditing')}
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary"
          disabled={!selected || creating}
          onClick={() => selected && onStart(selected.id)}
        >
          {creating
            ? t('creating')
            : selected
              ? t('startWith', { name: selected.name })
              : t('pickTemplateTitle')}
        </button>
      </div>
    </section>
  );
}
