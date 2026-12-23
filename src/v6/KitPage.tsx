import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { v5Text } from '../v5/v5Text';
import {
  V6Button,
  V6Card,
  V6Celebration,
  V6EmptyState,
  V6ErrorBanner,
  V6ListRow,
  V6Mascot,
  V6PanelShell,
  V6ProgressWhisper,
  V6Segmented,
  V6Select,
  V6Skeleton,
  V6Slider,
  V6TextInput,
  V6Toast,
  V6Toggle,
} from './kit';
import './kit.css';

export default function KitPage() {
  const { lang } = useI18n();
  const t = (key: Parameters<typeof v5Text>[1], params?: Record<string, string | number>) =>
    v5Text(lang, key, params);
  const [on, setOn] = useState(true);
  const [seg, setSeg] = useState<'gentle' | 'strict'>('gentle');
  const [slider, setSlider] = useState(2);
  const [name, setName] = useState('');
  const [sound, setSound] = useState('bell');
  const [toast, setToast] = useState(true);

  return (
    <main className="v5-app v6-kit" data-v6-kit="true">
      <header className="v6-kit__head">
        <h1>{t('kitTitle')}</h1>
        <p>{t('kitSubtitle')}</p>
      </header>
      <div className="v6-kit__grid">
        <section className="v6-kit__section">
          <h2>{t('kitButtons')}</h2>
          <div className="v5-choice-row">
            <V6Button variant="primary">{t('kitPrimary')}</V6Button>
            <V6Button variant="ghost">{t('kitGhost')}</V6Button>
            <V6Button variant="quiet">{t('kitQuiet')}</V6Button>
            <V6Button variant="danger">{t('kitDanger')}</V6Button>
          </div>
        </section>
        <section className="v6-kit__section">
          <h2>{t('kitCards')}</h2>
          <V6Card
            title={t('kitCardTitle')}
            hint={t('kitCardHint')}
            icon="✦"
            primary
            onClick={() => undefined}
          />
        </section>
        <section className="v6-kit__section">
          <h2>{t('kitPanel')}</h2>
          <V6PanelShell
            title={t('kitPanelTitle')}
            hint={t('kitPanelHint')}
            closeLabel={t('kitClose')}
            onClose={() => undefined}
          >
            <p className="v6-hint">{t('kitPanelHint')}</p>
          </V6PanelShell>
        </section>
        <section className="v6-kit__section">
          <h2>{t('kitControls')}</h2>
          <V6Toggle label={t('kitToggleLabel')} hint={t('kitToggleHint')} checked={on} onChange={setOn} />
          <V6Segmented
            label={t('kitSegLabel')}
            value={seg}
            onChange={setSeg}
            options={[
              { value: 'gentle', label: t('kitSegA') },
              { value: 'strict', label: t('kitSegB') },
            ]}
          />
          <V6Slider
            label={t('kitSliderLabel')}
            min={1}
            max={5}
            value={slider}
            valueLabel={t('kitSliderValue', { value: slider })}
            onChange={setSlider}
          />
          <V6TextInput
            label={t('kitInputLabel')}
            value={name}
            placeholder={t('kitInputPlaceholder')}
            onChange={setName}
          />
          <V6Select
            label={t('kitSelectLabel')}
            value={sound}
            onChange={setSound}
            options={[
              { value: 'bell', label: t('kitSelectA') },
              { value: 'drum', label: t('kitSelectB') },
            ]}
          />
          <V6ListRow
            label={t('kitInputLabel')}
            hint={t('kitListHint')}
            onSelect={() => undefined}
            onRemove={() => undefined}
            removeLabel={t('kitRemove')}
          />
        </section>
        <section className="v6-kit__section">
          <h2>{t('kitFeedback')}</h2>
          <V6EmptyState
            title={t('kitEmptyTitle')}
            body={t('kitEmptyBody')}
            actionLabel={t('kitEmptyAction')}
            onAction={() => undefined}
            icon="✦"
          />
          <V6Skeleton label={t('kitSkeleton')} />
          <V6ProgressWhisper current={2} total={5} label={t('kitProgress', { current: 2, total: 5 })} />
          {toast ? (
            <V6Toast
              message={t('kitToastMsg')}
              actionLabel={t('kitToastUndo')}
              onAction={() => undefined}
              onDismiss={() => setToast(false)}
            />
          ) : null}
          <V6ErrorBanner
            message={t('kitError')}
            actionLabel={t('kitErrorFix')}
            onAction={() => undefined}
          />
        </section>
        <section className="v6-kit__section">
          <h2>{t('kitMascotLabel')}</h2>
          <div className="v5-choice-row">
            <V6Mascot label={t('kitMascotLabel')} mood="idle" size={84} />
            <V6Mascot label={t('kitMascotLabel')} mood="celebrate" size={84} />
          </div>
          <V6Celebration label={t('kitCelebration')} />
        </section>
      </div>
    </main>
  );
}
