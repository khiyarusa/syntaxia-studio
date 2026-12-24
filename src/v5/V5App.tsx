import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import type {
  AppInfo,
  Diagnostic,
  ProjectBridge,
  ProjectFile,
  UserError,
} from '../bridge/types';
import { normalizeUserError } from '../bridge/types';
import { createBridge } from '../bridge';
import { useI18n } from '../i18n/I18nProvider';
import { initialProjectHistory, projectReducer } from '../state/projectReducer';
import { useAutosave } from '../state/useAutosave';
import { decodeSharePayload, readShareHash } from '../share';
import type { ExampleEntry } from '../exampleGallery';
import type { Quest, QuestProgress } from '../quests';
import type { GalleryEntry } from '../gallery';
import { LanguageToggle } from '../components/LanguageToggle';
import { V5Editor } from './V5Editor';
import { resetV5Guide } from './guideDraft';
import { HOME_EXAMPLES, V5_FEATURE_ITEMS, searchPalette } from './model';
import type { V5DialogName, V5Panel } from './panel';
import { v5Text } from './v5Text';
import { applyMotionPreference, readMotionPreference, saveMotionPreference, type MotionPreference } from '../v6/motion';
import { readPanelSize, savePanelSize } from '../v7/panelState';
import {
  applyQuality,
  currentQuality,
  readQualityPreference,
  saveQualityPreference,
  type QualityPreference,
} from '../v7/quality';

const V5Advanced = lazy(() => import('./V5Advanced'));
const V5Guided = lazy(() =>
  import('./V5Guided').then((mod) => ({ default: mod.V5Guided })),
);
const LearnDialog = lazy(() =>
  import('../components/LearnDialog').then((mod) => ({ default: mod.LearnDialog })),
);
const GalleryDialog = lazy(() =>
  import('../components/GalleryDialog').then((mod) => ({ default: mod.GalleryDialog })),
);
const CopilotDialog = lazy(() =>
  import('../components/CopilotDialog').then((mod) => ({ default: mod.CopilotDialog })),
);
const ShareDialog = lazy(() =>
  import('../components/ShareDialog').then((mod) => ({ default: mod.ShareDialog })),
);
const PreferencesDialog = lazy(() =>
  import('../components/PreferencesDialog').then((mod) => ({
    default: mod.PreferencesDialog,
  })),
);
const ShortcutsDialog = lazy(() =>
  import('../components/ShortcutsDialog').then((mod) => ({
    default: mod.ShortcutsDialog,
  })),
);
const AboutDialog = lazy(() =>
  import('../components/AboutDialog').then((mod) => ({ default: mod.AboutDialog })),
);
const V6Debugger = lazy(() =>
  import('../v6/DebuggerPanel').then((mod) => ({ default: mod.V6Debugger })),
);
const QuestCoach = lazy(() =>
  import('../components/QuestCoach').then((mod) => ({ default: mod.QuestCoach })),
);

const RECENT_KEY = 'syntaxia.studio.v5.recent';
const QUESTS_KEY = 'syntaxia.studio.quests.v1';

