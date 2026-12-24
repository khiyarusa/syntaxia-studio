import { useState } from 'react';
import { useI18n } from '../i18n/I18nProvider';
import { v5Text } from '../v5/v5Text';
import {
  AutoDir,
  Bdi,
  BodyText,
  Label,
  PanelTitle,
  TipText,
  V7Button,
  V7CanvasBackground,
  V7GoldThread,
  V7IconButton,
  V7Input,
  V7Panel,
  V7Select,
  V7Tip,
  V7Toast,
  V7Toggle,
} from './primitives';

const LONG_EN =
  'Drag a block onto this quiet canvas and press Run to hear what your language says.';
const LONG_FA =
  'یک بلوک را روی این صفحه بکش و دکمهٔ اجرا را بزن تا بشنوی زبانت چه می‌گوید و چه چیزی یاد گرفته است.';

export default function V7KitPage() {
  const { lang } = useI18n();
  const t = (key: Parameters<typeof v5Text>[1]) => v5Text(lang, key);
  const [on, setOn] = useState(true);
  const [name, setName] = useState('');
  const [choice, setChoice] = useState('one');
  return (
    <main className="v5-app v7-kit" data-v7-kit="true">
      <header className="v7-kit__head">
        <h1 className="v7-text">{lang === 'fa' ? 'ابزارهای طراحی ۵٫۰' : 'Design System 5.0 primitives'}</h1>
        <BodyText>{lang === 'fa' ? LONG_FA : LONG_EN}</BodyText>
      </header>
      <div className="v7-kit__grid">
        <section className="v7-kit__card" data-primitive="text">
          <PanelTitle>{lang === 'fa' ? 'متن‌ها' : 'Text primitives'}</PanelTitle>
          <Label>{lang === 'fa' ? 'برچسب کوتاه' : 'Short label'}</Label>
          <BodyText>{lang === 'fa' ? LONG_FA : LONG_EN}</BodyText>
          <TipText>{lang === 'fa' ? LONG_FA : LONG_EN}</TipText>
          <p className="v7-text" dir="rtl">
            <Bdi>@mozrd</Bdi> — {lang === 'fa' ? 'دست‌خط سازنده' : 'creator handle inside a sentence'}
          </p>
          <AutoDir as="p" className="v7-text">
            {lang === 'fa' ? 'زبانِ من' : 'My Language'}
          </AutoDir>
        </section>
        <section className="v7-kit__card" data-primitive="buttons">
          <PanelTitle>{lang === 'fa' ? 'دکمه‌ها' : 'Buttons'}</PanelTitle>
          <div className="v7-kit__row">
            <V7Button>{lang === 'fa' ? 'اجرا کن' : 'Run it'}</V7Button>
            <V7Button variant="quiet">{lang === 'fa' ? 'آرام' : 'Quiet'}</V7Button>
            <V7Button variant="danger">{lang === 'fa' ? 'پاک کن' : 'Delete'}</V7Button>
            <V7IconButton label={lang === 'fa' ? 'بستن' : 'Close'} icon="×" />
          </div>
        </section>
        <section className="v7-kit__card" data-primitive="form">
          <PanelTitle>{lang === 'fa' ? 'فرم‌ها' : 'Inputs'}</PanelTitle>
          <V7Input label={lang === 'fa' ? 'نام زبان' : 'Language name'} value={name} onChange={setName} />
          <V7Select
            label={lang === 'fa' ? 'حالت' : 'Mode'}
            value={choice}
            onChange={setChoice}
            options={[
              { value: 'one', label: lang === 'fa' ? 'اول' : 'First' },
              { value: 'two', label: lang === 'fa' ? 'دوم' : 'Second' },
            ]}
          />
          <V7Toggle label={lang === 'fa' ? 'راهنماها روشن باشند' : 'Tips are on'} checked={on} onChange={setOn} />
        </section>
        <section className="v7-kit__card" data-primitive="narrow">
          <PanelTitle>{lang === 'fa' ? 'در تنگ‌ترین جای مجاز' : 'Narrowest allowed box'}</PanelTitle>
          <div className="v7-kit__narrow">
            <BodyText>{lang === 'fa' ? LONG_FA : LONG_EN}</BodyText>
            <TipText>{lang === 'fa' ? LONG_FA : LONG_EN}</TipText>
            <V7Button>{lang === 'fa' ? 'دکمهٔ طولانی در کادر باریک' : 'A longer button label in a narrow box'}</V7Button>
          </div>
        </section>
        <section className="v7-kit__card" data-primitive="panel">
          <V7Panel title={lang === 'fa' ? 'پنل شناور' : 'Floating panel'} closeLabel={t('closePanel')} onClose={() => undefined}>
            <BodyText>{lang === 'fa' ? LONG_FA : LONG_EN}</BodyText>
            <V7GoldThread />
            <V7Tip dismissLabel={t('closePanel')} onDismiss={() => undefined}>
              {lang === 'fa' ? LONG_FA : LONG_EN}
            </V7Tip>
            <V7Toast>{lang === 'fa' ? 'ذخیره شد.' : 'Saved.'}</V7Toast>
          </V7Panel>
        </section>
        <section className="v7-kit__card" data-primitive="canvas">
          <PanelTitle>{lang === 'fa' ? 'پس‌زمینهٔ بوم' : 'Canvas background'}</PanelTitle>
          <V7CanvasBackground>
            <div className="v7-kit__canvas-demo">
              <BodyText>{lang === 'fa' ? LONG_FA : LONG_EN}</BodyText>
            </div>
          </V7CanvasBackground>
        </section>
      </div>
    </main>
  );
}
