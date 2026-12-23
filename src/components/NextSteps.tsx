import { useI18n } from '../i18n/I18nProvider';

interface NextStepsProps {
  onJumpWords: () => void;
  onJumpRun: () => void;
}

/** Answers "what is this, what do I press next" at the top of the editor. */
export function NextSteps({ onJumpWords, onJumpRun }: NextStepsProps) {
  const { t } = useI18n();
  return (
    <section className="card next-steps" aria-labelledby="next-steps-title">
      <h2 id="next-steps-title" className="next-steps__title">
        {t('nextStepsTitle')}
      </h2>
      <ol className="next-steps__list">
        <li>{t('nextStepsOne')}</li>
        <li>{t('nextStepsTwo')}</li>
        <li>{t('nextStepsThree')}</li>
      </ol>
      <div className="next-steps__actions">
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={onJumpWords}
          title={t('nextStepsWordsTip')}
        >
          {t('nextStepsJumpWords')}
        </button>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={onJumpRun}
          title={t('nextStepsRunTip')}
        >
          {t('nextStepsJumpRun')}
        </button>
      </div>
    </section>
  );
}
