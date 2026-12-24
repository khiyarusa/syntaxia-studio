import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ProjectBridge, ProjectFile, RunResult } from '../bridge/types';
import { parseBlockList, serializeBlocks } from '../blocks';
import { buildSampleSource } from '../components/SamplePreview';
import { useI18n } from '../i18n/I18nProvider';
import { blockPlainText } from '../v5/model';
import { v5Text } from '../v5/v5Text';

interface V6DebuggerProps {
  bridge: ProjectBridge;
  project: ProjectFile;
  onClose: () => void;
}

export function V6Debugger({ bridge, project, onClose }: V6DebuggerProps) {
  const { lang } = useI18n();
  const blocks = useMemo(() => parseBlockList(project.workspace.blocksJson), [project.workspace.blocksJson]);
  const source = useMemo(() => {
    if (blocks.length > 0) return serializeBlocks(project.language, blocks).trim();
    const saved = project.workspace.playgroundCode.trim();
    if (saved) return saved;
    return buildSampleSource(project.language, lang).trim();
  }, [blocks, project.language, project.workspace.playgroundCode, lang]);
  const lineToBlock = useMemo(() => {
    const map: number[] = [];
    blocks.forEach((block, index) => {
      const lines = serializeBlocks(project.language, [block]).trim().split('\n');
      for (let i = 0; i < Math.max(1, lines.length); i += 1) map.push(index);
    });
    return map;
  }, [blocks, project.language]);

  const [result, setResult] = useState<RunResult | null>(null);
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(3);
  const [error, setError] = useState<string | null>(null);
  const requestRef = useRef(0);

  const prepare = useCallback(async () => {
    if (!source.trim()) return;
    const id = ++requestRef.current;
    setError(null);
    setPlaying(false);
    try {
      const timeout = new Promise<never>((_, reject) => {
        window.setTimeout(() => reject(new Error('debug-timeout')), 1500);
      });
      const next = await Promise.race([
        bridge.runProgram(project.language, source, { maxSteps: 2000 }),
        timeout,
      ]);
      if (id !== requestRef.current) return;
      setResult(next);
      setIndex(next.steps.length > 0 ? 0 : -1);
    } catch {
      if (id !== requestRef.current) return;
      setError(v5Text(lang, 'errorFallbackTitle'));
      setResult(null);
      setIndex(-1);
    }
  }, [bridge, lang, project.language, source]);

  useEffect(() => {
    void prepare();
    return () => {
      requestRef.current += 1;
    };
  }, [prepare]);

  const steps = result?.steps ?? [];
  const total = steps.length;
  const current = index >= 0 && index < total ? steps[index] : null;
  const atEnd = total > 0 && index >= total - 1;

  useEffect(() => {
    if (!playing) return;
    if (atEnd) {
      setPlaying(false);
      return;
    }
    const delay = Math.max(220, 1000 - speed * 160);
    const handle = window.setInterval(() => {
      if (document.hidden) return;
      setIndex((value) => {
        const next = value + 1;
        if (next >= total - 1) {
          setPlaying(false);
        }
        return Math.min(next, total - 1);
      });
    }, delay);
    return () => window.clearInterval(handle);
  }, [playing, atEnd, speed, total]);

  const currentBlockIndex =
    current && blocks.length > 0
      ? lineToBlock[Math.max(0, Math.min(lineToBlock.length - 1, current.line - 1))] ?? 0
      : -1;
  const shownOutput = current ? (result?.output ?? []).slice(0, current.outputCount) : [];
  const variables = current ? Object.entries(current.variables) : [];

  const stepNext = () => {
    setPlaying(false);
    setIndex((value) => Math.min(total - 1, value + 1));
  };
  const stepBack = () => {
    setPlaying(false);
    setIndex((value) => Math.max(0, value - 1));
  };

  return (
    <section
      className="v5-floating v6-debugger"
      role="dialog"
      aria-modal="true"
      aria-labelledby="v6-debugger-title"
    >
      <div className="v5-panel-head">
        <div>
          <h2 id="v6-debugger-title">{v5Text(lang, 'debugTitle')}</h2>
          <p className="v5-hint">{v5Text(lang, 'debugHint')}</p>
        </div>
        <button
          type="button"
          className="v5-icon-close"
          aria-label={v5Text(lang, 'debugClose')}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      {blocks.length === 0 ? (
        <p className="v5-hint">{v5Text(lang, 'debugEmpty')}</p>
      ) : (
        <>
          <p className="v6-debugger__status" role="status" aria-live="polite">
            {error
              ? error
              : atEnd
                ? v5Text(lang, 'debugFinished')
                : currentBlockIndex >= 0
                  ? v5Text(lang, 'debugBlock', { number: currentBlockIndex + 1 })
                  : v5Text(lang, 'debugStart')}
          </p>
          <div className="v6-debugger__blocks" role="list">
            {blocks.map((block, blockIndex) => (
              <div
                key={block.id}
                role="listitem"
                className={`v6-debugger__block${blockIndex === currentBlockIndex ? ' is-current' : ''}`}
                aria-current={blockIndex === currentBlockIndex ? 'step' : undefined}
              >
                <span className="v6-debugger__dot" aria-hidden="true">
                  ●
                </span>
                <span>{blockPlainText(block, lang)}</span>
                {blockIndex === currentBlockIndex ? (
                  <span className="v6-debugger__now">{v5Text(lang, 'debugCurrent')}</span>
                ) : null}
              </div>
            ))}
          </div>
          <div className="v6-debugger__controls">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={stepBack}
              disabled={index <= 0}
            >
              {v5Text(lang, 'debugBack')}
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={stepNext}
              disabled={atEnd || total === 0}
            >
              {v5Text(lang, 'debugStep')}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                if (atEnd) setIndex(0);
                setPlaying((value) => !value);
              }}
              disabled={total === 0}
            >
              {playing ? v5Text(lang, 'debugPause') : v5Text(lang, 'debugPlay')}
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setPlaying(false);
                setIndex(-1);
              }}
            >
              {v5Text(lang, 'debugStop')}
            </button>
            <label className="v6-debugger__speed">
              <span>{v5Text(lang, 'debugSpeed')}</span>
              <input
                type="range"
                min={1}
                max={5}
                value={speed}
                aria-valuetext={`${speed}`}
                onChange={(event) => setSpeed(Number(event.target.value))}
              />
            </label>
          </div>
          <div className="v6-debugger__grid">
            <div>
              <h3>{v5Text(lang, 'debugRemembered')}</h3>
              {variables.length === 0 ? (
                <p className="v5-hint">{v5Text(lang, 'debugNoValues')}</p>
              ) : (
                <div className="v6-debugger__values">
                  {variables.map(([name, value]) => (
                    <div key={name} className="v6-debugger__card" dir="auto">
                      <strong>{name}</strong>
                      <span>{value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <h3>{v5Text(lang, 'resultOutput')}</h3>
              <pre className="v5-output" aria-label={v5Text(lang, 'resultOutput')} dir="auto">
                {shownOutput.join('\n')}
              </pre>
            </div>
          </div>
          {atEnd ? <p className="v6-debugger__done">{v5Text(lang, 'debugDone')}</p> : null}
        </>
      )}
    </section>
  );
}
