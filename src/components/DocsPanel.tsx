import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  LanguageDefinition,
  LocalizedText,
  ProjectBridge,
  RunResult,
} from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { HelpTip } from './HelpTip';
import type { MessageKey } from '../i18n/translations';
import {
  buildCookbookExamples,
  buildTutorialSteps,
} from '../docs';
import { PACKS } from '../packs';
import { STDLIB_DOCS } from '../stdlibDocs';
import { CheckIcon } from './Icons';
import { HumanErrorCard } from './HumanErrorCard';

interface DocsPanelProps {
  bridge: ProjectBridge;
  language: LanguageDefinition;
}

type DocsTab = 'guide' | 'reference' | 'cookbook';

function ExampleOutput({
  result,
  labels,
}: {
  result: RunResult;
  lang: 'en' | 'fa';
  labels: { output: string; empty: string };
}) {
  if (!result.ok) {
    return (
      <div className="docs-output docs-output--error">
        {result.diagnostics.map((diagnostic, index) => (
          <HumanErrorCard
            key={`${diagnostic.code}-${index}`}
            diagnostic={diagnostic}
          />
        ))}
      </div>
    );
  }
  return (
    <div className="docs-output" role="status" aria-live="polite">
      <span className="docs-output__label">{labels.output}</span>
      <pre dir="ltr">
        {result.output.length > 0 ? result.output.join('\n') : labels.empty}
      </pre>
    </div>
  );
}

