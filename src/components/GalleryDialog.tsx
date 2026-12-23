import { useCallback, useEffect, useMemo, useState } from 'react';
import type { ProjectBridge, RunResult } from '../bridge/types';
import { normalizeUserError } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import {
  addImportedEntry,
  allGalleryEntries,
  applyRating,
  displayedRating,
  emptyGalleryState,
  exportGalleryBundle,
  galleryVersions,
  parseGalleryBundle,
  type GalleryEntry,
  type GalleryExample,
  type GalleryState,
} from '../gallery';
import { Modal } from './Modal';
import { CloseIcon } from './Icons';
import { HumanErrorCard } from './HumanErrorCard';

interface GalleryDialogProps {
  bridge: ProjectBridge;
  onClose: () => void;
  onUse: (entry: GalleryEntry) => void;
}

type SortMode = 'featured' | 'rating' | 'name';

export function GalleryDialog({ bridge, onClose, onUse }: GalleryDialogProps) {
  const { t, lang, formatNumber } = useI18n();
  const [state, setState] = useState<GalleryState>(emptyGalleryState());
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<SortMode>('featured');
  const [outputs, setOutputs] = useState<Record<string, RunResult>>({});
  const [runningKey, setRunningKey] = useState<string | null>(null);
  const [bundleText, setBundleText] = useState('');
  const [importMessage, setImportMessage] = useState<{ ok: boolean; text: string } | null>(
    null,
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [ratingError, setRatingError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void bridge.loadGalleryState().then((loaded) => {
      if (!cancelled) setState(loaded);
    });
    return () => {
      cancelled = true;
    };
  }, [bridge]);

  const persist = useCallback(
    async (next: GalleryState) => {
      setState(next);
      try {
        await bridge.saveGalleryState(next);
        setSaveError(null);
      } catch (error) {
        const normalized = normalizeUserError(error);
        setSaveError(lang === 'fa' ? normalized.messageFa : normalized.messageEn);
      }
    },
    [bridge, lang],
  );

  const entries = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = allGalleryEntries(state).filter((entry) => {
      if (!query) return true;
      const haystack = [
        entry.id,
        entry.language.name,
        entry.author,
        ...entry.tags,
        entry.language.description.en,
        entry.language.description.fa,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
    return [...list].sort((a, b) => {
      if (sort === 'rating') {
        return displayedRating(b, state.ratings[b.id]) - displayedRating(a, state.ratings[a.id]);
      }
      if (sort === 'name') {
        return a.language.name.localeCompare(b.language.name);
      }
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return displayedRating(b, state.ratings[b.id]) - displayedRating(a, state.ratings[a.id]);
    });
  }, [search, sort, state]);

  const rate = (entryId: string, stars: number) => {
    const rated = applyRating(state, entryId, stars);
    if (!rated.ok) {
      setRatingError(rated.error ? (lang === 'fa' ? rated.error.fa : rated.error.en) : '');
      return;
    }
    setRatingError(null);
    void persist(rated.state);
  };

  const runExample = async (entry: GalleryEntry, example: GalleryExample) => {
    const key = `${entry.id}:${example.id}`;
    setRunningKey(key);
    try {
      const result = await bridge.runProgram(entry.language, example.source);
      setOutputs((current) => ({ ...current, [key]: result }));
    } finally {
      setRunningKey(null);
    }
  };

  const copyBundle = async (entry: GalleryEntry) => {
    const text = exportGalleryBundle(entry);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(entry.id);
    } catch {
      setBundleText(text);
      setImportMessage({ ok: false, text: t('galleryCopyFailed') });
    }
  };

  const importBundle = () => {
    const parsed = parseGalleryBundle(bundleText);
    if (!parsed.ok) {
      setImportMessage({ ok: false, text: parsed.error[lang] });
      return;
    }
    const added = addImportedEntry(state, parsed.entry);
    if (!added.ok) {
      setImportMessage({
        ok: false,
        text: (added.error?.[lang] ?? t('galleryImportFailed')),
      });
      return;
    }
    void persist(added.state);
    setBundleText('');
    setImportMessage({
      ok: true,
      text: t('galleryImported', { name: parsed.entry.language.name }),
    });
  };

  return (
    <Modal titleId="gallery-title" onClose={onClose} className="gallery-dialog">
      <div className="dialog-heading">
        <div>
          <h2 id="gallery-title">{t('galleryTitle')}</h2>
        </div>
        <button
          type="button"
          className="icon-button icon-button--small"
          onClick={onClose}
          aria-label={t('shareClose')}
        >
          <CloseIcon size={18} />
        </button>
      </div>
      <p className="gallery-intro">{t('galleryIntro')}</p>

      <div className="gallery-toolbar">
        <label className="field gallery-search">
          <span className="field-label">{t('gallerySearchLabel')}</span>
          <input
            type="search"
            className="input"
            placeholder={t('gallerySearchPlaceholder')}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className="field gallery-sort">
          <span className="field-label">{t('gallerySortLabel')}</span>
          <select
            className="input"
            value={sort}
            onChange={(event) => setSort(event.target.value as SortMode)}
          >
            <option value="featured">{t('gallerySortFeatured')}</option>
            <option value="rating">{t('gallerySortRating')}</option>
            <option value="name">{t('gallerySortName')}</option>
          </select>
        </label>
      </div>

      {saveError && (
        <p className="parser-issue__hint" role="alert">
          {t('gallerySaveError')} {saveError}
        </p>
      )}
      {ratingError && (
        <p className="parser-issue__hint" role="alert">
          {ratingError}
        </p>
      )}
      {(state.queue?.length ?? 0) > 0 && (
        <p className="field-hint">
          {t('galleryQueuePending', { count: formatNumber(state.queue?.length ?? 0) })}
        </p>
      )}

      <div className="gallery-list">
        {entries.length === 0 ? (
          <p className="playground-empty">{t('galleryEmpty')}</p>
        ) : (
          entries.map((entry) => {
            const userRating = state.ratings[entry.id];
            const avg = displayedRating(entry, userRating);
            const isImported = !allGalleryEntries(emptyGalleryState()).some(
              (item) => item.id === entry.id,
            );
            return (
              <article key={entry.id} className="gallery-card">
                <div className="gallery-card__head">
                  <div>
                    <h3>{entry.language.name}</h3>
                    <p className="gallery-card__meta">
                      {t('galleryBy', { author: entry.author })} · {entry.license} ·{' '}
                      {t('galleryVersionLabel', {
                        versions: formatNumber(galleryVersions(state, entry).length),
                      })}
                      {isImported && (
                        <span className="package-badge">{t('galleryImportedBadge')}</span>
                      )}
                    </p>
                  </div>
                  {entry.featured && (
                    <span className="gallery-featured">{t('galleryFeatured')}</span>
                  )}
                </div>
                <p className="gallery-card__desc">{entry.language.description[lang]}</p>
                <ul className="gallery-tags" aria-label={t('gallerySortLabel')}>
                  {entry.tags.map((tag) => (
                    <li key={tag}>{tag}</li>
                  ))}
                </ul>

                <div className="gallery-rating">
                  <span className="gallery-rating__summary">
                    {t('galleryRatingLabel', {
                      avg: formatNumber(avg.toFixed(1)),
                      count: formatNumber(entry.rating.count),
                    })}
                  </span>
                  <div
                    className="gallery-stars"
                    role="group"
                    aria-label={t('galleryYourRating')}
                  >
                    {[1, 2, 3, 4, 5].map((stars) => (
                      <button
                        key={stars}
                        type="button"
                        className={`gallery-star ${userRating && stars <= userRating ? 'is-on' : ''}`}
                        aria-label={t('galleryRateStars', { stars: formatNumber(stars) })}
                        aria-pressed={userRating === stars}
                        onClick={() => rate(entry.id, stars)}
                      >
                        {stars <= Math.round(avg) ? '★' : '☆'}
                      </button>
                    ))}
                    <span className="gallery-rating__mine">
                      {t('galleryYourRating')}:{' '}
                      {userRating ? formatNumber(userRating) : '—'}
                    </span>
                  </div>
                </div>

                <div className="gallery-examples">
                  {entry.examples.map((example) => {
                    const key = `${entry.id}:${example.id}`;
                    const output = outputs[key];
                    return (
                      <div key={example.id} className="gallery-example">
                        <h4>{example.title[lang]}</h4>
                        <p>{example.description[lang]}</p>
                        <pre className="docs-code" dir="ltr" tabIndex={0}>
                          <code>{example.source}</code>
                        </pre>
                        <div className="docs-actions">
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => void runExample(entry, example)}
                            disabled={runningKey !== null}
                          >
                            {runningKey === key ? t('docsRunning') : t('galleryRunExample')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary btn-small"
                            onClick={() => onUse(entry)}
                          >
                            {t('galleryUseLanguage')}
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => void copyBundle(entry)}
                          >
                            {copiedId === entry.id ? t('galleryCopied') : t('galleryCopyBundle')}
                          </button>
                        </div>
                        {output && (
                          <div
                            className={`docs-output ${output.ok ? '' : 'docs-output--error'}`}
                            role="status"
                            aria-live="polite"
                          >
                            <span className="docs-output__label">
                              {t('galleryExampleResult')}
                            </span>
                            {output.ok ? (
                              <pre dir="ltr">
                                {output.output.length > 0
                                  ? output.output.join('\n')
                                  : t('docsNoOutput')}
                              </pre>
                            ) : (
                              <div className="friendly-issue-list">
                                {output.diagnostics.map((diagnostic, index) => (
                                  <HumanErrorCard
                                    key={`${diagnostic.code}-${index}`}
                                    diagnostic={diagnostic}
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })
        )}
      </div>

      <details className="gallery-share parser-details">
        <summary>{t('galleryShareTitle')}</summary>
        <p className="field-hint">{t('galleryShareHint')}</p>
        <label className="field share-field">
          <span className="field-label">{t('galleryBundleLabel')}</span>
          <textarea
            className="input share-text"
            dir="ltr"
            rows={5}
            value={bundleText}
            onChange={(event) => setBundleText(event.target.value)}
            aria-label={t('galleryBundleLabel')}
          />
        </label>
        <div className="docs-actions">
          <button
            type="button"
            className="btn btn-primary btn-small"
            onClick={importBundle}
            disabled={!bundleText.trim()}
          >
            {t('galleryImportButton')}
          </button>
        </div>
        {importMessage && (
          <p
            className={importMessage.ok ? 'parser-success__meta' : 'parser-issue__hint'}
            role={importMessage.ok ? 'status' : 'alert'}
          >
            {importMessage.text}
          </p>
        )}
      </details>

      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {t('shareDone')}
        </button>
      </div>
    </Modal>
  );
}
