import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { dictionaries, type MessageKey } from './translations';
import { dirFor, formatNumber, type UiLanguage } from './format';

const STORAGE_KEY = 'syntaxia.studio.lang';

interface I18nContextValue {
  lang: UiLanguage;
  dir: 'ltr' | 'rtl';
  setLang: (lang: UiLanguage) => void;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  formatNumber: (value: number | string) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readStoredLang(): UiLanguage {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored === 'fa' || stored === 'en') return stored;
  } catch {
    // Storage may be unavailable in tests or hardened browsers.
  }
  return 'en';
}

export function I18nProvider({
  children,
  initialLang,
}: {
  children: ReactNode;
  initialLang?: UiLanguage;
}) {
  const [lang, setLangState] = useState<UiLanguage>(() => initialLang ?? readStoredLang());

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = dirFor(lang);
    try {
      window.localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Language choice still applies for this session.
    }
  }, [lang]);

  const setLang = useCallback((next: UiLanguage) => {
    setLangState(next);
  }, []);

  const t = useCallback(
    (key: MessageKey, params?: Record<string, string | number>) => {
      const template = dictionaries[lang][key];
      if (!params) return template;
      return template.replace(/\{(\w+)\}/g, (match, name: string) => {
        const value = params[name];
        if (value === undefined) return match;
        if (typeof value === 'number') return formatNumber(value, lang);
        return String(value);
      });
    },
    [lang],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      dir: dirFor(lang),
      setLang,
      t,
      formatNumber: (input) => formatNumber(input, lang),
    }),
    [lang, setLang, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nContextValue {
  const context = useContext(I18nContext);
  if (!context) {
    throw new Error('useI18n must be used inside I18nProvider');
  }
  return context;
}

export type { MessageKey, UiLanguage };
