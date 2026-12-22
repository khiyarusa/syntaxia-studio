import { useI18n } from '../i18n/I18nProvider';
import { formatTime } from '../i18n/format';
import type { ProjectBridge } from '../bridge/types';
import type { AutosaveStatus } from '../state/useAutosave';
import { LanguageToggle } from './LanguageToggle';
import { BrandMark } from './BrandMark';
import { HelpIcon, InfoIcon, SettingsIcon } from './Icons';

interface TopBarProps {
  bridgeMode: ProjectBridge['mode'];
  showEditingControls: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  saveStatus: AutosaveStatus;
  onRetrySave: () => void;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
  onOpenAbout: () => void;
  onOpenLearn: () => void;
  onOpenGallery: () => void;
  onOpenCopilot: () => void;
}

export function TopBar({
  bridgeMode,
  showEditingControls,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  saveStatus,
  onRetrySave,
  onOpenSettings,
  onOpenShortcuts,
  onOpenAbout,
  onOpenLearn,
  onOpenGallery,
  onOpenCopilot,
}: TopBarProps) {
  const { t, lang, persianDigits } = useI18n();
  const savedTime = saveStatus.savedAt
    ? formatTime(saveStatus.savedAt, lang, persianDigits)
    : null;

  let statusText = t('autosaveOn');
  if (saveStatus.state === 'saving') statusText = t('autosaveSaving');
  if (saveStatus.state === 'saved' && savedTime) {
    statusText = t('autosaveSaved', { time: savedTime });
  }
  if (saveStatus.state === 'error') statusText = t('autosaveError');

  return (
    <header className="top-bar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">
          <BrandMark size={38} />
        </span>
        <div className="brand-text">
          <span className="brand-name">{t('brand')}</span>
          <span className="brand-tagline">{t('tagline')}</span>
        </div>
      </div>

      <div className="top-bar__controls">
        {showEditingControls && (
          <div className="history-controls" role="group" aria-label={t('editorTitle')}>
            <button
              type="button"
              className="btn btn-icon-text"
              onClick={onUndo}
              disabled={!canUndo}
              aria-label={t('undo')}
              aria-keyshortcuts="Control+Z Meta+Z"
              title={t('tip_undo')}
            >
              <UndoGlyph />
              <span>{t('undo')}</span>
            </button>
            <button
              type="button"
              className="btn btn-icon-text"
              onClick={onRedo}
              disabled={!canRedo}
              aria-label={t('redo')}
              aria-keyshortcuts="Control+Shift+Z Meta+Shift+Z Control+Y"
              title={t('tip_redo')}
            >
              <RedoGlyph />
              <span>{t('redo')}</span>
            </button>
          </div>
        )}

        {showEditingControls && (
          <div
            className={`save-status save-status--${saveStatus.state}`}
            role="status"
            aria-live="polite"
          >
            <span className="save-status__dot" aria-hidden="true" />
            <span>{statusText}</span>
            {saveStatus.state === 'error' && (
              <button
                type="button"
                className="btn btn-inline"
                onClick={onRetrySave}
              >
                {t('autosaveRetry')}
              </button>
            )}
          </div>
        )}

        <span className="mode-pill" title={bridgeMode === 'browser' ? t('browserNotice') : t('desktopApp')}>
          {bridgeMode === 'browser' ? t('webPreview') : t('desktopApp')}
        </span>

        <button
          type="button"
          className="btn btn-secondary btn-small top-bar__gallery"
          onClick={onOpenLearn}
          title={t('tipQuests')}
        >
          {t('questsButton')}
        </button>

        {showEditingControls && (
          <button
            type="button"
            className="btn btn-secondary btn-small top-bar__gallery"
            onClick={onOpenCopilot}
            title={t('tip_copilot')}
          >
            {t('copilotButton')}
          </button>
        )}

        <button
          type="button"
          className="btn btn-secondary btn-small top-bar__gallery"
          onClick={onOpenGallery}
          title={t('tip_gallery')}
        >
          {t('galleryButton')}
        </button>

        <div className="top-bar__utility" role="group" aria-label={t('settingsButton')}>
          <button
            type="button"
            className="icon-button icon-button--top"
            onClick={onOpenSettings}
            aria-label={t('settingsButton')}
            title={t('tip_settings')}
          >
            <SettingsIcon size={18} />
          </button>
          <button
            type="button"
            className="icon-button icon-button--top"
            onClick={onOpenShortcuts}
            aria-label={t('shortcutsButton')}
            aria-keyshortcuts="?"
            title={t('tip_shortcuts')}
          >
            <HelpIcon size={18} />
          </button>
          <button
            type="button"
            className="icon-button icon-button--top"
            onClick={onOpenAbout}
            aria-label={t('aboutTitle')}
            title={t('tip_about')}
          >
            <InfoIcon size={18} />
          </button>
        </div>

        <LanguageToggle />
      </div>
    </header>
  );
}

function UndoGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="M9 14 4 9l5-5" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </svg>
  );
}

function RedoGlyph() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="m15 14 5-5-5-5" />
      <path d="M20 9H10a6 6 0 0 0 0 12h3" />
    </svg>
  );
}
