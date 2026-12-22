import { useMemo, useState, type CSSProperties } from 'react';
import type { LanguageDefinition } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import {
  KEYWORD_CATEGORIES,
  categoryById,
  categoryForRole,
  type CategoryId,
} from '../keywordCategories';
import type { MessageKey } from '../i18n/translations';

interface PaletteSidebarProps {
  language: LanguageDefinition;
  activeCategory: CategoryId | 'all';
  onSelectCategory: (category: CategoryId | 'all') => void;
  favorites: CategoryId[];
  onToggleFavorite: (category: CategoryId) => void;
  onFocusRole: (role: string) => void;
}

export function PaletteSidebar({
  language,
  activeCategory,
  onSelectCategory,
  favorites,
  onToggleFavorite,
  onFocusRole,
}: PaletteSidebarProps) {
  const { t, formatNumber } = useI18n();
  const [query, setQuery] = useState('');

  const roles = useMemo(() => Object.keys(language.keywords), [language.keywords]);
  const totalWords = roles.length;
  const normalizedQuery = query.trim().toLowerCase();

  const results = useMemo(() => {
    if (!normalizedQuery) return [];
    return roles.filter((role) => {
      const category = categoryForRole(role);
      const roleLabel = t(`role_${role}` as MessageKey);
      const categoryLabel = category ? t(category.labelKey) : '';
      const keyword = language.keywords[role];
      const haystack = [
        role,
        roleLabel,
        categoryLabel,
        keyword?.en ?? '',
        keyword?.fa ?? '',
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalizedQuery);
    });
  }, [normalizedQuery, roles, language.keywords, t]);

  const categoryLabel = (id: CategoryId) => t(categoryById(id).labelKey);

  return (
    <aside className="card palette-sidebar" aria-labelledby="palette-title">
      <div className="palette-heading">
        <h2 id="palette-title">{t('paletteTitle')}</h2>
        <p>{t('paletteHint')}</p>
      </div>

      <div className="field palette-search">
        <label htmlFor="palette-search-input" className="field-label">
          {t('paletteSearchLabel')}
        </label>
        <input
          id="palette-search-input"
          className="text-input text-input--search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('paletteSearchPlaceholder')}
          title={t('paletteSearchTip')}
          autoComplete="off"
          dir="auto"
        />
      </div>

      <button
        type="button"
        className={`palette-all ${activeCategory === 'all' ? 'is-active' : ''}`}
        aria-pressed={activeCategory === 'all'}
        onClick={() => onSelectCategory('all')}
        title={t('paletteSearchTip')}
      >
        <span className="palette-all__glyph" aria-hidden="true">
          ✦
        </span>
        <span className="palette-all__label">{t('paletteAll')}</span>
        <span className="palette-count">{formatNumber(totalWords)}</span>
      </button>

      {normalizedQuery ? (
        <div className="palette-results" role="region" aria-live="polite" aria-label={t('paletteResults')}>
          <p className="palette-section-label">{t('paletteResults')}</p>
          {results.length === 0 ? (
            <div className="palette-empty">
              <p>{t('paletteNoResults', { query: query.trim() })}</p>
              <button
                type="button"
                className="btn btn-secondary btn-small"
                onClick={() => setQuery('')}
              >
                {t('paletteShowAll')}
              </button>
            </div>
          ) : (
            <ul className="palette-result-list">
              {results.map((role) => {
                const category = categoryForRole(role);
                const keyword = language.keywords[role];
                const primary = keyword?.[language.keywordLanguage] ?? '';
                const roleLabel = t(`role_${role}` as MessageKey);
                return (
                  <li key={role}>
                    <button
                      type="button"
                      className="palette-result"
                      style={
                        {
                          '--jewel': category?.color ?? '#D4A017',
                        } as CSSProperties
                      }
                      onClick={() => {
                        setQuery('');
                        onFocusRole(role);
                      }}
                    >
                      <span className="palette-dot" aria-hidden="true" />
                      <span className="palette-result__text">
                        <span className="palette-result__name">{roleLabel}</span>
                        {category && (
                          <span className="palette-result__category">
                            {categoryLabel(category.id)}
                          </span>
                        )}
                      </span>
                      <code className="palette-result__word" dir="auto">
                        {primary}
                      </code>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      ) : (
        <>
          <div className="palette-pinned">
            <p className="palette-section-label">{t('palettePinned')}</p>
            {favorites.length === 0 ? (
              <p className="palette-pinned-empty">{t('paletteFavoritesEmpty')}</p>
            ) : (
              <div className="palette-pins">
                {favorites.map((id) => {
                  const category = categoryById(id);
                  const label = categoryLabel(id);
                  return (
                    <button
                      key={id}
                      type="button"
                      className={`palette-pin-chip ${
                        activeCategory === id ? 'is-active' : ''
                      }`}
                      style={{ '--jewel': category.color } as CSSProperties}
                      aria-pressed={activeCategory === id}
                      onClick={() => onSelectCategory(id)}
                    >
                      <span aria-hidden="true">{category.glyph}</span>
                      {label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="palette-categories">
            <p className="palette-section-label">{t('paletteCategories')}</p>
            {KEYWORD_CATEGORIES.map((category) => {
              const count = category.roles.filter((role) => role in language.keywords).length;
              const label = categoryLabel(category.id);
              const isFavorite = favorites.includes(category.id);
              const isActive = activeCategory === category.id;
              return (
                <div
                  key={category.id}
                  className={`palette-category ${isActive ? 'is-active' : ''}`}
                  style={{ '--jewel': category.color } as CSSProperties}
                >
                  <button
                    type="button"
                    className="palette-category__main"
                    aria-pressed={isActive}
                    onClick={() => onSelectCategory(isActive ? 'all' : category.id)}
                  >
                    <span className="palette-category__glyph" aria-hidden="true">
                      {category.glyph}
                    </span>
                    <span className="palette-category__label">{label}</span>
                    <span className="palette-count">{formatNumber(count)}</span>
                  </button>
                  <button
                    type="button"
                    className={`palette-pin ${isFavorite ? 'is-pinned' : ''}`}
                    aria-label={t(isFavorite ? 'unpinCategory' : 'pinCategory', {
                      name: label,
                    })}
                    aria-pressed={isFavorite}
                    onClick={() => onToggleFavorite(category.id)}
                  >
                    <span aria-hidden="true">{isFavorite ? '★' : '☆'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </>
      )}
    </aside>
  );
}
