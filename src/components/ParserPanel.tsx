import { useEffect, useRef, useState } from 'react';
import type {
  LanguageDefinition,
  ParseResult,
  ProjectBridge,
} from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { buildSampleSource } from './SamplePreview';
import { CheckIcon } from './Icons';

interface ParserPanelProps {
  bridge: ProjectBridge;
  language: LanguageDefinition;
  source: string;
  rtlCode: boolean;
  onSourceChange: (value: string) => void;
  onRtlCodeChange: (value: boolean) => void;
  advanced?: boolean;
}

export function ParserPanel({
  bridge,
  language,
  source,
  rtlCode,
  onSourceChange,
  onRtlCodeChange,
  advanced = false,
}: ParserPanelProps) {
  const { t, lang, formatNumber } = useI18n();
  const [result, setResult] = useState<ParseResult | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    const id = ++requestId.current;
    if (!source.trim()) {
      setResult(null);
      return;
    }
    setResult(null);
    let cancelled = false;
    void bridge
      .parseProgram(language, source)
      .then((next) => {
        if (!cancelled && id === requestId.current) setResult(next);
      })
      .catch(() => {
        if (!cancelled && id === requestId.current) setResult(null);
      });
    return () => {
      cancelled = true;
    };
  }, [bridge, language, source]);

  const hasSource = source.trim().length > 0;

  return (
    <section className="card parser-card" aria-labelledby="parser-title">
      <div className="card-heading parser-heading">
        <div>
          <h2 id="parser-title">{t('parserTitle')}</h2>
          <p>{t('parserIntro')}</p>
        </div>
        <label className="parser-rtl-toggle" htmlFor="parser-rtl-code">
          <input
            id="parser-rtl-code"
            type="checkbox"
            checked={rtlCode}
            title={t('tip_rtl')}
            onChange={(event) => onRtlCodeChange(event.target.checked)}
          />
          <span>{t('parserRtlLabel')}</span>
        </label>
      </div>

      <div className="field">
        <label htmlFor="parser-source" className="field-label">
          {t('parserSourceLabel')}
        </label>
        <textarea
          id="parser-source"
          className={`code-editor ${rtlCode ? 'is-rtl' : ''}`}
          value={source}
          onChange={(event) => onSourceChange(event.target.value)}
          placeholder={t('parserPlaceholder')}
          title={t('codeBoxLabel')}
          spellCheck={false}
          autoComplete="off"
          autoCapitalize="off"
          dir={rtlCode ? 'rtl' : 'ltr'}
          lang={language.keywordLanguage === 'fa' ? 'fa' : undefined}
          rows={7}
        />
      </div>

      {!hasSource ? (
        <div className="parser-empty">
          <p>{t('parserEmptyHint')}</p>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => onSourceChange(buildSampleSource(language, lang))}
            title={t('tip_insertSample')}
          >
            {t('parserInsertSample')}
          </button>
        </div>
      ) : !result ? (
        <p className="parser-checking" role="status">
          {t('parserChecking')}
        </p>
      ) : (
        <div className="parser-results" aria-live="polite">
          {result.ok ? (
            <div className="parser-success" role="status">
              <span className="parser-success__icon" aria-hidden="true">
                <CheckIcon size={18} />
              </span>
              <div>
                <p className="parser-success__title">{t('parserSuccess')}</p>
                {advanced && (
                  <p className="parser-success__meta">
                    {t('parserStatementsLabel')}:{' '}
                    {formatNumber(result.program.statements.length)} ·{' '}
                    {t('parserTokensLabel')}: {formatNumber(result.tokens.length)}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="parser-feedback">
              <p className="parser-feedback__title">
                {t(
                  result.diagnostics.length === 1
                    ? 'parserIssuesOne'
                    : 'parserIssuesMany',
                  { count: formatNumber(result.diagnostics.length) },
                )}
              </p>
              <ul className="parser-issue-list">
                {result.diagnostics.map((diagnostic, index) => (
                  <li
                    className="parser-issue"
                    key={`${diagnostic.code}-${diagnostic.line}-${diagnostic.column}-${index}`}
                  >
                    <div className="diagnostic__top">
                      <span className="diagnostic__dot" aria-hidden="true" />
                      <code className="diagnostic__code">{diagnostic.code}</code>
                      <span className="parser-issue__loc">
                        {t('parserIssueLocation', {
                          line: formatNumber(diagnostic.line),
                          column: formatNumber(diagnostic.column),
                        })}
                      </span>
                    </div>
                    <p className="diagnostic__message">
                      {diagnostic.message[lang]}
                    </p>
                    {diagnostic.hint && (
                      <p className="parser-issue__hint">
                        <strong>{t('parserHintPrefix')}</strong>{' '}
                        {diagnostic.hint[lang]}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {advanced && result.ok && (
            <details className="parser-details">
              <summary>{t('parserAstSummary')}</summary>
              <pre
                className="ir-preview parser-ast"
                dir="ltr"
                tabIndex={0}
                aria-label={t('parserAstSummary')}
              >
                {JSON.stringify(result.program, null, 2)}
              </pre>
            </details>
          )}

          {advanced && result.tokens.length > 0 && (
            <details className="parser-details">
              <summary>
                {t('parserTokensSummary')} ({formatNumber(result.tokens.length)})
              </summary>
              <div
                className="token-chips"
                aria-label={t('parserTokensSummary')}
              >
                {result.tokens.slice(0, 80).map((token, index) => (
                  <code
                    key={`${token.line}-${token.column}-${index}`}
                    className={`token-chip token-chip--${token.kind}`}
                    title={`${token.line}:${token.column}`}
                  >
                    {token.text}
                  </code>
                ))}
                {result.tokens.length > 80 && (
                  <span className="token-more">
                    {t('parserMoreTokens', {
                      count: formatNumber(result.tokens.length - 80),
                    })}
                  </span>
                )}
              </div>
            </details>
          )}
        </div>
      )}
    </section>
  );
}
