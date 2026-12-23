import type { LanguageDefinition, PackKey } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { HelpTip } from './HelpTip';
import { PACKS } from '../packs';

interface PacksPanelProps {
  language: LanguageDefinition;
  onPackChange: (pack: PackKey, value: boolean) => void;
}

export function PacksPanel({ language, onPackChange }: PacksPanelProps) {
  const { t, lang, formatNumber } = useI18n();

  return (
    <section className="card packs-card" aria-labelledby="packs-title">
      <div className="card-heading packs-heading">
        <div>
          <h2 id="packs-title">{t('packsTitle')}</h2>
          <p>{t('packsIntro')}</p>
          <HelpTip helpId="panel_packs" />
        </div>
      </div>
      <div className="packs-grid">
        {PACKS.map((pack) => {
          const stable = pack.status === 'stable';
          const enabled = language.packs?.[pack.id] ?? false;
          return (
            <article
              key={pack.id}
              className={`pack-card ${enabled && stable ? 'is-on' : ''} ${
                stable ? '' : 'is-planned'
              }`}
            >
              <div className="pack-card__top">
                <h3>{pack.name[lang]}</h3>
                <span className={`pack-badge ${stable ? 'pack-badge--ready' : 'pack-badge--planned'}`}>
                  {stable
                    ? t('packStable')
                    : t('packPlanned', { stage: formatNumber(Number(pack.stage)) })}
                </span>
              </div>
              <p className="pack-desc">{pack.description[lang]}</p>
              {stable ? (
                <label className="pack-toggle">
                  <span className="switch">
                    <input
                      type="checkbox"
                      aria-label={t('packToggleAria', { name: pack.name[lang] })}
                      checked={enabled}
                      onChange={(event) => onPackChange(pack.id, event.target.checked)}
                    />
                    <span className="switch__track" aria-hidden="true">
                      <span className="switch__thumb" />
                    </span>
                  </span>
                  <span className="pack-toggle__label">
                    {enabled ? t('packEnabled') : t('packDisabled')}
                  </span>
                </label>
              ) : (
                <p className="pack-planned-note">{t('packPlannedNote')}</p>
              )}
              {pack.functions.length > 0 && (
                <details className="parser-details pack-details">
                  <summary>
                    {t('packFunctionsLabel')} ({formatNumber(pack.functions.length)})
                  </summary>
                  <div className="pack-fn-list">
                    {pack.functions.map((fn) => (
                      <code key={fn} dir="ltr">
                        {fn}
                      </code>
                    ))}
                  </div>
                </details>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
