import { useEffect, type CSSProperties, type RefObject } from 'react';
import type { Diagnostic, KeywordLanguage, LanguageDefinition } from '../bridge/types';
import { KEYWORD_ROLES } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { HelpTip } from './HelpTip';
import type { MessageKey } from '../i18n/translations';
import { catalogEntry } from '../errorCatalog';
import { sanitizeUserFacingText } from '../errors';
import {
  categoryById,
  categoryForRole,
  type CategoryId,
} from '../keywordCategories';

interface IdentityEditorProps {
  language: LanguageDefinition;
  diagnostics: Diagnostic[];
  activeCategory: CategoryId | 'all';
  onShowAll: () => void;
  pendingFocusRole: string | null;
  onRoleFocused: () => void;
  onNameChange: (value: string) => void;
  onTaglineChange: (lang: KeywordLanguage, value: string) => void;
  onKeywordLanguageChange: (value: KeywordLanguage) => void;
  onKeywordChange: (role: string, lang: KeywordLanguage, value: string) => void;
  headingRef?: RefObject<HTMLHeadingElement | null>;
  showTechnicalIds?: boolean;
}

export function IdentityEditor({
  language,
  diagnostics,
  activeCategory,
  onShowAll,
  pendingFocusRole,
  onRoleFocused,
  onNameChange,
  onTaglineChange,
  onKeywordLanguageChange,
  onKeywordChange,
  headingRef,
  showTechnicalIds = false,
}: IdentityEditorProps) {
  const { t, lang } = useI18n();

  const errorFor = (path: string): Diagnostic | undefined =>
    diagnostics.find(
      (diagnostic) => diagnostic.severity === 'error' && diagnostic.path === path,
    );

  const nameError = errorFor('name');
  const roles = [
    ...KEYWORD_ROLES.filter((role) => role in language.keywords),
    ...Object.keys(language.keywords)
      .filter((role) => !(KEYWORD_ROLES as readonly string[]).includes(role))
      .sort(),
  ];
  const visibleRoles = roles.filter(
    (role) =>
      activeCategory === 'all' ||
      categoryForRole(role)?.id === activeCategory,
  );

  useEffect(() => {
    if (!pendingFocusRole) return;
    const inputId = `keyword-${pendingFocusRole}-${language.keywordLanguage}`;
    const input = document.getElementById(inputId);
    if (input instanceof HTMLInputElement) {
      input.focus();
      onRoleFocused();
    }
  }, [pendingFocusRole, language.keywordLanguage, onRoleFocused]);

  const activeCategoryInfo =
    activeCategory === 'all' ? null : categoryById(activeCategory);

  return (
    <form
      data-quest-target="identity"
      className="card identity-card"
      onSubmit={(event) => event.preventDefault()}
      noValidate
    >
      <div className="card-heading">
        <h1 id="editor-title" ref={headingRef} tabIndex={-1}>
          {t('editorTitle')}
        </h1>
        <p>{t('editorIntro')}</p>
        <HelpTip helpId="panel_identity" />
      </div>

      <div className="field">
        <label htmlFor="language-name" className="field-label">
          {t('nameLabel')}
        </label>
        <input
          id="language-name"
          className={`text-input ${nameError ? 'is-invalid' : ''}`}
          type="text"
          value={language.name}
          onChange={(event) => onNameChange(event.target.value)}
          placeholder={t('namePlaceholder')}
          autoComplete="off"
          spellCheck={false}
          aria-invalid={Boolean(nameError)}
          aria-describedby={nameError ? 'language-name-error' : undefined}
          title={t('nameLabel')}
          dir="auto"
        />
        {nameError && (
          <p id="language-name-error" className="field-error">
            {sanitizeUserFacingText(
              nameError.message[lang] || nameError.message.en,
              catalogEntry(nameError.code).title[lang],
            )}
          </p>
        )}
      </div>

      <div className="field-grid">
        <div className="field">
          <label htmlFor="tagline-en" className="field-label">
            {t('taglineEnLabel')}
          </label>
          <input
            id="tagline-en"
            className="text-input"
            type="text"
            value={language.description.en}
            onChange={(event) => onTaglineChange('en', event.target.value)}
            placeholder={t('taglinePlaceholderEn')}
            autoComplete="off"
            lang="en"
            dir="ltr"
          />
        </div>
        <div className="field">
          <label htmlFor="tagline-fa" className="field-label">
            {t('taglineFaLabel')}
          </label>
          <input
            id="tagline-fa"
            className="text-input"
            type="text"
            value={language.description.fa}
            onChange={(event) => onTaglineChange('fa', event.target.value)}
            placeholder={t('taglinePlaceholderFa')}
            autoComplete="off"
            lang="fa"
            dir="rtl"
          />
        </div>
      </div>

      <fieldset className="field field-fieldset">
        <legend className="field-label">{t('codeWordsLabel')}</legend>
        <div className="segmented">
          {(['en', 'fa'] as const).map((option) => (
            <label
              key={option}
              className={`segmented__option ${
                language.keywordLanguage === option ? 'is-selected' : ''
              }`}
            >
              <input
                type="radio"
                name="keyword-language"
                value={option}
                checked={language.keywordLanguage === option}
                onChange={() => onKeywordLanguageChange(option)}
                aria-describedby="keyword-language-hint"
              />
              <span lang={option === 'fa' ? 'fa' : 'en'}>
                {option === 'en' ? t('codeWordsEn') : t('codeWordsFa')}
              </span>
            </label>
          ))}
        </div>
        <p id="keyword-language-hint" className="field-hint">
          {t('codeWordsHint')}
        </p>
      </fieldset>

      <section className="keywords-section" aria-labelledby="keywords-heading">
        <div className="keywords-heading">
          <h2 id="keywords-heading">{t('keywordsTitle')}</h2>
          <p>{t('keywordsHint')}</p>
        </div>

        {activeCategoryInfo && (
          <div
            className="filter-banner"
            style={{ '--jewel': activeCategoryInfo.color } as CSSProperties}
          >
            <span className="filter-banner__dot" aria-hidden="true" />
            <span className="filter-banner__text">
              {t('paletteShowing', {
                category: t(activeCategoryInfo.labelKey),
              })}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={onShowAll}
            >
              {t('paletteShowAll')}
            </button>
          </div>
        )}

        <div className="keyword-list">
          {visibleRoles.map((role) => {
            const keyword = language.keywords[role];
            if (!keyword) return null;
            const roleLabel = t(`role_${role}` as MessageKey);
            const category = categoryForRole(role);
            return (
              <div
                className="keyword-row"
                key={role}
                style={
                  {
                    '--jewel': category?.color ?? '#D4A017',
                  } as CSSProperties
                }
              >
                <div
                  className="keyword-role"
                  title={t(`tip_role_${role}` as MessageKey)}
                >
                  <span className="keyword-role__name">
                    <span className="keyword-dot" aria-hidden="true" />
                    {roleLabel}
                  </span>
                  {showTechnicalIds && (
                    <code className="keyword-role__id" dir="ltr">
                      {role}
                    </code>
                  )}
                </div>
                {(['en', 'fa'] as const).map((spellingLang) => {
                  const path = `keywords.${role}.${spellingLang}`;
                  const error = errorFor(path);
                  const inputId = `keyword-${role}-${spellingLang}`;
                  const errorId = `${inputId}-error`;
                  const isPrimary = language.keywordLanguage === spellingLang;
                  return (
                    <div className="keyword-input-wrap" key={spellingLang}>
                      <div
                        className={`keyword-input ${
                          isPrimary ? 'is-primary' : ''
                        } ${error ? 'is-invalid' : ''}`}
                      >
                        <span className="keyword-input__tag" aria-hidden="true">
                          {spellingLang === 'en' ? 'EN' : 'FA'}
                        </span>
                        <label htmlFor={inputId} className="sr-only">
                          {roleLabel} —{' '}
                          {spellingLang === 'en'
                            ? t('englishWord')
                            : t('persianWord')}
                          {isPrimary ? ` (${t('primaryTag')})` : ''}
                        </label>
                        <input
                          id={inputId}
                          type="text"
                          value={keyword[spellingLang]}
                          onChange={(event) =>
                            onKeywordChange(role, spellingLang, event.target.value)
                          }
                          lang={spellingLang === 'fa' ? 'fa' : 'en'}
                          dir={spellingLang === 'fa' ? 'rtl' : 'ltr'}
                          autoComplete="off"
                          spellCheck={false}
                          aria-invalid={Boolean(error)}
                          aria-describedby={error ? errorId : undefined}
                          title={t(`tip_role_${role}` as MessageKey)}
                        />
                      </div>
                      {error && (
                        <p id={errorId} className="field-error keyword-error">
                          {sanitizeUserFacingText(
                            error.message[lang] || error.message.en,
                            catalogEntry(error.code).title[lang],
                          )}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </section>
    </form>
  );
}
