import type { AppInfo } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import { BrandMark } from './BrandMark';
import { CloseIcon } from './Icons';
import { Modal } from './Modal';

interface AboutDialogProps {
  info: AppInfo | null;
  onClose: () => void;
}

export function AboutDialog({ info, onClose }: AboutDialogProps) {
  const { t, formatNumber } = useI18n();
  const web = info?.platform === 'web';
  return (
    <Modal titleId="about-title" onClose={onClose} className="about-dialog">
      <div className="dialog-heading">
        <h2 id="about-title">{t('aboutTitle')}</h2>
        <button
          type="button"
          className="icon-button icon-button--small"
          onClick={onClose}
          aria-label={t('shortcutsClose')}
        >
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="about-hero">
        <span className="about-hero__mark">
          <BrandMark size={72} />
        </span>
        <div>
          <p className="about-hero__name">{t('brand')}</p>
          <p className="about-hero__tagline">{t('tagline')}</p>
        </div>
      </div>

      <p className="about-intro">{t('aboutIntro')}</p>

      <dl className="about-facts">
        <div>
          <dt>{t('aboutVersion')}</dt>
          <dd dir="ltr">{info?.version ?? '—'}</dd>
        </div>
        <div>
          <dt>{t('aboutPlatform')}</dt>
          <dd>{web ? t('aboutPlatformWeb') : t('aboutPlatformDesktop')}</dd>
        </div>
        <div>
          <dt>{t('aboutFileVersion')}</dt>
          <dd>
            {t('aboutFileVersionValue', {
              version: formatNumber(info?.projectFormatVersion ?? 1),
              ir: formatNumber(info?.irVersion ?? 1),
            })}
          </dd>
        </div>
        <div>
          <dt>{t('aboutLicense')}</dt>
          <dd dir="ltr">MIT OR Apache-2.0</dd>
        </div>
      </dl>

      <ul className="about-badges" aria-label={t('aboutHighlights')}>
        <li>{t('aboutOfflineBadge')}</li>
        <li>{t('aboutNoAccountBadge')}</li>
        <li>{t('aboutBilingualBadge')}</li>
        <li>{t('aboutWindowsBadge')}</li>
      </ul>

      <p className="about-note">{t('aboutOfflineNote')}</p>

      <section className="about-creator" data-v7-creator aria-label={t('aboutTitle')}>
        <p>{t('aboutCreatorMade')}</p>
        <p>
          {t('aboutCreatorTelegram')}{' '}
          <bdi dir="ltr" className="about-creator__handle">@mozrd</bdi>
        </p>
      </section>

      <div className="dialog-actions">
        <button type="button" className="btn btn-primary" onClick={onClose}>
          {t('settingsDone')}
        </button>
      </div>
    </Modal>
  );
}
