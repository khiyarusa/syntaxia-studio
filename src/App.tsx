import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import type {
  AppInfo,
  Diagnostic,
  LanguageDefinition,
  ProjectBridge,
  ProjectFile,
  UserError,
} from './bridge/types';
import { normalizeUserError } from './bridge/types';
import { createBridge } from './bridge';
import { useI18n } from './i18n/I18nProvider';
import { formatDate } from './i18n/format';
import { initialProjectHistory, projectReducer } from './state/projectReducer';
import { useAutosave } from './state/useAutosave';
import { validateLanguage } from './validation';
import { TEMPLATE_ACCENTS, TEMPLATE_GLYPHS } from './templates';
import {
  readFavoriteCategories,
  saveFavoriteCategories,
  type CategoryId,
} from './keywordCategories';
import { Mascot } from './components/Mascot';
import { TopBar } from './components/TopBar';
import { TemplatePicker } from './components/TemplatePicker';
import { IdentityEditor } from './components/IdentityEditor';
import { DesignerPanel } from './components/DesignerPanel';
import { parseBlockList, serializeBlocks, type BlockNode } from './blocks';
import { ParserPanel } from './components/ParserPanel';
import { PlaygroundPanel } from './components/PlaygroundPanel';
import { buildProjectFromGalleryEntry, type GalleryEntry } from './gallery';
import { ChecksPanel } from './components/ChecksPanel';
import { ConfirmDialog } from './components/ConfirmDialog';
import { GuidedWizard } from './components/GuidedWizard';
import { BlockStudio } from './components/BlockStudio';
import { NextSteps } from './components/NextSteps';
import { buildSampleSource } from './components/SamplePreview';
import { Confetti } from './components/Confetti';
import { QuestCoach } from './components/QuestCoach';
import {
  findQuest,
  loadQuestProgress,
  saveQuestProgress,
  type QuestProgress,
} from './quests';
import { type ExampleEntry } from './exampleGallery';
import {
  LoadErrorView,
  LoadingView,
  RecoveryBanner,
  SaveErrorBanner,
} from './components/Banners';
import { AlertIcon, CheckIcon, InfoIcon } from './components/Icons';
import { FriendlyUserError } from './components/FriendlyIssue';
import { decodeSharePayload, readShareHash } from './share';
import {
  downloadTextFile,
  parseTemplateFile,
  serializeTemplateFile,
  templateFileName,
} from './templateFile';

// Stage 36: advanced dialogs load on demand so the beginner path stays light.
const LearnDialog = lazy(() =>
  import('./components/LearnDialog').then((mod) => ({ default: mod.LearnDialog })),
);
const GalleryDialog = lazy(() =>
  import('./components/GalleryDialog').then((mod) => ({ default: mod.GalleryDialog })),
);
const CopilotDialog = lazy(() =>
  import('./components/CopilotDialog').then((mod) => ({ default: mod.CopilotDialog })),
);
const ShareDialog = lazy(() =>
  import('./components/ShareDialog').then((mod) => ({ default: mod.ShareDialog })),
);
const PreferencesDialog = lazy(() =>
  import('./components/PreferencesDialog').then((mod) => ({ default: mod.PreferencesDialog })),
);
const ShortcutsDialog = lazy(() =>
  import('./components/ShortcutsDialog').then((mod) => ({ default: mod.ShortcutsDialog })),
);
const AboutDialog = lazy(() =>
  import('./components/AboutDialog').then((mod) => ({ default: mod.AboutDialog })),
);
const DocsPanel = lazy(() =>
  import('./components/DocsPanel').then((mod) => ({ default: mod.DocsPanel })),
);
const NativePanel = lazy(() =>
  import('./components/NativePanel').then((mod) => ({ default: mod.NativePanel })),
);
const WebExportPanel = lazy(() =>
  import('./components/WebExportPanel').then((mod) => ({ default: mod.WebExportPanel })),
);
const VscodePanel = lazy(() =>
  import('./components/VscodePanel').then((mod) => ({ default: mod.VscodePanel })),
);
const PackagesPanel = lazy(() =>
  import('./components/PackagesPanel').then((mod) => ({ default: mod.PackagesPanel })),
);
const PacksPanel = lazy(() =>
  import('./components/PacksPanel').then((mod) => ({ default: mod.PacksPanel })),
);
const PaletteSidebar = lazy(() =>
  import('./components/PaletteSidebar').then((mod) => ({ default: mod.PaletteSidebar })),
);
const ExpertPanel = lazy(() =>
  import('./components/ExpertPanel').then((mod) => ({ default: mod.ExpertPanel })),
);
const SamplePreview = lazy(() =>
  import('./components/SamplePreview').then((mod) => ({ default: mod.SamplePreview })),
);
const GrammarPanel = lazy(() =>
  import('./components/GrammarPanel').then((mod) => ({ default: mod.GrammarPanel })),
);
const GrammarImportPanel = lazy(() =>
  import('./components/GrammarImportPanel').then((mod) => ({ default: mod.GrammarImportPanel })),
);

type BootState = 'loading' | 'ready' | 'error';
type View = 'home' | 'create' | 'editor';

const CELEBRATED_KEY = 'syntaxia.studio.celebrated';
const MORE_OPTIONS_KEY = 'syntaxia.studio.v3.moreOptions';

