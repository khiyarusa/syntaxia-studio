import { useState } from 'react';
import { CONTEXT_HELP } from '../contextHelp';
import { useI18n } from '../i18n/I18nProvider';

interface HelpTipProps {
  helpId: string;
}

/** Stage 45 contextual help: “What is this?” with one plain paragraph + example. */
export function HelpTip({ helpId }: HelpTipProps) {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const entry = CONTEXT_HELP[helpId];
  if (!entry) return null;
  return (
    <span className="help-tip">
      <button
        type="button"
        className="help-tip__button"
        aria-expanded={open}
        aria-label={t('helpWhatIsThisFor', { title: entry.title[lang] })}
        title={t('helpWhatIsThis')}
        onClick={() => setOpen((current) => !current)}
      >
        ?
      </button>
      {open && (
        <span className="help-tip__card" role="note">
          <strong>{entry.title[lang]}</strong>
          <span className="help-tip__summary">{entry.summary[lang]}</span>
          <span className="help-tip__example">
            <span>{t('helpExampleLabel')}: </span>
            <code dir="auto">{entry.example[lang]}</code>
          </span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => setOpen(false)}
          >
            {t('helpClose')}
          </button>
        </span>
      )}
    </span>
  );
}
