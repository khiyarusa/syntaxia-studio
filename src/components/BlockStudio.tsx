import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { LanguageDefinition } from '../bridge/types';
import {
  BLOCK_KINDS,
  addBlock,
  blockMatchesQuery,
  blockPath,
  countBlocks,
  countBlocksByKind,
  deleteBlocks,
  duplicateBlocks,
  extractBlocks,
  findBlock,
  findMatchingBlocks,
  flattenBlocks,
  kindInfo,
  moveBlocks,
  moveInsidePrevious,
  moveOut as moveOutOfBlock,
  moveSibling,
  pasteBlocks,
  parseBlockHistory,
  parseBlockList,
  serializeBlocks,
  tidyBlocks,
  updateBlock,
  type BlockKind,
  type BlockKindInfo,
  type BlockNode,
  type DropPosition,
} from '../blocks';
import { useI18n } from '../i18n/I18nProvider';
import type { MessageKey } from '../i18n/translations';
import { playSoftTone } from '../sound';
import { ChevronIcon } from './Icons';
import { EmptyState } from './EmptyState';
import { HelpTip } from './HelpTip';

const RECENT_KEY = 'syntaxia.studio.blocks.recent';
const FAVORITES_KEY = 'syntaxia.studio.blocks.favorites';
const HISTORY_LIMIT = 40;
const CANVAS_LAYOUT_PREFIX = 'syntaxia.studio.v4.canvas.';
const VIRTUAL_THRESHOLD = 120;
const VIRTUAL_WINDOW = 80;

interface FloatingPanelState {
  open: boolean;
  x: number;
  y: number;
}

interface CanvasLayout {
  palette: FloatingPanelState;
  inspector: FloatingPanelState;
  zoom: number;
}

function defaultCanvasLayout(): CanvasLayout {
  return {
    palette: { open: true, x: 0, y: 0 },
    inspector: { open: true, x: 0, y: 0 },
    zoom: 1,
  };
}

function readCanvasLayout(languageId: string): CanvasLayout {
  const fallback = defaultCanvasLayout();
  try {
    const raw = window.localStorage.getItem(`${CANVAS_LAYOUT_PREFIX}${languageId}`);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<CanvasLayout>;
    const panel = (value: unknown, base: FloatingPanelState): FloatingPanelState => {
      if (typeof value !== 'object' || value === null) return base;
      const item = value as Partial<FloatingPanelState>;
      return {
        open: typeof item.open === 'boolean' ? item.open : base.open,
        x: typeof item.x === 'number' && Number.isFinite(item.x) ? Math.max(-320, Math.min(640, item.x)) : base.x,
        y: typeof item.y === 'number' && Number.isFinite(item.y) ? Math.max(-160, Math.min(720, item.y)) : base.y,
      };
    };
    return {
      palette: panel(parsed.palette, fallback.palette),
      inspector: panel(parsed.inspector, fallback.inspector),
      zoom:
        typeof parsed.zoom === 'number' && Number.isFinite(parsed.zoom)
          ? Math.max(0.75, Math.min(1.5, parsed.zoom))
          : 1,
    };
  } catch {
    return fallback;
  }
}

function saveCanvasLayout(languageId: string, layout: CanvasLayout): void {
  try {
    window.localStorage.setItem(`${CANVAS_LAYOUT_PREFIX}${languageId}`, JSON.stringify(layout));
  } catch {
    // Layout persistence is optional; the canvas still works this session.
  }
}

export interface BlockApplyPayload {
  blocksJson: string;
  blockPastJson: string;
  blockFutureJson: string;
  source: string;
}

interface BlockStudioProps {
  language: LanguageDefinition;
  blocksJson?: string;
  blockPastJson?: string;
  blockFutureJson?: string;
  onApply: (payload: BlockApplyPayload) => void;
}

function readKindList(key: string): BlockKind[] {
  try {
    const parsed: unknown = JSON.parse(window.localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is BlockKind =>
        typeof item === 'string' && BLOCK_KINDS.some((info) => info.kind === item),
    );
  } catch {
    return [];
  }
}

function writeKindList(key: string, value: BlockKind[]): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Favorites/recents are optional; editing continues without persistence.
  }
}

interface DropState {
  targetId: string;
  position: DropPosition;
}

interface BlockItemProps {
  block: BlockNode;
  depth: number;
  language: LanguageDefinition;
  selected: Set<string>;
  foundIds: Set<string>;
  activeFoundId: string | null;
  drop: DropState | null;
  bouncedId: string | null;
  addTarget: { parentId: string; target: 'children' | 'elseChildren' } | null;
  onToggleSelect: (id: string) => void;
  onPatch: (id: string, patch: Partial<BlockNode>) => void;
  onDuplicate: (id: string) => void;
  onDelete: (id: string) => void;
  onToggleComment: (block: BlockNode) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onMoveIn: (id: string) => void;
  onMoveOut: (id: string) => void;
  onAddInside: (id: string, target: 'children' | 'elseChildren') => void;
  onDragStart: (event: DragEvent, id: string) => void;
  onDragEnd: () => void;
  onDragOverBlock: (event: DragEvent, id: string, container: boolean) => void;
  onDragOverZone: (event: DragEvent, id: string, position: 'inside' | 'insideElse') => void;
  onDropOnBlock: (event: DragEvent, id: string, position: DropPosition) => void;
  onDropZone: (event: DragEvent, id: string, position: 'inside' | 'insideElse') => void;
  onKeyDown: (event: KeyboardEvent, id: string) => void;
}

