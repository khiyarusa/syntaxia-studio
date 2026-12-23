import type { LocalizedText } from './bridge/types';

export type PrerequisiteStatus = 'ok' | 'optional' | 'missing';

export interface PrerequisiteItem {
  id: string;
  label: LocalizedText;
  detail: LocalizedText;
  status: PrerequisiteStatus;
  progress: number;
}

/** Stage 47: plain-language prerequisite check with progress values 0-100. */
export function checkPrerequisites(input: {
  platform: string;
  hasBuildTools?: boolean;
}): PrerequisiteItem[] {
  const desktop = input.platform !== 'web';
  return [
    {
      id: 'window-engine',
      label: { en: 'Window engine', fa: 'موتور پنجره' },
      detail: desktop
        ? {
            en: 'Windows 10/11 WebView2 is ready inside the desktop app.',
            fa: 'موتور نمایش ویندوز ۱۰/۱۱ داخل برنامهٔ دسکتاپ آماده است.',
          }
        : {
            en: 'You are in the browser preview. It runs right here with no extra install.',
            fa: 'تو در پیش‌نمایش مرورگر هستی. همین‌جا بدون نصب اضافه اجرا می‌شود.',
          },
      status: 'ok',
      progress: 100,
    },
    {
      id: 'offline-data',
      label: { en: 'Your saved work', fa: 'کار ذخیره‌شدهٔ تو' },
      detail: {
        en: 'Autosave, backup and recovery work offline on this device.',
        fa: 'ذخیرهٔ خودکار، نسخهٔ پشتیبان و بازیابی آفلاین روی همین دستگاه کار می‌کنند.',
      },
      status: 'ok',
      progress: 100,
    },
    {
      id: 'native-build-tools',
      label: { en: 'Building Windows files', fa: 'ساختن فایل‌های ویندوز' },
      detail:
        desktop && input.hasBuildTools === false
          ? {
              en: 'The optional builder tools are not set up yet. You can still design, run and share languages.',
              fa: 'ابزارهای اختیاری ساخت هنوز آماده نیستند. هنوز می‌توانی زبان بسازی، اجرا کنی و به اشتراک بگذاری.',
            }
          : {
              en: 'Optional builder tools are checked only when you build a native file.',
              fa: 'ابزارهای اختیاری ساخت فقط وقتی فایل بومی می‌سازی بررسی می‌شوند.',
            },
      status: 'optional',
      progress: desktop && input.hasBuildTools === false ? 35 : 100,
    },
  ];
}