export function DocsPanel({ bridge, language }: DocsPanelProps) {
  const { t, lang, formatNumber } = useI18n();
  const [tab, setTab] = useState<DocsTab>('guide');
  const [stepIndex, setStepIndex] = useState(0);
  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, RunResult>>({});
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<
    Awaited<ReturnType<ProjectBridge['exportDocs']>> | null
  >(null);

  const steps = useMemo(() => buildTutorialSteps(language), [language]);
  const examples = useMemo(() => buildCookbookExamples(language), [language]);

  useEffect(() => {
    setStepIndex(0);
    setResults({});
    setExportResult(null);
    setExporting(false);
    setRunningKey(null);
  }, [language]);

  const run = useCallback(
    async (key: string, source: string) => {
      setRunningKey(key);
      try {
        const result = await bridge.runProgram(language, source);
        setResults((current) => ({ ...current, [key]: result }));
      } finally {
        setRunningKey(null);
      }
    },
    [bridge, language],
  );

  const handleExport = useCallback(async () => {
    setExporting(true);
    try {
      setExportResult(await bridge.exportDocs(language));
    } finally {
      setExporting(false);
    }
  }, [bridge, language]);

  const currentStep = steps[Math.min(stepIndex, Math.max(0, steps.length - 1))];
  const outputLabels = { output: t('docsOutputLabel'), empty: t('docsNoOutput') };
  const tabLabel = (value: DocsTab): string =>
    value === 'guide'
      ? t('docsTabGuide')
      : value === 'reference'
        ? t('docsTabReference')
        : t('docsTabCookbook');

  const roleLabel = (role: string): string =>
    role === 'let' ||
    role === 'print' ||
    role === 'if' ||
    role === 'else' ||
    role === 'while' ||
    role === 'function' ||
    role === 'return' ||
    role === 'true' ||
    role === 'false'
      ? t(`role_${role}` as MessageKey)
      : role;

  const titleOf = (text: LocalizedText) => text[lang];

  const enabledPacks = PACKS.filter(
    (pack) => pack.status === 'stable' && language.packs?.[pack.id],
  );

  const operatorEntries: Array<[boolean, LocalizedText]> = [
    [language.operators.arithmetic, { en: 'Arithmetic', fa: 'حسابی' }],
    [language.operators.comparison, { en: 'Comparison', fa: 'مقایسه' }],
    [language.operators.logical, { en: 'Logical', fa: 'منطقی' }],
    [language.operators.assignment, { en: 'Assignment', fa: 'انتساب' }],
  ];
  const featureEntries: Array<[boolean, LocalizedText]> = [
    [language.features.functions, { en: 'Functions', fa: 'تابع‌ها' }],
    [language.features.lists, { en: 'Lists', fa: 'فهرست‌ها' }],
    [language.features.maps, { en: 'Maps', fa: 'نگاشت‌ها' }],
    [language.features.generics, { en: 'Generics', fa: 'جنریک‌ها' }],
    [language.features.nullSafety, { en: 'Null safety', fa: 'ایمنی تهی' }],
    [language.features.files, { en: 'Files', fa: 'فایل‌ها' }],
    [language.features.network, { en: 'Network', fa: 'شبکه' }],
    [language.features.async, { en: 'Async', fa: 'ناهمگام' }],
    [language.features.classes, { en: 'Classes', fa: 'کلاس‌ها' }],
  ];

  const sortedRoles = Object.keys(language.keywords).sort();
  const isBrowser = bridge.mode === 'browser';

  return (
    <section data-quest-target="docs" className="card docs-card" aria-labelledby="docs-title">
      <div className="card-heading docs-heading">
        <div>
          <h2 id="docs-title">{t('docsTitle')}</h2>
          <p>{t('docsIntro')}</p>
          <HelpTip helpId="panel_docs" />
        </div>
        {!isBrowser && (
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={() => void handleExport()}
            disabled={exporting}
          >
            {exporting ? t('docsExporting') : t('docsExportButton')}
          </button>
        )}
      </div>

      {isBrowser && <p className="field-hint docs-export-note">{t('docsExportNote')}</p>}

      {exportResult && exportResult.diagnostics.length > 0 && (
        <div className="parser-feedback">
          <div className="parser-issue-list friendly-issue-list">
            {exportResult.diagnostics.map((diagnostic, index) => (
              <HumanErrorCard
                key={`${diagnostic.code}-${index}`}
                diagnostic={diagnostic}
              />
            ))}
          </div>
        </div>
      )}

      {exportResult?.ok && (
        <div className="native-success" role="status">
          <span className="parser-success__icon" aria-hidden="true">
            <CheckIcon size={18} />
          </span>
          <div>
            <p className="parser-success__title">{t('docsExportSuccess')}</p>
            {exportResult.folderPath && (
              <p className="native-path">
                <strong>{t('docsExportFolder')}:</strong>{' '}
                <code dir="ltr">{exportResult.folderPath}</code>
              </p>
            )}
            <p className="parser-success__meta">
              {t('docsExportCounts', {
                files: formatNumber(exportResult.files.length),
                examples: formatNumber(exportResult.exampleCount),
              })}{' '}
              · {t('nativeCompileTime', { ms: formatNumber(exportResult.elapsedMs) })}
            </p>
          </div>
        </div>
      )}

      <div className="docs-tabs" role="tablist" aria-label={t('docsTitle')}>
        {(['guide', 'reference', 'cookbook'] as DocsTab[]).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            id={`docs-tab-${value}`}
            aria-selected={tab === value}
            aria-controls={`docs-panel-${value}`}
            className={`docs-tab ${tab === value ? 'is-active' : ''}`}
            onClick={() => setTab(value)}
          >
            {tabLabel(value)}
          </button>
        ))}
      </div>

      {tab === 'guide' && (
        <div
          role="tabpanel"
          id="docs-panel-guide"
          aria-labelledby="docs-tab-guide"
          className="docs-panel"
        >
          {currentStep ? (
            <>
              <div className="tutorial-progress">
                <p className="docs-step-meta">
                  {t('docsStepOf', {
                    current: formatNumber(stepIndex + 1),
                    total: formatNumber(steps.length),
                  })}
                </p>
                <div className="tutorial-dots" role="group" aria-label={t('docsTabGuide')}>
                  {steps.map((step, index) => (
                    <button
                      key={step.id}
                      type="button"
                      className={`tutorial-dot ${index === stepIndex ? 'is-active' : ''}`}
                      aria-label={t('docsStepOf', {
                        current: formatNumber(index + 1),
                        total: formatNumber(steps.length),
                      })}
                      aria-current={index === stepIndex ? 'step' : undefined}
                      onClick={() => setStepIndex(index)}
                    />
                  ))}
                </div>
              </div>
              <div key={currentStep.id} className="tutorial-step">
                <h3>{titleOf(currentStep.title)}</h3>
                <p>{titleOf(currentStep.narration)}</p>
                <pre className="docs-code" dir="ltr" tabIndex={0}>
                  <code>{currentStep.source}</code>
                </pre>
                <div className="docs-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => void run(`step-${currentStep.id}`, currentStep.source)}
                    disabled={runningKey !== null}
                  >
                    {runningKey === `step-${currentStep.id}`
                      ? t('docsRunning')
                      : t('docsRunStep')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => setStepIndex((index) => Math.max(0, index - 1))}
                    disabled={stepIndex === 0}
                  >
                    {t('docsPrev')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() =>
                      setStepIndex((index) => Math.min(steps.length - 1, index + 1))
                    }
                    disabled={stepIndex >= steps.length - 1}
                  >
                    {t('docsNext')}
                  </button>
                </div>
                {results[`step-${currentStep.id}`] && (
                  <ExampleOutput
                    result={results[`step-${currentStep.id}`]}
                    lang={lang}
                    labels={outputLabels}
                  />
                )}
              </div>
            </>
          ) : (
            <p className="playground-empty">{t('docsNoOutput')}</p>
          )}
        </div>
      )}

      {tab === 'reference' && (
        <div
          role="tabpanel"
          id="docs-panel-reference"
          aria-labelledby="docs-tab-reference"
          className="docs-panel"
        >
          <h3>{t('docsFactsTitle')}</h3>
          <dl className="docs-facts">
            <div>
              <dt>{t('docsSyntaxStyle')}</dt>
              <dd>
                {language.syntaxStyle === 'braces'
                  ? t('docsBracesStyle')
                  : t('docsIndentStyle')}
              </dd>
            </div>
            <div>
              <dt>{t('docsTypingMode')}</dt>
              <dd>{language.typing}</dd>
            </div>
            <div>
              <dt>{t('docsKeywordLanguage')}</dt>
              <dd>
                {language.keywordLanguage === 'fa' ? t('docsPersian') : t('docsEnglish')}
              </dd>
            </div>
            <div>
              <dt>{t('docsOperators')}</dt>
              <dd>
                {operatorEntries
                  .filter(([enabled]) => enabled)
                  .map(([, label]) => titleOf(label))
                  .join(lang === 'fa' ? '، ' : ', ')}
              </dd>
            </div>
            <div>
              <dt>{t('docsFeatures')}</dt>
              <dd>
                {featureEntries
                  .filter(([enabled]) => enabled)
                  .map(([, label]) => titleOf(label))
                  .join(lang === 'fa' ? '، ' : ', ')}
              </dd>
            </div>
          </dl>

          <h3>{t('docsKeywordsTitle')}</h3>
          <div className="docs-table-wrap">
            <table className="docs-keyword-table">
              <thead>
                <tr>
                  <th scope="col">{t('docsRole')}</th>
                  <th scope="col">{t('docsEnglishWord')}</th>
                  <th scope="col">{t('docsPersianWord')}</th>
                </tr>
              </thead>
              <tbody>
                {sortedRoles.map((role) => {
                  const word = language.keywords[role];
                  if (!word) return null;
                  return (
                    <tr key={role}>
                      <th scope="row">{roleLabel(role)}</th>
                      <td>
                        <code
                          dir="ltr"
                          className={
                            language.keywordLanguage === 'en' ? 'is-active-word' : ''
                          }
                        >
                          {word.en}
                        </code>
                      </td>
                      <td>
                        <code
                          dir="rtl"
                          className={
                            language.keywordLanguage === 'fa' ? 'is-active-word' : ''
                          }
                        >
                          {word.fa}
                        </code>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <h3>{t('docsPacksTitle')}</h3>
          <ul className="docs-pack-list">
            {enabledPacks.map((pack) => (
              <li key={pack.id}>
                <strong>{titleOf(pack.name)}</strong>
                {pack.functions.length > 0 && (
                  <span className="docs-pack-fns">
                    {pack.functions.map((fn) => (
                      <code key={fn} dir="ltr">
                        {fn}
                      </code>
                    ))}
                  </span>
                )}
              </li>
            ))}
          </ul>

          <h3>{t('docsFunctionsTitle')}</h3>
          <div className="docs-function-list">
            {enabledPacks.flatMap((pack) =>
              pack.functions.map((fn) => {
                const help = STDLIB_DOCS[fn];
                if (!help) return [];
                return [
                  <details className="docs-function" key={`${pack.id}-${fn}`}>
                    <summary>
                      <code dir="ltr">{fn}</code>
                      <span>{titleOf(help.summary)}</span>
                    </summary>
                    <pre className="docs-code" dir="ltr" tabIndex={0}>
                      <code>{help.example}</code>
                    </pre>
                  </details>,
                ];
              }),
            )}
          </div>
        </div>
      )}

      {tab === 'cookbook' && (
        <div
          role="tabpanel"
          id="docs-panel-cookbook"
          aria-labelledby="docs-tab-cookbook"
          className="docs-panel docs-cookbook"
        >
          {examples.map((example) => {
            const key = `example-${example.id}`;
            return (
              <article key={example.id} className="docs-example">
                <h3>{titleOf(example.title)}</h3>
                <p>{titleOf(example.description)}</p>
                <pre className="docs-code" dir="ltr" tabIndex={0}>
                  <code>{example.source}</code>
                </pre>
                <div className="docs-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => void run(key, example.source)}
                    disabled={runningKey !== null}
                  >
                    {runningKey === key ? t('docsRunning') : t('docsRunExample')}
                  </button>
                </div>
                {results[key] && (
                  <ExampleOutput result={results[key]} lang={lang} labels={outputLabels} />
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