function BlockItem(props: BlockItemProps) {
  const {
    block,
    depth,
    language,
    selected,
    foundIds,
    activeFoundId,
    drop,
    bouncedId,
    addTarget,
    onToggleSelect,
    onPatch,
    onDuplicate,
    onDelete,
    onToggleComment,
    onMove,
    onMoveIn,
    onMoveOut,
    onAddInside,
    onDragStart,
    onDragEnd,
    onDragOverBlock,
    onDragOverZone,
    onDropOnBlock,
    onDropZone,
    onKeyDown,
  } = props;
  const { t } = useI18n();
  const info = kindInfo(block.kind);
  const label = t(info.labelKey);
  const isContainer = info.container;
  const isSelected = selected.has(block.id);
  const dropHere = drop?.targetId === block.id ? drop.position : null;
  const strict = language.typing === 'strict';
  const hasComment = block.kind === 'comment' || typeof block.comment === 'string';
  const fields: Array<{
    field: 'name' | 'value' | 'condition' | 'params' | 'type';
    label: MessageKey;
    placeholder: MessageKey;
    ltr: boolean;
  }> = [];
  if (block.kind === 'let' || block.kind === 'assign') {
    fields.push({
      field: 'name',
      label: 'blockFieldName',
      placeholder: 'blockNamePlaceholder',
      ltr: false,
    });
  }
  if (
    block.kind === 'let' ||
    block.kind === 'assign' ||
    block.kind === 'print' ||
    block.kind === 'return' ||
    block.kind === 'assert'
  ) {
    fields.push({
      field: 'value',
      label: 'blockFieldValue',
      placeholder: 'blockExprPlaceholder',
      ltr: true,
    });
  }
  if (block.kind === 'if' || block.kind === 'while' || block.kind === 'assert') {
    fields.push({
      field: 'condition',
      label: 'blockFieldCondition',
      placeholder: 'blockConditionPlaceholder',
      ltr: true,
    });
  }
  if (block.kind === 'function') {
    fields.push({
      field: 'name',
      label: 'blockFieldName',
      placeholder: 'blockNamePlaceholder',
      ltr: false,
    });
    fields.push({
      field: 'params',
      label: 'blockFieldParams',
      placeholder: 'blockParamsPlaceholder',
      ltr: true,
    });
  }
  if (strict && (block.kind === 'let' || block.kind === 'function')) {
    fields.push({
      field: 'type',
      label: 'blockFieldType',
      placeholder: 'blockFieldType',
      ltr: true,
    });
  }

  const className = [
    'block-card',
    `block-card--${block.kind}`,
    isSelected ? 'is-selected' : '',
    foundIds.has(block.id) ? 'is-found' : '',
    activeFoundId === block.id ? 'is-active-find' : '',
    dropHere ? `is-drop-${dropHere}` : '',
    bouncedId === block.id ? 'is-bounced' : '',
    depth > 0 ? 'is-nested' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <li className="block-item">
      <article
        className={className}
        draggable
        tabIndex={0}
        aria-label={`${label}${block.name ? ` ${block.name}` : ''}`}
        data-block-id={block.id}
        data-block-kind={block.kind}
        onDragStart={(event) => onDragStart(event, block.id)}
        onDragEnd={onDragEnd}
        onDragOver={(event) => onDragOverBlock(event, block.id, isContainer)}
        onDrop={(event) => {
          event.preventDefault();
          event.stopPropagation();
          const rect = event.currentTarget.getBoundingClientRect();
          const ratio = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
          let position: DropPosition;
          if (isContainer && ratio > 0.28 && ratio < 0.72) position = 'inside';
          else position = ratio < 0.5 ? 'before' : 'after';
          onDropOnBlock(event, block.id, position);
        }}
        onKeyDown={(event) => onKeyDown(event, block.id)}
      >
        <div className="block-card__head">
          <label className="block-select">
            <input
              type="checkbox"
              checked={isSelected}
              onChange={() => onToggleSelect(block.id)}
              aria-label={t('blocksSelect', { name: label })}
            />
            <span className="block-drag-dots" aria-hidden="true">
              ⋮⋮
            </span>
          </label>
          <span className="block-card__kind">{label}</span>
          <HelpTip helpId={`block_${block.kind}`} />
          {block.name && block.kind !== 'comment' && (
            <code className="block-card__peek" dir="ltr">
              {block.name}
            </code>
          )}
          <div className="block-card__actions" role="group" aria-label={t('blocksActionsLabel', { name: label })}>
            <button
              type="button"
              className="block-icon-button"
              onClick={() => onMove(block.id, -1)}
              aria-label={t('blocksMoveUp', { name: label })}
              title={t('blocksMoveUp', { name: label })}
            >
              ↑
            </button>
            <button
              type="button"
              className="block-icon-button"
              onClick={() => onMove(block.id, 1)}
              aria-label={t('blocksMoveDown', { name: label })}
              title={t('blocksMoveDown', { name: label })}
            >
              ↓
            </button>
            {isContainer && (
              <button
                type="button"
                className="block-icon-button"
                onClick={() => onMoveIn(block.id)}
                aria-label={t('blocksMoveIn', { name: label })}
                title={t('blocksMoveIn', { name: label })}
              >
                ⇥
              </button>
            )}
            <button
              type="button"
              className="block-icon-button"
              onClick={() => onMoveOut(block.id)}
              aria-label={t('blocksMoveOut', { name: label })}
              title={t('blocksMoveOut', { name: label })}
            >
              ⇤
            </button>
            <button
              type="button"
              className="block-icon-button"
              onClick={() => onDuplicate(block.id)}
              aria-label={t('blocksDuplicate', { name: label })}
              title={t('blocksDuplicate', { name: label })}
            >
              ⧉
            </button>
            <button
              type="button"
              className="block-icon-button"
              onClick={() => onToggleComment(block)}
              aria-label={t(hasComment ? 'blocksUncomment' : 'blocksComment', { name: label })}
              title={t(hasComment ? 'blocksUncomment' : 'blocksComment', { name: label })}
              aria-pressed={hasComment}
            >
              ✎
            </button>
            <button
              type="button"
              className="block-icon-button block-icon-button--danger"
              onClick={() => onDelete(block.id)}
              aria-label={t('blocksDelete', { name: label })}
              title={t('blocksDelete', { name: label })}
            >
              ×
            </button>
          </div>
        </div>

        <div className="block-card__fields">
          {fields.map((item) => {
            const inputId = `${block.id}-${item.field}`;
            return (
              <div className="block-field" key={item.field}>
                <label htmlFor={inputId}>{t(item.label)}</label>
                <input
                  id={inputId}
                  type="text"
                  value={block[item.field] ?? ''}
                  placeholder={t(item.placeholder)}
                  dir={item.ltr ? 'ltr' : 'auto'}
                  spellCheck={false}
                  autoComplete="off"
                  onChange={(event) => onPatch(block.id, { [item.field]: event.target.value })}
                />
              </div>
            );
          })}
          {block.kind === 'comment' && (
            <div className="block-field">
              <label htmlFor={`${block.id}-comment`}>{t('blockFieldComment')}</label>
              <input
                id={`${block.id}-comment`}
                type="text"
                value={block.comment ?? ''}
                dir="auto"
                onChange={(event) => onPatch(block.id, { comment: event.target.value })}
              />
            </div>
          )}
          {block.kind !== 'comment' && hasComment && (
            <div className="block-field block-field--note">
              <label htmlFor={`${block.id}-note`}>{t('blockFieldComment')}</label>
              <input
                id={`${block.id}-note`}
                type="text"
                value={block.comment ?? ''}
                dir="auto"
                placeholder={t('blockFieldComment')}
                onChange={(event) => onPatch(block.id, { comment: event.target.value })}
              />
            </div>
          )}
        </div>

        {isContainer && (
          <div className="block-card__children">
            {(block.children ?? []).length > 0 ? (
              <ul className="block-list" role="list">
                {(block.children ?? []).map((child) => (
                  <BlockItem key={child.id} {...props} block={child} depth={depth + 1} />
                ))}
              </ul>
            ) : (
              <div
                className={`block-drop-zone ${dropHere === 'inside' ? 'is-drop-inside' : ''}`}
                onDragOver={(event) => onDragOverZone(event, block.id, 'inside')}
                onDrop={(event) => onDropZone(event, block.id, 'inside')}
              >
                {t('blocksDropHint')}
              </div>
            )}
            <button
              type="button"
              className={`block-add-inside ${
                addTarget?.parentId === block.id && addTarget.target === 'children'
                  ? 'is-active'
                  : ''
              }`}
              onClick={() => onAddInside(block.id, 'children')}
            >
              + {t('blocksAddChild', { name: label })}
            </button>
            {block.kind === 'if' && (
              <>
                <div className="block-else-label">{t('blockElseLabel')}</div>
                {(block.elseChildren ?? []).length > 0 ? (
                  <ul className="block-list" role="list">
                    {(block.elseChildren ?? []).map((child) => (
                      <BlockItem key={child.id} {...props} block={child} depth={depth + 1} />
                    ))}
                  </ul>
                ) : (
                  <div
                    className={`block-drop-zone ${dropHere === 'insideElse' ? 'is-drop-inside' : ''}`}
                    onDragOver={(event) => onDragOverZone(event, block.id, 'insideElse')}
                    onDrop={(event) => onDropZone(event, block.id, 'insideElse')}
                  >
                    {t('blocksDropHint')}
                  </div>
                )}
                <button
                  type="button"
                  className={`block-add-inside ${
                    addTarget?.parentId === block.id && addTarget.target === 'elseChildren'
                      ? 'is-active'
                      : ''
                  }`}
                  onClick={() => onAddInside(block.id, 'elseChildren')}
                >
                  + {t('blocksAddElse', { name: label })}
                </button>
              </>
            )}
          </div>
        )}
      </article>
    </li>
  );
}

