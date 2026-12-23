import { useCallback, useEffect, useState } from 'react';
import type { LanguageDefinition, ProjectBridge, VscodeExportResult } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { HelpTip } from './HelpTip';
import { CheckIcon } from './Icons';
import { HumanErrorCard } from './HumanErrorCard';

interface VscodePanelProps {
  bridge: ProjectBridge;
  language: LanguageDefinition;
}

export function VscodePanel({ bridge, language }: VscodePanelProps) {
  const { t, formatNumber } = useI18n();
  const [result, setResult] = useState<VscodeExportResult | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setResult(null);
    setBusy(false);
  }, [language]);

  const handleExport = useCallback(async () => {
    setBusy(true);
    try {
      setResult(await bridge.exportVscode(language));
    } finally {
      setBusy(false);
    }
  }, [bridge, language]);

  const isBrowser = bridge.mode === 'browser';
  const vsixKb = result ? Math.max(1, Math.round(result.vsixBytes / 1024)) : 0;

  return (
    <section className="card vscode-card" aria-labelledby="vscode-title">
      <div className="card-heading web-heading">
        <div>
          <h2 id="vscode-title">{t('vscodeTitle')}</h2>
          <p>{t('vscodeIntro')}</p>
          <HelpTip helpId="panel_vscode" />
        </div>
      </div>

      {isBrowser ? (
        <p className="browser-notice">{t('vscodeBrowserNotice')}</p>
      ) : (
        <>
          <div className="web-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleExport()}
              disabled={busy}
            >
              {busy ? t('exportingVscode') : t('exportVscodeButton')}
            </button>
          </div>

          {result && result.diagnostics.length > 0 && (
            <div className="parser-feedback">
              <div className="parser-issue-list friendly-issue-list">
                {result.diagnostics.map((diagnostic, index) => (
                  <HumanErrorCard
                    key={`${diagnostic.code}-${diagnostic.path}-${index}`}
                    diagnostic={diagnostic}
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
                <p className="parser-success__title">{t('vscodeSuccessTitle')}</p>
                {result.vsixPath && (
                  <div className="native-path">
                    <p>
                      <strong>{t('vscodeVsixLabel')}:</strong>{' '}
                      <code dir="ltr">{result.vsixPath}</code>{' '}
                      <span className="parser-success__meta">
                        ({t('webWasmSize', { kb: formatNumber(vsixKb) })})
                      </span>
                    </p>
                    <p className="field-hint">{t('vscodeInstallHint')}</p>
                  </div>
                )}
                {result.folderPath && (
                  <p className="native-path">
                    <strong>{t('vscodeFolderLabel')}:</strong>{' '}
                    <code dir="ltr">{result.folderPath}</code>
                  </p>
                )}
                <p className="parser-success__meta">
                  {t('vscodeFileCount', { count: formatNumber(result.files.length) })} ·{' '}
                  {t('nativeCompileTime', { ms: formatNumber(result.elapsedMs) })}
                </p>
              </div>
            </div>
          )}

          {result?.ok && result.files.length > 0 && (
            <details className="parser-details">
              <summary>{t('vscodeFilesLabel')}</summary>
              <ul className="vscode-file-list">
                {result.files.map((file) => (
                  <li key={file}>
                    <code dir="ltr">{file}</code>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}
      <p className="field-hint web-note">{t('vscodePublishNote')}</p>
    </section>
  );
}
