import { useI18n } from '../i18n/I18nProvider';
import { Modal } from './Modal';
import { CloseIcon } from './Icons';

interface ShortcutsDialogProps {
  onClose: () => void;
}

export function ShortcutsDialog({ onClose }: ShortcutsDialogProps) {
  const { t } = useI18n();

  const rows: Array<{ label: string; keys: string[][] }> = [
    { label: t('shortcutUndo'), keys: [['Ctrl', '⌘'], ['Z']] },
    { label: t('shortcutRedo'), keys: [['Ctrl', '⌘'], ['Shift'], ['Z']] },
    { label: t('shortcutSave'), keys: [['Ctrl', '⌘'], ['S']] },
    { label: t('shortcutRun'), keys: [['Ctrl', '⌘'], ['Enter']] },
    { label: t('shortcutBlockMove'), keys: [['Alt'], ['↑', '↓']] },
    { label: t('shortcutBlockNest'), keys: [['Alt'], ['←', '→']] },
    { label: t('shortcutBlockDelete'), keys: [['Ctrl', '⌘'], ['Delete']] },
    { label: t('shortcutBlockSelect'), keys: [['Space']] },
    { label: t('shortcutHelp'), keys: [['?']] },
    { label: t('shortcutClose'), keys: [['Esc']] },
  ];

  return (
    <Modal titleId="shortcuts-title" onClose={onClose} className="shortcuts-dialog">
      <div className="dialog-heading">
        <h2 id="shortcuts-title">{t('shortcutsTitle')}</h2>
        <button
          type="button"
          className="icon-button icon-button--small"
          onClick={onClose}
          aria-label={t('shortcutsClose')}
        >
          <CloseIcon size={18} />
        </button>
      </div>
      <p className="dialog-intro">{t('shortcutsIntro')}</p>
      <dl className="shortcut-list">
        {rows.map((row) => (
          <div className="shortcut-row" key={row.label}>
            <dt>{row.label}</dt>
            <dd>
              {row.keys.map((alternatives, index) => (
                <span className="shortcut-combo" key={alternatives.join('-')}>
                  {index > 0 && <span className="shortcut-plus">+</span>}
                  {alternatives.map((key, altIndex) => (
                    <span key={key}>
                      {altIndex > 0 && <span className="shortcut-slash">/</span>}
                      <kbd>{key}</kbd>
                    </span>
                  ))}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
      <div className="dialog-actions">
        <button type="button" className="btn btn-primary" onClick={onClose}>
          {t('settingsDone')}
        </button>
      </div>
    </Modal>
  );
}
