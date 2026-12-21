import { useMemo, useRef, useState } from 'react';
import type { ProjectFile } from '../bridge/types';
import { useI18n } from '../i18n/I18nProvider';
import {
  buildEmbedSnippet,
  buildShareUrl,
  encodeSharePayload,
  MAX_SHARE_ENCODED_LENGTH,
} from '../share';
import { Modal } from './Modal';
import { CheckIcon, CloseIcon } from './Icons';

interface ShareDialogProps {
  project: ProjectFile;
  onClose: () => void;
}

export function ShareDialog({ project, onClose }: ShareDialogProps) {
  const { t } = useI18n();
  const [copied, setCopied] = useState<'link' | 'embed' | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const linkRef = useRef<HTMLTextAreaElement>(null);
  const embedRef = useRef<HTMLTextAreaElement>(null);

  const { tooLong, link, snippet } = useMemo(() => {
    let encoded = '';
    try {
      encoded = encodeSharePayload(project);
    } catch {
      return { tooLong: true, link: '', snippet: '' };
    }
    if (encoded.length > MAX_SHARE_ENCODED_LENGTH) {
      return { tooLong: true, link: '', snippet: '' };
    }
    return {
      tooLong: false,
      link: buildShareUrl(project),
      snippet: buildEmbedSnippet(project),
    };
  }, [project]);

  const copy = async (value: string, which: 'link' | 'embed') => {
    setCopyFailed(false);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
      } else {
        const target = which === 'link' ? linkRef.current : embedRef.current;
        target?.select();
        if (!document.execCommand('copy')) throw new Error('copy unavailable');
      }
      setCopied(which);
    } catch {
      setCopied(null);
      setCopyFailed(true);
    }
  };

  return (
    <Modal titleId="share-title" onClose={onClose} className="share-dialog">
      <div className="dialog-heading">
        <h2 id="share-title">{t('shareTitle')}</h2>
        <button
          type="button"
          className="icon-button icon-button--small"
          onClick={onClose}
          aria-label={t('shareClose')}
        >
          <CloseIcon size={18} />
        </button>
      </div>
      <p className="share-intro">{t('shareIntro')}</p>

      {tooLong ? (
        <p className="banner banner--error share-too-long" role="alert">
          {t('shareTooLong')}
        </p>
      ) : (
        <>
          <label className="field share-field">
            <span className="field-label">{t('shareLinkLabel')}</span>
            <textarea
              ref={linkRef}
              className="input share-text"
              dir="ltr"
              readOnly
              rows={3}
              value={link}
              aria-label={t('shareLinkAria')}
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
          <div className="share-actions">
            <button
              type="button"
              className="btn btn-primary btn-small"
              onClick={() => void copy(link, 'link')}
            >
              {copied === 'link' ? (
                <>
                  <CheckIcon size={16} />
                  <span>{t('copiedLabel')}</span>
                </>
              ) : (
                t('copyButton')
              )}
            </button>
          </div>

          <label className="field share-field">
            <span className="field-label">{t('shareEmbedLabel')}</span>
            <textarea
              ref={embedRef}
              className="input share-text"
              dir="ltr"
              readOnly
              rows={4}
              value={snippet}
              aria-label={t('shareEmbedAria')}
              onFocus={(event) => event.currentTarget.select()}
            />
          </label>
          <div className="share-actions">
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => void copy(snippet, 'embed')}
            >
              {copied === 'embed' ? (
                <>
                  <CheckIcon size={16} />
                  <span>{t('copiedLabel')}</span>
                </>
              ) : (
                t('copyButton')
              )}
            </button>
          </div>
          <p className="field-hint">{t('shareEmbedHint')}</p>
        </>
      )}

      {copyFailed && (
        <p className="parser-issue__hint" role="alert">
          {t('copyFailed')}
        </p>
      )}

      <div className="dialog-actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          {t('shareDone')}
        </button>
      </div>
    </Modal>
  );
}
