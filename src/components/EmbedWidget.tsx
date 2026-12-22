import { useMemo, useState } from 'react';
import { runProgramLocal } from '../interpreter';
import type { ProjectFile } from '../bridge/types';
import { decodeSharePayload, readShareHash } from '../share';
import { catalogEntry } from '../errorCatalog';
import { sanitizeUserFacingText } from '../errors';

const LABELS = {
  en: {
    source: 'Program source',
    output: 'Output',
    run: 'Run',
    running: 'Running…',
    ready: 'Press Run to start',
    invalidTitle: 'This embed link can’t be opened',
    noShare: 'There is no shared project in this link. Ask for a fresh embed link.',
    madeWith: 'Syntaxia Studio playground',
  },
  fa: {
    source: 'کد برنامه',
    output: 'خروجی',
    run: 'اجرا',
    running: 'در حال اجرا…',
    ready: 'برای شروع اجرا را بزن',
    invalidTitle: 'این پیوند جاسازی باز نمی‌شود',
    noShare: 'پروژهٔ اشتراکی در این پیوند نیست. پیوند جاسازی تازه‌ای بگیر.',
    madeWith: 'زمین بازی سینتاکسیا استودیو',
  },
} as const;

type DecodeState =
  | { state: 'ok'; project: ProjectFile }
  | { state: 'none' }
  | { state: 'error'; en: string; fa: string };

function decodeFromLocation(): DecodeState {
  const encoded = readShareHash(window.location.hash);
  if (encoded === null) return { state: 'none' };
  const result = decodeSharePayload(encoded);
  if (!result.ok) {
    return {
      state: 'error',
      en: sanitizeUserFacingText(
        result.error.messageEn,
        catalogEntry(result.error.code).title.en,
      ),
      fa: sanitizeUserFacingText(
        result.error.messageFa,
        catalogEntry(result.error.code).title.fa,
      ),
    };
  }
  return { state: 'ok', project: result.project };
}

export function EmbedWidget() {
  const decoded = useMemo(decodeFromLocation, []);
  const [sourceState, setSource] = useState(
    decoded.state === 'ok' ? decoded.project.workspace.playgroundCode : '',
  );
  const [output, setOutput] = useState<string[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [running, setRunning] = useState(false);
  const [hasRun, setHasRun] = useState(false);

  if (decoded.state !== 'ok') {
    const labels = LABELS.en;
    return (
      <div className="embed-shell" dir="ltr" lang="en">
        <div className="embed-card">
          <h1>{labels.invalidTitle}</h1>
          <p>{decoded.state === 'error' ? decoded.en : labels.noShare}</p>
        </div>
      </div>
    );
  }

  const language = decoded.project.language;
  const isFa = language.keywordLanguage === 'fa';
  const labels = isFa ? LABELS.fa : LABELS.en;
  const codeDir = language.keywordLanguage === 'fa' || decoded.project.workspace.rtlCode ? 'rtl' : 'ltr';

  const run = () => {
    setRunning(true);
    try {
      const result = runProgramLocal(language, sourceState);
      setOutput(result.output);
      setErrors(
        result.diagnostics.map((item) => {
          const l = isFa ? 'fa' : 'en';
          return sanitizeUserFacingText(
            item.message[l],
            catalogEntry(item.code).title[l],
          );
        }),
      );
      setHasRun(true);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="embed-shell" dir={isFa ? 'rtl' : 'ltr'} lang={isFa ? 'fa' : 'en'}>
      <div className="embed-card">
        <header className="embed-header">
          <p className="embed-brand">{labels.madeWith}</p>
          <h1>{language.name.trim() || language.id}</h1>
        </header>
        <label className="embed-field">
          <span>{labels.source}</span>
          <textarea
            className="embed-source"
            dir={codeDir}
            spellCheck={false}
            rows={6}
            value={sourceState}
            onChange={(event) => setSource(event.target.value)}
            aria-label={labels.source}
          />
        </label>
        <div className="embed-actions">
          <button type="button" className="embed-run" onClick={run} disabled={running}>
            {running ? labels.running : `▶ ${labels.run}`}
          </button>
        </div>
        <div className="embed-output" role="status" aria-live="polite">
          <span className="embed-output__label">{labels.output}</span>
          {!hasRun && errors.length === 0 ? (
            <p className="embed-muted">{labels.ready}</p>
          ) : errors.length > 0 ? (
            <ul className="embed-errors">
              {errors.map((message, index) => (
                <li key={index}>{message}</li>
              ))}
            </ul>
          ) : output.length === 0 ? (
            <p className="embed-muted">(no output)</p>
          ) : (
            <pre dir="ltr">{output.join('\n')}</pre>
          )}
        </div>
      </div>
    </div>
  );
}
