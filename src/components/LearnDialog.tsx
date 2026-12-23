import { useState } from 'react';
import type { ProjectBridge, RunResult } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { EXAMPLE_GALLERY, type ExampleEntry } from '../exampleGallery';
import { QUESTS, type Quest, type QuestProgress } from '../quests';
import { findTemplate } from '../templates';
import { CloseIcon, CheckIcon } from './Icons';
import { Modal } from './Modal';
import { HumanErrorCard } from './HumanErrorCard';

interface LearnDialogProps {
  bridge: ProjectBridge;
  progress: QuestProgress;
  onClose: () => void;
  onStartQuest: (quest: Quest) => void;
  onOpenExample: (example: ExampleEntry) => void;
  onResetProgress: () => void;
  onOpenGallery: () => void;
}

export function LearnDialog({
  bridge,
  progress,
  onClose,
  onStartQuest,
  onOpenExample,
  onResetProgress,
  onOpenGallery,
}: LearnDialogProps) {
  const { t, lang, formatNumber } = useI18n();
  const [tab, setTab] = useState<'quests' | 'examples'>('quests');
  const [runningId, setRunningId] = useState<string | null>(null);
  const [results, setResults] = useState<Record<string, RunResult>>({});

  const runExample = async (example: ExampleEntry) => {
    const language = findTemplate(example.templateId);
    if (!language) return;
    setRunningId(example.id);
    try {
      const result = await bridge.runProgram(language, example.source);
      setResults((current) => ({ ...current, [example.id]: result }));
    } finally {
      setRunningId(null);
    }
  };

  const doneCount = QUESTS.filter((quest) => progress.completed.includes(quest.id)).length;

  return (
    <Modal titleId="learn-title" onClose={onClose} className="learn-dialog">
      <div className="dialog-heading">
        <div>
          <h2 id="learn-title">{t('learnTitle')}</h2>
          <p className="dialog-intro">{t('learnIntro')}</p>
        </div>
        <div className="dialog-heading__actions">
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={onOpenGallery}
          >
            {t('galleryButton')}
          </button>
          <button
            type="button"
            className="icon-button icon-button--small"
            onClick={onClose}
            aria-label={t('shortcutsClose')}
          >
            <CloseIcon size={18} />
          </button>
        </div>
      </div>

      <div className="learn-tabs" role="tablist" aria-label={t('learnTitle')}>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'quests'}
          className={`docs-tab ${tab === 'quests' ? 'is-active' : ''}`}
          onClick={() => setTab('quests')}
        >
          {t('learnTabQuests')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'examples'}
          className={`docs-tab ${tab === 'examples' ? 'is-active' : ''}`}
          onClick={() => setTab('examples')}
        >
          {t('learnTabExamples')}
        </button>
      </div>

      {tab === 'quests' && (
        <div role="tabpanel" className="learn-panel">
          <div className="learn-progress">
            <p className="learn-progress__text">
              {t('questsProgress', {
                done: formatNumber(doneCount),
                total: formatNumber(QUESTS.length),
              })}
            </p>
            <progress value={doneCount} max={QUESTS.length} aria-label={t('questsProgressLabel')} />
            {doneCount > 0 && (
              <button type="button" className="btn btn-secondary btn-small" onClick={onResetProgress}>
                {t('questReset')}
              </button>
            )}
          </div>
          <div className="learn-grid">
            {QUESTS.map((quest) => {
              const completed = progress.completed.includes(quest.id);
              const active = progress.activeQuestId === quest.id;
              return (
                <article
                  className={`learn-card ${completed ? 'is-completed' : ''} ${active ? 'is-active' : ''}`}
                  key={quest.id}
                >
                  <div className="learn-card__head">
                    <span className="learn-card__glyph" aria-hidden="true">
                      {quest.glyph}
                    </span>
                    <h3>{quest.title[lang]}</h3>
                    {completed && (
                      <span className="learn-card__badge">
                        <CheckIcon size={14} /> {t('questDoneBadge')}
                      </span>
                    )}
                  </div>
                  <p>{quest.summary[lang]}</p>
                  <p className="learn-card__meta">
                    {t('questMinutes', { minutes: formatNumber(quest.minutes) })} ·{' '}
                    {t('questStepsCount', { count: formatNumber(quest.steps.length) })}
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => onStartQuest(quest)}
                  >
                    {active
                      ? t('questContinue')
                      : completed
                        ? t('questReplay')
                        : t('questStart')}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'examples' && (
        <div role="tabpanel" className="learn-panel">
          <div className="learn-grid">
            {EXAMPLE_GALLERY.map((example) => {
              const result = results[example.id];
              return (
                <article className="learn-card example-card" key={example.id}>
                  <div className="learn-card__head">
                    <h3>{example.title[lang]}</h3>
                  </div>
                  <p>{example.description[lang]}</p>
                  <pre className="docs-code" dir="ltr" tabIndex={0}>
                    <code>{example.source}</code>
                  </pre>
                  {result && (
                    <div className="docs-output" role="status" aria-live="polite">
                      <span className="docs-output__label">{t('exampleOutput')}</span>
                      {result.ok ? (
                        <pre dir="ltr">{result.output.join('\n') || '—'}</pre>
                      ) : (
                        <div className="friendly-issue-list">
                          {result.diagnostics.map((diagnostic, index) => (
                            <HumanErrorCard
                              key={`${diagnostic.code}-${index}`}
                              diagnostic={diagnostic}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  <div className="docs-actions">
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => void runExample(example)}
                      disabled={runningId !== null}
                    >
                      {runningId === example.id ? t('exampleRunning') : t('exampleRun')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary btn-small"
                      onClick={() => onOpenExample(example)}
                    >
                      {t('exampleOpen')}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      <div className="dialog-actions">
        <button type="button" className="btn btn-primary" onClick={onClose}>
          {t('settingsDone')}
        </button>
      </div>
    </Modal>
  );
}
