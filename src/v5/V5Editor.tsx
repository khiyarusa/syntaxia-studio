import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type {
  LanguageDefinition,
  ProjectBridge,
  ProjectFile,
  RunResult,
} from '../bridge/types';
import { newBlockId, serializeBlocks, type BlockNode } from '../blocks';
import { buildSampleSource } from '../components/SamplePreview';
import { useI18n } from '../i18n/I18nProvider';
import type { ProjectAction } from '../state/projectReducer';
import {
  TRAY_ITEMS,
  blockPlainText,
  createBlockFromItem,
  describeProgram,
  highlightBlockInSentence,
  matchIntent,
  parseBlocks,
  plainErrorForDiagnostic,
  plainTimeoutError,
  searchAllBlocks,
  type TrayItem,
} from './model';
import type { V5Panel } from './panel';
import { v5Text } from './v5Text';
import { makeBlockState } from './blockState';
import { createVisibilityTimer, type VisibilityTimer } from '../v6/timers';
import { V7Rail } from '../v7/V7Rail';
import { TipText } from '../v7/primitives';
import {
  TIP_CATALOGUE,
  TIPS_STORAGE_PREFIX,
  dismissTip,
  offerTip,
  readTips,
  saveTips,
  tipText,
  type TipTrigger,
  type TipsState,
} from '../v7/tips';
import {
  fitViewport,
  makeViewport,
  minimapPan,
  panViewport,
  viewportTransform,
  zoomViewport,
  type Viewport,
} from '../v7/viewport';

interface V5EditorProps {
  bridge: ProjectBridge;
  project: ProjectFile;
  dispatch: Dispatch<ProjectAction>;
  panel: V5Panel;
  setPanel: (panel: V5Panel) => void;
  onSave: () => void;
  focusMode: boolean;
  autoRunToken: number;
  flashToken?: number;
  onRunningChange?: (running: boolean) => void;
}

const MAX_OUTPUT_LINES = 200;

