import type { Diagnostic, FixAction } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { HelpTip } from './HelpTip';
import { CheckIcon, SparkleIcon } from './Icons';
import { HumanErrorCard } from './HumanErrorCard';

interface ChecksPanelProps {
  diagnostics: Diagnostic[];
  onApplyFix: (action: FixAction) => void;
}

export function ChecksPanel({ diagnostics, onApplyFix }: ChecksPanelProps) {
  const { t } = useI18n();
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === 'error');
  const warnings = diagnostics.filter(
    (diagnostic) => diagnostic.severity === 'warning',
  );

  return (
    <aside id="checkup" tabIndex={-1} data-quest-target="checks" className="card checks-card" aria-labelledby="checks-heading">
      <div className="checks-heading">
        <h2 id="checks-heading">{t('checksTitle')}</h2>
        <HelpTip helpId="panel_checks" />
        <div className="checks-badges" role="status" aria-live="polite">
          {errors.length > 0 && (
            <span className="badge badge--error">
              {t(errors.length === 1 ? 'checksErrorsOne' : 'checksErrorsMany', {
                count: errors.length,
              })}
            </span>
          )}
          {warnings.length > 0 && (
            <span className="badge badge--warning">
              {t(
                warnings.length === 1
                  ? 'checksWarningsOne'
                  : 'checksWarningsMany',
                { count: warnings.length },
              )}
            </span>
          )}
        </div>
      </div>

      <p className="field-hint checks-save-note">{t('checksSaveSafeNote')}</p>

      {diagnostics.length === 0 ? (
        <div className="checks-empty">
          <span className="checks-empty__icon" aria-hidden="true">
            <CheckIcon size={22} />
          </span>
          <div>
            <h3>{t('checksAllGoodTitle')}</h3>
            <p>{t('checksAllGoodBody')}</p>
          </div>
          <SparkleIcon className="checks-empty__sparkle" size={22} />
        </div>
      ) : (
        <div className="diagnostic-list">
          {diagnostics.map((diagnostic, index) => (
            <HumanErrorCard
              key={`${diagnostic.code}-${diagnostic.path}-${index}`}
              diagnostic={diagnostic}
              onApplyLanguageFix={onApplyFix}
            />
          ))}
        </div>
      )}
    </aside>
  );
}
