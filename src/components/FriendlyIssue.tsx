import type { UserError } from '../bridge/types';
import { catalogEntry, errorAreaLabel, sanitizeUserFacingText } from '../errors';
import { useI18n } from '../i18n/I18nProvider';

/** Friendly banner text for bridge/user errors with collapsed technical details. */
export function FriendlyUserError({ error }: { error: UserError }) {
  const { t, lang } = useI18n();
  const entry = catalogEntry(error.code);
  const message = sanitizeUserFacingText(
    lang === 'fa' ? error.messageFa : error.messageEn,
    entry.cause[lang],
  );
  return (
    <div className="friendly-user-error">
      <p className="friendly-issue__title">{entry.title[lang]}</p>
      <p className="friendly-issue__message" dir="auto">{message}</p>
      <details className="friendly-issue__details friendly-issue__five">
        <summary>{t('errorEli5')}</summary>
        <p>{entry.eli5[lang]}</p>
        <p className="friendly-issue__what" dir="auto">
          <strong>{t('errorWhatToDo')}</strong> {entry.fix[lang]}
        </p>
      </details>
      <details className="friendly-issue__details friendly-issue__technical">
        <summary>{t('errorTechnical')}</summary>
        <dl className="friendly-issue__tech-list">
          <div>
            <dt>{t('errorTechnicalCode')}</dt>
            <dd>
              <code className="diagnostic__code" dir="ltr">
                {error.code}
              </code>
            </dd>
          </div>
          <div>
            <dt>{t('errorTechnicalArea')}</dt>
            <dd>{errorAreaLabel(entry.area)[lang]}</dd>
          </div>
        </dl>
      </details>
    </div>
  );
}
