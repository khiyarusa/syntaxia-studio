import type { LanguageDefinition, ProjectFile, UserError } from './bridge/types';
import { PROJECT_FORMAT_VERSION } from './bridge/types';
import { parseProjectJson, serializeProject } from './projectFile';
import { cloneTemplate } from './templates';
import { validateLanguage } from './validation';
import { buildSampleSource } from './components/SamplePreview';

/** Serializes a starter/template as a single portable project file. */
export function serializeTemplateFile(
  language: LanguageDefinition,
  sampleLang: 'en' | 'fa' = 'en',
): string {
  const project: ProjectFile = {
    formatVersion: PROJECT_FORMAT_VERSION,
    revision: 1,
    language: cloneTemplate(language),
    workspace: {
      selectedBlockId: null,
      playgroundCode: buildSampleSource(language, sampleLang),
      playgroundOutput: [],
      rtlCode: false,
    },
  };
  return serializeProject(project);
}

export type TemplateFileResult =
  | { ok: true; project: ProjectFile }
  | { ok: false; error: UserError };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Accepts either an exported project wrapper (`formatVersion`) or a bare
 * Language Definition IR file and validates it before it can be opened.
 */
export function parseTemplateFile(raw: string): TemplateFileResult {
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      error: {
        code: 'E2101',
        messageEn:
          "This file is not a Syntaxia template. Pick the file you saved from Syntaxia Studio.",
        messageFa:
          'این فایل یک قالب سینتاکسیا نیست. همان فایلی را انتخاب کن که از سینتاکسیا استودیو ذخیره کرده‌ای.',
      },
    };
  }
  let candidateRaw = raw;
  if (isRecord(value) && !('formatVersion' in value) && 'irVersion' in value) {
    candidateRaw = JSON.stringify({
      formatVersion: PROJECT_FORMAT_VERSION,
      revision: 1,
      language: value,
      workspace: {
        selectedBlockId: null,
        playgroundCode: '',
        playgroundOutput: [],
        rtlCode: false,
      },
    });
  }
  const parsed = parseProjectJson(candidateRaw);
  if (!parsed.ok) return { ok: false, error: parsed.error };

  const errors = validateLanguage(parsed.project.language).filter(
    (item) => item.severity === 'error',
  );
  if (errors.length > 0) {
    const first = errors[0]!;
    return {
      ok: false,
      error: {
        code: 'E2102',
        messageEn: `This template needs a small fix before it can be opened: ${first.message.en}`,
        messageFa: `این قالب قبل از باز شدن به یک اصلاح کوچک نیاز دارد: ${first.message.fa}`,
      },
    };
  }
  const project: ProjectFile = {
    ...parsed.project,
    workspace: {
      ...parsed.project.workspace,
      playgroundCode:
        parsed.project.workspace.playgroundCode ||
        buildSampleSource(parsed.project.language, 'en'),
    },
  };
  return { ok: true, project };
}

export function templateFileName(language: LanguageDefinition): string {
  const safe = language.id.replace(/[^a-z0-9_-]/gi, '-') || 'template';
  return `syntaxia-${safe}.syntaxia.json`;
}

export function downloadTextFile(filename: string, content: string): boolean {
  if (typeof document === 'undefined' || typeof URL === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  if (typeof URL.createObjectURL !== 'function') return false;
  try {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => {
      if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
    }, 1000);
    return true;
  } catch {
    return false;
  }
}