export function V5Editor({
  bridge,
  project,
  dispatch,
  panel,
  setPanel,
  onSave,
  focusMode,
  autoRunToken,
  flashToken = 0,
  onRunningChange,
}: V5EditorProps) {
  const { lang } = useI18n();
  const language: LanguageDefinition = project.language;
  const blocks = useMemo(
    () => parseBlocks(project.workspace.blocksJson),
    [project.workspace.blocksJson],
  );
  const source = useMemo(() => {
    if (blocks.length > 0) return serializeBlocks(language, blocks).trim();
    const saved = project.workspace.playgroundCode.trim();
    if (saved) return saved;
    return buildSampleSource(language, lang).trim();
  }, [blocks, language, project.workspace.playgroundCode, lang]);

  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [runFailed, setRunFailed] = useState(false);
  const [stoppedByUser, setStoppedByUser] = useState(false);
  const [copied, setCopied] = useState(false);
  const [guiltyId, setGuiltyId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [intentActive, setIntentActive] = useState(0);
  const [trayHint, setTrayHint] = useState<string | null>(null);
  const [shakeId, setShakeId] = useState<string | null>(null);
  const [dropSquashId, setDropSquashId] = useState<string | null>(null);
  const [allQuery, setAllQuery] = useState('');
  const [dragItem, setDragItem] = useState<TrayItem | null>(null);
  const [boardHover, setBoardHover] = useState(false);
  const [removed, setRemoved] = useState<{ block: BlockNode; index: number } | null>(null);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [sentence, setSentence] = useState(() => describeProgram(blocks, lang));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(800);
  const requestRef = useRef(0);
  const toastTimerRef = useRef<VisibilityTimer | null>(null);
  const lastFlashRef = useRef(0);
  const boardRef = useRef<HTMLDivElement | null>(null);
  const ghostRef = useRef<HTMLDivElement | null>(null);
  const suppressClickRef = useRef(false);
  const dragItemRef = useRef<TrayItem | null>(null);
  const dragPosRef = useRef({ x: 0, y: 0 });
  const lastAutoRunRef = useRef(0);
  const pickedOriginalRef = useRef<BlockNode[] | null>(null);
  const tipStorageKey = `${TIPS_STORAGE_PREFIX}${project.language.id || 'draft'}`;
  const [tips, setTips] = useState<TipsState>(() => readTips(tipStorageKey));
  const [showWhisper, setShowWhisper] = useState(true);
  const [viewport, setViewport] = useState<Viewport>(() => fitViewport());
  const [panning, setPanning] = useState(false);
  const [minimapDismissed, setMinimapDismissed] = useState(false);
  const spaceDownRef = useRef(false);
  const minimapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (dragItem && ghostRef.current) {
      const { x, y } = dragPosRef.current;
      ghostRef.current.style.transform = `translate3d(${x}px, ${y}px, 0) scale(1.04)`;
    }
  }, [dragItem]);

  useEffect(() => {
    onRunningChange?.(running);
  }, [running, onRunningChange]);

  useEffect(() => {
    setTips(readTips(tipStorageKey));
  }, [tipStorageKey]);

  useEffect(() => {
    saveTips(tipStorageKey, tips);
  }, [tipStorageKey, tips]);

  const offer = useCallback((trigger: TipTrigger, replace?: TipTrigger) => {
    setTips((current) => {
      const cleared =
        replace && current.active === replace ? { ...current, active: null } : current;
      return offerTip(cleared, trigger);
    });
  }, []);

  const hasBlocks = blocks.length > 0;
  useEffect(() => {
    if (!hasBlocks) offer('first-empty-canvas');
    else offer('first-block', 'first-empty-canvas');
  }, [hasBlocks, offer]);

  // Reset viewport/minimap when the project language changes.
  useEffect(() => {
    setViewport(fitViewport());
    setMinimapDismissed(false);
  }, [project.language.id]);

  // Keyboard pan/zoom: +/−/0 for zoom/fit, Alt+Arrows to pan, Space toggles pan mode.
  useEffect(() => {
    const isTyping = (target: EventTarget | null) => {
      const el = target as HTMLElement | null;
      return Boolean(
        el &&
          (el.tagName === 'INPUT' ||
            el.tagName === 'TEXTAREA' ||
            el.tagName === 'SELECT' ||
            el.isContentEditable),
      );
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code === 'Space' && !isTyping(event.target) && !(event.target as HTMLElement | null)?.closest?.('.v5-block')) {
        spaceDownRef.current = true;
      }
      if (isTyping(event.target)) return;
      if (event.key === '+' || event.key === '=') {
        event.preventDefault();
        setViewport((vp) => zoomViewport(vp, 1));
      } else if (event.key === '-') {
        event.preventDefault();
        setViewport((vp) => zoomViewport(vp, -1));
      } else if (event.key === '0' && !event.altKey) {
        setViewport(fitViewport());
      } else if (event.altKey && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
        event.preventDefault();
        const step = 28;
        setViewport((vp) =>
          panViewport(
            vp,
            event.key === 'ArrowLeft' ? step : event.key === 'ArrowRight' ? -step : 0,
            event.key === 'ArrowUp' ? step : event.key === 'ArrowDown' ? -step : 0,
          ),
        );
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      if (event.code === 'Space') spaceDownRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const startCanvasPan = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    const target = event.target as HTMLElement;
    if (target.closest('.v5-block, button, input, textarea, select, a, [role="dialog"]')) return;
    const onEmpty = target === event.currentTarget || Boolean(target.closest('.v5-board-empty'));
    if (!onEmpty && !spaceDownRef.current) return;
    event.preventDefault();
    setPanning(true);
    let lastX = event.clientX;
    let lastY = event.clientY;
    const move = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - lastX;
      const dy = moveEvent.clientY - lastY;
      lastX = moveEvent.clientX;
      lastY = moveEvent.clientY;
      setViewport((vp) => panViewport(vp, dx, dy));
    };
    const up = () => {
      setPanning(false);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  }, []);

  const onBoardWheel = useCallback((event: React.WheelEvent<HTMLDivElement>) => {
    if (!(event.ctrlKey || event.metaKey)) return;
    event.preventDefault();
    setViewport((vp) => zoomViewport(vp, event.deltaY < 0 ? 1 : -1));
  }, []);

  const contentOverflows = blocks.length * 64 + 300 > viewportHeight || viewport.zoom > 1.05 || viewport.panX !== 0 || viewport.panY !== 0;

  useEffect(() => {
    if (query.trim().length > 0) offer('first-keyword');
  }, [query, offer]);

  useEffect(() => {
    if (result?.ok) offer('first-run');
  }, [result, offer]);

  useEffect(() => {
    setShowWhisper(true);
    const timer = window.setTimeout(() => setShowWhisper(false), 2500);
    return () => window.clearTimeout(timer);
  }, [blocks.length, lang]);

  useEffect(() => {
    if (panel.kind !== 'none') setEditingId(null);
  }, [panel.kind]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && editingId) {
        setEditingId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingId]);

  useEffect(() => {
    if (flashToken <= 0 || flashToken === lastFlashRef.current) return;
    lastFlashRef.current = flashToken;
    const target = blocks[blocks.length - 1];
    if (!target) return;
    setFlashId(target.id);
    const handle = window.setTimeout(
      () => setFlashId((current) => (current === target.id ? null : current)),
      260,
    );
    return () => window.clearTimeout(handle);
  }, [flashToken, blocks]);

  useEffect(
    () => () => {
      toastTimerRef.current?.cancel();
    },
    [],
  );

  useEffect(() => {
    const update = () => setViewportHeight(window.innerHeight || 800);
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const suggestions = useMemo(() => matchIntent(query, lang), [query, lang]);
  const filteredAllBlocks = useMemo(
    () => searchAllBlocks(allQuery, lang),
    [allQuery, lang],
  );

  useEffect(() => {
    const handle = window.setTimeout(() => {
      setSentence(describeProgram(blocks, lang));
    }, 120);
    return () => window.clearTimeout(handle);
  }, [blocks, lang]);

  // A changed program clears stale output so nobody trusts an old result.
  useEffect(() => {
    requestRef.current += 1;
    setResult(null);
    setTimedOut(false);
    setRunFailed(false);
    setStoppedByUser(false);
    setRunning(false);
    setGuiltyId(null);
  }, [source, language]);

  const applyBlocks = useCallback(
    (next: BlockNode[]) => {
      dispatch({
        type: 'applyBlockState',
        ...makeBlockState(project, language, blocks, next, lang),
      });
    },
    [blocks, dispatch, lang, language, project],
  );

  const addBlockFromItem = useCallback(
    (item: TrayItem, fromDrop = false) => {
      const block = createBlockFromItem(item, language, lang);
      applyBlocks([...blocks, block]);
      setSelectedId(block.id);
      setEditingId(null);
      setTrayHint(null);
      setAnnounce(v5Text(lang, 'blockAddedAnnounce', { name: blockPlainText(block, lang) }));
      if (fromDrop) {
        setDropSquashId(block.id);
        window.setTimeout(() => setDropSquashId(null), 260);
      }
    },
    [applyBlocks, blocks, lang, language],
  );

  const updateBlock = useCallback(
    (id: string, patch: Partial<BlockNode>) => {
      applyBlocks(blocks.map((block) => (block.id === id ? { ...block, ...patch } : block)));
    },
    [applyBlocks, blocks],
  );

  const removeBlock = useCallback(
    (id: string) => {
      const index = blocks.findIndex((block) => block.id === id);
      if (index < 0) return;
      const block = blocks[index];
      applyBlocks(blocks.filter((item) => item.id !== id));
      if (editingId === id) setEditingId(null);
      if (guiltyId === id) setGuiltyId(null);
      toastTimerRef.current?.cancel();
      setRemoved({ block, index });
      toastTimerRef.current = createVisibilityTimer(() => setRemoved(null), 4000);
    },
    [applyBlocks, blocks, editingId, guiltyId],
  );

  const undoRemove = useCallback(() => {
    if (!removed) return;
    const next = [...blocks];
    next.splice(Math.min(removed.index, next.length), 0, removed.block);
    toastTimerRef.current?.cancel();
    applyBlocks(next);
    setRemoved(null);
  }, [applyBlocks, blocks, removed]);

  const moveBlock = useCallback(
    (id: string, direction: -1 | 1) => {
      const index = blocks.findIndex((block) => block.id === id);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= blocks.length) return;
      const next = [...blocks];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      applyBlocks(next);
      setAnnounce(
        v5Text(lang, 'blockMoved', {
          name: blockPlainText(item, lang),
          position: target + 1,
        }),
      );
    },
    [applyBlocks, blocks, lang],
  );

  const duplicateBlock = useCallback(
    (id: string) => {
      const index = blocks.findIndex((block) => block.id === id);
      if (index < 0) return;
      const copy: BlockNode = { ...blocks[index], id: newBlockId() };
      const next = [...blocks];
      next.splice(index + 1, 0, copy);
      applyBlocks(next);
      setAnnounce(v5Text(lang, 'blockDuplicated'));
    },
    [applyBlocks, blocks, lang],
  );

  const onBlockKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLDivElement>, block: BlockNode) => {
      if (event.target !== event.currentTarget) return;
      if (event.key === ' ' || event.key === 'Enter') {
        event.preventDefault();
        if (pickedId === block.id) {
          setPickedId(null);
          pickedOriginalRef.current = null;
          setAnnounce(v5Text(lang, 'blockDropped', { name: blockPlainText(block, lang) }));
        } else {
          if (pickedId) return;
          pickedOriginalRef.current = blocks;
          setPickedId(block.id);
          setAnnounce(
            v5Text(lang, 'blockPickedUp', { name: blockPlainText(block, lang) }),
          );
        }
        return;
      }
      if (pickedId !== block.id) return;
      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
        event.preventDefault();
        moveBlock(block.id, event.key === 'ArrowUp' ? -1 : 1);
        return;
      }
      if (event.key === 'Escape' || event.key === 'Delete') {
        event.preventDefault();
        const original = pickedOriginalRef.current;
        if (event.key === 'Escape' && original) applyBlocks(original);
        setPickedId(null);
        pickedOriginalRef.current = null;
        setAnnounce(
          v5Text(lang, event.key === 'Escape' ? 'blockCancelled' : 'blockRemoved', {
            name: blockPlainText(block, lang),
          }),
        );
      }
    },
    [applyBlocks, blocks, lang, moveBlock, pickedId],
  );

  const editingIndex = editingId
    ? blocks.findIndex((block) => block.id === editingId)
    : -1;
  const editingBlock = editingIndex >= 0 ? blocks[editingIndex] : null;
  const selectedBlock = selectedId
    ? blocks.find((block) => block.id === selectedId) ?? null
    : null;
  const highlighted = selectedBlock
    ? highlightBlockInSentence(sentence, selectedBlock, lang)
    : null;

  // Virtualise very large block lists (10k-block programs stay draggable).
  const VIRTUAL_THRESHOLD = 120;
  const ROW_ESTIMATE = 64;
  const virtual = blocks.length > VIRTUAL_THRESHOLD;
  const visibleStart = virtual
    ? Math.max(0, Math.floor(Math.max(0, scrollTop - 88) / ROW_ESTIMATE) - 5)
    : 0;
  const visibleEnd = virtual
    ? Math.min(
        blocks.length,
        visibleStart + Math.ceil(viewportHeight / ROW_ESTIMATE) + 12,
      )
    : blocks.length;
  const visibleBlocks = blocks.slice(visibleStart, visibleEnd);

  const runProgram = useCallback(async () => {
    if (running) return;
    setPanel({ kind: 'run' });
    const id = ++requestRef.current;
    setRunning(true);
    setResult(null);
    setTimedOut(false);
    setRunFailed(false);
    setStoppedByUser(false);
    setGuiltyId(null);
    try {
      const timeout = new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error('v5-timeout')), 1500);
      });
      const next = await Promise.race([
        bridge.runProgram(language, source, { maxSteps: 2000 }),
        timeout,
      ]);
      if (id !== requestRef.current) return;
      setResult(next);
      setRunning(false);
    } catch {
      if (id !== requestRef.current) return;
      setRunning(false);
      setTimedOut(true);
    }
  }, [bridge, language, running, setPanel, source]);

  useEffect(() => {
    if (autoRunToken <= 0 || autoRunToken === lastAutoRunRef.current) return;
    lastAutoRunRef.current = autoRunToken;
    if (source.trim()) {
      void runProgram();
    }
    // Run exactly once per new example/open request.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoRunToken]);

  const currentDiagnostic = result?.diagnostics[0];
  const stopRun = useCallback(() => {
    requestRef.current += 1;
    setRunning(false);
    setStoppedByUser(true);
    setResult(null);
    setTimedOut(false);
  }, []);

  const errorInfo = stoppedByUser
    ? {
        title: v5Text(lang, 'stoppedTitle'),
        why: v5Text(lang, 'stoppedWhy'),
        fix: v5Text(lang, 'stoppedFix'),
      }
    : timedOut
    ? plainTimeoutError(lang)
    : currentDiagnostic
      ? plainErrorForDiagnostic(currentDiagnostic, lang)
      : runFailed || (result && !result.ok && !currentDiagnostic)
        ? {
            title: v5Text(lang, 'errorFallbackTitle'),
            why: v5Text(lang, 'errorFallbackWhy'),
            fix: v5Text(lang, 'errorFallbackFix'),
          }
        : null;

  useEffect(() => {
    if (errorInfo) offer('first-error');
  }, [errorInfo, offer]);

  const showWhere = () => {
    if (blocks.length === 0) return;
    const line = currentDiagnostic && 'line' in currentDiagnostic ? Number(currentDiagnostic.line) : 1;
    const index = Math.min(blocks.length - 1, Math.max(0, (Number.isFinite(line) ? line : 1) - 1));
    const target = blocks[index];
    setGuiltyId(target.id);
    window.setTimeout(() => {
      document.querySelector('.v5-block.is-guilty')?.scrollIntoView?.({ block: 'center' });
    }, 0);
  };

  const copyOutput = async () => {
    const text = (result?.output ?? []).join('\n');
    try {
      await navigator.clipboard?.writeText(text);
    } catch {
      // Copy is optional; the output stays readable on screen.
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  const startPointerDrag = (
    event: ReactPointerEvent<HTMLButtonElement>,
    item: TrayItem,
  ) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    const startX = event.clientX;
    const startY = event.clientY;
    let moved = false;
    const move = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      const dy = moveEvent.clientY - startY;
      if (!moved && Math.hypot(dx, dy) > 6) {
        moved = true;
        dragItemRef.current = item;
        setDragItem(item);
        setTrayHint(null);
      }
      if (moved && ghostRef.current) {
        // Transform-only follow: no layout properties are touched.
        dragPosRef.current = { x: moveEvent.clientX - 24, y: moveEvent.clientY - 20 };
        ghostRef.current.style.transform = `translate3d(${dragPosRef.current.x}px, ${dragPosRef.current.y}px, 0) scale(1.04)`;
        const board = boardRef.current?.getBoundingClientRect();
        const inside =
          Boolean(board) &&
          moveEvent.clientX >= (board?.left ?? 0) &&
          moveEvent.clientX <= (board?.right ?? 0) &&
          moveEvent.clientY >= (board?.top ?? 0) &&
          moveEvent.clientY <= (board?.bottom ?? 0);
        setBoardHover(inside);
        setTrayHint(v5Text(lang, inside ? 'trayDropOkay' : 'trayDropInvalid'));
      }
    };
    const up = (upEvent: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (moved) {
        suppressClickRef.current = true;
        window.setTimeout(() => {
          suppressClickRef.current = false;
        }, 30);
        const board = boardRef.current?.getBoundingClientRect();
        const inside =
          Boolean(board) &&
          upEvent.clientX >= (board?.left ?? 0) &&
          upEvent.clientX <= (board?.right ?? 0) &&
          upEvent.clientY >= (board?.top ?? 0) &&
          upEvent.clientY <= (board?.bottom ?? 0);
        if (inside) {
          addBlockFromItem(item, true);
        } else {
          setTrayHint(v5Text(lang, 'trayDropInvalid'));
          setShakeId(item.id);
          window.setTimeout(() => setShakeId(null), 320);
        }
      }
      dragItemRef.current = null;
      setDragItem(null);
      setBoardHover(false);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };

  const handleSuggestion = (suggestionId: string) => {
    const suggestion = suggestions.find((item) => item.id === suggestionId);
    if (!suggestion) return;
    if (suggestion.kind === 'block' && suggestion.item) {
      addBlockFromItem(suggestion.item);
    } else if (suggestion.action === 'run') {
      void runProgram();
    } else if (suggestion.action === 'save') {
      onSave();
    } else if (suggestion.action === 'advanced') {
      setPanel({ kind: 'advanced' });
    } else if (suggestion.action === 'examples') {
      setPanel({ kind: 'examples' });
    }
    setQuery('');
  };

  const outputLines = result?.output ?? [];
  const shownLines = outputLines.slice(0, MAX_OUTPUT_LINES);

  const activeTipCopy = tips.active
    ? TIP_CATALOGUE.find((tip) => tip.id === tips.active) ?? null
    : null;
  return (
    <div className={`v5-studio ${focusMode ? 'is-focus' : ''}`}>
      {!focusMode && (
        <div
          className={`v7-status-whisper${showWhisper ? '' : ' is-hidden'}`}
          aria-hidden="true"
          data-v7-whisper
        >
          {v5Text(lang, 'statusBlocks', { count: blocks.length })} ·{' '}
          {v5Text(lang, 'statusZoom', { percent: Math.round(viewport.zoom * 100) })}
        </div>
      )}
      {!focusMode && activeTipCopy && !dragItem && (
        <aside className="v7-context-tip" role="status" data-v7-tip={activeTipCopy.id}>
          <TipText>{tipText(activeTipCopy, lang)}</TipText>
          <div className="v7-context-tip__actions">
            {(tips.dismissCounts[activeTipCopy.id] ?? 0) >= 1 && (
              <button
                type="button"
                className="v5-link-button"
                onClick={() => setTips((current) => dismissTip(current, true))}
              >
                {v5Text(lang, 'tipDontShow')}
              </button>
            )}
            <button
              type="button"
              className="v7-context-tip__dismiss"
              aria-label={v5Text(lang, 'tipDismiss')}
              onClick={() => setTips((current) => dismissTip(current))}
            >
              ×
            </button>
          </div>
        </aside>
      )}
      {!focusMode && (
        <V7Rail
          panel={panel}
          setPanel={setPanel}
          onOpen={(id) => {
            if (id === 'share') offer('first-export');
          }}
        />
      )}
      {!focusMode && (
        <div className="v5-intent">
          <label className="v5-sr-only" htmlFor="v5-intent-input">
            {v5Text(lang, 'intentLabel')}
          </label>
          <span className="v5-intent__icon" aria-hidden="true">✦</span>
          <input
            id="v5-intent-input"
            className="v5-intent__input"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setIntentActive(0);
            }}
            placeholder={v5Text(lang, 'intentPlaceholder')}
            autoComplete="off"
            role="combobox"
            aria-expanded={query.trim().length > 0 && suggestions.length > 0}
            aria-controls="v5-intent-results"
            aria-activedescendant={
              query.trim().length > 0 && suggestions.length > 0
                ? `v5-intent-opt-${suggestions[intentActive]?.id ?? suggestions[0].id}`
                : undefined
            }
            onKeyDown={(event) => {
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                if (suggestions.length > 0) {
                  const step = event.key === 'ArrowDown' ? 1 : -1;
                  setIntentActive((current) => (current + step + suggestions.length) % suggestions.length);
                }
                return;
              }
              if (event.key === 'Enter') {
                const chosen = suggestions[intentActive] ?? suggestions[0];
                if (chosen) {
                  event.preventDefault();
                  handleSuggestion(chosen.id);
                  setIntentActive(0);
                }
              } else if (event.key === 'Escape') {
                setQuery('');
                setIntentActive(0);
              }
            }}
          />
          {query.trim().length > 0 && (
            <div
              id="v5-intent-results"
              className="v5-intent__results"
              role="listbox"
              aria-label={v5Text(lang, 'intentLabel')}
            >
              {suggestions.length === 0 ? (
                <p className="v5-intent__empty">{v5Text(lang, 'intentNoMatch')}</p>
              ) : (
                suggestions.map((suggestion, index) => (
                  <button
                    key={suggestion.id}
                    id={`v5-intent-opt-${suggestion.id}`}
                    type="button"
                    role="option"
                    aria-selected={index === intentActive}
                    className={`v5-intent__suggestion${index === intentActive ? ' is-active' : ''}`}
                    onMouseEnter={() => setIntentActive(index)}
                    onClick={() => handleSuggestion(suggestion.id)}
                  >
                    {suggestion.label}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}

      <p className="v5-sr-only" role="status" aria-live="polite">
        {announce}
      </p>

      {!focusMode && (
        <div className="v7-zoom-controls" role="group" aria-label={v5Text(lang, 'zoomLabel')}>
          <button
            type="button"
            className="v7-zoom-controls__btn"
            aria-label={v5Text(lang, 'zoomOut')}
            title={v5Text(lang, 'zoomOut')}
            onClick={() => setViewport((vp) => zoomViewport(vp, -1))}
          >
            −
          </button>
          <button
            type="button"
            className="v7-zoom-controls__value"
            aria-label={`${v5Text(lang, 'statusZoom', {
              percent: Math.round(viewport.zoom * 100),
            })} — ${v5Text(lang, 'zoomFit')}`}
            title={v5Text(lang, 'zoomFit')}
            onClick={() => setViewport(fitViewport())}
          >
            {v5Text(lang, 'statusZoom', { percent: Math.round(viewport.zoom * 100) })}
          </button>
          <button
            type="button"
            className="v7-zoom-controls__btn"
            aria-label={v5Text(lang, 'zoomIn')}
            title={v5Text(lang, 'zoomIn')}
            onClick={() => setViewport((vp) => zoomViewport(vp, 1))}
          >
            +
          </button>
        </div>
      )}
      {!focusMode && contentOverflows && !minimapDismissed && (
        <div className="v7-minimap" data-v7-minimap aria-label={v5Text(lang, 'minimapLabel')}>
          <div
            className="v7-minimap__canvas"
            ref={minimapRef}
            role="button"
            tabIndex={0}
            aria-label={v5Text(lang, 'minimapHint')}
            title={v5Text(lang, 'minimapHint')}
            onPointerDown={(event) => {
              const el = minimapRef.current;
              if (!el) return;
              const rect = el.getBoundingClientRect();
              const apply = (clientX: number, clientY: number) => {
                const next = minimapPan(
                  (clientX - rect.left) / Math.max(1, rect.width),
                  (clientY - rect.top) / Math.max(1, rect.height),
                  blocks.length * 64 + 300,
                );
                setViewport((vp) => makeViewport(vp.zoom, next.panX, next.panY));
              };
              apply(event.clientX, event.clientY);
              const move = (moveEvent: PointerEvent) => apply(moveEvent.clientX, moveEvent.clientY);
              const up = () => {
                window.removeEventListener('pointermove', move);
                window.removeEventListener('pointerup', up);
              };
              window.addEventListener('pointermove', move);
              window.addEventListener('pointerup', up);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setViewport(fitViewport());
              }
            }}
          >
            <div className="v7-minimap__view" style={{ opacity: 0.9 }} />
            {Array.from({ length: Math.min(blocks.length, 40) }).map((_, index) => (
              <span
                key={index}
                className="v7-minimap__bar"
                style={{ insetBlockStart: `${Math.min(94, 4 + (index / Math.max(1, Math.min(blocks.length, 40))) * 92)}%` }}
              />
            ))}
          </div>
          <button
            type="button"
            className="v7-minimap__close"
            aria-label={v5Text(lang, 'minimapClose')}
            title={v5Text(lang, 'minimapClose')}
            onClick={() => setMinimapDismissed(true)}
          >
            ×
          </button>
        </div>
      )}

      <div
        className={`v5-board${dragItem && boardHover ? ' is-dragover' : ''}${panning ? ' is-panning' : ''}`}
        ref={boardRef}
        onScroll={(event) => setScrollTop(event.currentTarget.scrollTop)}
        onPointerDown={startCanvasPan}
        onWheel={onBoardWheel}
      >
        {virtual && visibleStart > 0 && (
          <div
            className="v5-board-spacer"
            aria-hidden="true"
            style={{ height: visibleStart * ROW_ESTIMATE }}
          />
        )}
        <div
          className="v7-canvas-stage"
          data-v7-stage
          style={{ transform: viewportTransform(viewport) }}
        >
        {blocks.length === 0 ? (
          <div className="v5-board-empty">
            <p>{v5Text(lang, 'emptyCanvas')}</p>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => addBlockFromItem(TRAY_ITEMS[0])}
            >
              {v5Text(lang, 'emptyCanvasCta')}
            </button>
            {project.workspace.playgroundCode.trim() ? (
              <p className="v5-board-saved">{v5Text(lang, 'sentenceRaw')}</p>
            ) : null}
          </div>
        ) : (
          <>
            {visibleBlocks.map((block) => {
              const plain = blockPlainText(block, lang);
              const hint = v5Text(lang, 'blockKeyboardHint');
              return (
                <div key={block.id} className="v5-block-wrap">
                  <div
                    className={`v5-block v5-block--${block.kind} ${
                      guiltyId === block.id ? 'is-guilty' : ''
                    } ${dropSquashId === block.id ? 'is-dropping' : ''} ${
                      editingId === block.id ? 'is-editing' : ''
                    } ${flashId === block.id ? 'is-flashing' : ''}`}
                    role="group"
                    tabIndex={0}
                    aria-label={`${plain}. ${hint}`}
                    data-picked={pickedId === block.id ? 'true' : undefined}
                    onKeyDown={(event) => onBlockKeyDown(event, block)}
                    onClick={() => {
                      setSelectedId(block.id);
                      if (panel.kind !== 'none') setPanel({ kind: 'none' });
                      setEditingId((current) => (current === block.id ? null : block.id));
                    }}
                  >
                    <span className="v5-block__dot" aria-hidden="true">●</span>
                    <span className="v5-block__label">{plain}</span>
                    <button
                      type="button"
                      className="v5-block__remove"
                      aria-label={`${v5Text(lang, 'blockRemove')} — ${plain}`}
                      onClick={(event) => {
                        event.stopPropagation();
                        removeBlock(block.id);
                      }}
                    >
                      ×
                    </button>
                  </div>
                </div>
              );
            })}
          </>
        )}
        </div>
        {virtual && visibleEnd < blocks.length && (
          <div
            className="v5-board-spacer"
            aria-hidden="true"
            style={{ height: (blocks.length - visibleEnd) * ROW_ESTIMATE }}
          />
        )}
      </div>

      {!focusMode && (
        <div className="v5-sentence" role="status" aria-live="polite">
          <span className="v5-sentence__label">{v5Text(lang, 'sentenceLabel')}</span>
          <span className="v5-sentence__text">
            {highlighted ? (
              <>
                {highlighted.before}
                <mark className="v5-sentence__match">{highlighted.match}</mark>
                {highlighted.after}
              </>
            ) : (
              sentence
            )}
          </span>
        </div>
      )}
      {!focusMode && (
        <div className="v5-tray" role="toolbar" aria-label={v5Text(lang, 'trayLabel')}>
          <div className="v5-tray__items">
            {TRAY_ITEMS.slice(0, 7).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`v5-tray-block v5-tray-block--${item.kind} ${
                  shakeId === item.id ? 'is-shaking' : ''
                } ${dragItem?.id === item.id ? 'is-dragging' : ''}`}
                title={`${v5Text(lang, item.label)} — ${v5Text(lang, item.desc)}`}
                onClick={() => {
                  if (suppressClickRef.current) return;
                  addBlockFromItem(item);
                }}
                onPointerDown={(event) => startPointerDrag(event, item)}
              >
                <span className="v5-tray-block__category">{v5Text(lang, item.category)}</span>
                <span className="v5-tray-block__label">{v5Text(lang, item.label)}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn btn-secondary v5-tray__all"
            onClick={() => {
              setAllQuery('');
              setPanel({ kind: 'allBlocks' });
            }}
          >
            {v5Text(lang, 'trayAllBlocks')}
          </button>
        </div>
      )}

      {trayHint && !focusMode && (
        <p className="v5-tray-hint" role="status">{trayHint}</p>
      )}
      {!focusMode && !trayHint && (
        <p className="v5-tray-hint v5-tray-hint--quiet">{v5Text(lang, 'trayPickHint')}</p>
      )}

      {editingBlock && panel.kind === 'none' && (
        <div
          className="v5-panel-layer"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditingId(null);
          }}
        >
          <section
            className="v5-floating v5-inspector v5-block-editor"
            role="dialog"
            aria-modal="true"
            aria-labelledby="v5-inspector-title"
          >
            <div className="v5-panel-head">
              <div>
                <h2 id="v5-inspector-title">{v5Text(lang, 'inspectorTitle')}</h2>
                <p className="v5-hint">{blockPlainText(editingBlock, lang)}</p>
              </div>
              <button
                type="button"
                className="v5-icon-close"
                aria-label={v5Text(lang, 'closePanel')}
                onClick={() => setEditingId(null)}
              >
                ×
              </button>
            </div>
            <div className="v5-inspector-body">
              {(editingBlock.kind === 'let' ||
                editingBlock.kind === 'assign' ||
                editingBlock.kind === 'function') && (
                <label className="v5-field">
                  <span>{v5Text(lang, 'blockEditName')}</span>
                  <input
                    className="v5-input"
                    value={editingBlock.name ?? ''}
                    dir="auto"
                    onChange={(event) =>
                      updateBlock(editingBlock.id, { name: event.target.value })
                    }
                  />
                </label>
              )}
              {(editingBlock.kind === 'if' || editingBlock.kind === 'while') && (
                <label className="v5-field">
                  <span>{v5Text(lang, 'blockEditCondition')}</span>
                  <input
                    className="v5-input"
                    value={editingBlock.condition ?? ''}
                    dir="auto"
                    onChange={(event) =>
                      updateBlock(editingBlock.id, { condition: event.target.value })
                    }
                  />
                </label>
              )}
              {editingBlock.kind === 'comment' ? (
                <label className="v5-field">
                  <span>{v5Text(lang, 'blockCommentLabel')}</span>
                  <input
                    className="v5-input"
                    value={editingBlock.comment ?? ''}
                    dir="auto"
                    onChange={(event) =>
                      updateBlock(editingBlock.id, { comment: event.target.value })
                    }
                  />
                </label>
              ) : null}
              {editingBlock.kind !== 'comment' &&
              editingBlock.kind !== 'raw' &&
              editingBlock.kind !== 'if' &&
              editingBlock.kind !== 'while' &&
              editingBlock.kind !== 'function' &&
              editingBlock.kind !== 'assert' ? (
                <label className="v5-field">
                  <span>{v5Text(lang, 'blockEditValue')}</span>
                  <input
                    className="v5-input"
                    value={editingBlock.value ?? ''}
                    dir="auto"
                    onChange={(event) =>
                      updateBlock(editingBlock.id, { value: event.target.value })
                    }
                  />
                </label>
              ) : null}
              {editingBlock.kind === 'assert' ? (
                <label className="v5-field">
                  <span>{v5Text(lang, 'blockValueLabel')}</span>
                  <input
                    className="v5-input"
                    value={editingBlock.value ?? ''}
                    dir="auto"
                    onChange={(event) =>
                      updateBlock(editingBlock.id, { value: event.target.value })
                    }
                  />
                </label>
              ) : null}
            </div>
            <div className="v5-panel-actions v5-inspector-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => moveBlock(editingBlock.id, -1)}
                disabled={editingIndex <= 0}
              >
                {v5Text(lang, 'blockMoveUp')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => moveBlock(editingBlock.id, 1)}
                disabled={editingIndex >= blocks.length - 1}
              >
                {v5Text(lang, 'blockMoveDown')}
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => duplicateBlock(editingBlock.id)}
              >
                {v5Text(lang, 'blockDuplicate')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setEditingId(null)}
              >
                {v5Text(lang, 'settingsDone')}
              </button>
            </div>
          </section>
        </div>
      )}

      {removed && (
        <div className="v5-toast" role="status" aria-live="polite">
          <span>{v5Text(lang, 'blockRemoved')}</span>
          <button type="button" className="v5-toast__action" onClick={undoRemove}>
            {v5Text(lang, 'undoAction')}
          </button>
        </div>
      )}

      {dragItem && (
        <div className="v5-drag-ghost v5-block v5-block--print" ref={ghostRef} aria-hidden="true">
          <span className="v5-block__dot">●</span>
          <span>{v5Text(lang, dragItem.label)}</span>
        </div>
      )}

      {panel.kind === 'run' && (
        <div
          className="v5-panel-layer"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPanel({ kind: 'none' });
          }}
        >
          <section
            className="v5-floating v5-run-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="v5-run-title"
          >
            <div className="v5-panel-head">
              <h2 id="v5-run-title">{v5Text(lang, 'resultTitle')}</h2>
              <button
                type="button"
                className="v5-icon-close"
                aria-label={v5Text(lang, 'closePanel')}
                onClick={() => setPanel({ kind: 'none' })}
              >
                ×
              </button>
            </div>
            {running && (
              <div className="v5-running-row">
                <p className="v5-running" role="status">
                  {v5Text(lang, 'running')}
                </p>
                <button type="button" className="btn btn-secondary" onClick={stopRun}>
                  {v5Text(lang, 'runStop')}
                </button>
              </div>
            )}
            {errorInfo && (
              <div className="v5-error-card" role="alert">
                <h3>{errorInfo.title}</h3>
                <p>{errorInfo.why}</p>
                <p className="v5-error-fix">{errorInfo.fix}</p>
                <div className="v5-error-actions">
                  {blocks.length > 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={showWhere}
                    >
                      {v5Text(lang, 'resultShowWhere')}
                    </button>
                  )}
                  {guiltyId && (
                    <span className="v5-highlighted-note" role="status">
                      {v5Text(lang, 'resultHighlighted')}
                    </span>
                  )}
                </div>
              </div>
            )}
            {!running && !errorInfo && (
              <>
                <p className="v5-output-label">{v5Text(lang, 'resultOutput')}</p>
                {outputLines.length === 0 ? (
                  <p className="v5-output-empty">{v5Text(lang, 'resultEmpty')}</p>
                ) : (
                  <pre
                    className="v5-output"
                    aria-label={v5Text(lang, 'resultOutput')}
                    dir="auto"
                  >
                    {shownLines.map((line, index) => (
                      <span
                        key={`${index}-${line}`}
                        className="v5-output__line"
                        style={{ '--line-index': index } as CSSProperties}
                      >
                        {line}
                      </span>
                    ))}
                  </pre>
                )}
                {outputLines.length > MAX_OUTPUT_LINES && (
                  <p className="v5-hint">{v5Text(lang, 'resultLongNote')}</p>
                )}
                <div className="v5-result-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => void copyOutput()}
                    disabled={outputLines.length === 0}
                  >
                    {copied ? v5Text(lang, 'resultCopied') : v5Text(lang, 'resultCopy')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      setResult(null);
                      setTimedOut(false);
                      setRunFailed(false);
                      setGuiltyId(null);
                    }}
                  >
                    {v5Text(lang, 'resultClear')}
                  </button>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      {panel.kind === 'allBlocks' && (
        <div
          className="v5-panel-layer"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPanel({ kind: 'none' });
          }}
        >
          <section
            className="v5-floating v5-allblocks-panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="v5-allblocks-title"
          >
            <div className="v5-panel-head">
              <h2 id="v5-allblocks-title">{v5Text(lang, 'allBlocksTitle')}</h2>
              <button
                type="button"
                className="v5-icon-close"
                aria-label={v5Text(lang, 'closePanel')}
                onClick={() => setPanel({ kind: 'none' })}
              >
                ×
              </button>
            </div>
            <label className="v5-field" htmlFor="v5-allblocks-search">
              <span>{v5Text(lang, 'allBlocksSearch')}</span>
              <input
                id="v5-allblocks-search"
                className="v5-input"
                type="search"
                value={allQuery}
                onChange={(event) => setAllQuery(event.target.value)}
                placeholder={v5Text(lang, 'allBlocksSearchPlaceholder')}
                autoFocus
                autoComplete="off"
              />
            </label>
            {filteredAllBlocks.length === 0 ? (
              <p className="v5-hint">{v5Text(lang, 'allBlocksEmpty')}</p>
            ) : (
              <div className="v5-allblocks-list">
                {filteredAllBlocks.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="v5-allblocks-item"
                    onClick={() => {
                      addBlockFromItem(item);
                      setPanel({ kind: 'none' });
                    }}
                  >
                    <span className="v5-allblocks-item__category">
                      {v5Text(lang, item.category)}
                    </span>
                    <span className="v5-allblocks-item__label">
                      {v5Text(lang, item.label)}
                    </span>
                    <span className="v5-allblocks-item__desc">
                      {v5Text(lang, item.desc)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
