import { useI18n } from '../i18n/I18nProvider';
import { checkPrerequisites } from '../prerequisites';

interface PrerequisitesPanelProps {
  platform: string;
  hasBuildTools?: boolean;
}

/** Shows plain-language readiness and progress; beginners never see a terminal. */
export function PrerequisitesPanel({ platform, hasBuildTools }: PrerequisitesPanelProps) {
  const { t, lang, formatNumber } = useI18n();
  const items = checkPrerequisites({ platform, hasBuildTools });
  return (
    <section className="prerequisites-panel" aria-labelledby="prerequisites-title">
      <h3 id="prerequisites-title">{t('prerequisitesTitle')}</h3>
      <ul className="prerequisites-list">
        {items.map((item) => (
          <li key={item.id} className={`prerequisite-item is-${item.status}`}>
            <div className="prerequisite-item__head">
              <strong>{item.label[lang]}</strong>
              <span>{t('prerequisitesPercent', { percent: formatNumber(item.progress) })}</span>
            </div>
            <progress value={item.progress} max={100} aria-label={item.label[lang]} />
            <p className="field-hint">{item.detail[lang]}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