export function BlockStudio({
  language,
  blocksJson,
  blockPastJson,
  blockFutureJson,
  onApply,
}: BlockStudioProps) {
  const { t, lang, soundEnabled } = useI18n();
  const blocks = useMemo(() => parseBlockList(blocksJson), [blocksJson]);
  const past = useMemo(() => parseBlockHistory(blockPastJson), [blockPastJson]);
  const future = useMemo(() => parseBlockHistory(blockFutureJson), [blockFutureJson]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drop, setDrop] = useState<DropState | null>(null);
  const [bouncedId, setBouncedId] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const [query, setQuery] = useState('');
  const [favorites, setFavorites] = useState<BlockKind[]>(() => readKindList(FAVORITES_KEY));
  const [recent, setRecent] = useState<BlockKind[]>(() => readKindList(RECENT_KEY));
  const [addTarget, setAddTarget] = useState<{
    parentId: string;
    target: 'children' | 'elseChildren';
  } | null>(null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [layout, setLayout] = useState<CanvasLayout>(() => readCanvasLayout(language.id));
  const [focusMode, setFocusMode] = useState(false);
  const [findQuery, setFindQuery] = useState('');
  const [findIndex, setFindIndex] = useState(0);
  const [clipboard, setClipboard] = useState<BlockNode[]>([]);
  const [windowStart, setWindowStart] = useState(0);
  const [draggingPanel, setDraggingPanel] = useState<'palette' | 'inspector' | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const draggedIds = useRef<string[]>([]);
  const dragStartRef = useRef<{
    panel: 'palette' | 'inspector';
    pointerX: number;
    pointerY: number;
    x: number;
    y: number;
  } | null>(null);
  const bounceTimer = useRef<number | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    saveCanvasLayout(language.id, layout);
  }, [language.id, layout]);

  useEffect(() => {
    if (!draggingPanel) return;
    const onMove = (event: globalThis.PointerEvent) => {
      const start = dragStartRef.current;
      if (!start) return;
      const nextX = Math.max(-320, Math.min(640, start.x + event.clientX - start.pointerX));
      const nextY = Math.max(-160, Math.min(720, start.y + event.clientY - start.pointerY));
      setLayout((current) => ({
        ...current,
        [start.panel]: { ...current[start.panel], x: nextX, y: nextY },
      }));
    };
    const onUp = () => {
      dragStartRef.current = null;
      setDraggingPanel(null);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [draggingPanel]);

  useEffect(
    () => () => {
      if (bounceTimer.current !== null) window.clearTimeout(bounceTimer.current);
    },
    [],
  );

  useEffect(() => {
    // Drop selections for blocks that disappeared (undo/delete/reload).
    setSelected((current) => {
      const existing = new Set<string>();
      const visit = (items: BlockNode[]) => {
        for (const item of items) {
          existing.add(item.id);
          visit(item.children ?? []);
          visit(item.elseChildren ?? []);
        }
      };
      visit(blocks);
      const next = new Set([...current].filter((id) => existing.has(id)));
      return next.size === current.size ? current : next;
    });
  }, [blocks]);

  const generated = useMemo(() => serializeBlocks(language, blocks), [blocks, language]);
  const flatItems = useMemo(() => flattenBlocks(blocks), [blocks]);
  const kindCounts = useMemo(() => countBlocksByKind(blocks), [blocks]);
  const matches = useMemo(
    () =>
      findMatchingBlocks(blocks, findQuery, (block) =>
        t(kindInfo(block.kind).labelKey),
      ),
    [blocks, findQuery, t],
  );
  const foundIds = useMemo(() => new Set(matches.map((block) => block.id)), [matches]);
  const activeFoundId =
    matches.length > 0 ? matches[Math.min(findIndex, matches.length - 1)]?.id ?? null : null;
  const primarySelectedId = selected.size > 0 ? ([...selected][0] ?? null) : null;
  const selectedPath = useMemo(
    () => (primarySelectedId ? blockPath(blocks, primarySelectedId) : []),
    [blocks, primarySelectedId],
  );
  const isVirtual = blocks.length > VIRTUAL_THRESHOLD;
  const safeWindowStart = isVirtual
    ? Math.min(windowStart, Math.max(0, blocks.length - VIRTUAL_WINDOW))
    : 0;
  const visibleRootBlocks = isVirtual
    ? blocks.slice(safeWindowStart, safeWindowStart + VIRTUAL_WINDOW)
    : blocks;

  const scrollToBlock = useCallback(
    (id: string) => {
      const item = flatItems.find((entry) => entry.block.id === id);
      const rootId = item?.path[0]?.id;
      const rootIndex = rootId ? blocks.findIndex((block) => block.id === rootId) : -1;
      if (isVirtual && rootIndex >= 0) {
        setWindowStart(Math.floor(rootIndex / VIRTUAL_WINDOW) * VIRTUAL_WINDOW);
      }
      window.setTimeout(() => {
        document
          .querySelector(`[data-block-id="${id}"]`)
          ?.scrollIntoView?.({ block: 'center' });
      }, 0);
    },
    [blocks, flatItems, isVirtual],
  );

  useEffect(() => {
    setFindIndex(0);
    if (findQuery.trim() && matches.length > 0) {
      scrollToBlock(matches[0]!.id);
    }
    // Only react to a new query; block edits keep the current match.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [findQuery]);

  const applyState = useCallback(
    (
      nextBlocks: BlockNode[],
      nextPast: BlockNode[][],
      nextFuture: BlockNode[][],
      sound: 'snap' | 'gentle' | 'success' | null = 'snap',
    ) => {
      onApply({
        blocksJson: JSON.stringify(nextBlocks),
        blockPastJson: JSON.stringify(nextPast.slice(-HISTORY_LIMIT)),
        blockFutureJson: JSON.stringify(nextFuture.slice(0, HISTORY_LIMIT)),
        source: serializeBlocks(language, nextBlocks),
      });
      if (sound && soundEnabled) playSoftTone(sound);
    },
    [language, onApply, soundEnabled],
  );

  const commit = useCallback(
    (nextBlocks: BlockNode[], message: string, sound: 'snap' | 'gentle' | 'success' | null = 'snap') => {
      const nextPast = [...past, blocks].slice(-HISTORY_LIMIT);
      applyState(nextBlocks, nextPast, [], sound);
      setAnnouncement(message);
    },
    [applyState, blocks, past],
  );

  const undo = useCallback(() => {
    if (past.length === 0) return;
    const previous = past[past.length - 1] as BlockNode[];
    const nextFuture = [blocks, ...future].slice(0, HISTORY_LIMIT);
    applyState(previous, past.slice(0, -1), nextFuture, 'gentle');
    setAnnouncement(t('blocksUndo'));
  }, [applyState, blocks, future, past, t]);

  const redo = useCallback(() => {
    if (future.length === 0) return;
    const nextBlocks = future[0] as BlockNode[];
    const nextPast = [...past, blocks].slice(-HISTORY_LIMIT);
    applyState(nextBlocks, nextPast, future.slice(1), 'gentle');
    setAnnouncement(t('blocksRedo'));
  }, [applyState, blocks, future, past, t]);

  const restoreHistory = useCallback(
    (index: number) => {
      const target = past[index];
      if (!target) return;
      const nextFuture = [...past.slice(index + 1), blocks, ...future].slice(0, HISTORY_LIMIT);
      applyState(target, past.slice(0, index), nextFuture, 'gentle');
      setAnnouncement(t('blocksUndo'));
    },
    [applyState, blocks, future, past, t],
  );

  const copySelected = useCallback(() => {
    if (selected.size === 0) return;
    const copied = extractBlocks(blocks, [...selected]);
    setClipboard(copied);
    setAnnouncement(t('blocksCopied', { count: copied.length }));
  }, [blocks, selected, t]);

  const pasteClipboard = useCallback(() => {
    if (clipboard.length === 0) return;
    const oneId = selected.size === 1 ? ([...selected][0] ?? null) : null;
    const selectedNode = oneId ? findBlock(blocks, oneId) : null;
    const parentId =
      selectedNode && kindInfo(selectedNode.kind).container ? selectedNode.id : null;
    const result = pasteBlocks(blocks, clipboard, parentId);
    if (result.pasted.length === 0) return;
    setSelected(new Set(result.pasted.map((block) => block.id)));
    commit(result.blocks, t('blocksPasted', { count: result.pasted.length }), 'snap');
  }, [blocks, clipboard, commit, selected, t]);

  const duplicateSelected = useCallback(() => {
    if (selected.size === 0) return;
    commit(duplicateBlocks(blocks, [...selected]), t('blocksSnapped'), 'snap');
  }, [blocks, commit, selected, t]);

  const togglePanel = useCallback((panel: 'palette' | 'inspector') => {
    setLayout((current) => ({
      ...current,
      [panel]: { ...current[panel], open: !current[panel].open },
    }));
  }, []);

  const startPanelDrag = useCallback(
    (panel: 'palette' | 'inspector', event: ReactPointerEvent<HTMLDivElement>) => {
      const target = event.target as HTMLElement;
      if (target.closest('button, input, select, textarea, summary, a')) return;
      event.preventDefault();
      dragStartRef.current = {
        panel,
        pointerX: event.clientX,
        pointerY: event.clientY,
        x: layout[panel].x,
        y: layout[panel].y,
      };
      setDraggingPanel(panel);
    },
    [layout],
  );

  const setZoom = useCallback((zoom: number) => {
    setLayout((current) => ({
      ...current,
      zoom: Math.max(0.75, Math.min(1.5, Math.round(zoom * 100) / 100)),
    }));
  }, []);

  const toggleFavorite = (kind: BlockKind) => {
    setFavorites((current) => {
      const next = current.includes(kind)
        ? current.filter((item) => item !== kind)
        : [...current, kind];
      writeKindList(FAVORITES_KEY, next);
      return next;
    });
  };

  const rememberKind = (kind: BlockKind) => {
    setRecent((current) => {
      const next = [kind, ...current.filter((item) => item !== kind)].slice(0, 4);
      writeKindList(RECENT_KEY, next);
      return next;
    });
  };

  const handleAdd = (kind: BlockKind) => {
    const parentId = addTarget?.parentId ?? null;
    const target = addTarget?.target ?? 'children';
    const result = addBlock(blocks, kind, parentId, target, language);
    rememberKind(kind);
    setAddTarget(null);
    commit(result.blocks, t('blocksSnapped'), 'snap');
  };

  const handlePatch = (id: string, patch: Partial<BlockNode>) => {
    const next = updateBlock(blocks, id, patch);
    if (next === blocks) return;
    commit(next, '', null);
  };

  const handleDuplicate = (id: string) => {
    const next = duplicateBlocks(blocks, selected.has(id) && selected.size > 1 ? [...selected] : [id]);
    commit(next, t('blocksSnapped'), 'snap');
  };

  const handleDelete = (id: string) => {
    const ids = selected.has(id) && selected.size > 1 ? [...selected] : [id];
    const next = deleteBlocks(blocks, ids);
    setSelected(new Set());
    commit(next, t('blocksSnapped'), 'gentle');
  };

  const handleToggleComment = (block: BlockNode) => {
    const hasComment = block.kind === 'comment' || typeof block.comment === 'string';
    if (block.kind === 'comment') return;
    const next = updateBlock(blocks, block.id, {
      comment: hasComment ? undefined : '',
    });
    commit(next, hasComment ? t('blocksUncomment', { name: t(kindInfo(block.kind).labelKey) }) : t('blocksComment', { name: t(kindInfo(block.kind).labelKey) }), null);
  };

  const moveOne = (id: string, delta: -1 | 1) => {
    const next = moveSibling(blocks, id, delta);
    if (next !== blocks) commit(next, t('blocksSnapped'), 'snap');
  };

  const moveIn = (id: string) => {
    const result = moveInsidePrevious(blocks, id);
    if (result.ok) commit(result.blocks, t('blocksSnapped'), 'snap');
    else {
      setBouncedId(id);
      setAnnouncement(t('blocksInvalidDrop'));
      bounceTimer.current = window.setTimeout(() => setBouncedId(null), 420);
    }
  };

  const handleMoveOut = (id: string) => {
    const result = moveOutOfBlock(blocks, id);
    if (result.ok) commit(result.blocks, t('blocksSnapped'), 'snap');
    else {
      setBouncedId(id);
      setAnnouncement(t('blocksInvalidDrop'));
      bounceTimer.current = window.setTimeout(() => setBouncedId(null), 420);
    }
  };

  const handleDragStart = (event: DragEvent, id: string) => {
    const ids = selected.has(id) && selected.size > 1 ? [...selected] : [id];
    draggedIds.current = ids;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', ids.join(','));
    const node = findBlock(blocks, id);
    const label = t(kindInfo(node?.kind ?? 'print').labelKey);
    setAnnouncement(t('blocksSelected', { count: ids.length }) + ` — ${label}`);
  };

  const handleDragEnd = () => {
    draggedIds.current = [];
    setDrop(null);
  };

  const handleDragOverBlock = (event: DragEvent, id: string, container: boolean) => {
    event.preventDefault();
    event.stopPropagation();
    const rect = event.currentTarget.getBoundingClientRect();
    const ratio = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
    let position: DropPosition;
    if (container && ratio > 0.28 && ratio < 0.72) position = 'inside';
    else position = ratio < 0.5 ? 'before' : 'after';
    event.dataTransfer.dropEffect = 'move';
    if (drop?.targetId !== id || drop.position !== position) {
      setDrop({ targetId: id, position });
    }
  };

  const handleDragOverZone = (
    event: DragEvent,
    id: string,
    position: 'inside' | 'insideElse',
  ) => {
    event.preventDefault();
    event.stopPropagation();
    event.dataTransfer.dropEffect = 'move';
    if (drop?.targetId !== id || drop.position !== position) {
      setDrop({ targetId: id, position });
    }
  };

  const finishDrop = (targetId: string, position: DropPosition) => {
    const ids = draggedIds.current.length > 0 ? draggedIds.current : [];
    draggedIds.current = [];
    setDrop(null);
    if (ids.length === 0) return;
    const result = moveBlocks(blocks, ids, targetId, position);
    if (!result.ok) {
      const bounced = ids[0] as string;
      setBouncedId(bounced);
      setAnnouncement(t('blocksInvalidDrop'));
      if (bounceTimer.current !== null) window.clearTimeout(bounceTimer.current);
      bounceTimer.current = window.setTimeout(() => setBouncedId(null), 420);
      return;
    }
    setSelected(new Set());
    commit(result.blocks, t('blocksSnapped'), 'snap');
  };

  const handleDropOnBlock = (_event: DragEvent, id: string, position: DropPosition) => {
    finishDrop(id, position);
  };

  const handleDropZone = (event: DragEvent, id: string, position: 'inside' | 'insideElse') => {
    event.preventDefault();
    event.stopPropagation();
    finishDrop(id, position);
  };

  const handleKeyDown = (event: KeyboardEvent, id: string) => {
    const modifier = event.altKey || event.ctrlKey || event.metaKey;
    if (event.key === 'ArrowUp' && modifier) {
      event.preventDefault();
      const next = moveSibling(blocks, id, -1);
      if (next !== blocks) commit(next, t('blocksSnapped'), 'snap');
    } else if (event.key === 'ArrowDown' && modifier) {
      event.preventDefault();
      const next = moveSibling(blocks, id, 1);
      if (next !== blocks) commit(next, t('blocksSnapped'), 'snap');
    } else if (event.key === 'ArrowRight' && modifier) {
      event.preventDefault();
      moveIn(id);
    } else if (event.key === 'ArrowLeft' && modifier) {
      event.preventDefault();
      handleMoveOut(id);
    } else if (event.key === 'Delete' && modifier) {
      event.preventDefault();
      handleDelete(id);
    } else if (event.key === ' ' && !modifier) {
      event.preventDefault();
      toggleSelect(id);
    }
  };

  const toggleSelect = (id: string) => {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSectionKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    const modifier = event.ctrlKey || event.metaKey;
    if (!modifier) return;
    const key = event.key.toLowerCase();
    const target = event.target as HTMLElement | null;
    const isTyping =
      target !== null &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable);
    if (!isTyping && key === 'c' && selected.size > 0) {
      event.preventDefault();
      event.stopPropagation();
      copySelected();
      return;
    }
    if (!isTyping && key === 'v' && clipboard.length > 0) {
      event.preventDefault();
      event.stopPropagation();
      pasteClipboard();
      return;
    }
    if (!isTyping && key === 'd' && selected.size > 0) {
      event.preventDefault();
      event.stopPropagation();
      duplicateSelected();
      return;
    }
    if (key === 'z') {
      event.preventDefault();
      event.stopPropagation();
      if (event.shiftKey) redo();
      else undo();
    } else if (key === 'y') {
      event.preventDefault();
      event.stopPropagation();
      redo();
    }
  };

  const handleTidy = () => {
    const next = tidyBlocks(blocks);
    commit(next, t('blocksTidied'), 'success');
  };

  const normalizedQuery = query.trim().toLowerCase();
  const paletteInfo = (info: BlockKindInfo) => ({
    label: t(info.labelKey),
    desc: t(info.descKey),
  });
  const filtered = BLOCK_KINDS.filter((info) =>
    blockMatchesQuery(info, normalizedQuery, lang, paletteInfo(info)),
  );
  const recentInfos = recent
    .map((kind) => BLOCK_KINDS.find((info) => info.kind === kind))
    .filter((info): info is BlockKindInfo => Boolean(info));
  const favoriteInfos = favorites
    .map((kind) => BLOCK_KINDS.find((info) => info.kind === kind))
    .filter((info): info is BlockKindInfo => Boolean(info));

  const renderPaletteButton = (info: BlockKindInfo) => {
    const label = t(info.labelKey);
    const desc = t(info.descKey);
    const isFavorite = favorites.includes(info.kind);
    return (
      <div className="block-palette-item" key={info.kind}>
        <button
          type="button"
          className={`block-palette-button block-palette-button--${info.kind}`}
          onClick={() => handleAdd(info.kind)}
          title={desc}
        >
          <span className="block-palette-button__label">{label}</span>
          <span className="block-palette-button__desc">{desc}</span>
        </button>
        <button
          type="button"
          className={`block-fav-button ${isFavorite ? 'is-favorite' : ''}`}
          onClick={() => toggleFavorite(info.kind)}
          aria-label={t(isFavorite ? 'blocksFavoriteRemove' : 'blocksFavoriteAdd', { name: label })}
          aria-pressed={isFavorite}
          title={t(isFavorite ? 'blocksFavoriteRemove' : 'blocksFavoriteAdd', { name: label })}
        >
          {isFavorite ? '★' : '☆'}
        </button>
      </div>
    );
  };

  const totalBlocks = countBlocks(blocks);
  const selectedCount = selected.size;

  return (
    <section
      ref={sectionRef}
      data-quest-target="blocks"
      className={`card block-studio${focusMode ? ' is-canvas-focus' : ''}`}
      aria-labelledby="blocks-title"
      onKeyDown={handleSectionKeyDown}
    >
      <div className="card-heading blocks-heading">
        <div>
          <h2 id="blocks-title">{t('blocksTitle')}</h2>
          <p>{t('blocksIntro')}</p>
          <HelpTip helpId="panel_blocks" />
        </div>
        <div className="blocks-toolbar">
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={undo}
            disabled={past.length === 0}
            aria-label={t('blocksUndo')}
            title={t('blocksUndo')}
          >
            ↶ {t('blocksUndo')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={redo}
            disabled={future.length === 0}
            aria-label={t('blocksRedo')}
            title={t('blocksRedo')}
          >
            ↷ {t('blocksRedo')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={handleTidy}
            disabled={totalBlocks === 0}
            title={t('blocksTidy')}
          >
            ✧ {t('blocksTidy')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={copySelected}
            disabled={selectedCount === 0}
            title={t('blocksCopy')}
          >
            {t('blocksCopy')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={pasteClipboard}
            disabled={clipboard.length === 0}
            title={t('blocksPaste')}
          >
            {t('blocksPaste')}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={duplicateSelected}
            disabled={selectedCount === 0}
            title={t('blocksDuplicateSelected')}
          >
            {t('blocksDuplicateSelected')}
          </button>
          <div className="blocks-zoom" role="group" aria-label={t('blocksZoomFit')}>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => setZoom(layout.zoom - 0.25)}
              aria-label={t('blocksZoomOut')}
              title={t('blocksZoomOut')}
            >
              −
            </button>
            <span className="blocks-zoom__value">
              {t('blocksZoomLabel', { percent: Math.round(layout.zoom * 100) })}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => setZoom(layout.zoom + 0.25)}
              aria-label={t('blocksZoomIn')}
              title={t('blocksZoomIn')}
            >
              +
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => setZoom(1)}
              title={t('blocksZoomFit')}
            >
              {t('blocksZoomFit')}
            </button>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            aria-pressed={focusMode}
            onClick={() => setFocusMode((current) => !current)}
          >
            {focusMode ? t('blocksCanvasExit') : t('blocksCanvasFocus')}
          </button>
        </div>
      </div>

      <p className="field-hint blocks-keyboard-hint" id="blocks-keyboard-hint">{t('blocksKeyboardHint')}</p>
      <div className="blocks-finder">
        <div className="field blocks-search-field">
          <label htmlFor="block-find" className="sr-only">
            {t('blocksFindLabel')}
          </label>
          <input
            id="block-find"
            className="text-input text-input--search"
            type="search"
            value={findQuery}
            onChange={(event) => setFindQuery(event.target.value)}
            placeholder={t('blocksFindPlaceholder')}
            aria-label={t('blocksFindLabel')}
            autoComplete="off"
            dir="auto"
          />
        </div>
        {findQuery.trim() && (
          <div className="blocks-finder__nav">
            <span role="status" aria-live="polite">
              {matches.length === 0
                ? t('blocksFindNone')
                : t('blocksFindStatus', {
                    current: Math.min(findIndex + 1, matches.length),
                    total: matches.length,
                  })}
            </span>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => {
                if (matches.length === 0) return;
                const next = (findIndex - 1 + matches.length) % matches.length;
                setFindIndex(next);
                scrollToBlock(matches[next]!.id);
              }}
              disabled={matches.length === 0}
              aria-label={t('blocksFindPrev')}
            >
              ↑
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              onClick={() => {
                if (matches.length === 0) return;
                const next = (findIndex + 1) % matches.length;
                setFindIndex(next);
                scrollToBlock(matches[next]!.id);
              }}
              disabled={matches.length === 0}
              aria-label={t('blocksFindNext')}
            >
              ↓
            </button>
          </div>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="block-workspace">
        <div className="block-stage" data-zoom={layout.zoom}>
          <div
            className="block-canvas"
            aria-label={t('blocksCanvasLabel')}
            aria-describedby="blocks-keyboard-hint"
            role="region"
            style={{ zoom: layout.zoom } as CSSProperties}
          >
            {isVirtual && (
              <div className="block-window-nav" role="group" aria-label={t('blocksWindowLabel')}>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() => setWindowStart(Math.max(0, safeWindowStart - VIRTUAL_WINDOW))}
                  disabled={safeWindowStart === 0}
                >
                  {t('blocksWindowPrev')}
                </button>
                <span role="status">
                  {t('blocksWindowRange', {
                    start: safeWindowStart + 1,
                    end: Math.min(blocks.length, safeWindowStart + VIRTUAL_WINDOW),
                    total: blocks.length,
                  })}
                </span>
                <button
                  type="button"
                  className="btn btn-secondary btn-small"
                  onClick={() =>
                    setWindowStart(
                      Math.min(
                        Math.max(0, blocks.length - VIRTUAL_WINDOW),
                        safeWindowStart + VIRTUAL_WINDOW,
                      ),
                    )
                  }
                  disabled={safeWindowStart + VIRTUAL_WINDOW >= blocks.length}
                >
                  {t('blocksWindowNext')}
                </button>
              </div>
            )}
            {blocks.length === 0 ? (
              <EmptyState
                title={t('blocksEmptyTitle')}
                body={t('blocksEmpty')}
                actionLabel={t('blocksEmptyAction')}
                onAction={() => handleAdd('print')}
              />
            ) : (
              <ul className="block-list block-list--root" role="list">
                {visibleRootBlocks.map((block) => (
                  <BlockItem
                    key={block.id}
                    block={block}
                    depth={0}
                    language={language}
                    selected={selected}
                    foundIds={foundIds}
                    activeFoundId={activeFoundId}
                    drop={drop}
                    bouncedId={bouncedId}
                    addTarget={addTarget}
                    onToggleSelect={toggleSelect}
                    onPatch={handlePatch}
                    onDuplicate={handleDuplicate}
                    onDelete={handleDelete}
                    onToggleComment={handleToggleComment}
                    onMove={moveOne}
                    onMoveIn={moveIn}
                    onMoveOut={handleMoveOut}
                    onAddInside={(id, target) => setAddTarget({ parentId: id, target })}
                    onDragStart={handleDragStart}
                    onDragEnd={handleDragEnd}
                    onDragOverBlock={handleDragOverBlock}
                    onDragOverZone={handleDragOverZone}
                    onDropOnBlock={handleDropOnBlock}
                    onDropZone={handleDropZone}
                    onKeyDown={handleKeyDown}
                  />
                ))}
              </ul>
            )}
            {blocks.length > 0 && (
              <div
                className={`block-root-drop ${drop?.targetId === 'root' ? 'is-drop-target' : ''}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = 'move';
                  if (drop?.targetId !== 'root') setDrop({ targetId: 'root', position: 'after' });
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  const ids = draggedIds.current;
                  draggedIds.current = [];
                  setDrop(null);
                  if (ids.length === 0) return;
                  const result = moveBlocks(blocks, ids, null, 'root-end');
                  if (result.ok) {
                    setSelected(new Set());
                    commit(result.blocks, t('blocksSnapped'), 'snap');
                  }
                }}
              >
                {t('blocksDropHint')}
              </div>
            )}
          </div>

          {flatItems.length > 0 && (
            <aside className="block-minimap" aria-label={t('blocksMinimapLabel')}>
              <h4>{t('blocksMinimapLabel')}</h4>
              <div className="block-minimap__list">
                {flatItems.slice(0, 60).map((item) => {
                  const label = t(kindInfo(item.block.kind).labelKey);
                  return (
                    <button
                      type="button"
                      key={item.block.id}
                      className={`block-minimap__item block-minimap__item--depth-${Math.min(item.depth, 3)}${
                        selected.has(item.block.id) ? ' is-selected' : ''
                      }`}
                      onClick={() => {
                        setSelected(new Set([item.block.id]));
                        scrollToBlock(item.block.id);
                      }}
                      aria-label={t('blocksMinimapJump', { name: label })}
                      title={label}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </aside>
          )}
        </div>

        <aside
          className={`block-floating block-floating--palette${layout.palette.open ? '' : ' is-collapsed'}`}
          style={{ transform: `translate(${layout.palette.x}px, ${layout.palette.y}px)` }}
          aria-label={t('blocksPalettePanel')}
        >
          <div
            className="block-panel__head"
            onPointerDown={(event) => startPanelDrag('palette', event)}
          >
            <span className="block-panel__grip" aria-hidden="true">⋮⋮</span>
            <h3>{t('blocksAddTitle')}</h3>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              aria-expanded={layout.palette.open}
              onClick={() => togglePanel('palette')}
            >
              {layout.palette.open ? t('blocksPanelCollapse') : t('blocksPanelOpen')}
            </button>
          </div>
          {layout.palette.open && (
            <div className="blocks-add block-panel__body">
              <div className="blocks-search-row">
                <div className="field blocks-search-field">
                  <label htmlFor="block-search" className="sr-only">
                    {t('blocksSearchLabel')}
                  </label>
                  <input
                    id="block-search"
                    className="text-input text-input--search"
                    type="search"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={t('blocksSearchPlaceholder')}
                    aria-label={t('blocksSearchLabel')}
                    autoComplete="off"
                    dir="auto"
                  />
                </div>
              </div>
              <p className="field-hint">{t('blocksSelectHint')}</p>

              {normalizedQuery ? (
                filtered.length === 0 ? (
                  <div className="palette-empty">
                    <p>{t('blocksSearchEmpty', { query: query.trim() })}</p>
                    <button
                      type="button"
                      className="btn btn-secondary btn-small"
                      onClick={() => setQuery('')}
                    >
                      {t('blocksAll')}
                    </button>
                  </div>
                ) : (
                  <div className="block-palette-grid">{filtered.map(renderPaletteButton)}</div>
                )
              ) : (
                <>
                  {recentInfos.length > 0 && (
                    <div className="block-palette-section">
                      <h4>{t('blocksRecent')}</h4>
                      <div className="block-palette-grid block-palette-grid--compact">
                        {recentInfos.map(renderPaletteButton)}
                      </div>
                    </div>
                  )}
                  {favoriteInfos.length > 0 && (
                    <div className="block-palette-section">
                      <h4>{t('blocksFavorites')}</h4>
                      <div className="block-palette-grid block-palette-grid--compact">
                        {favoriteInfos.map(renderPaletteButton)}
                      </div>
                    </div>
                  )}
                  <div className="block-palette-section">
                    <h4>{t('blocksAll')}</h4>
                    <div className="block-palette-grid">
                      {BLOCK_KINDS.map(renderPaletteButton)}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
        </aside>

        <aside
          className={`block-floating block-floating--inspector${layout.inspector.open ? '' : ' is-collapsed'}`}
          style={{ transform: `translate(${layout.inspector.x}px, ${layout.inspector.y}px)` }}
          aria-label={t('blocksInspectorPanel')}
        >
          <div
            className="block-panel__head"
            onPointerDown={(event) => startPanelDrag('inspector', event)}
          >
            <span className="block-panel__grip" aria-hidden="true">⋮⋮</span>
            <h3>{t('blocksInspectorPanel')}</h3>
            <button
              type="button"
              className="btn btn-secondary btn-small"
              aria-expanded={layout.inspector.open}
              onClick={() => togglePanel('inspector')}
            >
              {layout.inspector.open ? t('blocksPanelCollapse') : t('blocksPanelOpen')}
            </button>
          </div>
          {layout.inspector.open && (
            <div className="block-panel__body">
              {selectedPath.length > 0 && (
                <nav className="block-breadcrumb" aria-label={t('blocksBreadcrumbLabel')}>
                  {selectedPath.map((pathBlock, index) => (
                    <button
                      type="button"
                      key={pathBlock.id}
                      className="block-breadcrumb__item"
                      onClick={() => {
                        setSelected(new Set([pathBlock.id]));
                        scrollToBlock(pathBlock.id);
                      }}
                    >
                      {index > 0 && <span aria-hidden="true">›</span>}
                      {t(kindInfo(pathBlock.kind).labelKey)}
                    </button>
                  ))}
                </nav>
              )}
              <div className="block-live-preview">
                <h4>{t('blocksLivePreviewTitle')}</h4>
                <pre className="block-live-preview__code" dir="ltr" tabIndex={0}>
                  <code>{generated || t('blocksLivePreviewEmpty')}</code>
                </pre>
              </div>
              {Object.keys(kindCounts).length > 0 && (
                <div className="block-where-used">
                  <h4>{t('blocksWhereUsed')}</h4>
                  <ul>
                    {BLOCK_KINDS.filter((info) => (kindCounts[info.kind] ?? 0) > 0).map((info) => (
                      <li key={info.kind}>
                        {t('blocksUsedCount', {
                          name: t(info.labelKey),
                          count: kindCounts[info.kind] ?? 0,
                        })}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <details
                className="parser-details blocks-history"
                open={historyOpen}
                onToggle={(event) =>
                  setHistoryOpen((event.target as HTMLDetailsElement).open)
                }
              >
                <summary>{t('blocksHistoryTitle', { count: past.length })}</summary>
                {past.length === 0 ? (
                  <p className="field-hint">{t('blocksHistoryEmpty')}</p>
                ) : (
                  <ol className="block-history-list">
                    {past.slice(-8).map((_, offset) => {
                      const index = Math.max(0, past.length - 8) + offset;
                      return (
                        <li key={index}>
                          <button
                            type="button"
                            className="btn btn-secondary btn-small"
                            onClick={() => restoreHistory(index)}
                          >
                            {t('blocksHistoryRestore', { step: index + 1 })}
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                )}
              </details>
            </div>
          )}
        </aside>
      </div>

      {selectedCount > 0 && (
        <div className="blocks-selection-bar" role="status">
          <span>{t('blocksSelected', { count: selectedCount })}</span>
          <button
            type="button"
            className="btn btn-secondary btn-small"
            onClick={() => {
              const next = deleteBlocks(blocks, [...selected]);
              setSelected(new Set());
              commit(next, t('blocksSnapped'), 'gentle');
            }}
          >
            {t('blocksDeleteSelected')}
          </button>
        </div>
      )}

      {generated && (
        <details
          className="parser-details blocks-code"
          open={codeOpen}
          onToggle={(event) => setCodeOpen((event.target as HTMLDetailsElement).open)}
        >
          <summary>
            <ChevronIcon size={16} /> {t('blocksGeneratedCode')}
          </summary>
          <pre className="docs-code" dir="ltr" tabIndex={0}>
            <code>{generated}</code>
          </pre>
        </details>
      )}
    </section>
  );
}
