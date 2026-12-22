import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  LanguageDefinition,
  ProjectBridge,
  RunPermissions,
  RunResult,
  TypeCheckResult,
} from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/translations';
import { AlertIcon, CheckIcon } from './Icons';

interface PlaygroundPanelProps {
  bridge: ProjectBridge;
  language: LanguageDefinition;
  source: string;
  advanced?: boolean;
  onInsertSample?: () => void;
}

type PermissionKey = keyof RunPermissions;

const PERMISSION_KEYS: PermissionKey[] = ['fileRead', 'fileWrite', 'network'];

function isPermissionKey(value: string | undefined): value is PermissionKey {
  return value !== undefined && (PERMISSION_KEYS as string[]).includes(value);
}

function stepLabelKey(kind: string): MessageKey {
  const key = `step_${kind}` as MessageKey;
  const known = [
    'step_let',
    'step_assign',
    'step_print',
    'step_if',
    'step_while',
    'step_function',
    'step_return',
    'step_call',
  ];
  return known.includes(key) ? key : 'step_custom';
}

export function PlaygroundPanel({
  bridge,
  language,
  source,
  advanced = false,
  onInsertSample,
}: PlaygroundPanelProps) {
  const { t, lang, formatNumber } = useI18n();
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [permissions, setPermissions] = useState<RunPermissions>({});
  const [pendingPermission, setPendingPermission] = useState<PermissionKey | null>(null);
  const [typeResult, setTypeResult] = useState<TypeCheckResult | null>(null);
  const [typeChecking, setTypeChecking] = useState(false);
  const requestRef = useRef(0);
  const typeRequestRef = useRef(0);

  useEffect(() => {
    requestRef.current += 1;
    setResult(null);
    setRunning(false);
    setStepIndex(0);
    setPermissions({});
    setPendingPermission(null);
  }, [source, language]);

  useEffect(() => {
    const id = ++typeRequestRef.current;
    if (!source.trim() || language.typing === 'dynamic') {
      setTypeResult(null);
      setTypeChecking(false);
      return;
    }
    setTypeResult(null);
    setTypeChecking(true);
    let cancelled = false;
    void bridge
      .checkTypes(language, source)
      .then((checked) => {
        if (!cancelled && id === typeRequestRef.current) {
          setTypeResult(checked);
          setTypeChecking(false);
        }
      })
      .catch(() => {
        if (!cancelled && id === typeRequestRef.current) {
          setTypeResult(null);
          setTypeChecking(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [bridge, language, source]);

  const execute = useCallback(
    async (nextPermissions: RunPermissions) => {
      if (!source.trim()) return;
      const id = ++requestRef.current;
      setRunning(true);
      setPermissions(nextPermissions);
      try {
        const next = await bridge.runProgram(language, source, {
          permissions: nextPermissions,
          maxSteps: 5000,
        });
        if (id !== requestRef.current) return;
        setResult(next);
        setStepIndex(Math.max(0, next.steps.length - 1));
        const permission = next.diagnostics.find(
          (diagnostic) => diagnostic.code === 'E6010' && diagnostic.permission,
        )?.permission;
        setPendingPermission(isPermissionKey(permission) ? permission : null);
      } catch {
        if (id !== requestRef.current) return;
        setResult({
          ok: false,
          output: [],
          variables: {},
          steps: [],
          diagnostics: [
            {
              code: 'E0000',
              line: 1,
              column: 1,
              message: {
                en: 'Program execution could not start. Your work is safe — try again.',
                fa: 'اجرای برنامه شروع نشد. کار شما محفوظ است — دوباره تلاش کنید.',
              },
            },
          ],
        });
        setPendingPermission(null);
      } finally {
        if (id === requestRef.current) setRunning(false);
      }
    },
    [bridge, language, source],
  );

  const handleRun = useCallback(() => {
    if (!source.trim() || running) return;
    if (language.typing === 'dynamic') {
      void execute({});
      return;
    }
    void (async () => {
      let checked: TypeCheckResult | null = null;
      try {
        checked = await bridge.checkTypes(language, source);
      } catch {
        checked = null;
      }
      if (checked) setTypeResult(checked);
      if (checked?.ok) void execute({});
    })();
  }, [bridge, language, source, running, execute]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key === 'Enter' &&
        source.trim().length > 0 &&
        !running &&
        !document.querySelector('.dialog-backdrop')
      ) {
        event.preventDefault();
        handleRun();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [source, running, handleRun]);

  const handleDeny = () => {
    setPendingPermission(null);
  };

  const handleAllow = () => {
    if (!pendingPermission) return;
    const next = { ...permissions, [pendingPermission]: true };
    setPendingPermission(null);
    void execute(next);
  };

  const steps = result?.steps ?? [];
  const totalSteps = steps.length;
  const safeIndex =
    totalSteps > 0 ? Math.min(Math.max(stepIndex, 0), totalSteps - 1) : 0;
  const activeStep = totalSteps > 0 ? steps[safeIndex] ?? null : null;
  const displayedOutput = result
    ? activeStep
      ? result.output.slice(0, activeStep.outputCount)
      : result.output
    : [];
  const variables = activeStep ? activeStep.variables : result?.variables ?? {};
  const variableEntries = Object.entries(variables);
  const hasResult = result !== null;
  const typeCheckBox =
    language.typing === 'dynamic' ? (
      <p className="typecheck-box typecheck-box--dynamic">{t('typeCheckDynamic')}</p>
    ) : typeChecking ? (
      <p className="typecheck-box" role="status">
        {t('typeChecking')}
      </p>
    ) : typeResult ? (
      typeResult.ok ? (
        <div className="typecheck-box typecheck-box--ok" role="status">
          <p className="typecheck-box__title">
            <CheckIcon size={16} /> {t('typeCheckSuccess')} · {t('typingLabel')}:{' '}
            {t(`typing_${typeResult.mode}` as MessageKey)}
          </p>
          {advanced && Object.keys(typeResult.inferred).length > 0 && (
            <div className="inferred-chips" aria-label={t('inferredTypesTitle')}>
              {Object.entries(typeResult.inferred).map(([name, ty]) => (
                <code className="type-chip" key={name}>
                  {name}: {ty}
                </code>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="typecheck-box typecheck-box--error">
          <p className="typecheck-box__title">
            {t(
              typeResult.diagnostics.length === 1
                ? 'typeIssuesOne'
                : 'typeIssuesMany',
              { count: formatNumber(typeResult.diagnostics.length) },
            )}
          </p>
          <ul className="parser-issue-list">
            {typeResult.diagnostics.map((diagnostic, index) => (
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
          <p className="typecheck-box__note">{t('typeRunBlocked')}</p>
        </div>
      )
    ) : null;

  return (
    <section id="try-it" className="card playground-card" aria-labelledby="playground-title">
      <div className="card-heading playground-heading">
        <div>
          <h2 id="playground-title">{t('playgroundTitle')}</h2>
          <p>{t('playgroundIntro')}</p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleRun}
          disabled={!source.trim() || running || typeChecking}
          title={t('tip_run')}
        >
          <span aria-hidden="true">▶</span>
          {running ? t('running') : t('runButton')}
        </button>
      </div>

      {!source.trim() ? (
        <div className="playground-empty-state">
          <h3>{t('emptyTryTitle')}</h3>
          <p className="playground-empty">{t('emptyTryBody')}</p>
          {onInsertSample && (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={onInsertSample}
            >
              {t('emptyTryAction')}
            </button>
          )}
        </div>
      ) : (
        <>
          {typeCheckBox}
          {!hasResult ? (
            <p className="playground-empty">{t('playgroundReadyHint')}</p>
          ) : (
            <div className="playground-results">
          {pendingPermission && (
            <div className="permission-card" role="alert">
              <span className="permission-card__icon" aria-hidden="true">
                <AlertIcon size={20} />
              </span>
              <div className="permission-card__body">
                <h3>
                  {t('permissionTitle', {
                    action: t(`permission_${pendingPermission}` as MessageKey),
                  })}
                </h3>
                <p>{t('permissionBody')}</p>
              </div>
              <div className="permission-card__actions">
                <button type="button" className="btn btn-secondary btn-small" onClick={handleDeny}>
                  {t('permissionDeny')}
                </button>
                <button type="button" className="btn btn-primary btn-small" onClick={handleAllow}>
                  {t('permissionAllow')}
                </button>
              </div>
            </div>
          )}

          {result.diagnostics.length > 0 && (
            <div className="parser-feedback" aria-label={t('playgroundDiagnosticsAria')}>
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
                    <p className="diagnostic__message">{diagnostic.message[lang]}</p>
                    {diagnostic.hint && (
                      <p className="parser-issue__hint">
                        <strong>{t('parserHintPrefix')}</strong> {diagnostic.hint[lang]}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {result.ok && (
            <div className="parser-success" role="status">
              <span className="parser-success__icon" aria-hidden="true">
                <CheckIcon size={18} />
              </span>
              <div>
                <p className="parser-success__title">{t('parserSuccess')}</p>
              </div>
            </div>
          )}

          <div className="playground-grid">
            <div className="playground-section">
              <h3>{t('outputTitle')}</h3>
              <pre
                className={`playground-output ${displayedOutput.length === 0 ? 'is-empty' : ''}`}
                aria-label={t('playgroundOutputAria')}
                aria-live="polite"
              >
                {displayedOutput.length > 0
                  ? displayedOutput.join('\n')
                  : t('outputEmpty')}
              </pre>
            </div>

            <div className="playground-section">
              <h3>{t('variablesTitle')}</h3>
              {variableEntries.length === 0 ? (
                <p className="playground-empty playground-empty--small">
                  {t('variablesEmpty')}
                </p>
              ) : (
                <dl className="variables-grid">
                  {variableEntries.map(([name, value]) => (
                    <div className="variable-row" key={name}>
                      <dt>
                        <code>{name}</code>
                      </dt>
                      <dd>
                        <code dir="auto">{value}</code>
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
            </div>
          </div>

          {totalSteps > 0 && activeStep && (
            <div className="playground-section trace-section">
              <div className="trace-heading">
                <h3>{t('stepsTitle')}</h3>
                <span className="trace-status" role="status" aria-live="polite">
                  {t('stepStatus', {
                    current: formatNumber(safeIndex + 1),
                    total: formatNumber(totalSteps),
                  })}
                </span>
              </div>
              <p className="trace-step-detail">
                <strong>{t(stepLabelKey(activeStep.kind))}</strong> ·{' '}
                {t('stepLineLabel', {
                  line: formatNumber(activeStep.line),
                  column: formatNumber(activeStep.column),
                })}
              </p>
              <div className="trace-controls">
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setStepIndex(Math.max(0, safeIndex - 1))}
                  disabled={safeIndex <= 0}
                >
                  {t('stepPrevious')}
                </button>
                <input
                  type="range"
                  className="trace-slider"
                  min={0}
                  max={totalSteps - 1}
                  step={1}
                  value={safeIndex}
                  onChange={(event) => setStepIndex(Number(event.target.value))}
                  aria-label={t('stepSliderLabel')}
                  aria-valuetext={t('stepStatus', {
                    current: formatNumber(safeIndex + 1),
                    total: formatNumber(totalSteps),
                  })}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() =>
                    setStepIndex(Math.min(totalSteps - 1, safeIndex + 1))
                  }
                  disabled={safeIndex >= totalSteps - 1}
                >
                  {t('stepNext')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setStepIndex(totalSteps - 1)}
                  disabled={safeIndex >= totalSteps - 1}
                >
                  {t('stepLatest')}
                </button>
              </div>
            </div>
          )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
