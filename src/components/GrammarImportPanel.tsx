import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { kindInfo, type BlockNode } from '../blocks';
import { parseGrammarImport } from '../grammarImport';

interface GrammarImportPanelProps {
  onImport: (blocks: BlockNode[]) => void;
}

export function GrammarImportPanel({ onImport }: GrammarImportPanelProps) {
  const { t, formatNumber } = useI18n();
  const [text, setText] = useState('');
  const [parsed, setParsed] = useState<ReturnType<typeof parseGrammarImport> | null>(null);
  const [notice, setNotice] = useState('');

  const handleParse = () => {
    const result = parseGrammarImport(text);
    setParsed(result);
    setNotice('');
  };

  const handleApply = () => {
    if (!parsed || parsed.blocks.length === 0) return;
    onImport(parsed.blocks);
    setNotice(t('grammarImportApplied', { count: parsed.blocks.length }));
    setParsed(null);
    setText('');
  };

  return (
    <section className="card grammar-import-card" aria-labelledby="grammar-import-title">
      <div>
        <h2 id="grammar-import-title">{t('grammarImportTitle')}</h2>
        <p className="field-hint">{t('grammarImportIntro')}</p>
      </div>
      <div className="field">
        <label htmlFor="grammar-import-text" className="sr-only">
          {t('grammarImportTitle')}
        </label>
        <textarea
          id="grammar-import-text"
          className="text-input"
          rows={5}
          dir="ltr"
          value={text}
          placeholder={t('grammarImportPlaceholder')}
          onChange={(event) => setText(event.target.value)}
        />
      </div>
      <div className="docs-actions">
        <button type="button" className="btn btn-secondary btn-small" onClick={handleParse}>
          {t('grammarImportButton')}
        </button>
        {parsed && parsed.blocks.length > 0 && (
          <button type="button" className="btn btn-primary btn-small" onClick={handleApply}>
            {t('grammarImportApply')}
          </button>
        )}
      </div>
      {text.trim() === '' && parsed && (
        <p className="field-hint" role="status">{t('grammarImportEmpty')}</p>
      )}
      {notice && <p className="field-hint" role="status">{notice}</p>}
      {parsed && parsed.blocks.length > 0 && (
        <div className="grammar-import-preview">
          <h3>{t('grammarImportPreview')}</h3>
          <p className="field-hint">
            {t('grammarImportMapped', { count: formatNumber(parsed.mappedCount) })} ·{' '}
            {t('grammarImportRaw', { count: formatNumber(parsed.rawCount) })}
          </p>
          <ul className="grammar-import-list">
            {parsed.blocks.map((block) => (
              <li
                key={block.id}
                className={`grammar-import-item ${block.kind === 'raw' ? 'is-raw' : ''}`}
              >
                <strong>{t(kindInfo(block.kind).labelKey)}</strong>
                <code dir="auto">{block.comment}</code>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
