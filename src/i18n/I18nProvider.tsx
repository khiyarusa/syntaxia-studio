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
import {
  applyHighContrast,
  readHighContrast,
  saveHighContrast,
} from '../design/contrastMode';
import {
  applyQuality,
  readQualityPreference,
  resolveQuality,
  saveQualityPreference,
  type AdaptiveQualityPreference,
  type ResolvedQuality,
} from '../design/adaptiveQuality';
import {
  applyDensity,
  isDensityMode,
  readDensity,
  saveDensity,
  type DensityMode,
} from '../design/density';
import {
  applyTheme,
  isThemePreference,
  readThemePreference,
  resolveTheme,
  saveThemePreference,
  systemPrefersDark,
  type ResolvedTheme,
  type ThemePreference,
} from '../design/theme';

const LANG_STORAGE_KEY = 'syntaxia.studio.lang';
const NUMERALS_STORAGE_KEY = 'syntaxia.studio.numerals';
export const ADVANCED_STORAGE_KEY = 'syntaxia.studio.v2.advanced';
export const WELCOME_STORAGE_KEY = 'syntaxia.studio.v2.welcome';
export const SOUND_STORAGE_KEY = 'syntaxia.studio.v2.sound';

interface I18nContextValue {
  lang: UiLanguage;
  dir: 'ltr' | 'rtl';
  setLang: (lang: UiLanguage) => void;
  t: (key: MessageKey, params?: Record<string, string | number>) => string;
  formatNumber: (value: number | string) => string;
  theme: ThemePreference;
  resolvedTheme: ResolvedTheme;
  setTheme: (theme: ThemePreference) => void;
  persianDigits: boolean;
  setPersianNumerals: (enabled: boolean) => void;
  advanced: boolean;
  setAdvanced: (enabled: boolean) => void;
  welcomeSeen: boolean;
  completeWelcome: () => void;
  reopenWelcome: () => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  highContrast: boolean;
  setHighContrast: (enabled: boolean) => void;
  density: DensityMode;
  setDensity: (mode: DensityMode) => void;
  adaptiveQuality: AdaptiveQualityPreference;
  setAdaptiveQuality: (preference: AdaptiveQualityPreference) => void;
  resolvedQuality: ResolvedQuality;
}

const I18nContext = createContext<I18nContextValue | null>(null);

function readStoredLang(): UiLanguage {
  try {
    const stored = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (stored === 'fa' || stored === 'en') return stored;
  } catch {
    // Storage may be unavailable in tests or hardened browsers.
  }
  return 'en';
}

function readStoredFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === 'true';
  } catch {
    return false;
  }
}

function writeStoredFlag(key: string, value: boolean): void {
  try {
    window.localStorage.setItem(key, String(value));
  } catch {
    // The setting still applies for this session.
  }
}

function readNumeralsOverride(): boolean | null {
  try {
    const stored = window.localStorage.getItem(NUMERALS_STORAGE_KEY);
    if (stored === 'true') return true;
    if (stored === 'false') return false;
  } catch {
    // Ignore storage errors and fall back to automatic numerals.
  }
  return null;
}

