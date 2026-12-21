import { useCallback, useEffect, useState } from 'react';
import type {
  CodegenDiagnostic,
  CodegenOutput,
  LanguageDefinition,
  NativeBuildResult,
  OptimizationLevel,
  ProjectBridge,
} from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/translations';
import { CheckIcon } from './Icons';

interface NativePanelProps {
  bridge: ProjectBridge;
  language: LanguageDefinition;
  source: string;
}

const OPTIMIZATIONS: Array<{ value: OptimizationLevel; labelKey: MessageKey }> = [
  { value: 'debug', labelKey: 'opt_debug' },
  { value: 'release', labelKey: 'opt_release' },
  { value: 'size', labelKey: 'opt_size' },
];

export function NativePanel({ bridge, language, source }: NativePanelProps) {
  const { t, lang, formatNumber } = useI18n();
  const [optimization, setOptimization] = useState<OptimizationLevel>('release');
  const [generated, setGenerated] = useState<CodegenOutput | null>(null);
  const [build, setBuild] = useState<NativeBuildResult | null>(null);
  const [busy, setBusy] = useState<'generate' | 'build' | null>(null);

  useEffect(() => {
    setGenerated(null);
    setBuild(null);
    setBusy(null);
  }, [source, language]);

  const handleGenerate = useCallback(async () => {
    if (!source.trim()) return;
    setBusy('generate');
    try {
      const output = await bridge.generateRust(language, source);
      setGenerated(output);
      setBuild(null);
    } finally {
      setBusy(null);
    }
  }, [bridge, language, source]);

  const handleBuild = useCallback(async () => {
    if (!source.trim()) return;
    setBusy('build');
    try {
      const result = await bridge.buildNative(language, source, optimization);
      setBuild(result);
      setGenerated({ ok: result.ok, code: result.rustSource, diagnostics: result.diagnostics });
    } finally {
      setBusy(null);
    }
  }, [bridge, language, optimization, source]);

  const diagnostics: CodegenDiagnostic[] =
    build?.diagnostics ?? generated?.diagnostics ?? [];
  const code = build?.rustSource || generated?.code || '';
  const isBrowser = bridge.mode === 'browser';

  return (
    <section className="card native-card" aria-labelledby="native-title">
      <div className="card-heading native-heading">
        <div>
          <h2 id="native-title">{t('nativeTitle')}</h2>
          <p>{t('nativeIntro')}</p>
        </div>
      </div>

      {isBrowser ? (
        <div className="native-browser">
          <p className="browser-notice">{t('nativeBrowserNotice')}</p>
          <p className="field-hint">{t('nativeUnsupportedNote')}</p>
        </div>
      ) : (
        <>
          <div className="native-controls">
            <fieldset className="field field-fieldset native-optimization">
              <legend className="field-label">{t('optimizationLabel')}</legend>
              <div className="segmented">
                {OPTIMIZATIONS.map((option) => (
                  <label
                    key={option.value}
                    className={`segmented__option ${
                      optimization === option.value ? 'is-selected' : ''
                    }`}
                  >
                    <input
                      type="radio"
                      name="native-optimization"
                      value={option.value}
                      checked={optimization === option.value}
                      onChange={() => setOptimization(option.value)}
                      disabled={busy !== null}
                    />
                    <span>{t(option.labelKey)}</span>
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="native-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => void handleGenerate()}
                disabled={!source.trim() || busy !== null}
              >
                {busy === 'generate' ? t('generatingRust') : t('generateRust')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => void handleBuild()}
                disabled={!source.trim() || busy !== null}
              >
                {busy === 'build' ? t('buildingNative') : t('buildNative')}
              </button>
            </div>
          </div>

          {!source.trim() && <p className="playground-empty">{t('nativeEmptyHint')}</p>}

          {diagnostics.length > 0 && (
            <div className="parser-feedback">
              <ul className="parser-issue-list">
                {diagnostics.map((diagnostic, index) => (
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
                    <p className="diagnostic__message">{diagnostic.message[lang]}</p>
                    {diagnostic.hint && (
                      <p className="parser-issue__hint">
                        <strong>{t('parserHintPrefix')}</strong> {diagnostic.hint[lang]}
                      </p>
                    )}
                    {diagnostic.example && (
                      <div className="type-example">
                        <span>{t('typeExampleLabel')}</span>
                        <code dir="ltr">{diagnostic.example}</code>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {build?.ok && (
            <div className="native-success" role="status">
              <span className="parser-success__icon" aria-hidden="true">
                <CheckIcon size={18} />
              </span>
              <div>
                <p className="parser-success__title">{t('nativeSuccessTitle')}</p>
                {build.executablePath && (
                  <p className="native-path">
                    <strong>{t('nativeExecutableLabel')}:</strong>{' '}
                    <code dir="ltr">{build.executablePath}</code>
                  </p>
                )}
                {build.sourcePath && (
                  <p className="native-path">
                    <strong>{t('nativeSourceSavedLabel')}:</strong>{' '}
                    <code dir="ltr">{build.sourcePath}</code>
                  </p>
                )}
                <p className="parser-success__meta">
                  {t('nativeCompileTime', { ms: formatNumber(build.compileMs) })}
                </p>
              </div>
            </div>
          )}

          {build?.compilerOutput && (
            <details className="parser-details">
              <summary>{t('nativeCompilerOutput')}</summary>
              <pre className="ir-preview native-code" dir="ltr" tabIndex={0}>
                {build.compilerOutput}
              </pre>
            </details>
          )}

          {code && (
            <details className="parser-details">
              <summary>{t('nativeSourceLabel')}</summary>
              <pre
                className="ir-preview native-code"
                dir="ltr"
                tabIndex={0}
                aria-label={t('nativeCodeAria')}
              >
                {code}
              </pre>
            </details>
          )}
        </>
      )}
    </section>
  );
}
