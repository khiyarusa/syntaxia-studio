import { useI18n } from '../i18n/I18nProvider';

export function LanguageToggle() {
  const { lang, setLang, t } = useI18n();

  return (
    <div className="lang-toggle" role="group" aria-label={t('languageLabel')}>
      <button
        type="button"
        className={`lang-toggle__option ${lang === 'en' ? 'is-active' : ''}`}
        aria-pressed={lang === 'en'}
        title={t('switchToEnglish')}
        lang="en"
        onClick={() => setLang('en')}
      >
        English
      </button>
      <button
        type="button"
        className={`lang-toggle__option ${lang === 'fa' ? 'is-active' : ''}`}
        aria-pressed={lang === 'fa'}
        title={t('switchToPersian')}
        lang="fa"
        onClick={() => setLang('fa')}
      >
        فارسی
      </button>
    </div>
  );
}
