import { useEffect, useRef, useState } from 'react';
import type {
  LanguageDefinition,
  ParseResult,
  ProjectBridge,
} from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { HelpTip } from './HelpTip';
import { buildSampleSource } from './SamplePreview';
import { CheckIcon } from './Icons';
import { HumanErrorCard } from './HumanErrorCard';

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
    <section data-quest-target="source" className="card parser-card" aria-labelledby="parser-title">
      <div className="card-heading parser-heading">
        <div>
          <h2 id="parser-title">{t('parserTitle')}</h2>
          <p>{t('parserIntro')}</p>
          <HelpTip helpId="panel_parser" />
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
              <div className="parser-issue-list friendly-issue-list">
                {result.diagnostics.map((diagnostic, index) => (
                  <HumanErrorCard
                    key={`${diagnostic.code}-${diagnostic.line}-${diagnostic.column}-${index}`}
                    diagnostic={diagnostic}
                    source={source}
                    language={language}
                    onApplySourceFix={onSourceChange}
                  />
                ))}
              </div>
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
