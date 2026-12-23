import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  LanguageDefinition,
  ProjectBridge,
  ProjectFile,
  RunResult,
} from '../bridge/types';
import {
  GUIDED_OFFERED_IDS,
  buildGuidedLanguage,
  buildGuidedProject,
  findGuidedBase,
  type GuidedWordChoices,
} from '../guided';
import { useI18n } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/translations';
import { buildSampleSource } from './SamplePreview';
import { CheckIcon } from './Icons';
import { HumanErrorCard } from './HumanErrorCard';

const STEP_COUNT = 5;
export const GUIDE_DRAFT_KEY = 'syntaxia.studio.v3.guide';

interface GuideDraft {
  step: number;
  name: string;
  baseId: string;
  words: GuidedWordChoices;
}

function readDraft(): GuideDraft | null {
  try {
    const raw = window.localStorage.getItem(GUIDE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuideDraft>;
    if (
      typeof parsed.step !== 'number' ||
      typeof parsed.name !== 'string' ||
      typeof parsed.baseId !== 'string' ||
      !parsed.words ||
      typeof parsed.words.print !== 'string' ||
      typeof parsed.words.if !== 'string' ||
      typeof parsed.words.while !== 'string'
    ) {
      return null;
    }
    return {
      step: Math.min(STEP_COUNT - 1, Math.max(0, Math.floor(parsed.step))),
      name: parsed.name,
      baseId: parsed.baseId,
      words: {
        print: parsed.words.print,
        if: parsed.words.if,
        while: parsed.words.while,
      },
    };
  } catch {
    return null;
  }
}

function clearDraft(): void {
  try {
    window.localStorage.removeItem(GUIDE_DRAFT_KEY);
  } catch {
    // Clearing optional resume state is best effort.
  }
}

function initialWords(base: LanguageDefinition): GuidedWordChoices {
  const value = (role: 'print' | 'if' | 'while'): string =>
    base.keywords[role]?.[base.keywordLanguage] ?? role;
  return { print: value('print'), if: value('if'), while: value('while') };
}

interface GuidedWizardProps {
  templates: LanguageDefinition[];
  bridge: ProjectBridge;
  onCancel: () => void;
  onComplete: (project: ProjectFile) => void;
}

export function GuidedWizard({ templates, bridge, onCancel, onComplete }: GuidedWizardProps) {
  const { t, lang, formatNumber } = useI18n();
  const [draft] = useState<GuideDraft | null>(() => readDraft());
  const offered = useMemo(
    () =>
      GUIDED_OFFERED_IDS.map((id) => findGuidedBase(templates, id)).filter(
        (item): item is LanguageDefinition => Boolean(item),
      ),
    [templates],
  );
  const initialBaseId = offered.some((item) => item.id === draft?.baseId)
    ? (draft?.baseId ?? offered[0]?.id ?? 'calc')
    : (offered[0]?.id ?? 'calc');
  const [baseId, setBaseId] = useState<string>(initialBaseId);
  const base = offered.find((item) => item.id === baseId) ?? offered[0];
  const [step, setStep] = useState(draft?.step ?? 0);
  const [name, setName] = useState(draft?.name ?? '');
  const [words, setWords] = useState<GuidedWordChoices>(() =>
    draft?.words ??
    (base ? initialWords(base) : { print: 'print', if: 'if', while: 'while' }),
  );
  const [showResumed, setShowResumed] = useState(
    Boolean(draft && draft.step > 0),
  );
  const doneRef = useRef(false);
  const prevBaseRef = useRef(baseId);
  const stepBodyRef = useRef<HTMLDivElement | null>(null);
  const [running, setRunning] = useState(false);
  const [testResult, setTestResult] = useState<RunResult | null>(null);
  const [testError, setTestError] = useState(false);
  const requestRef = useRef(0);

  useEffect(() => {
    if (!base) return;
    if (prevBaseRef.current === baseId) {
      prevBaseRef.current = 'initialized';
      return;
    }
    prevBaseRef.current = baseId;
    setWords(initialWords(base));
    setTestResult(null);
    setTestError(false);
  }, [base, baseId]);

  useEffect(() => {
    if (doneRef.current) return;
    try {
      window.localStorage.setItem(
        GUIDE_DRAFT_KEY,
        JSON.stringify({ step, name, baseId, words }),
      );
    } catch {
      // Resuming is optional when storage is unavailable.
    }
  }, [step, name, baseId, words]);

  useEffect(() => {
    const root = stepBodyRef.current;
    if (!root) return;
    const target =
      root.querySelector<HTMLElement>(
        'input, button[aria-pressed="true"], .guided-run-btn, .guided-done',
      ) ?? root.querySelector<HTMLElement>('button, input');
    target?.focus({ preventScroll: true });
  }, [step]);

  const language = useMemo(
    () =>
      base
        ? buildGuidedLanguage(base, { name, baseId, words })
        : null,
    [base, baseId, name, words],
  );
  const sampleSource = useMemo(
    () => (language ? buildSampleSource(language, lang) : ''),
    [language, lang],
  );

  const runTest = useCallback(async () => {
    if (!language || !sampleSource.trim()) return;
    const id = ++requestRef.current;
    setRunning(true);
    setTestError(false);
    try {
      const next = await bridge.runProgram(language, sampleSource, { maxSteps: 5000 });
      if (id !== requestRef.current) return;
      setTestResult(next);
    } catch {
      if (id !== requestRef.current) return;
      setTestResult(null);
      setTestError(true);
    } finally {
      if (id === requestRef.current) setRunning(false);
    }
  }, [bridge, language, sampleSource]);

  useEffect(() => {
    if (step !== 3) return;
    setTestResult(null);
    void runTest();
    // Only auto-run when entering the test step; the button re-runs it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (!base || !language) {
    return (
      <section className="card guided-wizard" aria-labelledby="guided-title">
        <h2 id="guided-title">{t('guidedTitle')}</h2>
        <p className="playground-empty">{t('templatesError')}</p>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          {t('guidedClose')}
        </button>
      </section>
    );
  }

  const isLast = step === STEP_COUNT - 1;

  return (
    <section className="card guided-wizard" aria-labelledby="guided-title">
      <div className="guided-wizard__top">
        <div>
          <p className="eyebrow">
            {t('guidedStepOf', {
              current: formatNumber(step + 1),
              total: formatNumber(STEP_COUNT),
            })}
          </p>
          <h2 id="guided-title">{t('guidedTitle')}</h2>
          <p className="guided-wizard__intro">{t('guidedIntro')}</p>
        </div>
        <div className="guided-wizard__exit">
          <button type="button" className="btn btn-secondary btn-small" onClick={onCancel}>
            {t('guidedClose')}
          </button>
        </div>
      </div>

      <div className="guided-wizard__dots" aria-hidden="true">
        {Array.from({ length: STEP_COUNT }, (_, index) => (
          <span
            key={index}
            className={`guided-wizard__dot ${index === step ? 'is-active' : ''} ${
              index < step ? 'is-done' : ''
            }`}
          />
        ))}
      </div>

      {showResumed && (
        <p className="guided-resumed" role="status">
          {t('guidedResumed')}
          <button
            type="button"
            className="btn btn-inline"
            onClick={() => setShowResumed(false)}
          >
            {t('shareErrorDismiss')}
          </button>
        </p>
      )}

      <div className="guided-wizard__body">
        <div className="guided-wizard__main" ref={stepBodyRef}>
          {step === 0 && (
            <div className="guided-step is-current">
              <h3>{t('guidedNameTitle')}</h3>
              <p className="field-hint">{t('guidedNameHint')}</p>
              <div className="field">
                <label htmlFor="guided-name" className="field-label">
                  {t('nameLabel')}
                </label>
                <input
                  id="guided-name"
                  className="text-input"
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t('namePlaceholder')}
                  autoComplete="off"
                  dir="auto"
                />
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="guided-step is-current">
              <h3>{t('guidedPurposeTitle')}</h3>
              <p className="field-hint">{t('guidedPurposeHint')}</p>
              <div className="guided-purpose-grid" role="group" aria-label={t('guidedPurposeTitle')}>
                {offered.map((item) => {
                  const isChosen = item.id === baseId;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={`guided-purpose-card ${isChosen ? 'is-selected' : ''}`}
                      aria-pressed={isChosen}
                      onClick={() => setBaseId(item.id)}
                    >
                      <span className="guided-purpose-card__title">
                        {t(`guidedPurpose_${item.id}` as MessageKey)}
                      </span>
                      <span className="guided-purpose-card__name">{item.name}</span>
                      <span className="guided-purpose-card__desc">{item.description[lang]}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="guided-step is-current">
              <h3>{t('guidedWordsTitle')}</h3>
              <p className="field-hint">{t('guidedWordsHint')}</p>
              <div className="guided-word-grid">
                {(
                  [
                    ['print', 'guidedWordPrint'],
                    ['if', 'guidedWordIf'],
                    ['while', 'guidedWordWhile'],
                  ] as const
                ).map(([key, labelKey]) => (
                  <div className="field" key={key}>
                    <label htmlFor={`guided-word-${key}`} className="field-label">
                      {t(labelKey)}
                    </label>
                    <input
                      id={`guided-word-${key}`}
                      className="text-input"
                      type="text"
                      value={words[key]}
                      onChange={(event) =>
                        setWords((current) => ({ ...current, [key]: event.target.value }))
                      }
                      autoComplete="off"
                      spellCheck={false}
                      dir={base.keywordLanguage === 'fa' ? 'rtl' : 'ltr'}
                      lang={base.keywordLanguage === 'fa' ? 'fa' : 'en'}
                    />
                  </div>
                ))}
              </div>
              <p className="field-hint">{t('guidedWordNote')}</p>
            </div>
          )}

          {step === 3 && (
            <div className="guided-step is-current">
              <h3>{t('guidedTestTitle')}</h3>
              <p className="field-hint">{t('guidedTestHint')}</p>
              <pre className="docs-code" dir="ltr" tabIndex={0}>
                <code>{sampleSource}</code>
              </pre>
              <div className="docs-actions">
                <button
                  type="button"
                  className="btn btn-primary guided-run-btn"
                  onClick={() => void runTest()}
                  disabled={running}
                >
                  {running ? t('guidedRunningTest') : t('guidedRunTest')}
                </button>
              </div>
              {running && <p role="status">{t('guidedRunningTest')}</p>}
              {!running && testError && (
                <p className="parser-feedback" role="alert">
                  {t('guidedTestError')}
                </p>
              )}
              {!running && testResult && (
                <div
                  className={`guided-test-output ${testResult.ok ? '' : 'is-error'}`}
                  role="status"
                  aria-live="polite"
                >
                  <h4>{t('guidedTestOutput')}</h4>
                  {testResult.ok ? (
                    <pre className="docs-code" dir="ltr">
                      <code>
                        {testResult.output.length > 0
                          ? testResult.output.join('\n')
                          : t('guidedTestEmptyOutput')}
                      </code>
                    </pre>
                  ) : (
                    <div className="friendly-issue-list">
                      {testResult.diagnostics.map((diagnostic, index) => (
                        <HumanErrorCard
                          key={`${diagnostic.code}-${index}`}
                          diagnostic={diagnostic}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
              {!running && !testResult && !testError && (
                <p className="field-hint">{t('guidedTestReady')}</p>
              )}
            </div>
          )}

          {step === 4 && (
            <div className="guided-step guided-done">
              <span className="parser-success__icon" aria-hidden="true">
                <CheckIcon size={22} />
              </span>
              <h3>{t('guidedDoneTitle')}</h3>
              <p>{t('guidedDoneBody')}</p>
              <dl className="guided-summary">
                <div>
                  <dt>{t('guidedPreviewName')}</dt>
                  <dd dir="auto">{language.name}</dd>
                </div>
                <div>
                  <dt>{t('guidedPreviewWords')}</dt>
                  <dd dir="auto">
                    {t('guidedWordsSummary', {
                      print: language.keywords.print?.[language.keywordLanguage] ?? '',
                      if: language.keywords.if?.[language.keywordLanguage] ?? '',
                      loop: language.keywords.while?.[language.keywordLanguage] ?? '',
                    })}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>

        <aside className="guided-wizard__preview" aria-labelledby="guided-preview-title">
          <h3 id="guided-preview-title">{t('guidedPreviewTitle')}</h3>
          <p className="guided-preview-name">
            <strong>{t('guidedPreviewName')}:</strong> <span dir="auto">{language.name}</span>
          </p>
          <p className="field-hint" dir="auto">
            {t('guidedWordsSummary', {
              print: language.keywords.print?.[language.keywordLanguage] ?? '',
              if: language.keywords.if?.[language.keywordLanguage] ?? '',
              loop: language.keywords.while?.[language.keywordLanguage] ?? '',
            })}
          </p>
          <pre className="docs-code" dir="ltr" tabIndex={0} aria-label={t('guidedPreviewTitle')}>
            <code>{sampleSource}</code>
          </pre>
        </aside>
      </div>

      <div className="guided-wizard__actions">
        {step > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setShowResumed(false);
              setStep((current) => Math.max(0, current - 1));
            }}
          >
            {t('guidedBack')}
          </button>
        )}
        {!isLast && (
          <button
            type="button"
            className="btn btn-inline"
            onClick={() => {
              setShowResumed(false);
              setStep(STEP_COUNT - 1);
            }}
          >
            {t('guidedSkip')}
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary btn-big"
          onClick={() => {
            setShowResumed(false);
            if (isLast) {
              doneRef.current = true;
              clearDraft();
              onComplete(buildGuidedProject(base, { name, baseId, words }, lang));
            } else {
              setStep((current) => Math.min(STEP_COUNT - 1, current + 1));
            }
          }}
        >
          {isLast ? t('guidedFinish') : t('guidedNext')}
        </button>
      </div>

    </section>
  );
}
