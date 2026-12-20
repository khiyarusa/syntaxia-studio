import type { ProjectFile } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { ChevronIcon } from './Icons';

export function ExpertPanel({ project }: { project: ProjectFile }) {
  const { t } = useI18n();
  return (
    <details className="card expert-card">
      <summary>
        <span>{t('expertSummary')}</span>
        <ChevronIcon className="expert-card__chevron" size={18} />
      </summary>
      <p className="expert-card__hint">{t('expertHint')}</p>
      <pre className="ir-preview" dir="ltr" tabIndex={0} aria-label="Language Definition IR JSON">
        {JSON.stringify(project, null, 2)}
      </pre>
    </details>
  );
}
