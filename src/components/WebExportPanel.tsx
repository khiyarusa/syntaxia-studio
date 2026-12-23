import { useCallback, useEffect, useState } from 'react';
import type {
  LanguageDefinition,
  ProjectBridge,
  WebExportResult,
} from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { HelpTip } from './HelpTip';
import { CheckIcon } from './Icons';
import { HumanErrorCard } from './HumanErrorCard';

interface WebExportPanelProps {
  bridge: ProjectBridge;
  language: LanguageDefinition;
  source: string;
}

export function WebExportPanel({ bridge, language, source }: WebExportPanelProps) {
  const { t, formatNumber } = useI18n();
  const [result, setResult] = useState<WebExportResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setResult(null);
    setBusy(false);
  }, [source, language]);

  const handleExport = useCallback(async () => {
    if (!source.trim()) return;
    setBusy(true);
    try {
      setResult(await bridge.exportWeb(language, source));
    } finally {
      setBusy(false);
    }
  }, [bridge, language, source]);

  const isBrowser = bridge.mode === 'browser';
  const wasmKb = result ? Math.max(1, Math.round(result.wasmBytes / 1024)) : 0;

  return (
    <section className="card web-card" aria-labelledby="web-title">
      <div className="card-heading web-heading">
        <div>
          <h2 id="web-title">{t('webTitle')}</h2>
          <p>{t('webIntro')}</p>
          <HelpTip helpId="panel_web" />
        </div>
      </div>

      {isBrowser ? (
        <div className="web-browser">
          <p className="browser-notice">{t('webBrowserNotice')}</p>
        </div>
      ) : (
        <>
          <div className="web-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleExport()}
              disabled={!source.trim() || busy}
            >
              {busy ? t('exportingWeb') : t('exportWebButton')}
            </button>
          </div>

          {!source.trim() && <p className="playground-empty">{t('webEmptyHint')}</p>}

          {result && result.diagnostics.length > 0 && (
            <div className="parser-feedback">
              <div className="parser-issue-list friendly-issue-list">
                {result.diagnostics.map((diagnostic, index) => (
                  <HumanErrorCard
                    key={`${diagnostic.code}-${diagnostic.line}-${diagnostic.column}-${index}`}
                    diagnostic={diagnostic}
                    source={source}
                    language={language}
                  />
                ))}
              </div>
            </div>
          )}

          {result?.ok && (
            <div className="native-success" role="status">
              <span className="parser-success__icon" aria-hidden="true">
                <CheckIcon size={18} />
              </span>
              <div>
                <p className="parser-success__title">{t('webSuccessTitle')}</p>
                {result.widgetPath && (
                  <div className="native-path">
                    <p>
                      <strong>{t('webWidgetLabel')}:</strong>{' '}
                      <code dir="ltr">{result.widgetPath}</code>
                    </p>
                    <p className="field-hint">{t('webWidgetHint')}</p>
                  </div>
                )}
                {result.wasmPath && (
                  <p className="native-path">
                    <strong>{t('webWasmLabel')}:</strong>{' '}
                    <code dir="ltr">{result.wasmPath}</code>{' '}
                    <span className="parser-success__meta">
                      ({t('webWasmSize', { kb: formatNumber(wasmKb) })})
                    </span>
                  </p>
                )}
                <p className="parser-success__meta">
                  {t('nativeCompileTime', { ms: formatNumber(result.compileMs) })}
                </p>
              </div>
            </div>
          )}

          {result?.compilerOutput && (
            <details className="parser-details">
              <summary>{t('nativeCompilerOutput')}</summary>
              <pre className="ir-preview native-code" dir="ltr" tabIndex={0}>
                {result.compilerOutput}
              </pre>
            </details>
          )}
        </>
      )}
      <p className="field-hint web-note">{t('webUnsupportedNote')}</p>
    </section>
  );
}
