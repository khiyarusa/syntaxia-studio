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
import { HumanErrorCard } from './HumanErrorCard';
import { EmptyState } from './EmptyState';
import { HelpTip } from './HelpTip';

interface PlaygroundPanelProps {
  bridge: ProjectBridge;
  language: LanguageDefinition;
  source: string;
  advanced?: boolean;
  onInsertSample?: () => void;
  onSourceChange?: (value: string) => void;
}

type PermissionKey = keyof RunPermissions;

const PERMISSION_KEYS: PermissionKey[] = ['fileRead', 'fileWrite', 'network'];
const LIVE_RUN_KEY = 'syntaxia.studio.v4.liveRun';

function readLiveRun(): boolean {
  try {
    return window.localStorage.getItem(LIVE_RUN_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveLiveRun(enabled: boolean): void {
  try {
    window.localStorage.setItem(LIVE_RUN_KEY, String(enabled));
  } catch {
    // The live switch still applies for this session.
  }
}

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
  onSourceChange,
}: PlaygroundPanelProps) {
  const { t, formatNumber } = useI18n();
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [permissions, setPermissions] = useState<RunPermissions>({});
  const [pendingPermission, setPendingPermission] = useState<PermissionKey | null>(null);
  const [typeResult, setTypeResult] = useState<TypeCheckResult | null>(null);
  const [typeChecking, setTypeChecking] = useState(false);
  const [liveRun, setLiveRun] = useState<boolean>(() => readLiveRun());
  const [breakpoints, setBreakpoints] = useState<Set<number>>(new Set());
  const [watchQuery, setWatchQuery] = useState('');
  const lastLiveRef = useRef('');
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
        const firstBreak = next.steps.findIndex((step) => breakpoints.has(step.line));
        setStepIndex(firstBreak >= 0 ? firstBreak : Math.max(0, next.steps.length - 1));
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
    [bridge, language, source, breakpoints],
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
    saveLiveRun(liveRun);
    if (!liveRun) {
      lastLiveRef.current = '';
      return;
    }
    const liveKey = `${language.id}:${language.irVersion}:${language.keywordLanguage}:${source}`;
    if (!source.trim() || lastLiveRef.current === liveKey) return;
    const timer = window.setTimeout(() => {
      lastLiveRef.current = liveKey;
      handleRun();
    }, 600);
    return () => window.clearTimeout(timer);
  }, [liveRun, source, language, handleRun]);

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
  const previousVariables =
    totalSteps > 0 && safeIndex > 0
      ? steps[safeIndex - 1]?.variables ?? {}
      : null;
  const watchNeedle = watchQuery.trim().toLowerCase();
  const variableEntries = Object.entries(variables).filter(
    ([name]) => !watchNeedle || name.toLowerCase().includes(watchNeedle),
  );
  const activeCallStack = activeStep?.callStack ?? [];
  const sourceLines = source
    .split('\n')
    .map((text, index) => ({ line: index + 1, text: text.replace(/\r$/, '') }))
    .filter((item) => item.text.trim().length > 0)
    .slice(0, 40);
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
          <div className="parser-issue-list friendly-issue-list">
            {typeResult.diagnostics.map((diagnostic, index) => (
              <HumanErrorCard
                key={`${diagnostic.code}-${diagnostic.line}-${diagnostic.column}-${index}`}
                diagnostic={diagnostic}
                source={source}
                language={language}
                onApplySourceFix={onSourceChange}
              />
            ))}
          </div>
          <p className="typecheck-box__note">{t('typeRunBlocked')}</p>
        </div>
      )
    ) : null;

  return (
    <section id="try-it" data-quest-target="playground" className="card playground-card" aria-labelledby="playground-title">
      <div className="card-heading playground-heading">
        <div>
          <h2 id="playground-title">{t('playgroundTitle')}</h2>
          <p>{t('playgroundIntro')}</p>
          <HelpTip helpId="panel_playground" />
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleRun}
          disabled={!source.trim() || running || typeChecking}
          title={t('tip_run')}
          aria-keyshortcuts="Control+Enter Meta+Enter"
          aria-describedby="run-shortcut-hint"
        >
          <span aria-hidden="true">▶</span>
          {running ? t('running') : t('runButton')}
        </button>
      </div>

      <div className="playground-debug-bar">
        <label className="switch-row playground-live-toggle" htmlFor="playground-live-run">
          <span className="switch">
            <input
              id="playground-live-run"
              type="checkbox"
              checked={liveRun}
              onChange={(event) => setLiveRun(event.target.checked)}
            />
            <span className="switch__track" aria-hidden="true">
              <span className="switch__thumb" />
            </span>
          </span>
          <span className="switch-row__text">
            <span className="switch-row__label">{t('playgroundLiveLabel')}</span>
            <span className="field-hint">{t('playgroundLiveHint')}</span>
          </span>
        </label>
        {sourceLines.length > 0 && (
          <div className="debug-breakpoints" role="group" aria-label={t('debugBreakpointsLabel')}>
            <span className="field-label">{t('debugBreakpointsLabel')}</span>
            <div className="debug-breakpoint-list">
              {sourceLines.map((item) => {
                const active = breakpoints.has(item.line);
                return (
                  <button
                    type="button"
                    key={item.line}
                    className={`debug-breakpoint-chip ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    aria-label={t('debugBreakpointLine', { line: formatNumber(item.line) })}
                    onClick={() =>
                      setBreakpoints((current) => {
                        const next = new Set(current);
                        if (next.has(item.line)) next.delete(item.line);
                        else next.add(item.line);
                        return next;
                      })
                    }
                  >
                    {formatNumber(item.line)}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {!source.trim() ? (
        <div className="playground-empty-state">
          <EmptyState
            title={t('emptyTryTitle')}
            body={t('emptyTryBody')}
            actionLabel={onInsertSample ? t('emptyTryAction') : undefined}
            onAction={onInsertSample}
          />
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
                <AlertIcon size={22} />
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

          <p className="sr-only" role="status" aria-live="polite">
            {result.ok
              ? t('srRunDone', { count: formatNumber(displayedOutput.length) })
              : t('srRunErrors', { count: formatNumber(result.diagnostics.length) })}
          </p>
          <p className="sr-only" id="run-shortcut-hint">
            {t('shortcutRun')}: Ctrl+Enter
          </p>

          <div className="playground-grid">
            <div className="playground-section">
              <h3>{t('outputTitle')}</h3>
              <pre
                className={`playground-output ${displayedOutput.length === 0 ? 'is-empty' : ''}`}
                aria-label={t('playgroundOutputAria')}
                aria-live="polite"
                aria-atomic="true"
                role="status"
              >
                {displayedOutput.length > 0
                  ? displayedOutput.join('\n')
                  : t('outputEmpty')}
              </pre>
            </div>

            <div className="playground-section">
              <h3>{t('variablesTitle')}</h3>
              <div className="field debug-watch-field">
                <label htmlFor="playground-watch">{t('debugWatchLabel')}</label>
                <input
                  id="playground-watch"
                  type="search"
                  className="text-input text-input--search"
                  value={watchQuery}
                  onChange={(event) => setWatchQuery(event.target.value)}
                  placeholder={t('debugWatchPlaceholder')}
                  autoComplete="off"
                  dir="auto"
                />
              </div>
              {variableEntries.length === 0 ? (
                <p className="playground-empty playground-empty--small">
                  {t('variablesEmpty')}
                </p>
              ) : (
                <dl className="variables-grid" tabIndex={0} aria-label={t('variablesTitle')}>
                  {variableEntries.map(([name, value]) => {
                    const changed =
                      previousVariables !== null &&
                      previousVariables[name] !== undefined &&
                      previousVariables[name] !== value;
                    return (
                      <div
                        className={`variable-row ${changed ? 'is-changed' : ''}`}
                        key={name}
                      >
                        <dt>
                          <code>{name}</code>
                        </dt>
                        <dd>
                          <code dir="auto">{value}</code>
                          {changed && (
                            <span className="variable-changed-tag">
                              {t('debugValueChanged', {
                                before: previousVariables?.[name] ?? '',
                              })}
                            </span>
                          )}
                        </dd>
                      </div>
                    );
                  })}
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
              <p className="debug-call-stack" role="status">
                {activeCallStack.length === 0
                  ? t('debugAtTop')
                  : t('debugCallStack', {
                      chain: [...activeCallStack].reverse().join(' ← '),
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
                  onClick={() => {
                    const currentDepth = activeCallStack.length;
                    let next = safeIndex + 1;
                    while (
                      next < totalSteps &&
                      (steps[next]?.callStack?.length ?? 0) > currentDepth
                    ) {
                      next += 1;
                    }
                    setStepIndex(Math.min(totalSteps - 1, next));
                  }}
                  disabled={safeIndex >= totalSteps - 1}
                >
                  {t('debugStepOver')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => {
                    const currentDepth = activeCallStack.length;
                    let next = safeIndex + 1;
                    while (
                      next < totalSteps &&
                      (steps[next]?.callStack?.length ?? 0) >= currentDepth &&
                      currentDepth > 0
                    ) {
                      next += 1;
                    }
                    setStepIndex(Math.min(totalSteps - 1, next));
                  }}
                  disabled={safeIndex >= totalSteps - 1}
                >
                  {t('debugStepOut')}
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
