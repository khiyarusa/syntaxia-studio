import { useMemo, useState } from 'react';
import type {
  FixAction,
  LanguageDefinition,
  LocalizedText,
} from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { catalogEntry, errorAreaLabel, sanitizeUserFacingText, suggestErrorFix } from '../errors';
import { AlertIcon, CheckIcon, InfoIcon, WandIcon } from './Icons';

export interface HumanDiagnostic {
  code: string;
  severity?: 'error' | 'warning';
  message: LocalizedText;
  hint?: LocalizedText;
  example?: string;
  line?: number;
  column?: number;
  path?: string;
  permission?: string;
  fix?: { label: LocalizedText; action: FixAction };
}

interface HumanErrorCardProps {
  diagnostic: HumanDiagnostic;
  source?: string;
  language?: LanguageDefinition;
  onApplySourceFix?: (nextSource: string) => void;
  onApplyLanguageFix?: (action: FixAction) => void;
  hideFixButton?: boolean;
}

/**
 * One human-friendly diagnostic card (Stage 24):
 * plain headline -> what happened -> what to do -> snippet + fix button ->
 * collapsed "Explain like I'm five" and collapsed technical details.
 */
export function HumanErrorCard({
  diagnostic,
  source,
  language,
  onApplySourceFix,
  onApplyLanguageFix,
  hideFixButton = false,
}: HumanErrorCardProps) {
  const { t, lang, formatNumber } = useI18n();
  const [justFixed, setJustFixed] = useState(false);
  const [showWhere, setShowWhere] = useState(false);
  const entry = catalogEntry(diagnostic.code);
  const severity = diagnostic.severity ?? 'error';

  const fallbackMessage = t('errorGenericBody');
  const message = sanitizeUserFacingText(
    diagnostic.message[lang] || diagnostic.message.en,
    fallbackMessage,
  );
  const hint = diagnostic.hint
    ? sanitizeUserFacingText(
        diagnostic.hint[lang] || diagnostic.hint.en,
        '',
      )
    : '';
  const engineMessage = sanitizeUserFacingText(
    diagnostic.message[lang] || diagnostic.message.en,
    fallbackMessage,
  );

  const sourceFix = useMemo(() => {
    if (!source || !language || !onApplySourceFix) return null;
    if (diagnostic.line === undefined) return null;
    return suggestErrorFix(diagnostic, source, language);
  }, [diagnostic, source, language, onApplySourceFix]);

  const sourceLine = useMemo(() => {
    if (!source || diagnostic.line === undefined) return null;
    const lines = source.split('\n').map((line) => line.replace(/\r$/, ''));
    const text = lines[diagnostic.line - 1];
    if (text === undefined) return null;
    return text;
  }, [source, diagnostic.line]);

  const actionFix = diagnostic.fix;
  const showSourceFix =
    !hideFixButton && sourceFix && sourceFix.kind === 'source' && onApplySourceFix;
  const showLanguageFix =
    !hideFixButton && sourceFix && sourceFix.kind === 'language' && onApplyLanguageFix;
  const showActionFix = !hideFixButton && actionFix && onApplyLanguageFix;

  const applySource = () => {
    if (!sourceFix || sourceFix.kind !== 'source') return;
    onApplySourceFix?.(sourceFix.nextSource);
    setJustFixed(true);
  };
  const applyLanguage = (action: FixAction) => {
    onApplyLanguageFix?.(action);
    setJustFixed(true);
  };

  const focusLine = () => {
    if (diagnostic.line !== undefined && source) {
      const lines = source.split('\n');
      let start = 0;
      for (let index = 0; index < diagnostic.line - 1; index += 1) {
        start += (lines[index]?.length ?? 0) + 1;
      }
      const lineLength = lines[diagnostic.line - 1]?.length ?? 0;
      const textarea = document.getElementById('parser-source') as HTMLTextAreaElement | null;
      if (textarea) {
        textarea.focus({ preventScroll: true });
        try {
          textarea.setSelectionRange(start, start + lineLength);
        } catch {
          // Selection is a progressive enhancement.
        }
        textarea.scrollIntoView?.({ block: 'center' });
      } else {
        document.getElementById('try-it')?.scrollIntoView?.({ block: 'center' });
      }
    }
    if (diagnostic.path) {
      const id = diagnostic.path.startsWith('keywords.')
        ? `keyword-${diagnostic.path.split('.')[1]}-${diagnostic.path.split('.')[2] ?? ''}`
        : diagnostic.path === 'name'
          ? 'language-name'
          : diagnostic.path.startsWith('description')
            ? `tagline-${diagnostic.path.split('.')[1] ?? 'en'}`
            : '';
      const field = id ? document.getElementById(id) : null;
      field?.scrollIntoView?.({ block: 'center' });
      (field as HTMLElement | null)?.focus?.({ preventScroll: true });
    }
    setShowWhere(true);
  };

  const title = entry ? entry.title[lang] : t('errorGenericTitle');
  const cause = entry ? entry.cause[lang] : '';
  const fix = entry ? entry.fix[lang] : t('errorGenericFix');
  const eli5 = entry ? entry.eli5[lang] : t('errorGenericEli5');

  return (
    <article
      className={`human-error human-error--${severity}`}
      data-code={diagnostic.code}
      role="group"
      aria-label={title}
    >
      <div className="human-error__head">
        <span className="human-error__icon" aria-hidden="true">
          {severity === 'warning' ? <InfoIcon size={18} /> : <AlertIcon size={18} />}
        </span>
        <h3 className="human-error__title">{title}</h3>
        {severity === 'warning' && (
          <span className="human-error__tag">{t('errorGentleTip')}</span>
        )}
      </div>

      <p className="human-error__message" dir="auto">{message}</p>
      {cause && cause !== message && (
        <p className="human-error__cause" dir="auto">{cause}</p>
      )}

      <div className="human-error__fix" dir="auto">
        <strong>{t('errorWhatToDo')}</strong>{' '}
        <span>{hint || fix}</span>
      </div>

      {diagnostic.example && (
        <div className="type-example">
          <span>{t('typeExampleLabel')}</span>
          <code dir="ltr">{diagnostic.example}</code>
        </div>
      )}

      {sourceLine !== null && diagnostic.line !== undefined && (
        <div className="error-snippet-wrap">
          <span className="error-snippet__loc">
            {t('parserIssueLocation', {
              line: formatNumber(diagnostic.line),
              column: formatNumber(diagnostic.column ?? 1),
            })}
          </span>
          <pre className={`error-snippet ${showWhere ? 'is-highlighted' : ''}`} dir="ltr" aria-label={t('errorSnippetAria')}>
            {`${sourceLine}\n${' '.repeat(Math.max(0, (diagnostic.column ?? 1) - 1))}^`}
          </pre>
        </div>
      )}

      {(showSourceFix || showLanguageFix || showActionFix || diagnostic.line !== undefined || diagnostic.path) && (
        <div className="human-error__actions">
          {(diagnostic.line !== undefined || diagnostic.path) && (
            <button type="button" className="btn btn-secondary btn-small" onClick={focusLine}>
              {t('errorShowWhere')}
            </button>
          )}
          {showSourceFix && sourceFix && (
            <button
              type="button"
              className="btn btn-fix"
              onClick={applySource}
            >
              <WandIcon size={16} />
              <span>
                {t('fixButton', { label: sourceFix.label[lang] })}
              </span>
            </button>
          )}
          {showLanguageFix && sourceFix && sourceFix.kind === 'language' && (
            <button
              type="button"
              className="btn btn-fix"
              onClick={() => applyLanguage(sourceFix.action)}
            >
              <WandIcon size={16} />
              <span>
                {t('fixButton', { label: sourceFix.label[lang] })}
              </span>
            </button>
          )}
          {showActionFix && actionFix && (
            <button
              type="button"
              className="btn btn-fix"
              onClick={() => applyLanguage(actionFix.action)}
            >
              <WandIcon size={16} />
              <span>
                {t('fixButton', { label: actionFix.label[lang] })}
              </span>
            </button>
          )}
        </div>
      )}

      {justFixed && (
        <p className="human-error__applied" role="status">
          <CheckIcon size={14} /> {t('errorFixApplied')}
        </p>
      )}

      {showWhere && (
        <p className="human-error__applied" role="status">
          <InfoIcon size={14} /> {t('errorShowWhereApplied')}
        </p>
      )}

      <details className="error-details error-eli5">
        <summary>{t('errorEli5')}</summary>
        <p>{eli5}</p>
      </details>

      <details className="error-details error-technical">
        <summary>{t('errorTechnical')}</summary>
        <dl className="error-technical__list">
          <div>
            <dt>{t('errorTechnicalCode')}</dt>
            <dd>
              <code className="diagnostic__code" dir="ltr">
                {diagnostic.code}
              </code>
            </dd>
          </div>
          {entry && (
            <div>
              <dt>{t('errorTechnicalArea')}</dt>
              <dd>{errorAreaLabel(entry.area)[lang]}</dd>
            </div>
          )}
          {diagnostic.path && (
            <div>
              <dt>{t('errorTechnicalPath')}</dt>
              <dd>
                <code className="diagnostic__path" dir="ltr">
                  {diagnostic.path}
                </code>
              </dd>
            </div>
          )}
          {diagnostic.line !== undefined && (
            <div>
              <dt>{t('errorTechnicalPosition')}</dt>
              <dd>
                <code dir="ltr">
                  {diagnostic.line}:{diagnostic.column ?? 1}
                </code>
              </dd>
            </div>
          )}
          {diagnostic.permission && (
            <div>
              <dt>{t('errorTechnicalPermission')}</dt>
              <dd>
                <code dir="ltr">{diagnostic.permission}</code>
              </dd>
            </div>
          )}
          {engineMessage !== message && (
            <div>
              <dt>{t('errorTechnicalEngine')}</dt>
              <dd lang={lang} dir={lang === 'fa' ? 'rtl' : 'ltr'}>
                {engineMessage}
              </dd>
            </div>
          )}
        </dl>
      </details>
    </article>
  );
}
