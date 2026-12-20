import type { Diagnostic, FixAction } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { CheckIcon, SparkleIcon, WandIcon } from './Icons';

interface ChecksPanelProps {
  diagnostics: Diagnostic[];
  onApplyFix: (action: FixAction) => void;
}

export function ChecksPanel({ diagnostics, onApplyFix }: ChecksPanelProps) {
  const { t, lang } = useI18n();
  const errors = diagnostics.filter((diagnostic) => diagnostic.severity === 'error');
  const warnings = diagnostics.filter(
    (diagnostic) => diagnostic.severity === 'warning',
  );

  return (
    <aside className="card checks-card" aria-labelledby="checks-heading">
      <div className="checks-heading">
        <h2 id="checks-heading">{t('checksTitle')}</h2>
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

      {diagnostics.length === 0 ? (
        <div className="checks-empty">
          <span className="checks-empty__icon" aria-hidden="true">
            <CheckIcon size={26} />
          </span>
          <div>
            <h3>{t('checksAllGoodTitle')}</h3>
            <p>{t('checksAllGoodBody')}</p>
          </div>
          <SparkleIcon className="checks-empty__sparkle" size={20} />
        </div>
      ) : (
        <ul className="diagnostic-list">
          {diagnostics.map((diagnostic, index) => (
            <li
              key={`${diagnostic.code}-${diagnostic.path}-${index}`}
              className={`diagnostic diagnostic--${diagnostic.severity}`}
            >
              <div className="diagnostic__top">
                <span className="diagnostic__dot" aria-hidden="true" />
                <code className="diagnostic__code">{diagnostic.code}</code>
                <span className="diagnostic__path" dir="ltr">
                  {diagnostic.path}
                </span>
              </div>
              <p className="diagnostic__message">{diagnostic.message[lang]}</p>
              {diagnostic.fix && (
                <button
                  type="button"
                  className="btn btn-fix"
                  onClick={() => onApplyFix(diagnostic.fix!.action)}
                >
                  <WandIcon size={16} />
                  <span>
                    {t('fixButton', { label: diagnostic.fix.label[lang] })}
                  </span>
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}