export function I18nProvider({
  children,
  initialLang,
  initialTheme,
}: {
  children: ReactNode;
  initialLang?: UiLanguage;
  initialTheme?: ThemePreference;
}) {
  const [lang, setLangState] = useState<UiLanguage>(() => initialLang ?? readStoredLang());
  const [theme, setThemeState] = useState<ThemePreference>(() => {
    const initial = initialTheme ?? readThemePreference();
    return isThemePreference(initial) ? initial : 'system';
  });
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(theme, systemPrefersDark()),
  );
  const [numeralsOverride, setNumeralsOverride] = useState<boolean | null>(() =>
    readNumeralsOverride(),
  );
  const [advanced, setAdvancedState] = useState<boolean>(() =>
    readStoredFlag(ADVANCED_STORAGE_KEY),
  );
  const [welcomeSeen, setWelcomeSeenState] = useState<boolean>(() =>
    readStoredFlag(WELCOME_STORAGE_KEY),
  );
  const [soundEnabled, setSoundState] = useState<boolean>(() =>
    readStoredFlag(SOUND_STORAGE_KEY),
  );
  const [highContrast, setHighContrastState] = useState<boolean>(() => readHighContrast());
  const [density, setDensityState] = useState<DensityMode>(() => readDensity());
  const [adaptiveQuality, setAdaptiveQualityState] = useState<AdaptiveQualityPreference>(() =>
    readQualityPreference(),
  );
  const resolvedQuality = resolveQuality(adaptiveQuality);

  const persianDigits = numeralsOverride ?? lang === 'fa';

  useEffect(() => {
    const root = document.documentElement;
    root.lang = lang;
    root.dir = dirFor(lang);
    try {
      window.localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // Language choice still applies for this session.
    }
  }, [lang]);

  useEffect(() => {
    const media =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-color-scheme: dark)')
        : null;
    const update = () => {
      setResolvedTheme(applyTheme(theme, media?.matches ?? false));
    };
    update();
    saveThemePreference(theme);
    if (!media) return;
    const onChange = () => {
      if (theme === 'system') update();
    };
    media.addEventListener?.('change', onChange);
    return () => media.removeEventListener?.('change', onChange);
  }, [theme]);

  useEffect(() => {
    applyHighContrast(highContrast);
    saveHighContrast(highContrast);
  }, [highContrast]);

  useEffect(() => {
    applyDensity(density);
    saveDensity(density);
  }, [density]);

  useEffect(() => {
    saveQualityPreference(adaptiveQuality);
    applyQuality(resolvedQuality);
  }, [adaptiveQuality, resolvedQuality]);

  useEffect(() => {
    try {
      if (numeralsOverride === null) {
        window.localStorage.removeItem(NUMERALS_STORAGE_KEY);
      } else {
        window.localStorage.setItem(NUMERALS_STORAGE_KEY, String(numeralsOverride));
      }
    } catch {
      // Preference still applies for this session.
    }
  }, [numeralsOverride]);

  const setLang = useCallback((next: UiLanguage) => {
    setLangState(next);
  }, []);

  const setTheme = useCallback((next: ThemePreference) => {
    setThemeState(next);
  }, []);

  const setPersianNumerals = useCallback((enabled: boolean) => {
    setNumeralsOverride(enabled);
  }, []);

  const setAdvanced = useCallback((enabled: boolean) => {
    setAdvancedState(enabled);
    writeStoredFlag(ADVANCED_STORAGE_KEY, enabled);
  }, []);

  const completeWelcome = useCallback(() => {
    setWelcomeSeenState(true);
    writeStoredFlag(WELCOME_STORAGE_KEY, true);
  }, []);

  const reopenWelcome = useCallback(() => {
    setWelcomeSeenState(false);
    writeStoredFlag(WELCOME_STORAGE_KEY, false);
  }, []);

  const setSoundEnabled = useCallback((enabled: boolean) => {
    setSoundState(enabled);
    writeStoredFlag(SOUND_STORAGE_KEY, enabled);
  }, []);

  const setHighContrast = useCallback((enabled: boolean) => {
    setHighContrastState(enabled);
  }, []);

  const setDensity = useCallback((mode: DensityMode) => {
    setDensityState(isDensityMode(mode) ? mode : 'comfortable');
  }, []);

  const setAdaptiveQuality = useCallback((preference: AdaptiveQualityPreference) => {
    setAdaptiveQualityState(preference);
  }, []);

  const t = useCallback(
    (key: MessageKey, params?: Record<string, string | number>) => {
      const template = dictionaries[lang][key];
      if (!params) return template;
      return template.replace(/\{(\w+)\}/g, (match, name: string) => {
        const value = params[name];
        if (value === undefined) return match;
        if (typeof value === 'number') {
          return formatNumber(value, lang, persianDigits);
        }
        return String(value);
      });
    },
    [lang, persianDigits],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      dir: dirFor(lang),
      setLang,
      t,
      formatNumber: (input) => formatNumber(input, lang, persianDigits),
      theme,
      resolvedTheme,
      setTheme,
      persianDigits,
      setPersianNumerals,
      advanced,
      setAdvanced,
      welcomeSeen,
      completeWelcome,
      reopenWelcome,
      soundEnabled,
      setSoundEnabled,
      highContrast,
      setHighContrast,
      density,
      setDensity,
      adaptiveQuality,
      setAdaptiveQuality,
      resolvedQuality,
    }),
    [
      lang,
      setLang,
      t,
      theme,
      resolvedTheme,
      setTheme,
      persianDigits,
      setPersianNumerals,
      advanced,
      setAdvanced,
      welcomeSeen,
      completeWelcome,
      reopenWelcome,
      soundEnabled,
      setSoundEnabled,
      highContrast,
      setHighContrast,
      density,
      setDensity,
      adaptiveQuality,
      setAdaptiveQuality,
      resolvedQuality,
    ],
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
