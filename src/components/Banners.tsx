import type { Diagnostic, UserError } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { catalogEntry } from '../errorCatalog';
import { sanitizeUserFacingText } from '../errors';
import { BrandMark } from './BrandMark';
import { AlertIcon, CheckIcon, CloseIcon, InfoIcon } from './Icons';
import { FriendlyUserError } from './FriendlyIssue';

export function RecoveryBanner({
  warnings,
  onDismiss,
}: {
  warnings: Diagnostic[];
  onDismiss: () => void;
}) {
  const { t, lang } = useI18n();
  return (
    <div className="banner banner--recovery" role="status">
      <span className="banner__icon" aria-hidden="true">
        <SparkleGlyph />
      </span>
      <div className="banner__body">
        <p className="banner__title">{t('recoveryTitle')}</p>
        <p className="banner__text">{t('recoveryBody')}</p>
        {warnings.length > 0 && (
          <details className="banner__details">
            <summary>{t('recoveryDetails')}</summary>
            <ul>
              {warnings.map((warning, index) => (
                <li key={`${warning.code}-${warning.path}-${index}`}>
                  {sanitizeUserFacingText(
                    warning.message[lang] || warning.message.en,
                    catalogEntry(warning.code).title[lang],
                  )}
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
      <button type="button" className="btn btn-secondary btn-small" onClick={onDismiss}>
        {t('dismiss')}
      </button>
    </div>
  );
}

export function SaveErrorBanner({
  error,
  onRetry,
}: {
  error: UserError;
  onRetry: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="banner banner--error" role="alert">
      <span className="banner__icon" aria-hidden="true">
        <AlertIcon size={22} />
      </span>
      <div className="banner__body">
        <p className="banner__title">{t('saveErrorTitle')}</p>
        <FriendlyUserError error={error} />
      </div>
      <button type="button" className="btn btn-primary btn-small" onClick={onRetry}>
        {t('retry')}
      </button>
    </div>
  );
}

export function LoadErrorView({
  error,
  onRetry,
  onStartFresh,
}: {
  error: UserError;
  onRetry: () => void;
  onStartFresh: () => void;
}) {
  const { t } = useI18n();
  return (
    <section className="state-view card" role="alert">
      <span className="state-view__icon state-view__icon--error" aria-hidden="true">
        <AlertIcon size={30} />
      </span>
      <h1>{t('loadErrorTitle')}</h1>
      <div className="state-view__message">
        <FriendlyUserError error={error} />
      </div>
      <div className="state-view__actions">
        <button type="button" className="btn btn-primary" onClick={onRetry}>
          {t('retry')}
        </button>
        <button type="button" className="btn btn-secondary" onClick={onStartFresh}>
          {t('startFresh')}
        </button>
      </div>
      <p className="state-view__note">
        <InfoIcon size={16} /> {t('startFreshNote')}
      </p>
    </section>
  );
}

export function LoadingView() {
  const { t } = useI18n();
  return (
    <section className="state-view splash-view" aria-live="polite" aria-busy="true">
      <span className="splash-view__mark">
        <BrandMark size={82} />
      </span>
      <h1 className="splash-view__name">{t('brand')}</h1>
      <p className="splash-view__tagline">{t('tagline')}</p>
      <span className="state-view__icon state-view__icon--loading" aria-hidden="true">
        <span className="spinner" />
      </span>
      <p className="state-view__message splash-view__status">{t('splashReadying')}</p>
    </section>
  );
}

export function SuccessBadge({ label }: { label: string }) {
  return (
    <span className="success-badge">
      <CheckIcon size={14} /> {label}
    </span>
  );
}

export function DismissButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button type="button" className="icon-button" onClick={onClick} aria-label={label}>
      <CloseIcon size={18} />
    </button>
  );
}

function SparkleGlyph() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d="m12 3 1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8L12 3Z" />
    </svg>
  );
}
