import { useEffect, useMemo, useState } from 'react';
import type { ProjectFile } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { evaluateQuestCheck, type Quest } from '../quests';
import { WandIcon } from './Icons';

interface QuestCoachProps {
  quest: Quest;
  stepIndex: number;
  project: ProjectFile;
  onStepChange: (index: number) => void;
  onSkip: () => void;
  onFinish: () => void;
}

/** In-editor coach: highlights the target area, checks real blocks/code live. */
export function QuestCoach({
  quest,
  stepIndex,
  project,
  onStepChange,
  onSkip,
  onFinish,
}: QuestCoachProps) {
  const { t, lang, formatNumber } = useI18n();
  const [hintIndex, setHintIndex] = useState(0);
  const step = quest.steps[stepIndex] ?? quest.steps[0];
  const isLast = stepIndex >= quest.steps.length - 1;

  useEffect(() => {
    setHintIndex(0);
  }, [quest.id, stepIndex]);

  useEffect(() => {
    if (!step) return;
    const target = document.querySelector<HTMLElement>(
      `[data-quest-target="${step.target}"]`,
    );
    if (!target) return;
    target.classList.add('is-quest-target');
    target.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    return () => {
      target.classList.remove('is-quest-target');
    };
  }, [step]);

  const done = useMemo(
    () => (step ? evaluateQuestCheck(step.check, project) : false),
    [step, project],
  );

  if (!step) return null;
  const shownHints = step.hints.slice(0, hintIndex);

  const revealHint = () => {
    setHintIndex((current) => Math.min(step.hints.length, current + 1));
  };

  return (
    <section className="card quest-coach" aria-labelledby="quest-coach-title">
      <div className="quest-coach__head">
        <div>
          <p className="eyebrow">
            {t('questStepLabel', {
              current: formatNumber(stepIndex + 1),
              total: formatNumber(quest.steps.length),
            })}
          </p>
          <h2 id="quest-coach-title">
            <span aria-hidden="true">{quest.glyph}</span> {quest.title[lang]}
          </h2>
        </div>
        <button type="button" className="btn btn-secondary btn-small" onClick={onSkip}>
          {t('questSkip')}
        </button>
      </div>

      <div className="quest-coach__body">
        <h3>{step.title[lang]}</h3>
        <p>{step.instruction[lang]}</p>
        <p className={`quest-coach__status ${done ? 'is-done' : ''}`} role="status" aria-live="polite">
          {done ? t('questCheckDone') : t('questCheckWaiting')}
        </p>
        {shownHints.length > 0 && (
          <ul className="quest-hints" aria-label={t('questHintLabel')}>
            {shownHints.map((hint, index) => (
              <li key={index}>
                <strong>{t('questHintLabel')}</strong> {hint[lang]}
              </li>
            ))}
          </ul>
        )}
        {hintIndex >= step.hints.length && shownHints.length > 0 && (
          <p className="field-hint">{t('questHintNone')}</p>
        )}
      </div>

      <div className="quest-coach__actions">
        <button
          type="button"
          className="btn btn-secondary btn-small"
          onClick={revealHint}
          disabled={hintIndex >= step.hints.length}
        >
          <WandIcon size={16} />{' '}
          {hintIndex === 0 ? t('questHintButton') : t('questHintNext')}
        </button>
        <div className="quest-coach__nav">
          {stepIndex > 0 && (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => onStepChange(stepIndex - 1)}
            >
              {t('questBack')}
            </button>
          )}
          {isLast ? (
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={onFinish}
              disabled={!done}
            >
              {t('questFinish')}
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={() => onStepChange(stepIndex + 1)}
              disabled={!done}
            >
              {t('questNext')}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

