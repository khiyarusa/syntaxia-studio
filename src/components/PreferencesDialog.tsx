import { useEffect, useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import type { ThemePreference } from '../design/theme';
import { Modal } from './Modal';
import { CloseIcon, MoonIcon, MonitorIcon, SunIcon } from './Icons';
import { PrerequisitesPanel } from './PrerequisitesPanel';

interface PreferencesDialogProps {
  onClose: () => void;
  onReplayWelcome?: () => void;
}

const THEME_OPTIONS: Array<{
  value: ThemePreference;
  labelKey: 'themeSystem' | 'themeLight' | 'themeDark';
  Icon: typeof SunIcon;
}> = [
  { value: 'system', labelKey: 'themeSystem', Icon: MonitorIcon },
  { value: 'light', labelKey: 'themeLight', Icon: SunIcon },
  { value: 'dark', labelKey: 'themeDark', Icon: MoonIcon },
];

export function PreferencesDialog({ onClose, onReplayWelcome }: PreferencesDialogProps) {
  const {
    t,
    theme,
    setTheme,
    persianDigits,
    setPersianNumerals,
    advanced,
    setAdvanced,
    reopenWelcome,
    soundEnabled,
    setSoundEnabled,
    highContrast,
    setHighContrast,
    density,
    setDensity,
    adaptiveQuality,
    setAdaptiveQuality,
  } = useI18n();
  const [showMoreSettings, setShowMoreSettings] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('syntaxia.studio.v3.settingsMore') === 'true';
    } catch {
      return false;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem('syntaxia.studio.v3.settingsMore', String(showMoreSettings));
    } catch {
      // Disclosure state is optional.
    }
  }, [showMoreSettings]);

  return (
    <Modal titleId="preferences-title" onClose={onClose} className="preferences-dialog">
      <div className="dialog-heading">
        <h2 id="preferences-title">{t('settingsTitle')}</h2>
        <button
          type="button"
          className="icon-button icon-button--small"
          onClick={onClose}
          aria-label={t('shortcutsClose')}
        >
          <CloseIcon size={18} />
        </button>
      </div>

      <fieldset className="field field-fieldset">
        <legend className="field-label">{t('themeLegend')}</legend>
        <div className="segmented segmented--theme">
          {THEME_OPTIONS.map(({ value, labelKey, Icon }) => (
            <label
              key={value}
              className={`segmented__option ${theme === value ? 'is-selected' : ''}`}
            >
              <input
                type="radio"
                name="theme-preference"
                value={value}
                checked={theme === value}
                onChange={() => setTheme(value)}
              />
              <Icon size={16} />
              <span>{t(labelKey)}</span>
            </label>
          ))}
        </div>
        <p className="field-hint">{t('themeHint')}</p>
      </fieldset>

      <fieldset className="field field-fieldset">
        <legend className="field-label">{t('densityLegend')}</legend>
        <div className="segmented segmented--theme">
          {(['comfortable', 'compact'] as const).map((value) => (
            <label
              key={value}
              className={`segmented__option ${density === value ? 'is-selected' : ''}`}
            >
              <input
                type="radio"
                name="density-preference"
                value={value}
                checked={density === value}
                onChange={() => setDensity(value)}
              />
              <span>
                {t(value === 'comfortable' ? 'densityComfortable' : 'densityCompact')}
              </span>
            </label>
          ))}
        </div>
        <p className="field-hint">{t('densityHint')}</p>
      </fieldset>

      <details
        className="settings-more"
        open={showMoreSettings}
        onToggle={(event) => setShowMoreSettings((event.currentTarget as HTMLDetailsElement).open)}
      >
        <summary>{t('advancedSettings')}</summary>
        <label className="switch-row" htmlFor="preference-persian-numerals">
          <span className="switch">
            <input
              id="preference-persian-numerals"
              type="checkbox"
              checked={persianDigits}
              onChange={(event) => setPersianNumerals(event.target.checked)}
            />
            <span className="switch__track" aria-hidden="true">
              <span className="switch__thumb" />
            </span>
          </span>
          <span className="switch-row__text">
            <span className="switch-row__label">{t('numeralsLabel')}</span>
            <span className="field-hint">{t('numeralsHint')}</span>
          </span>
        </label>

        <label className="switch-row" htmlFor="preference-high-contrast">
          <span className="switch">
            <input
              id="preference-high-contrast"
              type="checkbox"
              checked={highContrast}
              onChange={(event) => setHighContrast(event.target.checked)}
              title={t('contrastHint')}
            />
            <span className="switch__track" aria-hidden="true">
              <span className="switch__thumb" />
            </span>
          </span>
          <span className="switch-row__text">
            <span className="switch-row__label">{t('contrastLabel')}</span>
            <span className="field-hint">{t('contrastHint')}</span>
          </span>
        </label>

        <label className="switch-row" htmlFor="preference-sound">
          <span className="switch">
            <input
              id="preference-sound"
              type="checkbox"
              checked={soundEnabled}
              onChange={(event) => setSoundEnabled(event.target.checked)}
              title={t('soundHint')}
            />
            <span className="switch__track" aria-hidden="true">
              <span className="switch__thumb" />
            </span>
          </span>
          <span className="switch-row__text">
            <span className="switch-row__label">{t('soundLabel')}</span>
            <span className="field-hint">{t('soundHint')}</span>
          </span>
        </label>

        <fieldset className="field field-fieldset">
          <legend className="field-label">{t('qualityLegend')}</legend>
          <div className="segmented segmented--theme">
            {(['auto', 'high', 'low'] as const).map((value) => (
              <label
                key={value}
                className={`segmented__option ${adaptiveQuality === value ? 'is-selected' : ''}`}
              >
                <input
                  type="radio"
                  name="quality-preference"
                  value={value}
                  checked={adaptiveQuality === value}
                  onChange={() => setAdaptiveQuality(value)}
                />
                <span>
                  {t(
                    value === 'auto'
                      ? 'qualityAuto'
                      : value === 'high'
                        ? 'qualityHigh'
                        : 'qualityLow',
                  )}
                </span>
              </label>
            ))}
          </div>
          <p className="field-hint">{t('qualityHint')}</p>
        </fieldset>

        <PrerequisitesPanel
          platform={
            typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window ? 'desktop' : 'web'
          }
        />

        <fieldset className="field field-fieldset advanced-preferences">
          <legend className="field-label">{t('advancedLegend')}</legend>
          <label className="switch-row" htmlFor="preference-advanced">
            <span className="switch">
              <input
                id="preference-advanced"
                type="checkbox"
                checked={advanced}
                onChange={(event) => setAdvanced(event.target.checked)}
                title={t('advancedHint')}
              />
              <span className="switch__track" aria-hidden="true">
                <span className="switch__thumb" />
              </span>
            </span>
            <span className="switch-row__text">
              <span className="switch-row__label">{t('advancedToggle')}</span>
              <span className="field-hint">{t('advancedHint')}</span>
            </span>
          </label>
          {onReplayWelcome && (
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => {
                reopenWelcome();
                onReplayWelcome();
              }}
            >
              {t('welcomeTourReopen')}
            </button>
          )}
        </fieldset>

      </details>

      <div className="dialog-actions">
        <button type="button" className="btn btn-primary" onClick={onClose}>
          {t('settingsDone')}
        </button>
      </div>
    </Modal>
  );
}
