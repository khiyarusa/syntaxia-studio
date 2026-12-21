import { useCallback, useMemo, useState, type FormEvent } from 'react';
import type {
  FixAction,
  LocalizedText,
  ProjectBridge,
  ProjectFile,
  RunResult,
} from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/translations';
import { validateLanguage } from '../validation';
import {
  answerCopilotQuestion,
  bindingSuggestions,
  detectIntent,
  exampleSuggestions,
  nextStepAdvice,
  problemArea,
  reviewDesign,
  suggestKeywords,
} from '../copilot';
import { Modal } from './Modal';
import { CloseIcon, InfoIcon } from './Icons';

interface CopilotDialogProps {
  bridge: ProjectBridge;
  project: ProjectFile;
  onClose: () => void;
  onApplyKeyword: (role: string, keywordLang: 'en' | 'fa', value: string) => void;
  onReplaceCode: (code: string) => void;
  onApplyFix: (fix: FixAction) => void;
}

type CopilotAction = 'keywords' | 'problems' | 'examples' | 'bindings' | 'review';

interface ProblemItem {
  code: string;
  message: LocalizedText;
  hint?: LocalizedText;
  example?: string;
  line?: number;
  column?: number;
  path?: string;
  fix?: FixAction;
  fixLabel?: LocalizedText;
}

interface ChatMessage {
  who: 'you' | 'copilot';
  text: string;
}