function readRecent(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((item): item is string => typeof item === 'string').slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

function readQuestProgress(): QuestProgress {
  try {
    const raw = window.localStorage.getItem(QUESTS_KEY);
    if (!raw) return { completed: [], activeQuestId: null, stepIndex: 0 };
    const parsed = JSON.parse(raw) as Partial<QuestProgress>;
    return {
      completed: Array.isArray(parsed.completed)
        ? parsed.completed.filter((item): item is string => typeof item === 'string')
        : [],
      activeQuestId: typeof parsed.activeQuestId === 'string' ? parsed.activeQuestId : null,
      stepIndex: typeof parsed.stepIndex === 'number' ? parsed.stepIndex : 0,
    };
  } catch {
    return { completed: [], activeQuestId: null, stepIndex: 0 };
  }
}

function hasGuideDraft(): boolean {
  try {
    return Boolean(window.localStorage.getItem('syntaxia.studio.v5.guide'));
  } catch {
    return false;
  }
}

function V5LangPick() {
  const { lang, setLang } = useI18n();
  return (
    <div className="v5-lang-pick" role="group" aria-label={v5Text(lang, 'homeLanguage')}>
      <button
        type="button"
        className={`v5-lang-pick__option ${lang === 'en' ? 'is-active' : ''}`}
        aria-pressed={lang === 'en'}
        onClick={() => setLang('en')}
      >
        <span aria-hidden="true">🇬🇧</span> English
      </button>
      <button
        type="button"
        className={`v5-lang-pick__option ${lang === 'fa' ? 'is-active' : ''}`}
        aria-pressed={lang === 'fa'}
        onClick={() => setLang('fa')}
      >
        <span aria-hidden="true">🇮🇷</span> فارسی
      </button>
    </div>
  );
}

interface V5AppProps {
  bridge?: ProjectBridge;
}

export function V5App({ bridge: injectedBridge }: V5AppProps) {
  const bridge = useMemo(() => injectedBridge ?? createBridge(), [injectedBridge]);
  const {
    lang,
    setLang,
    setTheme,
    theme,
    soundEnabled,
    setSoundEnabled,
  } = useI18n();
  const [bootState, setBootState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [bootError, setBootError] = useState<UserError | null>(null);
  const [templates, setTemplates] = useState<ProjectFile['language'][]>([]);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [view, setView] = useState<'home' | 'studio'>('home');
  const [history, dispatch] = useReducer(projectReducer, initialProjectHistory);
  const [recoveryWarnings, setRecoveryWarnings] = useState<Diagnostic[] | null>(null);
  const [panel, setPanelState] = useState<V5Panel>({ kind: 'none' });
  const [guidedOpen, setGuidedOpen] = useState(false);
  const [focusMode, setFocusMode] = useState(false);
  const [autoRunToken, setAutoRunToken] = useState(0);
  const [recent, setRecent] = useState<string[]>(() => readRecent());
  const [paletteQuery, setPaletteQuery] = useState('');
  const [paletteActive, setPaletteActive] = useState(0);
  const [focusAnnounce, setFocusAnnounce] = useState('');
  const [studioRunning, setStudioRunning] = useState(false);
  const [flashToken, setFlashToken] = useState(0);
  const [crossfade, setCrossfade] = useState(false);
  const [motionPreference, setMotionPreference] = useState<MotionPreference>(() =>
    readMotionPreference(),
  );
  const [qualityPreference, setQualityPreference] = useState<QualityPreference>(() =>
    readQualityPreference(),
  );
  const resolvedQuality = qualityPreference === 'auto' ? currentQuality() : qualityPreference;
  const [notice, setNotice] = useState<string | null>(null);
  const [importError, setImportError] = useState<UserError | null>(null);
  const [questProgress, setQuestProgress] = useState<QuestProgress>(() => readQuestProgress());
  const [activeQuest, setActiveQuest] = useState<Quest | null>(null);
  const [guideDraftPresent, setGuideDraftPresent] = useState(() => hasGuideDraft());
  const [pendingStarter, setPendingStarter] = useState<{ templateId: string; tryIt: boolean } | null>(null);
  const canvasRef = useRef<HTMLElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bootRequest = useRef(0);
  const panelOpenRef = useRef(false);
  const mountedRef = useRef(false);
  const crossfadeSkipRef = useRef(true);

  const project = history.project;
  const autosave = useAutosave(bridge, project);
  const retrySave = autosave.retry;

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    setFocusAnnounce(v5Text(lang, focusMode ? 'focusOn' : 'focusOff'));
  }, [focusMode, lang]);

  useEffect(() => {
    if (crossfadeSkipRef.current) {
      crossfadeSkipRef.current = false;
      return;
    }
    setCrossfade(true);
    const handle = window.setTimeout(() => setCrossfade(false), 220);
    return () => window.clearTimeout(handle);
  }, [lang, theme]);

  const panelIsOpen =
    (panel.kind !== 'none' && panel.kind !== 'dialog') || guidedOpen;
  useEffect(() => {
    if (panelIsOpen) {
      const layer = document.querySelector('.v5-panel-layer');
      if (layer && !layer.contains(document.activeElement)) {
        const target = layer.querySelector<HTMLElement>(
          'input:not([type="hidden"]):not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])',
        );
        target?.focus({ preventScroll: true });
      }
    } else if (panelOpenRef.current) {
      window.setTimeout(() => {
        const active = document.activeElement;
        const bodyLike = !active || active === document.body || active === document.documentElement;
        const inPanel = Boolean(active?.closest?.('.v5-panel-layer'));
        const onCanvas = active === canvasRef.current;
        if (bodyLike || inPanel || onCanvas) {
          canvasRef.current?.focus({ preventScroll: true });
        }
      }, 0);
    }
    panelOpenRef.current = panelIsOpen;
  }, [panelIsOpen]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RECENT_KEY, JSON.stringify(recent.slice(0, 8)));
    } catch {
      // Recent actions are a convenience only.
    }
  }, [recent]);

  useEffect(() => {
    try {
      window.localStorage.setItem(QUESTS_KEY, JSON.stringify(questProgress));
    } catch {
      // Progress still works for this session.
    }
  }, [questProgress]);

  const runBoot = useCallback(async () => {
    const request = ++bootRequest.current;
    setBootState('loading');
    setBootError(null);
    try {
      const [info, loadedTemplates, loaded] = await Promise.all([
        bridge.appInfo(),
        bridge.listTemplates(),
        bridge.loadProject(),
      ]);
      if (request !== bootRequest.current) return;
      setAppInfo(info);
      setTemplates(loadedTemplates);
      const encodedShare = readShareHash(window.location.hash);
      let openedShare = false;
      if (encodedShare !== null) {
        const shared = decodeSharePayload(encodedShare);
        try {
          window.history.replaceState(
            null,
            '',
            `${window.location.pathname}${window.location.search}`,
          );
        } catch {
          // Hash cleanup is best effort.
        }
        if (shared.ok) {
          dispatch({ type: 'load', project: shared.project });
          setRecoveryWarnings(null);
          setNotice(v5Text(lang, 'loadedNotice'));
          setView('studio');
          openedShare = true;
        }
      }
      if (!openedShare) {
        if (loaded) {
          dispatch({ type: 'load', project: loaded.project });
          setRecoveryWarnings(loaded.recovered ? loaded.warnings : null);
        } else {
          dispatch({ type: 'reset' });
          setRecoveryWarnings(null);
        }
        setView('home');
      }
      setBootState('ready');
    } catch (error) {
      if (request !== bootRequest.current) return;
      setBootError(normalizeUserError(error));
      setBootState('error');
    }
  }, [bridge, lang]);

  useEffect(() => {
    void runBoot();
    return () => {
      bootRequest.current += 1;
    };
    // Boot once per bridge.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bridge]);

  const closePanel = useCallback(() => {
    setPanelState({ kind: 'none' });
    canvasRef.current?.focus({ preventScroll: true });
  }, []);

  // Remember floating panel size per project (UI state, never IR).
  const panelTopic = panel.kind === 'advanced' ? panel.topic : undefined;
  useEffect(() => {
    if (view !== 'studio' || !project || panel.kind === 'none' || panel.kind === 'dialog') return;
    const el = document.querySelector<HTMLElement>('.v5-floating');
    if (!el) return;
    const projectId = project.language.id || 'draft';
    const kind = panel.kind;
    const saved = readPanelSize(projectId, kind);
    if (saved) {
      el.style.width = `${saved.width}px`;
      el.style.height = `${saved.height}px`;
    }
    const onUp = () => {
      window.requestAnimationFrame(() => {
        const rect = el.getBoundingClientRect();
        savePanelSize(projectId, kind, { width: rect.width, height: rect.height });
      });
    };
    el.addEventListener('pointerup', onUp);
    return () => el.removeEventListener('pointerup', onUp);
  }, [panel.kind, panelTopic, project, view]);

  const openDialog = useCallback((name: V5DialogName) => {
    setPanelState({ kind: 'dialog', name });
  }, []);

  const rememberRecent = useCallback((id: string) => {
    setRecent((current) => [id, ...current.filter((item) => item !== id)].slice(0, 8));
  }, []);

  const startGuide = useCallback(() => {
    setImportError(null);
    setPanelState({ kind: 'none' });
    setView('home');
    setGuidedOpen(true);
    setGuideDraftPresent(hasGuideDraft());
  }, []);

  const finishGuide = useCallback((guidedProject: ProjectFile) => {
    dispatch({ type: 'load', project: guidedProject });
    setRecoveryWarnings(null);
    setGuidedOpen(false);
    setGuideDraftPresent(false);
    setView('studio');
    setFocusMode(false);
    window.setTimeout(() => canvasRef.current?.focus({ preventScroll: true }), 0);
  }, []);

  const openSaved = useCallback(() => {
    if (project) {
      setView('studio');
      setPanelState({ kind: 'none' });
      window.setTimeout(() => canvasRef.current?.focus({ preventScroll: true }), 0);
    } else {
      fileInputRef.current?.click();
    }
  }, [project]);

  const installExample = useCallback(
    async (example: ExampleEntry) => {
      try {
        const created = await bridge.createProject(example.templateId);
        dispatch({
          type: 'load',
          project: {
            ...created,
            workspace: {
              ...created.workspace,
              playgroundCode: example.source,
              blocksJson: '',
              blockPastJson: '[]',
              blockFutureJson: '[]',
            },
          },
        });
        setRecoveryWarnings(null);
        setImportError(null);
        setGuidedOpen(false);
        setView('studio');
        setPanelState({ kind: 'none' });
        setAutoRunToken((value) => value + 1);
      } catch (error) {
        setImportError(normalizeUserError(error));
      }
    },
    [bridge],
  );

  const installStarter = useCallback(
    async (templateId: string, tryIt: boolean, force = false) => {
      const replace = async () => {
        try {
          const created = await bridge.createProject(templateId);
          const { buildSampleSource } = await import('../components/SamplePreview');
          const source = tryIt ? buildSampleSource(created.language, lang) : buildSampleSource(created.language, lang);
          dispatch({
            type: 'load',
            project: {
              ...created,
              workspace: {
                ...created.workspace,
                playgroundCode: source,
                blocksJson: '',
              },
            },
          });
          setRecoveryWarnings(null);
          setView('studio');
          setPanelState({ kind: 'none' });
          if (tryIt) setAutoRunToken((value) => value + 1);
        } catch (error) {
          setImportError(normalizeUserError(error));
        }
      };
      if (project && !force) {
        setPendingStarter({ templateId, tryIt });
      } else {
        await replace();
      }
    },
    [bridge, lang, project],
  );

  const onFilePicked = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        const text = await file.text();
        const { parseTemplateFile } = await import('../templateFile');
        const result = parseTemplateFile(text);
        if (!result.ok) {
          setImportError(result.error);
          return;
        }
        dispatch({ type: 'load', project: result.project });
        setImportError(null);
        setRecoveryWarnings(null);
        setGuidedOpen(false);
        setView('studio');
        setPanelState({ kind: 'none' });
      } catch (error) {
        setImportError(normalizeUserError(error));
      }
    },
    [],
  );

  const saveCopy = useCallback(async () => {
    if (!project) return;
    const { downloadTextFile, serializeTemplateFile, templateFileName } = await import('../templateFile');
    downloadTextFile(templateFileName(project.language), serializeTemplateFile(project.language, lang));
    setNotice(null);
  }, [lang, project]);

  const openFileFromAdvanced = useCallback(() => {
    setPanelState({ kind: 'none' });
    window.setTimeout(() => fileInputRef.current?.click(), 0);
  }, []);

  const runQuickAction = useCallback(
    (action: string) => {
      if (action === 'settings') {
        setPanelState({ kind: 'quickSettings' });
        return;
      }
      const feature = V5_FEATURE_ITEMS.find((item) => item.id === action);
      if (feature) {
        if (feature.kind === 'dialog') {
          openDialog(feature.target as V5DialogName);
        } else if (feature.kind === 'action') {
          if (feature.target === 'saveCopy') void saveCopy();
          else if (feature.target === 'openFile') openFileFromAdvanced();
        } else {
          if (!project) return;
          setPanelState({ kind: 'advanced', topic: feature.target });
        }
        return;
      }
      switch (action) {
        case 'settings-quick':
          setPanelState({ kind: 'quickSettings' });
          break;
        case 'debugger':
          if (project) setPanelState({ kind: 'debugger' });
          break;
        case 'new':
          startGuide();
          break;
        case 'examples':
          setPanelState({ kind: 'examples' });
          break;
        case 'home':
          setPanelState({ kind: 'none' });
          setView('home');
          setGuidedOpen(false);
          break;
        case 'run':
          if (project) setAutoRunToken((value) => value + 1);
          break;
        case 'save':
          retrySave();
          break;
        case 'undo':
          dispatch({ type: 'undo' });
          break;
        case 'redo':
          dispatch({ type: 'redo' });
          break;
        case 'focus':
          setFocusMode((value) => !value);
          break;
        case 'advanced':
          if (project) setPanelState({ kind: 'advanced' });
          break;
        case 'lang-en':
          setLang('en');
          break;
        case 'lang-fa':
          setLang('fa');
          break;
        case 'theme-light':
          setTheme('light');
          break;
        case 'theme-dark':
          setTheme('dark');
          break;
        case 'theme-system':
          setTheme('system');
          break;
        case 'shortcuts':
          openDialog('shortcuts');
          break;
        case 'about':
          openDialog('about');
          break;
        default:
          break;
      }
    },
    [openDialog, openFileFromAdvanced, project, retrySave, saveCopy, setLang, setTheme, startGuide],
  );


  const choosePaletteItem = useCallback(
    (id: string, action: string) => {
      rememberRecent(id);
      setPaletteQuery('');
      setPanelState({ kind: 'none' });
      runQuickAction(action);
    },
    [rememberRecent, runQuickAction],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      const modifier = event.ctrlKey || event.metaKey;

      if (modifier && (event.key.toLowerCase() === 'k' || event.code === 'KeyK')) {
        event.preventDefault();
        if (guidedOpen) {
          setGuidedOpen(false);
          setGuideDraftPresent(hasGuideDraft());
        }
        if (panel.kind === 'palette') {
          closePanel();
        } else {
          setPaletteQuery('');
          setPaletteActive(0);
          setPanelState({ kind: 'palette' });
        }
        return;
      }

      if (event.key === 'Tab' && panel.kind !== 'none' && panel.kind !== 'dialog') {
        const layer = document.querySelector('.v5-panel-layer');
        const dialog = layer?.querySelector<HTMLElement>('[role="dialog"]');
        if (dialog) {
          const focusables = Array.from(
            dialog.querySelectorAll<HTMLElement>(
              'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
            ),
          ).filter((el) => el.getClientRects().length > 0);
          if (focusables.length > 0) {
            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            const active = document.activeElement;
            if (event.shiftKey && (active === first || !dialog.contains(active))) {
              event.preventDefault();
              last.focus();
            } else if (!event.shiftKey && (active === last || !dialog.contains(active))) {
              event.preventDefault();
              first.focus();
            }
          }
        }
      }

      if (event.key === 'Escape') {
        if (panel.kind !== 'none' && panel.kind !== 'dialog') {
          event.preventDefault();
          closePanel();
          return;
        }
        if (guidedOpen && panel.kind === 'none') {
          event.preventDefault();
          setGuidedOpen(false);
          canvasRef.current?.focus({ preventScroll: true });
          return;
        }
      }

      if (
        event.key === '?' &&
        !typing &&
        !modifier &&
        !event.altKey
      ) {
        event.preventDefault();
        openDialog('shortcuts');
        return;
      }

      if (view !== 'studio' || !project) return;

      if (
        event.key.toLowerCase() === 'f' &&
        !typing &&
        !modifier &&
        !event.altKey &&
        panel.kind === 'none'
      ) {
        event.preventDefault();
        setFocusMode((value) => !value);
        return;
      }

      if (!modifier || typing) return;
      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        dispatch({ type: event.shiftKey ? 'redo' : 'undo' });
      } else if (key === 'y') {
        event.preventDefault();
        dispatch({ type: 'redo' });
      } else if (key === 's') {
        event.preventDefault();
        retrySave();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [closePanel, guidedOpen, openDialog, panel.kind, project, retrySave, view]);

  const currentDialog = panel.kind === 'dialog' ? panel.name : null;
  const paletteMatches = useMemo(
    () => searchPalette(paletteQuery, lang, recent).slice(0, paletteQuery.trim() ? 12 : 8),
    [lang, paletteQuery, recent],
  );

  useEffect(() => {
    if (view !== 'home') setFocusMode(false);
  }, [view]);

  const saveText =
    autosave.status.state === 'saving'
      ? v5Text(lang, 'saving')
      : autosave.status.state === 'error'
        ? v5Text(lang, 'saveFailed')
        : v5Text(lang, 'saved');

  const renderHome = () => (
    <section className="v5-home" aria-labelledby="v5-home-title">
      <div className="v5-home-copy">
        <h1 id="v5-home-title">{v5Text(lang, 'homeTitle')}</h1>
        <p>{v5Text(lang, 'homeLine')}</p>
      </div>
      <div className="v5-home-cards">
        <button
          type="button"
          className="v5-home-card v5-home-card--main"
          data-v5-primary="true" data-primary-action
          onClick={startGuide}
        >
          <span className="v5-home-card__icon" aria-hidden="true">✦</span>
          <strong>{v5Text(lang, 'homeNew')}</strong>
          <span className="v5-home-card__hint">
            {guideDraftPresent ? v5Text(lang, 'guideResume') : v5Text(lang, 'homeNewHint')}
          </span>
        </button>
        <button
          type="button"
          className="v5-home-card"
          data-v5-primary="true" data-primary-action
          onClick={() => {
            setPaletteQuery('');
            setPanelState({ kind: 'examples' });
          }}
        >
          <span className="v5-home-card__icon" aria-hidden="true">▶</span>
          <strong>{v5Text(lang, 'homeExample')}</strong>
          <span className="v5-home-card__hint">{v5Text(lang, 'homeExampleHint')}</span>
        </button>
        <button
          type="button"
          className="v5-home-card"
          data-v5-primary="true" data-primary-action
          onClick={openSaved}
        >
          <span className="v5-home-card__icon" aria-hidden="true">◇</span>
          <strong>{v5Text(lang, 'homeOpen')}</strong>
          <span className="v5-home-card__hint">
            {project ? project.language.name || v5Text(lang, 'homeOpenHint') : v5Text(lang, 'homeOpenEmpty')}
          </span>
        </button>
      </div>
      {project && (
        <button type="button" className="v5-home-recent" onClick={openSaved}>
          {v5Text(lang, 'homeRecentLine', {
            name: project.language.name.trim() || v5Text(lang, 'guideNameDefault'),
          })}
        </button>
      )}
      {importError && (
        <div className="v5-banner v5-banner--error" role="alert">
          <span>{lang === 'fa' ? importError.messageFa : importError.messageEn}</span>
          <button type="button" className="btn btn-secondary btn-small" onClick={() => setImportError(null)}>
            {v5Text(lang, 'resultClose')}
          </button>
        </div>
      )}
      {bridge.mode === 'browser' && (
        <p className="v5-browser-note">{v5Text(lang, 'browserNotice')}</p>
      )}
    </section>
  );

  return (
    <div className={`v5-app${crossfade ? ' is-crossfade' : ''}`} data-view={view}>
      <a className="skip-link" href="#v5-canvas">
        {v5Text(lang, 'skipToContent')}
      </a>
      <header className="v5-topbar">
        {!focusMode && (
          <div className="v5-brand">
            <span className="v5-brand__mark" aria-hidden="true">✦</span>
            <span className="v5-brand__name">Syntaxia</span>
          </div>
        )}
        {view === 'studio' && project && !focusMode && (
          <>
            <label className="v5-sr-only" htmlFor="v5-project-name-input">
              {v5Text(lang, 'projectNameLabel')}
            </label>
            <input
              id="v5-project-name-input"
              className="v5-project-name v5-project-name--input"
              dir="auto"
              value={project.language.name}
              onChange={(event) => dispatch({ type: 'setName', value: event.target.value })}
            />
          </>
        )}
        <div className="v5-topbar__actions">
          {view === 'studio' && project && (
            <button
              type="button"
              data-primary-action className={`btn btn-primary v5-run-button${studioRunning ? ' is-running' : ''}`}
              aria-busy={studioRunning}
              onClick={() => setAutoRunToken((value) => value + 1)}
            >
              ▶ {v5Text(lang, 'run')}
            </button>
          )}
          {view === 'studio' && project && !focusMode && (
            <>
              <button
                type="button"
                className={`btn btn-secondary v5-top-button v5-save-whisper v5-save-whisper--${autosave.status.state}`}
                onClick={retrySave}
                title={saveText}
                aria-label={saveText}
              >
                <span
                  className={`v5-save-dot v5-save-dot--${autosave.status.state}`}
                  aria-hidden="true"
                />
                <span className="v5-save-whisper__text">{saveText}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary v5-top-button"
                onClick={() => {
                  dispatch({ type: 'undo' });
                  setFlashToken((value) => value + 1);
                }}
                disabled={history.past.length === 0}
                aria-label={v5Text(lang, 'undo')}
                title={`${v5Text(lang, 'undo')} (Ctrl+Z)`}
              >
                <span aria-hidden="true">↶</span>
                <span className="v5-sr-only">{v5Text(lang, 'undo')}</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary v5-top-button"
                onClick={() => {
                  dispatch({ type: 'redo' });
                  setFlashToken((value) => value + 1);
                }}
                disabled={history.future.length === 0}
                aria-label={v5Text(lang, 'redo')}
                title={`${v5Text(lang, 'redo')} (Ctrl+Shift+Z)`}
              >
                <span aria-hidden="true">↷</span>
                <span className="v5-sr-only">{v5Text(lang, 'redo')}</span>
              </button>
            </>
          )}
          {!focusMode && (view === 'home' ? <V5LangPick /> : <LanguageToggle />)}
          {view === 'studio' && project && !focusMode && (
            <button
              type="button"
              className="btn btn-secondary v5-top-button v5-advanced-trigger"
              title={v5Text(lang, 'moreTitle')}
              onClick={() => {
                setPaletteQuery('');
                setPanelState({ kind: 'advanced' });
              }}
            >
              <span aria-hidden="true">⋯</span>
              <span className="v5-sr-only">{v5Text(lang, 'advanced')}</span>
            </button>
          )}
        </div>
      </header>

      <input
        ref={fileInputRef}
        type="file"
        accept=".json,.syntaxia.json,application/json"
        className="v5-sr-only"
        onChange={(event) => void onFilePicked(event)}
        tabIndex={-1}
        aria-hidden="true"
      />

      {studioRunning && (
        <p className="v5-run-progress" role="status" aria-live="polite">
          {v5Text(lang, 'running')}
        </p>
      )}
      {focusAnnounce && (
        <p className="v5-sr-only" role="status" aria-live="polite">
          {focusAnnounce}
        </p>
      )}
      {view === 'studio' && project && (
        <p className="v5-sr-only" role="status" aria-live="polite">
          {saveText}
        </p>
      )}
      <main id="v5-canvas" ref={canvasRef} tabIndex={-1} className="v5-canvas" data-canvas>
        {bootState === 'loading' && (
          <div className="v5-home v5-home--loading" aria-busy="true">
            <p className="v5-sr-only" role="status">
              {v5Text(lang, 'loading')}
            </p>
            <div className="v5-home-skeleton" aria-hidden="true">
              <span className="v5-home-skeleton__card" />
              <span className="v5-home-skeleton__card" />
              <span className="v5-home-skeleton__card" />
            </div>
          </div>
        )}
        {bootState === 'error' && bootError && (
          <div className="v5-center-state" role="alert">
            <h1>{lang === 'fa' ? bootError.messageFa : bootError.messageEn}</h1>
            <div className="v5-center-actions">
              <button type="button" className="btn btn-primary" onClick={() => void runBoot()}>
                {v5Text(lang, 'retry')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  dispatch({ type: 'reset' });
                  setBootError(null);
                  setBootState('ready');
                  setView('home');
                }}
              >
                {v5Text(lang, 'startFresh')}
              </button>
            </div>
          </div>
        )}
        {bootState === 'ready' && view === 'home' && !guidedOpen && renderHome()}
        {bootState === 'ready' && view === 'studio' && project && (
          <V5Editor
            bridge={bridge}
            project={project}
            dispatch={dispatch}
            panel={panel}
            setPanel={setPanelState}
            onSave={retrySave}
            focusMode={focusMode}
            autoRunToken={autoRunToken}
            flashToken={flashToken}
            onRunningChange={setStudioRunning}
          />
        )}

        {recoveryWarnings && bootState === 'ready' && (
          <div className="v5-banner v5-banner--info" role="status">
            <span>{v5Text(lang, 'recoveryTitle')}</span>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => setRecoveryWarnings(null)}
            >
              {v5Text(lang, 'settingsDone')}
            </button>
          </div>
        )}
        {autosave.status.state === 'error' && autosave.status.error && (
          <div className="v5-banner v5-banner--error" role="alert">
            <span>
              {lang === 'fa'
                ? autosave.status.error.messageFa
                : autosave.status.error.messageEn}
            </span>
            <button type="button" className="btn btn-secondary btn-small" onClick={retrySave}>
              {v5Text(lang, 'saveRetry')}
            </button>
          </div>
        )}
        {notice && view === 'studio' && (
          <div className="v5-banner v5-banner--info" role="status">
            <span>{notice}</span>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => setNotice(null)}
            >
              {v5Text(lang, 'resultClose')}
            </button>
          </div>
        )}

        {guidedOpen && (
          <div className="v5-panel-layer">
            <Suspense fallback={null}>
              <V5Guided
                templates={templates}
                bridge={bridge}
                onProject={(nextProject) => {
                  dispatch({ type: 'load', project: nextProject });
                }}
                onFinish={finishGuide}
                onCancel={() => {
                  setGuidedOpen(false);
                  setGuideDraftPresent(hasGuideDraft());
                }}
              />
            </Suspense>
          </div>
        )}

        {pendingStarter && (
          <div className="v5-panel-layer">
            <section className="v5-floating v5-confirm-panel" role="dialog" aria-modal="true" aria-labelledby="v5-replace-title">
              <h2 id="v5-replace-title">{v5Text(lang, 'replaceTitle')}</h2>
              <p className="v5-hint">{v5Text(lang, 'replaceBody')}</p>
              <div className="v5-panel-actions">
                <button type="button" className="btn btn-secondary" onClick={() => setPendingStarter(null)}>
                  {v5Text(lang, 'replaceKeep')}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const pending = pendingStarter;
                    setPendingStarter(null);
                    if (pending) void installStarter(pending.templateId, pending.tryIt, true);
                  }}
                >
                  {v5Text(lang, 'replaceConfirm')}
                </button>
              </div>
            </section>
          </div>
        )}

        {panel.kind === 'examples' && (
          <div
            className="v5-panel-layer"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closePanel();
            }}
          >
            <section
              className="v5-floating v5-examples-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="v5-examples-title"
            >
              <div className="v5-panel-head">
                <div>
                  <h2 id="v5-examples-title">{v5Text(lang, 'exampleTitle')}</h2>
                  <p className="v5-hint">{v5Text(lang, 'exampleHint')}</p>
                </div>
                <button
                  type="button"
                  className="v5-icon-close"
                  aria-label={v5Text(lang, 'exampleClose')}
                  onClick={closePanel}
                >
                  ×
                </button>
              </div>
              <div className="v5-example-list">
                {HOME_EXAMPLES.map((example) => (
                  <button
                    key={example.id}
                    type="button"
                    className="v5-example-card"
                    onClick={() => void installExample(example)}
                  >
                    <strong>{example.title[lang]}</strong>
                    <span>{example.description[lang]}</span>
                    <span className="v5-example-card__cta">
                      ▶ {v5Text(lang, 'exampleTry')}
                    </span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        )}

        {panel.kind === 'advanced' && project && (
          <Suspense fallback={<p className="v5-sr-only" role="status">{v5Text(lang, 'loadingInline')}</p>}>
            <V5Advanced
              key={panel.topic ?? 'home'}
              bridge={bridge}
              templates={templates}
              project={project}
              dispatch={dispatch}
              onClose={closePanel}
              onOpenDialog={openDialog}
              onUseStarter={(templateId, tryIt) => void installStarter(templateId, tryIt)}
              onSaveCopy={() => void saveCopy()}
              onOpenFile={openFileFromAdvanced}
              initialTopic={panel.topic}
            />
          </Suspense>
        )}

        {panel.kind === 'palette' && (
          <div
            className="v5-panel-layer"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closePanel();
            }}
          >
            <section
              className="v5-floating v5-palette-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="v5-palette-title"
            >
              <div className="v5-panel-head">
                <h2 id="v5-palette-title">{v5Text(lang, 'paletteTitle')}</h2>
                <button
                  type="button"
                  className="v5-icon-close"
                  aria-label={v5Text(lang, 'paletteClose')}
                  onClick={closePanel}
                >
                  ×
                </button>
              </div>
              <label className="v5-sr-only" htmlFor="v5-palette-input">
                {v5Text(lang, 'paletteTitle')}
              </label>
              <input
                id="v5-palette-input"
                className="v5-input v5-palette-input"
                value={paletteQuery}
                onChange={(event) => {
                  setPaletteQuery(event.target.value);
                  setPaletteActive(0);
                }}
                placeholder={v5Text(lang, 'palettePlaceholder')}
                autoFocus
                autoComplete="off"
                role="combobox"
                aria-expanded={paletteMatches.length > 0}
                aria-controls="v5-palette-list"
                aria-activedescendant={
                  paletteMatches.length > 0 ? `v5-palette-opt-${paletteActive}` : undefined
                }
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    if (paletteMatches.length > 0) {
                      const step = event.key === 'ArrowDown' ? 1 : -1;
                      setPaletteActive((current) => {
                        const next = (current + step + paletteMatches.length) % paletteMatches.length;
                        return next;
                      });
                    }
                    return;
                  }
                  if (event.key === 'Enter') {
                    const chosen = paletteMatches[paletteActive] ?? paletteMatches[0];
                    if (chosen) {
                      event.preventDefault();
                      choosePaletteItem(chosen.id, chosen.action);
                    }
                  }
                }}
              />
              {paletteMatches.length === 0 ? (
                <p className="v5-hint">{v5Text(lang, 'paletteEmpty')}</p>
              ) : (
                <div
                  id="v5-palette-list"
                  className="v5-palette-list"
                  role="listbox"
                  aria-label={v5Text(lang, 'paletteTitle')}
                >
                  {recent.length > 0 && !paletteQuery.trim() && (
                    <p className="v5-quiet-progress">{v5Text(lang, 'paletteTitle')} · ★</p>
                  )}
                  {paletteMatches.map((item, index) => (
                    <button
                      key={item.id}
                      id={`v5-palette-opt-${index}`}
                      type="button"
                      role="option"
                      aria-selected={index === paletteActive}
                      className={`v5-palette-item${index === paletteActive ? ' is-active' : ''}`}
                      onMouseEnter={() => setPaletteActive(index)}
                      onClick={() => choosePaletteItem(item.id, item.action)}
                    >
                      {item.labelText}
                    </button>
                  ))}
                </div>
              )}
              <p className="v5-hint">{v5Text(lang, 'paletteHint')}</p>
            </section>
          </div>
        )}

        {panel.kind === 'debugger' && project && (
          <div
            className="v5-panel-layer"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closePanel();
            }}
          >
            <Suspense fallback={<p className="v5-sr-only" role="status">{v5Text(lang, 'loadingInline')}</p>}>
              <V6Debugger bridge={bridge} project={project} onClose={closePanel} />
            </Suspense>
          </div>
        )}

        {panel.kind === 'quickSettings' && (
          <div
            className="v5-panel-layer"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) closePanel();
            }}
          >
            <section
              className="v5-floating v5-quick-settings"
              role="dialog"
              aria-modal="true"
              aria-labelledby="v5-quick-settings-title"
            >
              <div className="v5-panel-head">
                <h2 id="v5-quick-settings-title">{v5Text(lang, 'settingsQuickTitle')}</h2>
                <button
                  type="button"
                  className="v5-icon-close"
                  aria-label={v5Text(lang, 'closePanel')}
                  onClick={closePanel}
                >
                  ×
                </button>
              </div>
              <div className="v5-setting-row">
                <span>{v5Text(lang, 'settingsLanguage')}</span>
                <LanguageToggle />
              </div>
              <fieldset className="v5-setting-row">
                <legend>{v5Text(lang, 'theme')}</legend>
                <div className="v5-choice-row">
                  {(['light', 'dark', 'system'] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={`v5-chip ${theme === value ? 'is-active' : ''}`}
                      aria-pressed={theme === value}
                      onClick={() => setTheme(value)}
                    >
                      {v5Text(
                        lang,
                        value === 'light'
                          ? 'themeLight'
                          : value === 'dark'
                            ? 'themeDark'
                            : 'themeSystem',
                      )}
                    </button>
                  ))}
                </div>
              </fieldset>
              <label className="v5-setting-row v5-check-row">
                <input
                  type="checkbox"
                  checked={motionPreference === 'reduce'}
                  onChange={(event) => {
                    const next: MotionPreference = event.target.checked ? 'reduce' : 'system';
                    setMotionPreference(next);
                    saveMotionPreference(next);
                    applyMotionPreference(next);
                  }}
                />
                <span>
                  {v5Text(lang, 'reduceMotion')}
                  <small>{v5Text(lang, 'reduceMotionHint')}</small>
                </span>
              </label>
              <fieldset className="v5-setting-row">
                <legend>{v5Text(lang, 'qualityTitle')}</legend>
                <div className="v5-choice-row">
                  {(['auto', 'full', 'light', 'minimal'] as const).map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={`v5-chip ${qualityPreference === value ? 'is-active' : ''}`}
                      aria-pressed={qualityPreference === value}
                      onClick={() => {
                        setQualityPreference(value);
                        saveQualityPreference(value);
                        applyQuality(value);
                      }}
                    >
                      {v5Text(
                        lang,
                        value === 'auto'
                          ? 'qualityAuto'
                          : value === 'full'
                            ? 'qualityFull'
                            : value === 'light'
                              ? 'qualityLight'
                              : 'qualityMinimal',
                      )}
                    </button>
                  ))}
                </div>
                <small data-v7-quality-now>
                  {v5Text(lang, 'qualityNow', {
                    tier: v5Text(
                      lang,
                      resolvedQuality === 'full'
                        ? 'qualityFull'
                        : resolvedQuality === 'light'
                          ? 'qualityLight'
                          : 'qualityMinimal',
                    ),
                  })}
                </small>
                <small>{v5Text(lang, 'qualityHint')}</small>
              </fieldset>
              <label className="v5-setting-row v5-check-row">
                <input
                  type="checkbox"
                  checked={soundEnabled}
                  onChange={(event) => setSoundEnabled(event.target.checked)}
                />
                <span>
                  {soundEnabled
                    ? v5Text(lang, 'soundOn')
                    : v5Text(lang, 'soundOff')}
                  <small>{v5Text(lang, 'soundHint')}</small>
                </span>
              </label>
              <div className="v5-panel-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => openDialog('about')}
                >
                  {v5Text(lang, 'paletteActionAbout')}
                </button>
                <button type="button" className="btn btn-secondary" onClick={closePanel}>
                  {v5Text(lang, 'settingsDone')}
                </button>
              </div>
            </section>
          </div>
        )}

        {activeQuest && panel.kind === 'none' && !guidedOpen && (
          <div className="v5-panel-layer">
            <Suspense fallback={null}>
              <QuestCoach
                quest={activeQuest}
                stepIndex={questProgress.stepIndex}
                project={project ?? {
                  formatVersion: 1,
                  revision: 1,
                  language: templates[0] ?? ({} as ProjectFile['language']),
                  workspace: {
                    selectedBlockId: null,
                    playgroundCode: '',
                    playgroundOutput: [],
                    rtlCode: false,
                  },
                }}
                onStepChange={(index) =>
                  setQuestProgress((current) => ({ ...current, stepIndex: index }))
                }
                onSkip={() => {
                  setActiveQuest(null);
                  setQuestProgress((current) => ({ ...current, activeQuestId: null, stepIndex: 0 }));
                }}
                onFinish={() => {
                  setQuestProgress((current) => ({
                    completed: [...new Set([...current.completed, activeQuest.id])],
                    activeQuestId: null,
                    stepIndex: 0,
                  }));
                  setActiveQuest(null);
                }}
              />
            </Suspense>
          </div>
        )}
      </main>

      <Suspense fallback={null}>
        {currentDialog === 'learn' && (
          <LearnDialog
            bridge={bridge}
            progress={questProgress}
            onClose={closePanel}
            onStartQuest={(quest) => {
              setQuestProgress((current) => ({
                ...current,
                activeQuestId: quest.id,
                stepIndex: 0,
              }));
              setActiveQuest(quest);
              closePanel();
            }}
            onOpenExample={(example) => void installExample(example)}
            onResetProgress={() =>
              setQuestProgress({ completed: [], activeQuestId: null, stepIndex: 0 })
            }
            onOpenGallery={() => openDialog('gallery')}
          />
        )}
        {currentDialog === 'gallery' && (
          <GalleryDialog
            bridge={bridge}
            onClose={closePanel}
            onUse={(entry: GalleryEntry) => {
              void (async () => {
                const { buildProjectFromGalleryEntry } = await import('../gallery');
                dispatch({ type: 'load', project: buildProjectFromGalleryEntry(entry) });
                setView('studio');
                closePanel();
              })();
            }}
          />
        )}
        {currentDialog === 'copilot' && project && (
          <CopilotDialog
            bridge={bridge}
            project={project}
            onClose={closePanel}
            onApplyKeyword={(role, keywordLang, value) =>
              dispatch({ type: 'setKeyword', role, lang: keywordLang, value })
            }
            onReplaceCode={(value) => dispatch({ type: 'setPlaygroundCode', value })}
            onApplyFix={(fix) => dispatch({ type: 'applyFix', fix })}
          />
        )}
        {currentDialog === 'share' && project && (
          <ShareDialog project={project} onClose={closePanel} />
        )}
        {currentDialog === 'settings' && (
          <PreferencesDialog
            onClose={closePanel}
            onReplayWelcome={() => {
              closePanel();
              setView('home');
              resetV5Guide();
              setGuideDraftPresent(false);
            }}
          />
        )}
        {currentDialog === 'shortcuts' && <ShortcutsDialog onClose={closePanel} />}
        {currentDialog === 'about' && (
          <AboutDialog info={appInfo} onClose={closePanel} />
        )}
      </Suspense>
    </div>
  );
}
