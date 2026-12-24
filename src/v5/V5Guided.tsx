import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import type {
  LanguageDefinition,
  ProjectBridge,
  ProjectFile,
  RunResult,
} from '../bridge/types';
import { serializeBlocks, type BlockNode } from '../blocks';
import { buildGuidedProject } from '../guided';
import { newBlockId } from '../blocks';
import { useI18n } from '../i18n/I18nProvider';
import { plainErrorForDiagnostic, quoteText } from './model';
import { v5Text } from './v5Text';
import { V6Celebration, V6Mascot } from '../v6/kit';

const GUIDE_KEY = 'syntaxia.studio.v5.guide';
const STEP_COUNT = 5;

interface GuideDraft {
  step: number;
  name: string;
  word: string;
  blockAdded: boolean;
}

function readDraft(): GuideDraft | null {
  try {
    const raw = window.localStorage.getItem(GUIDE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuideDraft>;
    if (
      typeof parsed.step !== 'number' ||
      typeof parsed.name !== 'string' ||
      typeof parsed.word !== 'string'
    ) {
      return null;
    }
    return {
      step: Math.min(STEP_COUNT - 1, Math.max(0, Math.floor(parsed.step))),
      name: parsed.name.slice(0, 80),
      word: parsed.word.slice(0, 40),
      blockAdded: Boolean(parsed.blockAdded),
    };
  } catch {
    return null;
  }
}

function writeDraft(draft: GuideDraft): void {
  try {
    window.localStorage.setItem(GUIDE_KEY, JSON.stringify(draft));
  } catch {
    // Resuming is a convenience; the guide still works without storage.
  }
}

function clearDraft(): void {
  try {
    window.localStorage.removeItem(GUIDE_KEY);
  } catch {
    // Best effort.
  }
}

export function resetV5Guide(): void {
  clearDraft();
}

interface V5GuidedProps {
  templates: LanguageDefinition[];
  bridge: ProjectBridge;
  onProject: (project: ProjectFile) => void;
  onFinish: (project: ProjectFile) => void;
  onCancel: () => void;
}

function guideBlock(lang: 'en' | 'fa'): BlockNode {
  return {
    id: newBlockId(),
    kind: 'print',
    value: quoteText(lang, 'hello'),
  };
}

export function V5Guided({ templates, bridge, onProject, onFinish, onCancel }: V5GuidedProps) {
  const { lang } = useI18n();
  const draft = useMemo(() => readDraft(), []);
  const base = useMemo(
    () => templates.find((item) => item.id === 'kiddo') ?? templates[0],
    [templates],
  );
  const [step, setStep] = useState(draft?.step ?? 0);
  const [name, setName] = useState(
    draft?.name ?? (lang === 'fa' ? v5Text('fa', 'guideNameDefault') : ''),
  );
  const [word, setWord] = useState(
    draft?.word ?? v5Text(lang, 'guideWordDefault'),
  );
  const [blockAdded, setBlockAdded] = useState(draft?.blockAdded ?? false);
  const [, setProject] = useState<ProjectFile | null>(null);
  const [result, setResult] = useState<RunResult | null>(null);
  const [running, setRunning] = useState(false);
  const [failed, setFailed] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [dropHover, setDropHover] = useState(false);
  const [celebrationSkipped, setCelebrationSkipped] = useState(false);
  const projectRef = useRef<ProjectFile | null>(null);
  const requestRef = useRef(0);

  useEffect(() => {
    writeDraft({ step, name, word, blockAdded });
  }, [step, name, word, blockAdded]);

  useEffect(() => {
    if (step !== STEP_COUNT - 1) {
      setCelebrationSkipped(false);
      return;
    }
    const skip = () => setCelebrationSkipped(true);
    window.addEventListener('pointerdown', skip, { passive: true });
    window.addEventListener('keydown', skip);
    return () => {
      window.removeEventListener('pointerdown', skip);
      window.removeEventListener('keydown', skip);
    };
  }, [step]);

  const displayName = name.trim() || v5Text(lang, 'guideNameDefault');

  const buildProject = useCallback(
    (addBlock: boolean, currentProject?: ProjectFile | null): ProjectFile | null => {
      if (!base) return null;
      const baseProject = currentProject ?? buildGuidedProject(
        base,
        {
          name: displayName,
          baseId: base.id,
          words: {
            print: word.trim() || v5Text(lang, 'guideWordDefault'),
            if: base.keywords.if?.[base.keywordLanguage] ?? 'if',
            while: base.keywords.while?.[base.keywordLanguage] ?? 'loop',
          },
        },
        lang,
      );
      let next: ProjectFile = baseProject;
      if (addBlock) {
        const block = guideBlock(lang);
        const source = serializeBlocks(baseProject.language, [block]);
        next = {
          ...baseProject,
          revision: baseProject.revision + (baseProject.workspace.blocksJson ? 0 : 1),
          workspace: {
            ...baseProject.workspace,
            blocksJson: JSON.stringify([block]),
            blockPastJson: '[]',
            blockFutureJson: '[]',
            selectedBlockId: block.id,
            playgroundCode: source,
          },
        };
      }
      projectRef.current = next;
      setProject(next);
      onProject(next);
      return next;
    },
    [base, displayName, lang, onProject, word],
  );

  // Resume a saved mid-guide draft with its real project ready.
  useEffect(() => {
    if (step >= 2 && !projectRef.current) {
      buildProject(blockAdded);
    }
    // Only restore once when resuming; later steps use explicit actions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const addBlock = useCallback(() => {
    if (blockAdded && projectRef.current) return;
    if (!projectRef.current) {
      buildProject(true);
    } else {
      buildProject(true, projectRef.current);
    }
    setBlockAdded(true);
  }, [blockAdded, buildProject]);

  const runProgram = useCallback(async () => {
    const active = projectRef.current ?? buildProject(blockAdded);
    if (!active) return;
    const source = active.workspace.playgroundCode.trim();
    if (!source) return;
    const id = ++requestRef.current;
    setRunning(true);
    setFailed(false);
    setResult(null);
    try {
      const timeout = new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error('timeout')), 1500);
      });
      const next = await Promise.race([
        bridge.runProgram(active.language, source, { maxSteps: 2000 }),
        timeout,
      ]);
      if (id !== requestRef.current) return;
      setResult(next);
      setRunning(false);
      if (next.ok) {
        setStep(STEP_COUNT - 1);
      }
    } catch {
      if (id !== requestRef.current) return;
      setRunning(false);
      setFailed(true);
    }
  }, [blockAdded, bridge, buildProject]);

  const finish = useCallback(() => {
    const active = projectRef.current ?? buildProject(blockAdded);
    clearDraft();
    if (active) onFinish(active);
  }, [blockAdded, buildProject, onFinish]);

  const skip = useCallback(() => {
    const active = projectRef.current ?? buildProject(true);
    clearDraft();
    if (active) onFinish(active);
  }, [buildProject, onFinish]);

  const goNext = useCallback(() => {
    if (step === 0) {
      setStep(1);
      return;
    }
    if (step === 1) {
      buildProject(false);
      setStep(2);
      return;
    }
    if (step === 2) {
      if (!blockAdded) addBlock();
      setStep(3);
    }
  }, [addBlock, blockAdded, buildProject, step]);

  const goBack = useCallback(() => {
    setFailed(false);
    setResult(null);
    setStep((current) => Math.max(0, current - 1));
  }, []);

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDropHover(false);
    setDragging(false);
    addBlock();
  };

  if (!base) {
    return (
      <div className="v5-floating v5-guided" role="dialog" aria-modal="true" aria-labelledby="v5-guide-title">
        <h2 id="v5-guide-title">{v5Text(lang, 'guideTitle')}</h2>
        <p>{v5Text(lang, 'errorFallbackWhy')}</p>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          {v5Text(lang, 'closePanel')}
        </button>
      </div>
    );
  }

  const outputLines = result?.output ?? [];
  const firstDiagnostic = result?.diagnostics[0];
  const errorText = firstDiagnostic ? plainErrorForDiagnostic(firstDiagnostic, lang) : null;

  return (
    <div
      className={`v5-floating v5-guided v5-guide-step-${step}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="v5-guide-title"
    >
      <p className="v5-quiet-progress">
        {v5Text(lang, 'guideStep', {
          current: step + 1,
          total: STEP_COUNT,
        })}
      </p>
      <h2 id="v5-guide-title">{v5Text(lang, 'guideTitle')}</h2>

      {step === 0 && (
        <div className="v5-guide-body">
          <label className="v5-field" htmlFor="v5-guide-name">
            <span>{v5Text(lang, 'guideNameLabel')}</span>
            <input
              id="v5-guide-name"
              className="v5-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={v5Text(lang, 'guideNamePlaceholder')}
              autoFocus
              autoComplete="off"
            />
          </label>
          <div className="v5-guide-preview" aria-live="polite">
            <span aria-hidden="true">✦</span> {displayName}
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="v5-guide-body">
          <label className="v5-field" htmlFor="v5-guide-word">
            <span>{v5Text(lang, 'guideWordLabel')}</span>
            <input
              id="v5-guide-word"
              className="v5-input"
              value={word}
              onChange={(event) => setWord(event.target.value)}
              autoFocus
              autoComplete="off"
              dir="auto"
            />
          </label>
          <p className="v5-hint">{v5Text(lang, 'guideWordHint')}</p>
          <p className="v5-guide-sample" dir="auto">
            {word.trim() || v5Text(lang, 'guideWordDefault')} {quoteText(lang, 'hello')}
          </p>
        </div>
      )}

      {step === 2 && (
        <div className="v5-guide-body">
          <h3>{v5Text(lang, 'guideBlockTitle')}</h3>
          <p className="v5-hint">{v5Text(lang, 'guideBlockHint')}</p>
          <div className="v5-guide-drag-row">
            <div
              className={`v5-block v5-block--print v5-guide-block ${dragging ? 'is-dragging' : ''} ${blockAdded ? 'is-snapped' : ''}`}
              draggable={!blockAdded}
              onDragStart={(event) => {
                event.dataTransfer.setData('text/plain', 'v5-guide-block');
                setDragging(true);
              }}
              onDragEnd={() => setDragging(false)}
            >
              <span className="v5-block__dot" aria-hidden="true">●</span>
              <span>
                {(word.trim() || v5Text(lang, 'guideWordDefault'))} {quoteText(lang, 'hello').slice(1, -1)}
              </span>
            </div>
            <span className="v5-guide-arrow" aria-hidden="true">↓</span>
            <div
              className={`v5-guide-drop ${dropHover ? 'is-over' : ''} ${blockAdded ? 'is-done' : ''}`}
              onDragOver={(event) => {
                event.preventDefault();
                setDropHover(true);
              }}
              onDragLeave={() => setDropHover(false)}
              onDrop={onDrop}
            >
              {blockAdded ? (
                <span className="v5-block v5-block--print v5-block--dropped">
                  <span className="v5-block__dot" aria-hidden="true">●</span>
                  <span>
                    {(word.trim() || v5Text(lang, 'guideWordDefault'))} {quoteText(lang, 'hello').slice(1, -1)}
                  </span>
                </span>
              ) : (
                <span>{v5Text(lang, 'guideDropHint')}</span>
              )}
            </div>
          </div>
          {blockAdded ? (
            <p className="v5-guide-ok" role="status">
              {v5Text(lang, 'guideBlockAdded')}
            </p>
          ) : (
            <button type="button" className="btn btn-secondary" onClick={addBlock}>
              {v5Text(lang, 'guideBlockAdd')}
            </button>
          )}
        </div>
      )}

      {step === 3 && (
        <div className="v5-guide-body v5-guide-run">
          <h3>{v5Text(lang, 'guideRunTitle')}</h3>
          <p className="v5-hint">{v5Text(lang, 'guideRunHint')}</p>
          <span className="v5-guide-arrow" aria-hidden="true">↓</span>
          <button
            type="button"
            className="btn btn-primary v5-big-run"
            onClick={() => void runProgram()}
            disabled={running}
            autoFocus
          >
            {running ? v5Text(lang, 'guideRunning') : `▶ ${v5Text(lang, 'guideRun')}`}
          </button>
          {failed && (
            <p className="v5-inline-error" role="alert">
              {v5Text(lang, 'errorFallbackTitle')} — {v5Text(lang, 'errorFallbackFix')}
            </p>
          )}
          {errorText && (
            <p className="v5-inline-error" role="alert">
              <strong>{errorText.title}</strong> {errorText.fix}
            </p>
          )}
        </div>
      )}

      {step === 4 && (
        <div className="v5-guide-body v5-guide-done">
          <div className={`v5-guide-celebrate${celebrationSkipped ? ' is-skipped' : ''}`}>
            <V6Mascot label={v5Text(lang, 'kitMascotLabel')} mood="celebrate" size={84} />
            <V6Celebration label={v5Text(lang, 'guideCelebrate')} />
          </div>
          <h3>{v5Text(lang, 'guideDoneTitle')}</h3>
          <p>{v5Text(lang, 'guideDoneBody')}</p>
          <p className="v5-output-label">{v5Text(lang, 'guideOutputTitle')}</p>
          <pre className="v5-output v5-output--guide" aria-label={v5Text(lang, 'resultOutput')}>
            {outputLines.length > 0
              ? outputLines.join('\n')
              : v5Text(lang, 'guideOutputEmpty')}
          </pre>
          {errorText && (
            <p className="v5-inline-error" role="alert">
              {errorText.title} — {errorText.fix}
            </p>
          )}
        </div>
      )}

      <div className="v5-guide-actions">
        <div className="v5-guide-actions__left">
          {step > 0 && step < 4 && (
            <button type="button" className="btn btn-secondary" onClick={goBack}>
              {v5Text(lang, 'guideBack')}
            </button>
          )}
          {step < 4 && (
            <button type="button" className="btn btn-secondary" onClick={skip}>
              {v5Text(lang, 'guideSkip')}
            </button>
          )}
        </div>
        <div className="v5-guide-actions__right">
          {(step === 0 || step === 1 || step === 2) && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={goNext}
            >
              {v5Text(lang, 'guideNext')}
            </button>
          )}
          {step === 4 && (
            <button type="button" className="btn btn-primary" onClick={finish}>
              {v5Text(lang, 'guideFinish')}
            </button>
          )}
          <button type="button" className="v5-link-button" onClick={onCancel}>
            {v5Text(lang, 'closePanel')}
          </button>
        </div>
      </div>
    </div>
  );
}