export function CopilotDialog({
  bridge,
  project,
  onClose,
  onApplyKeyword,
  onReplaceCode,
  onApplyFix,
}: CopilotDialogProps) {
  const { t, lang, formatNumber } = useI18n();
  const language = project.language;
  const source = project.workspace.playgroundCode;
  const [action, setAction] = useState<CopilotAction | null>(null);
  const [problems, setProblems] = useState<ProblemItem[] | null>(null);
  const [problemBusy, setProblemBusy] = useState(false);
  const [samples, setSamples] = useState<Record<string, RunResult>>({});
  const [runningSample, setRunningSample] = useState<string | null>(null);
  const [applied, setApplied] = useState(false);
  const [question, setQuestion] = useState('');
  const [chat, setChat] = useState<ChatMessage[]>([]);

  const keywordSuggestions = useMemo(() => suggestKeywords(language), [language]);
  const examples = useMemo(() => exampleSuggestions(language), [language]);
  const bindings = useMemo(() => bindingSuggestions(language), [language]);
  const findings = useMemo(() => reviewDesign(language), [language]);

  const markApplied = () => {
    setApplied(true);
    window.setTimeout(() => setApplied(false), 2400);
  };

  const loadProblems = useCallback(async () => {
    setProblemBusy(true);
    setAction('problems');
    try {
      const validation: ProblemItem[] = validateLanguage(language).map((diagnostic) => ({
        code: diagnostic.code,
        message: diagnostic.message,
        path: diagnostic.path,
        fix: diagnostic.fix?.action,
        fixLabel: diagnostic.fix?.label,
      }));
      const parsed = await bridge.parseProgram(language, source);
      const parseProblems: ProblemItem[] = parsed.diagnostics.map((diagnostic) => ({
        code: diagnostic.code,
        message: diagnostic.message,
        hint: diagnostic.hint,
        line: diagnostic.line,
        column: diagnostic.column,
      }));
      const typeProblems: ProblemItem[] = [];
      if (language.typing !== 'dynamic') {
        const checked = await bridge.checkTypes(language, source);
        for (const diagnostic of checked.diagnostics) {
          typeProblems.push({
            code: diagnostic.code,
            message: diagnostic.message,
            hint: diagnostic.hint,
            example: diagnostic.example,
            line: diagnostic.line,
            column: diagnostic.column,
          });
        }
      }
      setProblems([...validation, ...parseProblems, ...typeProblems]);
    } finally {
      setProblemBusy(false);
    }
  }, [bridge, language, source]);

  const runSample = async (id: string, sample: string) => {
    setRunningSample(id);
    try {
      const result = await bridge.runProgram(language, sample);
      setSamples((current) => ({ ...current, [id]: result }));
    } finally {
      setRunningSample(null);
    }
  };

  const handleAsk = (event: FormEvent) => {
    event.preventDefault();
    const text = question.trim();
    if (!text) return;
    const answer = answerCopilotQuestion(text, language)[lang];
    setChat((current) => [
      ...current,
      { who: 'you', text },
      { who: 'copilot', text: answer },
    ]);
    setQuestion('');
    const intent = detectIntent(text);
    if (intent === 'errors') {
      void loadProblems();
    } else if (intent !== 'help') {
      setAction(intent);
    }
  };

  const applyKeyword = (role: string, keywordLang: 'en' | 'fa', value: string) => {
    onApplyKeyword(role, keywordLang, value);
    markApplied();
  };

  const severityLabel = (severity: 'warning' | 'advice' | 'info') =>
    severity === 'warning'
      ? t('copilotSeverityWarning')
      : severity === 'advice'
        ? t('copilotSeverityAdvice')
        : t('copilotSeverityInfo');

  return (
    <Modal titleId="copilot-title" onClose={onClose} className="copilot-dialog">
      <div className="dialog-heading">
        <div>
          <h2 id="copilot-title">{t('copilotTitle')}</h2>
        </div>
        <button
          type="button"
          className="icon-button icon-button--small"
          onClick={onClose}
          aria-label={t('shareClose')}
        >
          <CloseIcon size={18} />
        </button>
      </div>
      <p className="copilot-intro">{t('copilotIntro')}</p>
      <p className="copilot-privacy">
        <InfoIcon size={15} />
        <span>{t('copilotPrivacy')}</span>
      </p>

      <div className="copilot-actions" role="group" aria-label={t('copilotTitle')}>
        <button
          type="button"
          className={`btn btn-secondary btn-small ${action === 'keywords' ? 'is-active' : ''}`}
          onClick={() => setAction('keywords')}
        >
          {t('copilotQuickKeywords')}
        </button>
        <button
          type="button"
          className={`btn btn-secondary btn-small ${action === 'problems' ? 'is-active' : ''}`}
          onClick={() => void loadProblems()}
        >
          {problemBusy ? t('copilotLoading') : t('copilotQuickErrors')}
        </button>
        <button
          type="button"
          className={`btn btn-secondary btn-small ${action === 'examples' ? 'is-active' : ''}`}
          onClick={() => setAction('examples')}
        >
          {t('copilotQuickExamples')}
        </button>
        <button
          type="button"
          className={`btn btn-secondary btn-small ${action === 'bindings' ? 'is-active' : ''}`}
          onClick={() => setAction('bindings')}
        >
          {t('copilotQuickBindings')}
        </button>
        <button
          type="button"
          className={`btn btn-secondary btn-small ${action === 'review' ? 'is-active' : ''}`}
          onClick={() => setAction('review')}
        >
          {t('copilotQuickReview')}
        </button>
      </div>

      {applied && (
        <p className="parser-success__meta" role="status">
          {t('copilotApplied')}
        </p>
      )}

      <div className="copilot-panel" aria-live="polite">
        {action === null && (
          <p className="field-hint">{t('copilotIntro')}</p>
        )}

        {action === 'keywords' && (
          <div className="copilot-section">
            <h3>{t('copilotKeywordsTitle')}</h3>
            {keywordSuggestions.length === 0 ? (
              <p className="field-hint">{t('copilotNoKeywordIdeas')}</p>
            ) : (
              <div className="copilot-keyword-list">
                {keywordSuggestions.map((suggestion) => (
                  <article key={suggestion.role} className="copilot-card">
                    <h4>{t(`role_${suggestion.role}` as MessageKey)}</h4>
                    <p className="copilot-word-current">
                      <span>{t('copilotCurrentWord')}:</span>{' '}
                      <code dir="ltr">{suggestion.current.en}</code>{' '}
                      <code dir="rtl">{suggestion.current.fa}</code>
                    </p>
                    <ul className="copilot-alternatives">
                      {suggestion.alternatives.map((alt) => (
                        <li key={`${alt.en}-${alt.fa}`}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            aria-label={t('copilotUseEnglishKeyword', { word: alt.en })}
                            onClick={() => applyKeyword(suggestion.role, 'en', alt.en)}
                          >
                            <span dir="ltr">{alt.en}</span>
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            aria-label={t('copilotUsePersianKeyword', { word: alt.fa })}
                            onClick={() => applyKeyword(suggestion.role, 'fa', alt.fa)}
                          >
                            <span dir="rtl">{alt.fa}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </article>
                ))}
              </div>
            )}
          </div>
        )}

        {action === 'problems' && (
          <div className="copilot-section">
            <h3>{t('copilotProblemsTitle')}</h3>
            {problemBusy && <p className="field-hint">{t('copilotLoading')}</p>}
            {!problemBusy && problems && problems.length === 0 && (
              <p className="parser-success__meta" role="status">
                {t('copilotNoProblems')}
              </p>
            )}
            {!problemBusy && problems && problems.length > 0 && (
              <ul className="parser-issue-list">
                {problems.map((problem, index) => (
                  <li className="parser-issue copilot-problem" key={`${problem.code}-${index}`}>
                    <div className="diagnostic__top">
                      <span className="diagnostic__dot" aria-hidden="true" />
                      <code className="diagnostic__code">{problem.code}</code>
                      <span className="parser-issue__loc">{problemArea(problem.code)[lang]}</span>
                      {problem.line !== undefined && (
                        <span className="parser-issue__loc">
                          {t('parserIssueLocation', {
                            line: formatNumber(problem.line),
                            column: formatNumber(problem.column ?? 1),
                          })}
                        </span>
                      )}
                      {problem.path && (
                        <span className="parser-issue__loc">{problem.path}</span>
                      )}
                    </div>
                    <p className="diagnostic__message">{problem.message[lang]}</p>
                    {problem.hint && (
                      <p className="parser-issue__hint">
                        <strong>{t('parserHintPrefix')}</strong> {problem.hint[lang]}
                      </p>
                    )}
                    {problem.example && (
                      <div className="type-example">
                        <span>{t('typeExampleLabel')}</span>
                        <code dir="ltr">{problem.example}</code>
                      </div>
                    )}
                    <p className="parser-issue__hint">
                      <strong>{t('copilotNextStep')}:</strong> {nextStepAdvice(problem.code)[lang]}
                    </p>
                    {problem.fix && (
                      <button
                        type="button"
                        className="btn btn-primary btn-small"
                        onClick={() => {
                          if (problem.fix) onApplyFix(problem.fix);
                          markApplied();
                          void loadProblems();
                        }}
                      >
                        {problem.fixLabel ? problem.fixLabel[lang] : t('copilotApplyFix')}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {action === 'examples' && (
          <div className="copilot-section">
            <h3>{t('copilotExamplesTitle')}</h3>
            <div className="copilot-example-list">
              {examples.map((example) => (
                <article key={example.id} className="copilot-card">
                  <h4>{example.title[lang]}</h4>
                  <p>{example.description[lang]}</p>
                  <pre className="docs-code" dir="ltr" tabIndex={0}>
                    <code>{example.source}</code>
                  </pre>
                  <div className="docs-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      onClick={() => {
                        onReplaceCode(example.source);
                        markApplied();
                      }}
                    >
                      {t('copilotUseInPlayground')}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {action === 'bindings' && (
          <div className="copilot-section">
            <h3>{t('copilotBindingsTitle')}</h3>
            <div className="copilot-example-list">
              {bindings.map((binding) => {
                const sampleKey = `binding-${binding.packId}`;
                const output = samples[sampleKey];
                return (
                  <article key={binding.packId} className="copilot-card">
                    <h4>{binding.packName[lang]}</h4>
                    <div className="pack-fn-list">
                      {binding.functions.map((fn) => (
                        <code key={fn} dir="ltr">
                          {fn}
                        </code>
                      ))}
                    </div>
                    <pre className="docs-code" dir="ltr" tabIndex={0}>
                      <code>{binding.sample}</code>
                    </pre>
                    <div className="docs-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-small"
                        onClick={() => void runSample(sampleKey, binding.sample)}
                        disabled={runningSample !== null}
                      >
                        {runningSample === sampleKey ? t('docsRunning') : t('copilotTrySample')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-small"
                        onClick={() => {
                          onReplaceCode(binding.sample);
                          markApplied();
                        }}
                      >
                        {t('copilotInsertSample')}
                      </button>
                    </div>
                    {output && (
                      <div
                        className={`docs-output ${output.ok ? '' : 'docs-output--error'}`}
                        role="status"
                      >
                        <span className="docs-output__label">{t('docsOutputLabel')}</span>
                        {output.ok ? (
                          <pre dir="ltr">
                            {output.output.length > 0
                              ? output.output.join('\n')
                              : t('docsNoOutput')}
                          </pre>
                        ) : (
                          <ul>
                            {output.diagnostics.map((diagnostic, index) => (
                              <li key={`${diagnostic.code}-${index}`}>
                                <code>{diagnostic.code}</code> {diagnostic.message[lang]}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </div>
        )}

        {action === 'review' && (
          <div className="copilot-section">
            <h3>{t('copilotReviewTitle')}</h3>
            {findings.length === 0 ? (
              <p className="parser-success__meta" role="status">
                {t('copilotNoPitfalls')}
              </p>
            ) : (
              <ul className="copilot-finding-list">
                {findings.map((finding) => (
                  <li key={finding.id} className={`copilot-finding copilot-finding--${finding.severity}`}>
                    <div className="copilot-finding__top">
                      <span className="pack-badge pack-badge--ready">
                        {severityLabel(finding.severity)}
                      </span>
                      <strong>{finding.title[lang]}</strong>
                    </div>
                    <p>{finding.detail[lang]}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {chat.length > 0 && (
        <div className="copilot-chat" aria-label={t('copilotChatTitle')}>
          <h3>{t('copilotChatTitle')}</h3>
          <ul>
            {chat.map((message, index) => (
              <li key={index} className={`copilot-chat__${message.who}`}>
                <strong>{message.who === 'you' ? t('copilotYou') : t('copilotAssistant')}:</strong>{' '}
                {message.text}
              </li>
            ))}
          </ul>
        </div>
      )}

      <form className="copilot-ask" onSubmit={handleAsk}>
        <label className="field">
          <span className="field-label">{t('copilotAskLabel')}</span>
          <input
            className="input"
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder={t('copilotAskPlaceholder')}
          />
        </label>
        <button type="submit" className="btn btn-primary btn-small" disabled={!question.trim()}>
          {t('copilotAskSend')}
        </button>
      </form>

      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {t('shareDone')}
        </button>
      </div>
    </Modal>
  );
}
