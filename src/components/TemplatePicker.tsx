import { useMemo, useRef, useState, type CSSProperties } from 'react';
import type { FeatureFlags, LanguageDefinition, TemplateKind } from '../bridge/types';
import { FEATURE_KEYS, TEMPLATE_KINDS } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { formatList } from '../i18n/format';
import { TEMPLATE_ACCENTS, TEMPLATE_GLYPHS } from '../templates';
import type { MessageKey } from '../i18n/translations';

interface TemplatePickerProps {
  templates: LanguageDefinition[];
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onStart: (id: string) => void;
  onTryIt: (id: string) => void;
  onExportTemplate: (template: LanguageDefinition) => boolean;
  onImportFile: (text: string) => void;
  onBack?: () => void;
  creating: boolean;
}

export function TemplatePicker({
  templates,
  selectedId,
  onSelect,
  onStart,
  onTryIt,
  onExportTemplate,
  onImportFile,
  onBack,
  creating,
}: TemplatePickerProps) {
  const { t, lang, formatNumber } = useI18n();
  const [kindFilter, setKindFilter] = useState<TemplateKind | 'all'>('all');
  const [dragActive, setDragActive] = useState(false);
  const [fileMessage, setFileMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const selected = templates.find((template) => template.id === selectedId) ?? null;
  const visibleTemplates = useMemo(
    () =>
      kindFilter === 'all'
        ? templates
        : templates.filter((template) => template.templateKind === kindFilter),
    [templates, kindFilter],
  );

  const featureLabel = (key: keyof FeatureFlags): string =>
    t(`feature_${key}` as MessageKey);

  const handleFilter = (kind: TemplateKind | 'all') => {
    setKindFilter(kind);
    if (selected && kind !== 'all' && selected.templateKind !== kind) {
      onSelect(null);
    }
  };

  return (
    <section className="template-picker" aria-labelledby="template-heading">
      <div className="section-heading">
        <h2 id="template-heading">{t('pickTemplateTitle')}</h2>
        <p>{t('pickTemplateHint')}</p>
      </div>

      <div
        className="kind-filter"
        role="group"
        aria-label={t('templateFilterLabel')}
      >
        {(['all', ...TEMPLATE_KINDS] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            className={`kind-chip ${kindFilter === kind ? 'is-active' : ''}`}
            aria-pressed={kindFilter === kind}
            onClick={() => handleFilter(kind)}
          >
            {kind === 'all'
              ? t('templateFilterAll')
              : t(`kind_${kind}` as MessageKey)}
          </button>
        ))}
      </div>

      {visibleTemplates.length === 0 ? (
        <p className="card template-empty">{t('noTemplatesForFilter')}</p>
      ) : (
        <div className="template-grid">
          {visibleTemplates.map((template) => {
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
                title={`${template.description[lang]} — ${t('tip_templateCard')}`}
                style={{ '--jewel': accent } as CSSProperties}
              >
                <span className="template-card__head">
                  <span className="template-glyph" aria-hidden="true">
                    {glyph}
                  </span>
                  <span className="template-card__title">
                    <span className="template-name">{template.name}</span>
                    <span className="template-typing">
                      {t(`kind_${template.templateKind}` as MessageKey)} ·{' '}
                      {t('typingLabel')}:{' '}
                      {t(`typing_${template.typing}` as MessageKey)}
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
      )}

      <div className="picker-actions">
        {onBack && (
          <button type="button" className="btn btn-secondary" onClick={onBack}>
            {t('keepEditing')}
          </button>
        )}
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!selected || creating}
          onClick={() => selected && onTryIt(selected.id)}
        >
          {selected ? t('tryItWith', { name: selected.name }) : t('runButton')}
        </button>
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

      <details className="template-more">
        <summary>{t('moreOptions')}</summary>
        <div
          className={`template-file-zone ${dragActive ? 'is-dragging' : ''}`}
          onDragOver={(event) => {
            event.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragActive(false);
            const file = event.dataTransfer.files?.[0];
            if (!file) return;
            void file.text().then((text) => onImportFile(text));
          }}
        >
          <h3>{t('templateFileTitle')}</h3>
          <p className="field-hint">{t('templateSaveHint')}</p>
          <div className="template-file-actions">
            <button
              type="button"
              className="btn btn-secondary btn-small"
              disabled={!selected}
              onClick={() => {
                if (!selected) return;
                const ok = onExportTemplate(selected);
                setFileMessage(ok ? t('templateExported') : t('templateFileError'));
              }}
            >
              {t('templateSaveFile')}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => fileInputRef.current?.click()}
            >
              {t('templateChooseFile')}
            </button>
            <input
              ref={fileInputRef}
              className="sr-only"
              type="file"
              accept=".json,application/json"
              aria-label={t('templateChooseFile')}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                void file.text().then((text) => onImportFile(text));
                event.target.value = '';
              }}
            />
          </div>
          <p className="template-drop-hint">{t('templateDropHint')}</p>
          {fileMessage && (
            <p className="field-hint" role="status">
              {fileMessage}
            </p>
          )}
        </div>
      </details>
    </section>
  );
}