function readMoreOptions(): boolean {
  try {
    return window.localStorage.getItem(MORE_OPTIONS_KEY) === 'true';
  } catch {
    return false;
  }
}

interface AppProps {
  bridge?: ProjectBridge;
}

export function App({ bridge: injectedBridge }: AppProps) {
  const bridge = useMemo(() => injectedBridge ?? createBridge(), [injectedBridge]);
  const { t, lang, formatNumber, persianDigits, advanced, setAdvanced } = useI18n();

  const [bootState, setBootState] = useState<BootState>('loading');
  const [bootError, setBootError] = useState<UserError | null>(null);
  const [templates, setTemplates] = useState<LanguageDefinition[]>([]);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [view, setView] = useState<View>('home');
  const [history, dispatch] = useReducer(projectReducer, initialProjectHistory);
  const [recoveryWarnings, setRecoveryWarnings] = useState<Diagnostic[] | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);
  const [pendingTemplateId, setPendingTemplateId] = useState<string | null>(null);
  const [pendingTryIt, setPendingTryIt] = useState(false);
  const [pendingImport, setPendingImport] = useState<ProjectFile | null>(null);
  const [showGuided, setShowGuided] = useState(false);
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<UserError | null>(null);

  // Stage 01 shell state
  const [activeCategory, setActiveCategory] = useState<CategoryId | 'all'>('all');
  const [favorites, setFavorites] = useState<CategoryId[]>(() =>
    readFavoriteCategories(),
  );
  const [pendingFocusRole, setPendingFocusRole] = useState<string | null>(null);
  const [celebrating, setCelebrating] = useState(false);
  const [showMore, setShowMore] = useState<boolean>(() => readMoreOptions());
  const [showSettings, setShowSettings] = useState(false);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showAbout, setShowAbout] = useState(false);
  const [showShare, setShowShare] = useState(false);
  const [showGallery, setShowGallery] = useState(false);
  const [pendingGallery, setPendingGallery] = useState<GalleryEntry | null>(null);
  const [showCopilot, setShowCopilot] = useState(false);
  const [shareNotice, setShareNotice] = useState(false);
  const [shareError, setShareError] = useState<UserError | null>(null);
  const [showLearn, setShowLearn] = useState(false);
  const [questProgress, setQuestProgress] = useState<QuestProgress>(() =>
    loadQuestProgress(),
  );
  const [pendingQuestId, setPendingQuestId] = useState<string | null>(null);
  const [questNoticeId, setQuestNoticeId] = useState<string | null>(null);
  const [pendingExample, setPendingExample] = useState<ExampleEntry | null>(null);

  const editorHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const focusEditorOnRender = useRef(false);
  const scrollToTryOnRender = useRef(false);
  const bootRequest = useRef(0);

  const project = history.project;
  const autosave = useAutosave(bridge, project);
  const retrySave = autosave.retry;
  const diagnostics = useMemo(
    () => (project ? validateLanguage(project.language) : []),
    [project],
  );
  const errorCount = diagnostics.filter(
    (diagnostic) => diagnostic.severity === 'error',
  ).length;

  useEffect(() => {
    saveFavoriteCategories(favorites);
  }, [favorites]);

  useEffect(() => {
    try {
      window.localStorage.setItem(MORE_OPTIONS_KEY, String(showMore));
    } catch {
      // The disclosure still works for this session.
    }
  }, [showMore]);

  useEffect(() => {
    saveQuestProgress(questProgress);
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
          // Hash cleanup is best-effort; the shared project still opens.
        }
        if (shared.ok) {
          dispatch({ type: 'load', project: shared.project });
          setRecoveryWarnings(null);
          setShareNotice(true);
          setShareError(null);
          setView('editor');
          openedShare = true;
        } else {
          setShareError(shared.error);
          setShareNotice(false);
        }
      }
      if (!openedShare) {
        if (loaded) {
          dispatch({ type: 'load', project: loaded.project });
          setRecoveryWarnings(loaded.recovered ? loaded.warnings : null);
          setView('home');
        } else {
          dispatch({ type: 'reset' });
          setRecoveryWarnings(null);
          setView('home');
        }
      }
      setBootState('ready');
    } catch (error) {
      if (request !== bootRequest.current) return;
      setBootError(normalizeUserError(error));
      setBootState('error');
    }
  }, [bridge]);

  useEffect(() => {
    void runBoot();
    return () => {
      bootRequest.current += 1;
    };
  }, [runBoot]);

  const celebrateFirstLanguage = useCallback(() => {
    try {
      if (window.localStorage.getItem(CELEBRATED_KEY) !== 'true') {
        window.localStorage.setItem(CELEBRATED_KEY, 'true');
        setCelebrating(true);
      }
    } catch {
      // Celebration is optional; autosave does not depend on it.
    }
  }, []);

  const createFromTemplate = useCallback(
    async (templateId: string, tryIt = false) => {
      setPendingTemplateId(null);
      setPendingTryIt(false);
      setCreating(true);
      setCreateError(null);
      try {
        const created = await bridge.createProject(templateId);
        const nextProject = tryIt
          ? {
              ...created,
              workspace: {
                ...created.workspace,
                playgroundCode: buildSampleSource(created.language, lang),
              },
            }
          : created;
        dispatch({ type: 'load', project: nextProject });
        setRecoveryWarnings(null);
        setActiveCategory('all');
        setPendingFocusRole(null);
        setView('editor');
        setSelectedTemplateId(null);
        focusEditorOnRender.current = true;
        if (tryIt) scrollToTryOnRender.current = true;
        celebrateFirstLanguage();
      } catch (error) {
        setCreateError(normalizeUserError(error));
      } finally {
        setCreating(false);
      }
    },
    [bridge, celebrateFirstLanguage, lang],
  );

  useEffect(() => {
    if (view === 'editor' && focusEditorOnRender.current) {
      focusEditorOnRender.current = false;
      editorHeadingRef.current?.focus({ preventScroll: true });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      if (scrollToTryOnRender.current) {
        scrollToTryOnRender.current = false;
        window.setTimeout(() => {
          document.getElementById('try-it')?.scrollIntoView?.({ block: 'start' });
        }, 0);
      }
    }
  }, [view, project]);

  useEffect(() => {
    if (view === 'home' || view === 'create') {
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    } else if (!project) {
      setCelebrating(false);
    }
  }, [view, project]);

  const handleStartRequest = useCallback(
    (templateId: string, tryIt = false) => {
      if (project) {
        setPendingTemplateId(templateId);
        setPendingTryIt(tryIt);
      } else {
        void createFromTemplate(templateId, tryIt);
      }
    },
    [project, createFromTemplate],
  );

  const installImportedProject = useCallback((imported: ProjectFile) => {
    dispatch({ type: 'load', project: imported });
    setRecoveryWarnings(null);
    setCreateError(null);
    setPendingImport(null);
    setShowGuided(false);
    setSelectedTemplateId(null);
    setActiveCategory('all');
    setPendingFocusRole(null);
    setView('editor');
    setTemplateNotice(imported.language.name);
    focusEditorOnRender.current = true;
  }, []);

  const handleImportFile = useCallback(
    (text: string) => {
      const result = parseTemplateFile(text);
      if (!result.ok) {
        setCreateError(result.error);
        return;
      }
      setCreateError(null);
      if (project) {
        setPendingImport(result.project);
      } else {
        installImportedProject(result.project);
      }
    },
    [project, installImportedProject],
  );

  const handleExportTemplate = useCallback(
    (template: LanguageDefinition) =>
      downloadTextFile(
        templateFileName(template),
        serializeTemplateFile(template, lang),
      ),
    [lang],
  );

  const handleStartFresh = useCallback(async () => {
    setBootState('loading');
    setBootError(null);
    try {
      const [info, loadedTemplates] = await Promise.all([
        bridge.appInfo(),
        bridge.listTemplates(),
      ]);
      setAppInfo(info);
      setTemplates(loadedTemplates);
      dispatch({ type: 'reset' });
      setRecoveryWarnings(null);
      setCreateError(null);
      setSelectedTemplateId(null);
      setPendingImport(null);
      setShowGuided(false);
      setActiveCategory('all');
      setPendingFocusRole(null);
      setView('home');
      setBootState('ready');
    } catch (error) {
      setBootError(normalizeUserError(error));
      setBootState('error');
    }
  }, [bridge]);

  const cancelPending = useCallback(() => {
    setPendingTemplateId(null);
    setPendingTryIt(false);
  }, []);
  const endCelebration = useCallback(() => setCelebrating(false), []);
  const clearPendingFocus = useCallback(() => setPendingFocusRole(null), []);
  const openSettings = useCallback(() => setShowSettings(true), []);
  const closeSettings = useCallback(() => setShowSettings(false), []);
  const openShortcuts = useCallback(() => setShowShortcuts(true), []);
  const closeShortcuts = useCallback(() => setShowShortcuts(false), []);
  const openAbout = useCallback(() => setShowAbout(true), []);
  const closeAbout = useCallback(() => setShowAbout(false), []);
  const openLearn = useCallback(() => setShowLearn(true), []);
  const closeLearn = useCallback(() => setShowLearn(false), []);

  const startQuest = useCallback((questId: string) => {
    setQuestProgress((current) => ({
      ...current,
      activeQuestId: questId,
      stepIndex: 0,
    }));
    setShowLearn(false);
  }, []);

  const handleStartQuest = useCallback(
    (quest: { id: string; templateId: string }) => {
      if (project) {
        startQuest(quest.id);
      } else {
        setPendingQuestId(quest.id);
        setShowLearn(false);
        void createFromTemplate(quest.templateId);
      }
    },
    [project, startQuest, createFromTemplate],
  );

  const installExample = useCallback(
    async (example: ExampleEntry) => {
      setShowLearn(false);
      setPendingExample(null);
      try {
        const created = await bridge.createProject(example.templateId);
        dispatch({
          type: 'load',
          project: {
            ...created,
            workspace: { ...created.workspace, playgroundCode: example.source },
          },
        });
        setRecoveryWarnings(null);
        setCreateError(null);
        setPendingImport(null);
        setShowGuided(false);
        setSelectedTemplateId(null);
        setActiveCategory('all');
        setPendingFocusRole(null);
        setView('editor');
        setTemplateNotice(example.title[lang]);
        focusEditorOnRender.current = true;
      } catch (error) {
        setCreateError(normalizeUserError(error));
        setShowLearn(false);
        setView('home');
      }
    },
    [bridge, lang],
  );

  const handleOpenExample = useCallback(
    (example: ExampleEntry) => {
      if (project) {
        setShowLearn(false);
        setPendingExample(example);
      } else {
        void installExample(example);
      }
    },
    [project, installExample],
  );

  const resetQuestProgress = useCallback(() => {
    setQuestProgress({ completed: [], activeQuestId: null, stepIndex: 0 });
  }, []);

  const handleQuestFinish = useCallback(() => {
    const activeId = questProgress.activeQuestId;
    if (!activeId) return;
    setQuestProgress((current) => ({
      completed: [...new Set([...current.completed, activeId])],
      activeQuestId: null,
      stepIndex: 0,
    }));
    setQuestNoticeId(activeId);
    setCelebrating(true);
  }, [questProgress.activeQuestId]);

  const handleQuestSkip = useCallback(() => {
    setQuestProgress((current) => ({
      ...current,
      activeQuestId: null,
      stepIndex: 0,
    }));
  }, []);

  const handleQuestStep = useCallback((index: number) => {
    setQuestProgress((current) => ({ ...current, stepIndex: index }));
  }, []);
  const openShare = useCallback(() => setShowShare(true), []);
  const closeShare = useCallback(() => setShowShare(false), []);
  const openGallery = useCallback(() => setShowGallery(true), []);
  const openCopilot = useCallback(() => setShowCopilot(true), []);
  const closeCopilot = useCallback(() => setShowCopilot(false), []);
  const closeGallery = useCallback(() => setShowGallery(false), []);
  const installGalleryEntry = useCallback((entry: GalleryEntry) => {
    dispatch({ type: 'load', project: buildProjectFromGalleryEntry(entry) });
    setRecoveryWarnings(null);
    setShareError(null);
    setPendingGallery(null);
    setShowGallery(false);
    setActiveCategory('all');
    setPendingFocusRole(null);
    setView('editor');
  }, []);
  const handleGalleryUse = useCallback(
    (entry: GalleryEntry) => {
      if (project) {
        setPendingGallery(entry);
        setShowGallery(false);
      } else {
        installGalleryEntry(entry);
      }
    },
    [project, installGalleryEntry],
  );

  const toggleFavorite = useCallback((categoryId: CategoryId) => {
    setFavorites((current) =>
      current.includes(categoryId)
        ? current.filter((item) => item !== categoryId)
        : [...current, categoryId],
    );
  }, []);

  const handleGrammarImport = useCallback(
    (imported: BlockNode[]) => {
      if (!project) return;
      const existing = parseBlockList(project.workspace.blocksJson);
      const merged = [...existing, ...imported];
      let past: unknown[] = [];
      try {
        const parsedPast = JSON.parse(project.workspace.blockPastJson ?? '[]');
        if (Array.isArray(parsedPast)) past = parsedPast;
      } catch {
        past = [];
      }
      dispatch({
        type: 'applyBlockState',
        blocksJson: JSON.stringify(merged),
        blockPastJson: JSON.stringify([...past, existing].slice(-40)),
        blockFutureJson: '[]',
        source: serializeBlocks(project.language, merged),
      });
    },
    [project],
  );

  const handlePaletteFocusRole = useCallback((role: string) => {
    setActiveCategory('all');
    setPendingFocusRole(role);
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (pendingTemplateId || pendingImport || pendingGallery || showSettings || showShortcuts || showAbout || showLearn || pendingExample || showShare || showGallery || showCopilot) return;
      const target = event.target as HTMLElement | null;
      const isTyping =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if (
        event.key === '?' &&
        !isTyping &&
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey
      ) {
        event.preventDefault();
        setShowShortcuts(true);
        return;
      }

      if (view !== 'editor' || !project) return;
      const modifier = event.ctrlKey || event.metaKey;
      if (!modifier) return;
      const key = event.key.toLowerCase();
      if (key === 'z') {
        event.preventDefault();
        if (event.shiftKey) dispatch({ type: 'redo' });
        else dispatch({ type: 'undo' });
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
  }, [
    view,
    project,
    pendingTemplateId,
    pendingImport,
    showSettings,
    showShortcuts,
    showShare,
    showGallery,
    showCopilot,
    pendingGallery,
    showAbout,
    showLearn,
    pendingExample,
    retrySave,
  ]);

  useEffect(() => {
    if (pendingQuestId && view === 'editor' && project) {
      startQuest(pendingQuestId);
      setPendingQuestId(null);
    }
  }, [pendingQuestId, view, project, startQuest]);

  const activeQuest = questProgress.activeQuestId
    ? findQuest(questProgress.activeQuestId) ?? null
    : null;
  const questNotice = questNoticeId ? findQuest(questNoticeId) ?? null : null;
  const pendingTemplate =
    templates.find((template) => template.id === pendingTemplateId) ?? null;
  const isEditor = bootState === 'ready' && view === 'editor' && project !== null;

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        {t('skipToContent')}
      </a>

      <TopBar
        showEditingControls={isEditor}
        canUndo={history.past.length > 0}
        canRedo={history.future.length > 0}
        onUndo={() => dispatch({ type: 'undo' })}
        onRedo={() => dispatch({ type: 'redo' })}
        saveStatus={autosave.status}
        onRetrySave={retrySave}
        onOpenSettings={openSettings}
      />

      <main id="main-content" tabIndex={-1} className="main-content">
        {shareError && (
          <div className="banner banner--error share-error-banner" role="alert">
            <span className="banner__icon" aria-hidden="true">
              <AlertIcon size={22} />
            </span>
            <div className="banner__body">
              <FriendlyUserError error={shareError} />
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => setShareError(null)}
            >
              {t('shareErrorDismiss')}
            </button>
          </div>
        )}
        {bootState === 'loading' && <LoadingView />}

        {bootState === 'error' && bootError && (
          <LoadErrorView
            error={bootError}
            onRetry={() => void runBoot()}
            onStartFresh={() => void handleStartFresh()}
          />
        )}

        {bootState === 'ready' && view === 'home' && (
          <section className="home" aria-labelledby="hero-title">
            <div className="home-hero">
              <Mascot mood="happy" label={t('mascotAlt')} size={132} />
              <div className="home-hero__copy">
                <h1 id="hero-title">{t('heroTitle')}</h1>
                <p className="hero-subtitle">{t('heroSubtitle')}</p>
              </div>
            </div>

            {bridge.mode === 'browser' && (
              <p className="browser-notice">
                <InfoIcon size={18} />
                <span>{t('browserNotice')}</span>
              </p>
            )}

            {createError && (
              <div className="banner banner--error" role="alert">
                <span className="banner__icon" aria-hidden="true">
                  <AlertIcon size={22} />
                </span>
                <div className="banner__body">
                  <FriendlyUserError error={createError} />
                </div>
              </div>
            )}

            <div className="home-choices">
              <button
                type="button"
                className="home-choice home-choice--primary"
                onClick={() => {
                  setShowGuided(false);
                  setCreateError(null);
                  setView('create');
                }}
              >
                <span className="home-choice__title">{t('homeNewTitle')}</span>
                <span className="home-choice__body">{t('homeNewBody')}</span>
              </button>
              <button
                type="button"
                className="home-choice"
                disabled={!project}
                onClick={() => {
                  setShowGuided(false);
                  setView('editor');
                  focusEditorOnRender.current = true;
                }}
              >
                <span className="home-choice__title">{t('homeContinueTitle')}</span>
                <span className="home-choice__body">
                  {project
                    ? t('homeContinueBody', {
                        name: project.language.name.trim() || t('namePlaceholder'),
                      })
                    : t('homeContinueEmpty')}
                </span>
              </button>
              <button
                type="button"
                className="home-choice"
                onClick={openLearn}
              >
                <span className="home-choice__title">{t('homeExamplesTitle')}</span>
                <span className="home-choice__body">{t('homeExamplesBody')}</span>
              </button>
            </div>
          </section>
        )}

        {bootState === 'ready' && view === 'create' && (
          <section className="create-screen" aria-labelledby="create-title">
            <div className="create-screen__head">
              <div>
                <h1 id="create-title">{t('createTitle')}</h1>
                <p className="hero-subtitle">{t('createHint')}</p>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  setShowGuided(false);
                  setView('home');
                }}
              >
                {t('homeBack')}
              </button>
            </div>

            {createError && (
              <div className="banner banner--error" role="alert">
                <span className="banner__icon" aria-hidden="true">
                  <AlertIcon size={22} />
                </span>
                <div className="banner__body">
                  <FriendlyUserError error={createError} />
                </div>
                {selectedTemplateId && (
                  <button
                    type="button"
                    className="btn btn-primary btn-small"
                    onClick={() => void createFromTemplate(selectedTemplateId)}
                  >
                    {t('retry')}
                  </button>
                )}
              </div>
            )}

            {showGuided ? (
              <GuidedWizard
                templates={templates}
                bridge={bridge}
                onCancel={() => setShowGuided(false)}
                onComplete={(guidedProject) => {
                  dispatch({ type: 'load', project: guidedProject });
                  setRecoveryWarnings(null);
                  setActiveCategory('all');
                  setPendingFocusRole(null);
                  setView('editor');
                  setShowGuided(false);
                  setSelectedTemplateId(null);
                  focusEditorOnRender.current = true;
                  scrollToTryOnRender.current = true;
                  celebrateFirstLanguage();
                }}
              />
            ) : (
              <>
                <div className="create-screen__guided">
                  <button
                    type="button"
                    className="btn btn-primary btn-big"
                    onClick={() => {
                      setShowGuided(true);
                      setCreateError(null);
                    }}
                  >
                    {t('guidedOpenButton')}
                  </button>
                </div>
                {templates.length === 0 ? (
                  <p className="card state-view__message">{t('templatesError')}</p>
                ) : (
                  <TemplatePicker
                    templates={templates}
                    selectedId={selectedTemplateId}
                    onSelect={setSelectedTemplateId}
                    onStart={handleStartRequest}
                    onTryIt={(id) => handleStartRequest(id, true)}
                    onExportTemplate={handleExportTemplate}
                    onImportFile={handleImportFile}
                    onBack={project ? () => setView('editor') : undefined}
                    creating={creating}
                  />
                )}
              </>
            )}
          </section>
        )}

        {isEditor && project && (
          <section className="editor" aria-labelledby="editor-title">
            {shareNotice && (
              <div className="banner banner--info share-opened-banner" role="status">
                <span className="banner__icon" aria-hidden="true">
                  <InfoIcon size={22} />
                </span>
                <div className="banner__body">
                  <p className="banner__text">{t('shareOpenedNotice')}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setShareNotice(false)}
                >
                  {t('shareErrorDismiss')}
                </button>
              </div>
            )}
            {templateNotice && (
              <div className="banner banner--info" role="status">
                <span className="banner__icon" aria-hidden="true">
                  <InfoIcon size={22} />
                </span>
                <div className="banner__body">
                  <p className="banner__text">
                    {t('templateImportNotice', { name: templateNotice })}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setTemplateNotice(null)}
                >
                  {t('shareErrorDismiss')}
                </button>
              </div>
            )}
            {recoveryWarnings && (
              <RecoveryBanner
                warnings={recoveryWarnings}
                onDismiss={() => setRecoveryWarnings(null)}
              />
            )}

            {autosave.status.state === 'error' && autosave.status.error && (
              <SaveErrorBanner
                error={autosave.status.error}
                onRetry={retrySave}
              />
            )}

            <div className="editor-toolbar">
              <div className="language-summary">
                <span
                  className="template-glyph template-glyph--lg"
                  aria-hidden="true"
                  style={
                    {
                      '--jewel': TEMPLATE_ACCENTS[project.language.id] ?? '#D4A017',
                    } as CSSProperties
                  }
                >
                  {TEMPLATE_GLYPHS[project.language.id] ?? '◇'}
                </span>
                <div>
                  <p className="editor-language-name">
                    {project.language.name.trim() || t('namePlaceholder')}
                  </p>
                  <p className="editor-language-tagline">
                    {project.language.description[lang].trim() || t('tagline')}
                  </p>
                </div>
              </div>
              <div className="editor-toolbar__actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setShowGuided(false);
                    setSelectedTemplateId(null);
                    setCreateError(null);
                    setView('create');
                  }}
                >
                  {t('changeTemplate')}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  aria-expanded={showMore}
                  aria-controls="editor-more"
                  onClick={() => setShowMore((current) => !current)}
                >
                  {t('moreOptions')}
                </button>
              </div>
            </div>

            {showMore && (
              <section
                id="editor-more"
                className="card editor-more"
                aria-label={t('moreOptions')}
              >
                <div className="editor-more__head">
                  <div>
                    <h2>{t('moreOptions')}</h2>
                    <p className="field-hint">{t('moreOptionsHint')}</p>
                  </div>
                </div>
                <div className="editor-more__actions">
                  <button type="button" className="btn btn-secondary btn-small" onClick={openShare}>
                    {t('shareButton')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => handleExportTemplate(project.language)}
                  >
                    {t('saveCopy')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-small" onClick={openLearn}>
                    {t('questsButton')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-small" onClick={openGallery}>
                    {t('galleryButton')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-small" onClick={openCopilot}>
                    {t('copilotButton')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-small" onClick={openShortcuts}>
                    {t('shortcutsButton')}
                  </button>
                  <button type="button" className="btn btn-secondary btn-small" onClick={openAbout}>
                    {t('aboutTitle')}
                  </button>
                </div>
                <label className="switch-row editor-more__advanced" htmlFor="editor-advanced-tools">
                  <span className="switch">
                    <input
                      id="editor-advanced-tools"
                      type="checkbox"
                      checked={advanced}
                      onChange={(event) => setAdvanced(event.target.checked)}
                    />
                    <span className="switch__track" aria-hidden="true">
                      <span className="switch__thumb" />
                    </span>
                  </span>
                  <span className="switch-row__text">
                    <span className="switch-row__label">{t('advancedToolsToggle')}</span>
                    <span className="field-hint">{t('advancedToolsHint')}</span>
                  </span>
                </label>
              </section>
            )}

            {questNotice && (
              <div className="banner banner--recovery quest-done-banner" role="status">
                <span className="banner__icon" aria-hidden="true">
                  <CheckIcon size={18} />
                </span>
                <div className="banner__body">
                  <p className="banner__title">
                    {t('questFinishedTitle', { name: questNotice.title[lang] })}
                  </p>
                  <p className="banner__text">{t('questFinishedBody')}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setQuestNoticeId(null)}
                >
                  {t('shareErrorDismiss')}
                </button>
              </div>
            )}

            {activeQuest && project && (
              <QuestCoach
                quest={activeQuest}
                stepIndex={questProgress.stepIndex}
                project={project}
                onStepChange={handleQuestStep}
                onSkip={handleQuestSkip}
                onFinish={handleQuestFinish}
              />
            )}

            {diagnostics.length > 0 && (
              <div className="live-warnings" role="status" aria-live="polite">
                <span className="live-warnings__icon" aria-hidden="true">
                  <InfoIcon size={18} />
                </span>
                <div className="live-warnings__body">
                  <p className="live-warnings__title">{t('liveIssuesTitle')}</p>
                  <p>{t('liveIssuesBody')}</p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => {
                    const target = document.getElementById('checkup');
                    target?.scrollIntoView?.({ block: 'center' });
                    target?.focus();
                  }}
                >
                  {t('liveIssuesAction')}
                </button>
              </div>
            )}

            <NextSteps
              onJumpWords={() => {
                const input = document.getElementById('language-name');
                input?.scrollIntoView({ block: 'center' });
                input?.focus();
              }}
              onJumpRun={() => {
                const target = document.getElementById('try-it');
                target?.scrollIntoView({ block: 'start' });
                (target as HTMLElement | null)?.focus?.();
              }}
            />

            <div className="editor-workspace">
              {(advanced || showMore) && (
              <Suspense fallback={null}>
              <PaletteSidebar
                language={project.language}
                activeCategory={activeCategory}
                onSelectCategory={(category) => {
                  setActiveCategory(category);
                  setPendingFocusRole(null);
                }}
                favorites={favorites}
                onToggleFavorite={toggleFavorite}
                onFocusRole={handlePaletteFocusRole}
              />
              </Suspense>
              )}

              <div className="editor-canvas">
                <IdentityEditor
                  language={project.language}
                  diagnostics={diagnostics}
                  activeCategory={activeCategory}
                  onShowAll={() => setActiveCategory('all')}
                  pendingFocusRole={pendingFocusRole}
                  onRoleFocused={clearPendingFocus}
                  onNameChange={(value) => dispatch({ type: 'setName', value })}
                  onTaglineChange={(taglineLang, value) =>
                    dispatch({ type: 'setTagline', lang: taglineLang, value })
                  }
                  onKeywordLanguageChange={(value) =>
                    dispatch({ type: 'setKeywordLanguage', value })
                  }
                  onKeywordChange={(role, keywordLang, value) =>
                    dispatch({
                      type: 'setKeyword',
                      role,
                      lang: keywordLang,
                      value,
                    })
                  }
                  headingRef={editorHeadingRef}
                  showTechnicalIds={advanced}
                />
                <DesignerPanel
                  language={project.language}
                  diagnostics={diagnostics}
                  onTypingChange={(value) => dispatch({ type: 'setTyping', value })}
                  onSyntaxStyleChange={(value) =>
                    dispatch({ type: 'setSyntaxStyle', value })
                  }
                  onOperatorChange={(operator, value) =>
                    dispatch({ type: 'setOperator', operator, value })
                  }
                  onFeatureChange={(feature, value) =>
                    dispatch({ type: 'setFeature', feature, value })
                  }
                  onTypesChange={(types) =>
                    dispatch({ type: 'setTypeDefinitions', types })
                  }
                  advanced={advanced}
                />
                {advanced && (
                  <Suspense fallback={null}>
                    <GrammarPanel
                      language={project.language}
                      onGrammarChange={(patch) =>
                        dispatch({ type: 'setGrammar', patch })
                      }
                    />
                  </Suspense>
                )}
                {advanced && (
                  <Suspense fallback={null}>
                    <PacksPanel
                      language={project.language}
                      onPackChange={(pack, value) =>
                        dispatch({ type: 'setPack', pack, value })
                      }
                    />
                  </Suspense>
                )}
                {advanced && (
                  <Suspense fallback={null}>
                    <PackagesPanel
                      bridge={bridge}
                      language={project.language}
                      onInsertCode={(code) =>
                        dispatch({
                          type: 'setPlaygroundCode',
                          value: `${code}\n${project.workspace.playgroundCode}`,
                        })
                      }
                    />
                  </Suspense>
                )}
                <BlockStudio
                  language={project.language}
                  blocksJson={project.workspace.blocksJson}
                  blockPastJson={project.workspace.blockPastJson}
                  blockFutureJson={project.workspace.blockFutureJson}
                  onApply={(payload) =>
                    dispatch({
                      type: 'applyBlockState',
                      blocksJson: payload.blocksJson,
                      blockPastJson: payload.blockPastJson,
                      blockFutureJson: payload.blockFutureJson,
                      source: payload.source,
                    })
                  }
                />
                <ParserPanel
                  bridge={bridge}
                  language={project.language}
                  source={project.workspace.playgroundCode}
                  rtlCode={project.workspace.rtlCode}
                  onSourceChange={(value) =>
                    dispatch({ type: 'setPlaygroundCode', value })
                  }
                  onRtlCodeChange={(value) =>
                    dispatch({ type: 'setRtlCode', value })
                  }
                  advanced={advanced || showMore}
                />
                {advanced && (
                  <Suspense fallback={null}>
                    <GrammarImportPanel onImport={handleGrammarImport} />
                  </Suspense>
                )}
                <PlaygroundPanel
                  bridge={bridge}
                  language={project.language}
                  source={project.workspace.playgroundCode}
                  advanced={advanced}
                  onSourceChange={(value) =>
                    dispatch({ type: 'setPlaygroundCode', value })
                  }
                  onInsertSample={() =>
                    dispatch({
                      type: 'setPlaygroundCode',
                      value: buildSampleSource(project.language, lang),
                    })
                  }
                />
                {advanced && (
                  <Suspense fallback={null}>
                    <NativePanel
                      bridge={bridge}
                      language={project.language}
                      source={project.workspace.playgroundCode}
                    />
                  </Suspense>
                )}
                {advanced && (
                  <Suspense fallback={null}>
                    <WebExportPanel
                      bridge={bridge}
                      language={project.language}
                      source={project.workspace.playgroundCode}
                    />
                  </Suspense>
                )}
                {advanced && (
                  <Suspense fallback={null}>
                    <VscodePanel bridge={bridge} language={project.language} />
                  </Suspense>
                )}
                {(advanced || showMore) && (
                  <Suspense fallback={null}>
                    <DocsPanel bridge={bridge} language={project.language} />
                  </Suspense>
                )}
              </div>

              <div className="editor-side">
                <div className="editor-mascot">
                  <Mascot
                    mood={
                      celebrating
                        ? 'dance'
                        : errorCount > 0
                          ? 'thinking'
                          : 'happy'
                    }
                    label={t('mascotAlt')}
                    size={84}
                  />
                  <p className="speech-bubble speech-bubble--small" aria-live="polite">
                    {celebrating
                      ? t('mascotTipCelebrate')
                      : errorCount > 0
                        ? t('mascotTipError')
                        : t('mascotTipHappy')}
                  </p>
                </div>

                {(advanced || showMore) && (
                  <Suspense fallback={null}>
                    <SamplePreview language={project.language} />
                  </Suspense>
                )}

                <ChecksPanel
                  diagnostics={diagnostics}
                  onApplyFix={(fix) => dispatch({ type: 'applyFix', fix })}
                />

                {advanced && (
                  <Suspense fallback={null}>
                    <ExpertPanel project={project} />
                  </Suspense>
                )}
              </div>
            </div>
          </section>
        )}
      </main>

      <footer className="status-bar">
        <span>{t('footerNote')}</span>
        <span className="status-bar__meta">
          <span>{formatDate(new Date(), lang, persianDigits)}</span>
          <span aria-hidden="true">·</span>
          <span dir="ltr">
            {t('versionLabel', {
              version: formatNumber(appInfo?.irVersion ?? 1),
            })}
          </span>
        </span>
      </footer>

      {pendingTemplate && (
        <ConfirmDialog
          title={t('replaceTitle', { name: pendingTemplate.name })}
          body={t('replaceBody')}
          cancelLabel={t('replaceCancel')}
          confirmLabel={t('replaceConfirm', { name: pendingTemplate.name })}
          onCancel={cancelPending}
          onConfirm={() => void createFromTemplate(pendingTemplate.id, pendingTryIt)}
        />
      )}

      {pendingImport && (
        <ConfirmDialog
          title={t('replaceTitle', { name: pendingImport.language.name })}
          body={t('templateReplaceBody')}
          cancelLabel={t('replaceCancel')}
          confirmLabel={t('templateImportConfirm', { name: pendingImport.language.name })}
          onCancel={() => setPendingImport(null)}
          onConfirm={() => installImportedProject(pendingImport)}
        />
      )}
      {pendingGallery && (
        <ConfirmDialog
          title={t('replaceTitle', { name: pendingGallery.language.name })}
          body={t('galleryReplaceBody')}
          cancelLabel={t('replaceCancel')}
          confirmLabel={t('replaceConfirm', { name: pendingGallery.language.name })}
          onCancel={() => setPendingGallery(null)}
          onConfirm={() => installGalleryEntry(pendingGallery)}
        />
      )}
      {pendingExample && (
        <ConfirmDialog
          title={t('replaceTitle', { name: pendingExample.title[lang] })}
          body={t('templateReplaceBody')}
          cancelLabel={t('replaceCancel')}
          confirmLabel={t('replaceConfirm', { name: pendingExample.title[lang] })}
          onCancel={() => setPendingExample(null)}
          onConfirm={() => void installExample(pendingExample)}
        />
      )}
      <Suspense fallback={<p className="sr-only" role="status">{t('loadingInline')}</p>}>
        {showLearn && (
          <LearnDialog
            bridge={bridge}
            progress={questProgress}
            onClose={closeLearn}
            onStartQuest={handleStartQuest}
            onOpenExample={handleOpenExample}
            onResetProgress={resetQuestProgress}
            onOpenGallery={() => {
              setShowLearn(false);
              setShowGallery(true);
            }}
          />
        )}
        {showGallery && (
          <GalleryDialog
            bridge={bridge}
            onClose={closeGallery}
            onUse={handleGalleryUse}
          />
        )}
        {showCopilot && project && (
          <CopilotDialog
            bridge={bridge}
            project={project}
            onClose={closeCopilot}
            onApplyKeyword={(role, keywordLang, value) =>
              dispatch({ type: 'setKeyword', role, lang: keywordLang, value })
            }
            onReplaceCode={(value) =>
              dispatch({ type: 'setPlaygroundCode', value })
            }
            onApplyFix={(fix) => dispatch({ type: 'applyFix', fix })}
          />
        )}
        {showSettings && (
          <PreferencesDialog
            onClose={closeSettings}
            onReplayWelcome={() => {
              setShowSettings(false);
              setSelectedTemplateId(null);
              setCreateError(null);
              setView('home');
            }}
          />
        )}
        {showShortcuts && <ShortcutsDialog onClose={closeShortcuts} />}
        {showAbout && <AboutDialog info={appInfo} onClose={closeAbout} />}
        {showShare && project && (
          <ShareDialog project={project} onClose={closeShare} />
        )}
      </Suspense>

      <Confetti active={celebrating} onDone={endCelebration} />
    </div>
  );
}
