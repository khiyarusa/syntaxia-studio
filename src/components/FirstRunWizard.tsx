import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { Mascot } from './Mascot';

const TOTAL_STEPS = 3;

/**
 * First-run tour: three short, friendly screens. Skippable from every screen,
 * never asks a technical question, and remembers dismissal forever.
 */
export function FirstRunWizard() {
  const { t, welcomeSeen, completeWelcome, formatNumber, dir } = useI18n();
  const [step, setStep] = useState(0);
  if (welcomeSeen) return null;

  const isLast = step === TOTAL_STEPS - 1;
  const stepTitle =
    step === 0
      ? t('welcomeTourStep1Title')
      : step === 1
        ? t('welcomeTourStep2Title')
        : t('welcomeTourStep3Title');

  return (
    <section
      className="card first-run-wizard"
      aria-label={t('welcomeTourRegion')}
      dir={dir}
    >
      <div className="first-run-wizard__top">
        <p className="eyebrow">
          {t('welcomeTourStepOf', {
            current: formatNumber(step + 1),
            total: formatNumber(TOTAL_STEPS),
          })}
        </p>
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={completeWelcome}
        >
          {t('welcomeTourSkip')}
        </button>
      </div>

      <div className="first-run-wizard__dots" aria-hidden="true">
        {Array.from({ length: TOTAL_STEPS }, (_, index) => (
          <span
            key={index}
            className={`first-run-wizard__dot ${index === step ? 'is-active' : ''}`}
          />
        ))}
      </div>

      <div key={step} className="first-run-wizard__body">
        {step === 0 ? (
          <div className="first-run-wizard__hero">
            <Mascot mood="happy" label={t('mascotAlt')} size={132} />
            <div>
              <h2 id="welcome-tour-title">{stepTitle}</h2>
              <p>{t('welcomeTourStep1Body')}</p>
            </div>
          </div>
        ) : step === 1 ? (
          <div className="first-run-wizard__steps">
            <h2 id="welcome-tour-title">{stepTitle}</h2>
            <ol className="first-run-wizard__list">
              <li>{t('welcomeTourStep2Point1')}</li>
              <li>{t('welcomeTourStep2Point2')}</li>
              <li>{t('welcomeTourStep2Point3')}</li>
            </ol>
          </div>
        ) : (
          <div className="first-run-wizard__steps">
            <h2 id="welcome-tour-title">{stepTitle}</h2>
            <p>{t('welcomeTourStep3Body')}</p>
          </div>
        )}
      </div>

      <div className="first-run-wizard__actions">
        {step > 0 && (
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setStep((current) => Math.max(0, current - 1))}
          >
            {t('welcomeTourBack')}
          </button>
        )}
        <button
          type="button"
          className="btn btn-primary btn-big"
          onClick={() => {
            if (isLast) completeWelcome();
            else setStep((current) => Math.min(TOTAL_STEPS - 1, current + 1));
          }}
        >
          {isLast ? t('welcomeTourStart') : t('welcomeTourNext')}
        </button>
      </div>
    </section>
  );
}
